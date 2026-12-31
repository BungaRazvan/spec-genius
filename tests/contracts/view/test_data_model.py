from django.test import TestCase
from rest_framework.test import APIRequestFactory, force_authenticate

from accounts.models import Role, Team, Tenant, TenantMembership, User
from contracts.collab import document, store
from contracts.models import Contract, ContractRecord, Party, Review
from contracts.services import sql_import, versioning
from contracts.services.snapshots import content_hash, load
from contracts.views import ContractViewSet

MYSQL = """
-- MySQL dump
/*!40101 SET NAMES utf8mb4 */;
DROP TABLE IF EXISTS `customers`;
CREATE TABLE `orders` (
  `id` int(11) unsigned NOT NULL AUTO_INCREMENT,
  `customer_id` int NOT NULL,
  `state` enum('new','done') NOT NULL,
  `paid` tinyint(1) DEFAULT '0',
  `total` decimal(10,2),
  `placed_at` timestamp NULL,
  `shape` geometry,
  PRIMARY KEY (`id`),
  KEY `by_state` (`state`),
  CONSTRAINT `fk_c` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`)
) ENGINE=InnoDB;
CREATE TABLE `customers` (
  `id` int NOT NULL,
  `email` varchar(120) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `u_email` (`email`)
);
INSERT INTO `customers` VALUES (1, 'a;b');
"""

POSTGRES = """
CREATE TABLE public.customers (id bigserial, code character varying(10) NOT NULL);
CREATE TABLE public.orders (
  id uuid PRIMARY KEY,
  customer_id bigint REFERENCES public.customers,
  a int, b int,
  FOREIGN KEY (a, b) REFERENCES public.customers (id, code)
);
ALTER TABLE ONLY public.customers ADD CONSTRAINT customers_pkey PRIMARY KEY (id);
"""


class SqlParseTests(TestCase):
    def test_mysql_dump(self):
        schema = sql_import.parse(MYSQL, "mysql")
        orders = schema.tables["orders"].columns

        self.assertEqual(
            [column.field_type for column in orders.values()],
            ["integer", "integer", "enum", "boolean", "decimal", "datetime", "string"],
        )
        self.assertTrue(orders["id"].is_primary_key)
        self.assertEqual(orders["customer_id"].references, ("customers", "id"))
        self.assertEqual(
            orders["state"].validation_rules, {"allowed_values": ["new", "done"]}
        )
        self.assertFalse(orders["placed_at"].required)
        email = schema.tables["customers"].columns["email"]
        self.assertTrue(email.is_unique and email.required)
        self.assertEqual(email.validation_rules, {"max_length": 120})
        self.assertTrue(any("shape" in item for item in schema.warnings))

    def test_postgres_dump(self):
        schema = sql_import.parse(POSTGRES, "postgres")
        orders = schema.tables["orders"].columns

        self.assertTrue(schema.tables["customers"].columns["id"].is_primary_key)
        self.assertEqual(orders["customer_id"].references, ("customers", None))
        self.assertIsNone(orders["a"].references)
        self.assertTrue(any("several columns" in item for item in schema.warnings))

    def test_refuses_what_it_cannot_use(self):
        for sql, dialect in (
            ("", "mysql"),
            ("SELECT 1;", "mysql"),
            ("CREATE TABLE a (x int", "mysql"),
            ("CREATE TABLE a (x int)", "oracle"),
            ("x" * (sql_import.MAX_SQL_LENGTH + 1), "mysql"),
            ("'unterminated", "mysql"),
        ):
            with self.assertRaises(sql_import.SqlImportError):
                sql_import.parse(sql, dialect)


class FeatureTestCase(TestCase):
    def setUp(self):
        self.tenant = Tenant.objects.create(
            name="Acme", slug="acme", account_type=Tenant.AccountType.ENTERPRISE
        )
        self.factory = APIRequestFactory()
        self.editor = self.make_user("editor")
        self.contract = Contract.objects.create(
            tenant=self.tenant,
            party=Party.objects.create(
                tenant=self.tenant, name="P", code="P", party_type="sender"
            ),
            title="Orders",
            slug="orders",
            domain="general",
            direction="ingest",
            version="1.0.0",
            format="csv",
            encoding="utf-8",
            delivery_method="manual_upload",
        )
        ContractRecord.objects.create(contract=self.contract, name="Default")

    def make_user(self, name, role="editor", custom_role=None, tenant=None):
        user = User.objects.create_user(
            username=name, email=f"{name}@example.com", password="password"
        )
        TenantMembership.objects.create(
            tenant=tenant or self.tenant,
            user=user,
            role=role,
            custom_role=custom_role,
        )
        return user

    def call(self, action, method="get", user=None, data=None, contract=None, q=""):
        contract = contract or self.contract
        path = f"/api/contracts/{contract.id}/{q}"
        request = getattr(self.factory, method)(
            path, data, format=None if method == "get" else "json"
        )
        force_authenticate(request, user=user or self.editor)
        request.tenant = self.tenant
        view = ContractViewSet.as_view({method: action})

        return view(request, pk=str(contract.id))

    def revision(self):
        return Contract.objects.get(pk=self.contract.pk).revision

    def import_sql(self, sql=MYSQL, **kwargs):
        return self.call(
            "import_sql",
            "post",
            data={"sql": sql, "dialect": "mysql", "revision": self.revision()},
            **kwargs,
        )

    def fields(self):
        return {
            f"{record.name}.{field.name}": field
            for record in load(self.contract.pk).records.all()
            for field in record.fields.all()
        }


class DataModelTests(FeatureTestCase):
    def test_import_makes_linked_records(self):
        response = self.import_sql()

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(
            [item["name"] for item in response.data["records"]],
            ["orders", "customers"],
        )
        fields = self.fields()
        target = fields["customers.id"]
        self.assertEqual(
            fields["orders.customer_id"].references,
            {
                "record": str(target.record.lineage_id),
                "field": str(target.lineage_id),
            },
        )
        self.assertEqual(response.data["revision"], 1)

    def test_preview_saves_nothing_and_existing_names_are_skipped(self):
        ContractRecord.objects.create(contract=self.contract, name="Customers")
        response = self.call(
            "parse_sql", "post", data={"sql": MYSQL, "dialect": "mysql"}
        )

        self.assertEqual(
            {item["name"]: item["skipped"] for item in response.data["records"]},
            {"orders": False, "customers": True},
        )
        self.assertEqual(self.contract.records.count(), 2)

    def test_links_reach_a_record_that_was_already_there(self):
        self.import_sql("CREATE TABLE customers (id int PRIMARY KEY)")
        self.import_sql(MYSQL)

        fields = self.fields()
        self.assertEqual(
            fields["orders.customer_id"].references["field"],
            str(fields["customers.id"].lineage_id),
        )

    def test_set_and_remove_keys(self):
        self.import_sql()
        fields = self.fields()
        source = fields["orders.total"]
        response = self.call(
            "data_model",
            "put",
            data={
                "revision": self.revision(),
                "fields": [
                    {"id": str(source.id), "is_unique": True, "references": {}},
                    {"id": str(fields["orders.id"].id), "is_primary_key": False},
                ],
            },
        )

        self.assertEqual(response.status_code, 200, response.data)
        self.assertTrue(self.fields()["orders.total"].is_unique)
        self.assertFalse(self.fields()["orders.id"].is_primary_key)

    def test_refuses_bad_links_and_stale_copies(self):
        self.import_sql()
        source = self.fields()["orders.total"]
        own = {
            "record": str(source.record.lineage_id),
            "field": str(source.lineage_id),
        }

        for changes in (
            [{"id": str(source.id), "references": own}],
            [{"id": str(source.id), "references": {"record": "a", "field": "b"}}],
            [{"id": str(source.id), "is_unique": "yes"}],
            [{"id": "nope"}],
            "nope",
        ):
            response = self.call(
                "data_model",
                "put",
                data={"revision": self.revision(), "fields": changes},
            )
            self.assertEqual(response.status_code, 400, changes)

        response = self.call(
            "data_model", "put", data={"revision": 0, "fields": []}
        )
        self.assertEqual(response.status_code, 409)

    def test_links_survive_copies_and_builder_saves(self):
        self.import_sql()
        link = self.fields()["orders.customer_id"].references
        copy = versioning.duplicate_contract(
            load(self.contract.pk), title="C", version="2", created_by=self.editor
        )
        copied = copy.records.get(name="orders").fields.get(name="customer_id")
        self.assertEqual(copied.references, link)

        detail = self.call("retrieve").data
        self.assertNotIn("references", detail["records"][0]["fields"][0])
        self.assertNotIn("workflow", detail)
        response = self.call("update", "put", data=detail)
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(self.fields()["orders.customer_id"].references, link)

    def test_links_survive_live_editing(self):
        store.open_documents(self.contract.pk)
        # The import has to reach a document that is already open.
        self.import_sql()
        link = self.fields()["orders.customer_id"].references
        row = store.open_documents(self.contract.pk)[0][document.SHARED]
        doc = document.load(row.state)
        content = document.read(doc, document.SHARED)
        field = self.fields()["orders.customer_id"]
        content["fields"][str(field.id)]["name"] = "buyer_id"
        seen = doc.get_state()
        document.write(doc, document.SHARED, content)
        store.apply_update(
            self.contract.pk,
            document.SHARED,
            doc.get_update(seen),
            self.editor,
            "team",
        )
        store.flush(self.contract.pk)

        self.assertEqual(self.fields()["orders.buyer_id"].references, link)

    def test_unset_keys_do_not_change_what_was_signed(self):
        self.import_sql("CREATE TABLE a (x int)")
        field = load(self.contract.pk).records.all()[0].fields.all()[0]

        from contracts.services.snapshots import field_snapshot

        self.assertNotIn("references", field_snapshot(field))
        before = content_hash(self.contract)
        field.is_primary_key = True
        field.save()
        self.assertNotEqual(content_hash(self.contract), before)

    def test_signed_off_and_published_versions_cannot_change(self):
        Review.objects.create(contract=self.contract, status="published")
        self.assertEqual(self.import_sql().status_code, 400)
        self.assertEqual(self.contract.records.count(), 1)

        Review.objects.all().delete()
        Contract.objects.filter(pk=self.contract.pk).update(status="active")
        self.assertEqual(self.import_sql().status_code, 400)


class DataModelPermissionTests(FeatureTestCase):
    def statuses(self, user):
        def body(**extra):
            return {"revision": self.revision(), **extra}

        sql = {"sql": MYSQL, "dialect": "mysql"}

        return [
            self.call("data_model", user=user).status_code,
            self.call(
                "data_model", "put", user=user, data=body(fields=[])
            ).status_code,
            self.call("parse_sql", "post", user=user, data=sql).status_code,
            self.call("import_sql", "post", user=user, data=body(**sql)).status_code,
        ]

    def test_roles(self):
        self.assertEqual(self.statuses(self.editor), [200, 200, 200, 200])
        viewer = self.make_user("viewer", "viewer")
        self.assertEqual(self.statuses(viewer), [200, 403, 403, 403])

    def test_custom_role_needs_each_permission(self):
        def role(name, *permissions):
            return Role.objects.create(
                tenant=self.tenant,
                name=name,
                permissions=["accounts.edit_content", *permissions],
            )

        none = self.make_user("none", custom_role=role("none"))
        self.assertEqual(self.statuses(none), [403, 403, 403, 403])
        reader = self.make_user(
            "reader", custom_role=role("reader", "contracts.view_data_model")
        )
        self.assertEqual(self.statuses(reader), [200, 403, 403, 403])

    def test_feature_switched_off(self):
        self.tenant.feature_flags = {"data_model": False}
        self.tenant.save()

        self.assertEqual(self.statuses(self.editor), [403, 403, 403, 403])
        membership = TenantMembership.objects.get(user=self.editor)
        self.assertNotIn(
            "contracts.view_data_model", membership.effective_permissions()
        )

    def test_other_teams_and_workspaces_get_nothing(self):
        self.contract.team = Team.objects.create(tenant=self.tenant, name="T")
        self.contract.save()
        self.assertEqual(self.statuses(self.editor), [404, 404, 404, 404])

        other = Tenant.objects.create(name="Other", slug="other")
        outsider = self.make_user("outsider", "owner", tenant=other)
        self.assertEqual(self.statuses(outsider), [403, 403, 403, 403])

    def test_diff_hides_what_the_user_may_not_see(self):
        self.import_sql("CREATE TABLE a (x int)")
        base = versioning.duplicate_contract(
            load(self.contract.pk),
            title="Orders",
            version="0",
            created_by=self.editor,
            version_family=self.contract.version_family,
        )
        field = self.fields()["a.x"]
        field.is_primary_key = True
        field.save()
        Contract.objects.filter(pk=self.contract.pk).update(
            workflow={"nodes": [{"id": "1"}], "edges": []}
        )
        query = f"diff/?against={base.id}"

        def scopes(user):
            response = self.call("diff", user=user, q=query)
            self.assertEqual(
                response.data["summary"]["total"], len(response.data["changes"])
            )
            return {item["scope"] for item in response.data["changes"]}

        self.assertEqual(scopes(self.editor), {"primary_key", "workflow"})
        limited = self.make_user(
            "limited",
            custom_role=Role.objects.create(
                tenant=self.tenant, name="d", permissions=["contracts.view_diff"]
            ),
        )
        self.assertEqual(scopes(limited), set())


class WorkflowTests(FeatureTestCase):
    FLOW = {
        "nodes": [
            {"id": "a", "type": "file_arrives", "label": "In", "x": 0, "y": 0.4},
            {"id": "b", "type": "load", "label": "Load", "x": 200, "y": 0, "bad": 1},
        ],
        "edges": [{"id": "e", "source": "a", "target": "b", "outcome": "success"}],
    }

    def put(self, flow, user=None, revision=None):
        return self.call(
            "workflow",
            "put",
            user=user,
            data={
                "workflow": flow,
                "revision": self.revision() if revision is None else revision,
            },
        )

    def test_save_read_and_copy(self):
        response = self.put(self.FLOW)

        self.assertEqual(response.status_code, 200, response.data)
        saved = self.call("workflow").data["workflow"]
        self.assertNotIn("bad", saved["nodes"][1])
        self.assertEqual(saved["nodes"][0]["y"], 0)
        copy = versioning.duplicate_contract(
            load(self.contract.pk), title="C", version="2", created_by=self.editor
        )
        self.assertEqual(copy.workflow, saved)
        self.assertEqual(self.put({"nodes": [], "edges": []}).data["workflow"], {})

    def test_does_not_count_toward_sign_off(self):
        before = content_hash(self.contract)
        self.put(self.FLOW)
        self.assertEqual(content_hash(self.contract), before)

    def test_refuses_bad_and_stale_input(self):
        node = self.FLOW["nodes"][0]

        for flow in (
            None,
            {"nodes": "x"},
            {"nodes": [{**node, "type": "nope"}]},
            {"nodes": [node, node]},
            {"nodes": [node], "edges": [{"id": "e", "source": "a", "target": "z"}]},
            {"nodes": [node], "edges": [{"id": "e", "source": {}, "target": "a"}]},
            {"nodes": [{**node, "x": "1"}]},
            {"nodes": [{**node, "id": str(i)} for i in range(41)]},
            {"nodes": [{**node, "id": str(i), "note": "n" * 500} for i in range(30)]},
        ):
            self.assertEqual(self.put(flow).status_code, 400, flow)

        self.assertEqual(self.put(self.FLOW, revision=7).status_code, 409)

    def test_permissions_and_flag(self):
        viewer = self.make_user("viewer", "viewer")
        self.assertEqual(self.call("workflow", user=viewer).status_code, 200)
        self.assertEqual(self.put(self.FLOW, user=viewer).status_code, 403)

        self.tenant.feature_flags = {"workflow_designer": False}
        self.tenant.save()
        self.assertEqual(self.call("workflow").status_code, 403)
        self.assertEqual(self.put(self.FLOW).status_code, 403)

    def test_published_version_is_read_only(self):
        Contract.objects.filter(pk=self.contract.pk).update(status="active")
        self.assertEqual(self.put(self.FLOW).status_code, 400)
