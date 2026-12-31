from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIRequestFactory, force_authenticate

from accounts.models import Tenant, TenantMembership, User
from contracts.models import Contract, ContractField, ContractRecord
from contracts.views import ContractFieldDiscussionView, ContractViewSet


class ContractFieldDiscussionTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="designer",
            email="designer@example.com",
            password="password",
        )
        self.tenant = Tenant.objects.create(name="Workspace", slug="workspace")
        TenantMembership.objects.create(
            tenant=self.tenant,
            user=self.user,
            role=TenantMembership.Role.EDITOR,
        )
        self.contract = Contract.objects.create(
            tenant=self.tenant,
            created_by=self.user,
            title="Claims",
            slug="claims",
            domain="general",
            direction=Contract.Direction.INGEST,
            version="1.0.0",
            format=Contract.Format.CSV,
            encoding="utf-8",
            delivery_method=Contract.DeliveryMethod.MANUAL_UPLOAD,
        )
        record = ContractRecord.objects.create(
            contract=self.contract,
            name="MainRecord",
        )
        self.field = ContractField.objects.create(record=record, name="claim_id")
        self.factory = APIRequestFactory()

    def request(self, method, field_id, data=None):
        path = reverse(
            "contract-field-discussion",
            kwargs={"field_id": field_id},
        )
        request = getattr(self.factory, method)(path, data=data, format="json")
        request.tenant = self.tenant
        force_authenticate(request, user=self.user)
        return ContractFieldDiscussionView.as_view()(
            request,
            field_id=field_id,
        )

    def test_comments_can_be_posted_and_read_by_workspace_members(self):
        response = self.request(
            "post",
            self.field.id,
            {"body": "Should this field preserve leading zeroes?"},
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["author_name"], self.user.name)

        response = self.request("get", self.field.id)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(
            response.data[0]["body"],
            "Should this field preserve leading zeroes?",
        )

    def test_field_discussion_cannot_cross_workspace_boundaries(self):
        other_tenant = Tenant.objects.create(name="Other", slug="other")
        other_contract = Contract.objects.create(
            tenant=other_tenant,
            title="Other",
            slug="other",
            domain="general",
            direction=Contract.Direction.INGEST,
            version="1.0.0",
            format=Contract.Format.CSV,
            encoding="utf-8",
            delivery_method=Contract.DeliveryMethod.MANUAL_UPLOAD,
        )
        other_record = ContractRecord.objects.create(
            contract=other_contract,
            name="OtherRecord",
        )
        other_field = ContractField.objects.create(
            record=other_record,
            name="other_field",
        )

        response = self.request("get", other_field.id)

        self.assertEqual(response.status_code, 404)

    def test_new_draft_version_preserves_published_version_until_published(self):
        self.contract.status = Contract.Status.ACTIVE
        self.contract.save(update_fields=["status", "updated_at"])
        request = self.factory.post(
            f"/api/contracts/{self.contract.id}/new-version/",
            {"version": "1.0.1"},
            format="json",
        )
        request.tenant = self.tenant
        force_authenticate(request, user=self.user)
        response = ContractViewSet.as_view({"post": "new_version"})(
            request,
            pk=str(self.contract.id),
        )

        self.assertEqual(response.status_code, 201)
        draft = Contract.objects.get(pk=response.data["id"])
        self.contract.refresh_from_db()
        self.assertEqual(draft.status, Contract.Status.DRAFT)
        self.assertEqual(draft.version_family, self.contract.version_family)
        self.assertEqual(self.contract.status, Contract.Status.ACTIVE)

        publish_request = self.factory.post(
            f"/api/contracts/{draft.id}/publish/",
            {},
            format="json",
        )
        publish_request.tenant = self.tenant
        force_authenticate(publish_request, user=self.user)
        publish_response = ContractViewSet.as_view({"post": "publish"})(
            publish_request,
            pk=str(draft.id),
        )

        self.assertEqual(publish_response.status_code, 200)
        self.contract.refresh_from_db()
        draft.refresh_from_db()
        self.assertEqual(self.contract.status, Contract.Status.DEPRECATED)
        self.assertEqual(draft.status, Contract.Status.ACTIVE)


class ContractPermissionTests(TestCase):
    def setUp(self):
        self.factory = APIRequestFactory()

    def make_contract(self, account_type, role):
        self.user = User.objects.create_user(
            username="member", email="member@example.com", password="password"
        )
        self.tenant = Tenant.objects.create(
            name="Workspace", slug="workspace", account_type=account_type
        )
        TenantMembership.objects.create(tenant=self.tenant, user=self.user, role=role)
        return Contract.objects.create(
            tenant=self.tenant,
            title="Claims",
            slug="claims",
            domain="general",
            direction=Contract.Direction.INGEST,
            version="1.0.0",
            format=Contract.Format.CSV,
            encoding="utf-8",
            delivery_method=Contract.DeliveryMethod.MANUAL_UPLOAD,
        )

    def call(self, method, action, contract):
        request = getattr(self.factory, method)("/")
        request.tenant = self.tenant
        force_authenticate(request, user=self.user)
        view = ContractViewSet.as_view({method: action})
        return view(request, pk=contract.pk)

    def test_built_in_roles_can_compare_versions(self):
        contract = self.make_contract(
            Tenant.AccountType.ENTERPRISE, TenantMembership.Role.VIEWER
        )

        self.assertEqual(self.call("get", "diff", contract).status_code, 200)

    def test_comparing_versions_needs_the_plan_feature(self):
        contract = self.make_contract(
            Tenant.AccountType.PERSONAL, TenantMembership.Role.OWNER
        )

        self.assertEqual(self.call("get", "diff", contract).status_code, 403)

    def test_archiving_records_who_did_it(self):
        contract = self.make_contract(
            Tenant.AccountType.ENTERPRISE, TenantMembership.Role.ADMIN
        )

        self.assertEqual(self.call("delete", "destroy", contract).status_code, 204)
        contract.refresh_from_db()
        self.assertTrue(contract.is_defunct)
        self.assertEqual(contract.updated_by, self.user)

    def test_a_stale_save_is_refused(self):
        contract = self.make_contract(
            Tenant.AccountType.ENTERPRISE, TenantMembership.Role.EDITOR
        )

        def save(title, revision):
            request = self.factory.patch(
                "/", {"title": title, "revision": revision}, format="json"
            )
            request.tenant = self.tenant
            force_authenticate(request, user=self.user)
            view = ContractViewSet.as_view({"patch": "partial_update"})
            return view(request, pk=contract.pk)

        first = save("Mine", 0)
        second = save("Theirs", 0)

        self.assertEqual(first.status_code, 200)
        self.assertEqual(first.data["revision"], 1)
        self.assertEqual(second.status_code, 409)
        contract.refresh_from_db()
        self.assertEqual(contract.title, "Mine")
