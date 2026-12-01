import uuid

from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIRequestFactory, force_authenticate

from accounts.models import Tenant, TenantMembership, User
from contracts.models import Contract, ContractField, ContractRecord
from contracts.serializers import ContractDetailSerializer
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

    def test_new_sheet_and_field_keep_client_ids_on_save(self):
        sheet_id = uuid.uuid4()
        field_id = uuid.uuid4()
        serializer = ContractDetailSerializer(
            self.contract,
            data={
                "records": [
                    {
                        "id": str(sheet_id),
                        "name": "Claims",
                        "description": "",
                        "order": 0,
                        "format_settings": {},
                        "rules": [],
                        "fields": [
                            {
                                "id": str(field_id),
                                "order": 0,
                                "name": "claim_number",
                                "target_name": "",
                                "field_type": "string",
                                "required": False,
                                "nullable": True,
                                "sensitivity": "none",
                                "business_note": "",
                                "technical_note": "",
                                "validation_rules": {},
                                "sample_config": {},
                                "is_deprecated": False,
                            }
                        ],
                    }
                ]
            },
            partial=True,
            context={"tenant": self.tenant},
        )
        serializer.is_valid(raise_exception=True)
        contract = serializer.save()

        self.assertEqual(contract.records.get().id, sheet_id)
        self.assertEqual(contract.records.get().fields.get().id, field_id)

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
