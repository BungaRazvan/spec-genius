import json

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from rest_framework.test import APIRequestFactory, force_authenticate

from accounts.models import Role, Team, Tenant, TenantMembership, User
from contracts.models import Contract, ContractField, ContractRecord, Party
from contracts.views import ContractViewSet

GENERATE = "contracts.generate_sample"
VALIDATE = "contracts.validate_file"

FIELDS = [
    ("claim_id", "string", {"pattern": r"CLM-\d{4}"}, {"value": "CLM-0001"}),
    ("amount", "decimal", {"min": 5, "max": 50}, {}),
    ("count", "integer", {"min": 1, "max": 9}, {}),
    ("paid", "boolean", {}, {}),
    ("service_date", "date", {"format": "DD/MM/YYYY"}, {}),
    ("created", "datetime", {}, {}),
    ("status", "enum", {"allowed_values": ["new", "done"]}, {}),
]


class FileTestCase(TestCase):
    def setUp(self):
        self.tenant = Tenant.objects.create(
            name="Acme",
            slug="acme",
            account_type=Tenant.AccountType.ENTERPRISE,
        )
        self.party = Party.objects.create(
            tenant=self.tenant, name="Payer", code="PAYER", party_type="sender"
        )
        self.factory = APIRequestFactory()

    def make_user(self, name, role="editor", tenant=None, custom_role=None):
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

    def make_contract(self, file_format="csv", records=("Claims",), **extra):
        contract = Contract.objects.create(
            tenant=self.tenant,
            party=self.party,
            title="Claims",
            slug=f"claims-{Contract.objects.count()}",
            domain="general",
            direction="ingest",
            version="1.0.0",
            format=file_format,
            encoding="utf-8",
            delivery_method="manual_upload",
            filename_pattern="{party_code}_{YYYYMMDD}_{SEQ}.{ext}",
            **extra,
        )
        for name in records:
            self.add_record(contract, name)
        return contract

    def add_record(self, contract, name, fields=FIELDS, settings=None):
        record = ContractRecord.objects.create(
            contract=contract, name=name, format_settings=settings or {}
        )
        for order, (field, kind, rules, sample) in enumerate(fields):
            ContractField.objects.create(
                record=record,
                order=order,
                name=field,
                field_type=kind,
                required=True,
                nullable=False,
                validation_rules=rules,
                sample_config=sample,
            )
        return record

    def call(self, action, contract, user, data=None, tenant=None, query=""):
        method = "get" if action == "sample" else "post"
        path = f"/api/contracts/{contract.id}/{query}"
        if method == "get":
            request = self.factory.get(path, data or {})
        else:
            request = self.factory.post(path, data or {}, format="multipart")
        request.tenant = tenant or self.tenant
        force_authenticate(request, user=user)
        view = ContractViewSet.as_view({method: action})
        response = view(request, pk=str(contract.id))
        if hasattr(response, "render"):
            response.render()
        return response

    def sample(self, contract, user, **params):
        return self.call("sample", contract, user, params)

    def validate(self, contract, user, content=None, name=None, **data):
        if content is not None:
            data["file"] = SimpleUploadedFile(name, content)
        else:
            data["filename"] = name
        return self.call("validate_upload", contract, user, data)


class AccessTests(FileTestCase):
    def statuses(self, contract, user, tenant=None):
        sample = self.call("sample", contract, user, {"rows": 1}, tenant=tenant)
        check = self.call(
            "validate_upload", contract, user, {"filename": "a.csv"}, tenant=tenant
        )
        return sample.status_code, check.status_code

    def test_built_in_roles(self):
        contract = self.make_contract()
        expected = {
            "owner": (200, 200),
            "admin": (200, 200),
            "editor": (200, 200),
            "viewer": (403, 200),
        }
        for role, statuses in expected.items():
            with self.subTest(role=role):
                user = self.make_user(role, role)
                self.assertEqual(self.statuses(contract, user), statuses)

    def test_custom_roles_only_get_what_is_ticked(self):
        contract = self.make_contract()
        cases = {
            "none": ([], (403, 403)),
            "generate": ([GENERATE], (200, 403)),
            "validate": ([VALIDATE], (403, 200)),
        }
        for label, (permissions, statuses) in cases.items():
            with self.subTest(label=label):
                role = Role.objects.create(
                    tenant=self.tenant, name=label, permissions=permissions
                )
                user = self.make_user(label, "owner", custom_role=role)
                self.assertEqual(self.statuses(contract, user), statuses)

    def test_feature_flags_switch_each_feature_off(self):
        contract = self.make_contract()
        user = self.make_user("owner", "owner")

        self.tenant.feature_flags = {"sample_generation": False}
        self.tenant.save()
        self.assertEqual(self.statuses(contract, user), (403, 200))
        membership = user.memberships.get()
        self.assertNotIn(GENERATE, membership.effective_permissions())
        self.assertIn(VALIDATE, membership.effective_permissions())

        self.tenant.feature_flags = {"file_validation": False}
        self.tenant.save()
        self.assertEqual(self.statuses(contract, user), (200, 403))

    def test_personal_workspaces_have_both(self):
        self.tenant.account_type = Tenant.AccountType.PERSONAL
        self.tenant.save()
        user = self.make_user("owner", "owner")
        self.assertEqual(self.statuses(self.make_contract(), user), (200, 200))

    def test_another_workspace_gets_not_found(self):
        other = Tenant.objects.create(name="Other", slug="other")
        outsider = self.make_user("outsider", "owner", tenant=other)
        contract = self.make_contract()
        self.assertEqual(self.statuses(contract, outsider, tenant=other), (404, 404))

    def test_another_team_gets_not_found(self):
        team = Team.objects.create(tenant=self.tenant, name="Secret", slug="secret")
        contract = self.make_contract(team=team)
        user = self.make_user("editor")
        self.assertEqual(self.statuses(contract, user), (404, 404))


class RoundTripTests(FileTestCase):
    def setUp(self):
        super().setUp()
        self.user = self.make_user("owner", "owner")

    def assert_round_trip(self, contract):
        for include_invalid in (False, True):
            with self.subTest(format=contract.format, broken=include_invalid):
                response = self.sample(
                    contract,
                    self.user,
                    rows=25,
                    seed=7,
                    include_invalid=str(include_invalid).lower(),
                )
                self.assertEqual(response.status_code, 200, response.content)
                self.assertNotIn("X-Sample-Warnings", response)
                name = response["Content-Disposition"].split('"')[1]
                result = self.validate(
                    contract, self.user, content=response.content, name=name
                ).data
                self.assertEqual(result["valid"], not include_invalid, result)
                if include_invalid:
                    self.assertEqual(result["error_count"], 1, result)

    def test_csv(self):
        self.assert_round_trip(self.make_contract())

    def test_txt_with_custom_layout(self):
        contract = self.make_contract(
            "txt", records=(), format_config={"line_ending": "crlf"}
        )
        self.add_record(
            contract, "R", settings={"delimiter": "|", "has_header": False}
        )
        self.assert_round_trip(contract)
        content = self.sample(contract, self.user, rows=2).content
        self.assertEqual(content.count(b"\r\n"), 2)
        self.assertIn(b"|", content)

    def test_excel_with_several_sheets(self):
        self.assert_round_trip(
            self.make_contract("excel", records=("Claims", "Claim: lines"))
        )

    def test_json_array_with_nested_paths(self):
        contract = self.make_contract("json", records=())
        record = self.add_record(
            contract,
            "R",
            settings={
                "root_type": "array",
                "array_paths": ["claim.tags"],
                "allow_additional_properties": False,
            },
        )
        ContractField.objects.create(
            record=record, order=20, name="tags", target_name="claim.tags"
        )
        self.assert_round_trip(contract)

    def test_json_single_object(self):
        response_contract = self.make_contract("json")
        response = self.sample(response_contract, self.user, rows=1, include_invalid="true")
        result = self.validate(
            response_contract, self.user, content=response.content, name="x.json"
        ).data
        self.assertEqual(result["rows_checked"], 1)
        self.assertFalse(result["valid"])


class ProblemTests(FileTestCase):
    def setUp(self):
        super().setUp()
        self.user = self.make_user("owner", "owner")

    def messages(self, result):
        return " | ".join(f["message"] for f in result.data["findings"])

    def test_row_and_column_are_reported(self):
        contract = self.make_contract(records=())
        self.add_record(contract, "R", [("qty", "integer", {"max": 3}, {})])
        result = self.validate(
            contract, self.user, content=b"qty,extra\n2,a\n9,b\n", name="x.csv"
        )
        findings = [f for f in result.data["findings"] if f.get("column") == "qty"]
        self.assertEqual(findings[0]["row"], 3)
        self.assertIn("Unexpected column 'extra'", self.messages(result))

    def test_filename_is_checked_against_the_pattern(self):
        contract = self.make_contract()
        good = self.validate(contract, self.user, name="PAYER_20261128_001.csv")
        self.assertTrue(good.data["valid"], good.data)
        for name in ("OTHER_20261128_001.csv", "PAYER_20261399_001.csv"):
            bad = self.validate(contract, self.user, name=name)
            self.assertFalse(bad.data["valid"], name)

    def test_unreadable_files_are_reported_not_raised(self):
        for file_format, content in (
            ("csv", b"\xff\xfe\xfa"),
            ("excel", b"not a zip"),
            ("json", b"{"),
            ("json", b"[" * 100_000),
            ("csv", b""),
        ):
            with self.subTest(format=file_format, content=content[:5]):
                result = self.validate(
                    self.make_contract(file_format),
                    self.user,
                    content=content,
                    name="x",
                )
                self.assertEqual(result.status_code, 200)
                self.assertFalse(result.data["valid"])

    def test_limits_and_bad_parameters(self):
        contract = self.make_contract()
        for params in ({"rows": 0}, {"rows": 1001}, {"rows": "x"}, {"seed": "x"}):
            self.assertEqual(
                self.sample(contract, self.user, **params).status_code, 400, params
            )
        self.tenant.account_type = Tenant.AccountType.PERSONAL
        self.tenant.save()
        big = self.validate(
            contract, self.user, content=b"a" * (5 * 1024 * 1024 + 1), name="x.csv"
        )
        self.assertEqual(big.status_code, 400)

    def test_formulas_are_not_written_as_formulas(self):
        contract = self.make_contract(records=())
        self.add_record(
            contract, "R", [("a", "string", {"allowed_values": ["=1+1"]}, {})]
        )
        content = self.sample(contract, self.user, rows=1).content
        self.assertIn(b"'=1+1", content)

    def test_a_pattern_that_cannot_be_followed_warns(self):
        contract = self.make_contract(records=())
        self.add_record(contract, "R", [("a", "string", {"pattern": r"(?=\d)x"}, {})])
        response = self.sample(contract, self.user, rows=2)
        warnings = json.loads(response["X-Sample-Warnings"])
        self.assertIn("'a'", warnings[0])

    def test_a_record_without_fields_is_rejected(self):
        contract = self.make_contract(records=())
        self.add_record(contract, "Empty", [])
        self.assertEqual(self.sample(contract, self.user).status_code, 400)


class RoutingTests(FileTestCase):
    """Through the real URLs and middleware, as the browser calls them."""

    def test_download_and_upload(self):
        self.client.force_login(self.make_user("owner", "owner"))
        contract = self.make_contract()
        headers = {"HTTP_X_TENANT_SLUG": self.tenant.slug}
        base = f"/api/contracts/{contract.id}"

        sample = self.client.get(f"{base}/sample/?rows=3&seed=1", **headers)
        self.assertEqual(sample.status_code, 200)
        self.assertIn("attachment", sample["Content-Disposition"])

        name = sample["Content-Disposition"].split('"')[1]
        report = self.client.post(
            f"{base}/validate-file/",
            {"file": SimpleUploadedFile(name, sample.content)},
            **headers,
        )
        self.assertEqual(report.status_code, 200)
        self.assertTrue(report.json()["valid"], report.json())
        self.assertEqual(report.json()["rows_checked"], 3)

    def test_signed_out_requests_are_refused(self):
        contract = self.make_contract()
        response = self.client.get(f"/api/contracts/{contract.id}/sample/")
        self.assertIn(response.status_code, (401, 403))
