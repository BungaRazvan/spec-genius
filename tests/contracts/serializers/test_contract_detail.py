import uuid

from django.test import TestCase

from accounts.models import Tenant, User
from contracts.models import Contract
from contracts.serializers import ContractDetailSerializer


class ContractDetailSerializerTests(TestCase):
    def setUp(self):
        user = User.objects.create_user(
            username="designer",
            email="designer@example.com",
            password="password",
        )
        self.tenant = Tenant.objects.create(name="Workspace", slug="workspace")
        self.contract = Contract.objects.create(
            tenant=self.tenant,
            created_by=user,
            title="Claims",
            slug="claims",
            domain="general",
            direction=Contract.Direction.INGEST,
            version="1.0.0",
            format=Contract.Format.CSV,
            encoding="utf-8",
            delivery_method=Contract.DeliveryMethod.MANUAL_UPLOAD,
        )

    def test_new_record_and_field_keep_client_ids_on_save(self):
        record_id = uuid.uuid4()
        field_id = uuid.uuid4()
        serializer = ContractDetailSerializer(
            self.contract,
            data={
                "records": [
                    {
                        "id": str(record_id),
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

        self.assertEqual(contract.records.get().id, record_id)
        self.assertEqual(contract.records.get().fields.get().id, field_id)
