import io
import json

from django.core.files.uploadedfile import SimpleUploadedFile
from openpyxl import Workbook
from rest_framework.test import force_authenticate

from contracts.models import Contract
from contracts.serializers import ContractDetailSerializer
from contracts.services.file_layout import build_file_layout
from contracts.services.file_validation.service import validate_file
from contracts.views import ContractViewSet

from .test_sample_and_validation import FileTestCase


class ImportTests(FileTestCase):
    def setUp(self):
        super().setUp()
        self.user = self.make_user("editor")

    def preview(self, name, content, user=None, **data):
        if content is not None:
            data["file"] = SimpleUploadedFile(name, content)

        request = self.factory.post(
            "/api/contracts/import-preview/", data, format="multipart"
        )
        request.tenant = self.tenant
        force_authenticate(request, user=user or self.user)
        view = ContractViewSet.as_view({"post": "import_preview"})

        return view(request)

    def fields(self, response, record=0):
        self.assertEqual(response.status_code, 200, response.data)

        return {f["name"]: f for f in response.data["records"][record]["fields"]}

    def round_trip(self, name, content, **data):
        """The file a contract was made from must pass that contract's test."""
        response = self.preview(name, content, **data)
        self.assertEqual(response.status_code, 200, response.data)
        found = response.data
        serializer = ContractDetailSerializer(
            data={
                "title": "Imported",
                "domain": "general",
                "direction": "ingest",
                "version": "1.0.0",
                "delivery_method": "manual_upload",
                "format": found["format"],
                "encoding": found["encoding"],
                "format_config": found["format_config"],
                "records": found["records"],
            },
            context={"tenant": self.tenant},
        )
        serializer.is_valid(raise_exception=True)
        contract = serializer.save(tenant=self.tenant)
        report = validate_file(
            build_file_layout(Contract.objects.get(pk=contract.pk)),
            name,
            io.BytesIO(content),
        )
        self.assertTrue(report["valid"], report["findings"])

        return found

    def test_csv_types_and_required(self):
        statuses = ["new", "done"]
        rows = ["id;ref;amount;paid;day;at;note;Amt.;status"]
        rows += [
            f"{n};00{n};{n}.50;yes;25/12/2026;2026-01-01T10:00:00Z;"
            f"{'x' if n % 2 else ''};{n};{statuses[n % 2]}"
            for n in range(1, 25)
        ]
        content = "\r\n".join(rows).encode()

        found = self.round_trip("claims.csv", content)
        fields = {f["name"]: f for f in found["records"][0]["fields"]}

        self.assertEqual(found["format_config"], {"line_ending": "crlf"})
        self.assertEqual(found["records"][0]["format_settings"]["delimiter"], ";")
        self.assertEqual(
            {name: f["field_type"] for name, f in fields.items()},
            {
                "id": "integer",
                "ref": "string",
                "amount": "decimal",
                "paid": "boolean",
                "day": "date",
                "at": "datetime",
                "note": "string",
                "Amt.": "integer",
                "status": "enum",
            },
        )
        self.assertEqual(fields["day"]["validation_rules"], {"format": "DD/MM/YYYY"})
        self.assertEqual(
            fields["status"]["validation_rules"], {"allowed_values": ["done", "new"]}
        )
        self.assertTrue(fields["id"]["required"])
        self.assertFalse(fields["note"]["required"])
        self.assertTrue(fields["note"]["nullable"])
        self.assertTrue(all(f["sample_config"] == {} for f in fields.values()))

    def test_text_encoding_and_tabs(self):
        content = "name\tcity\nRené\tMálaga\n".encode("cp1252")

        found = self.round_trip("people.txt", content)

        self.assertEqual(found["encoding"], "cp1252")
        self.assertEqual(found["records"][0]["format_settings"]["delimiter"], "\t")

    def test_byte_order_mark_is_kept(self):
        found = self.round_trip("a.csv", "a,b\n1,2\n".encode("utf-8-sig"))

        self.assertEqual(found["encoding"], "utf-8-sig")

    def test_without_a_header(self):
        found = self.round_trip("a.csv", b"1,x\n2,y\n", has_header="false")

        self.assertEqual(found["rows_read"], 2)
        self.assertEqual(
            [f["name"] for f in found["records"][0]["fields"]],
            ["column_1", "column_2"],
        )

    def test_empty_and_repeated_headers_are_named(self):
        response = self.preview("a.csv", b"a,,a\n1,2,3\n")

        self.assertEqual(list(self.fields(response)), ["a", "column_2", "a_2"])
        self.assertEqual(len(response.data["warnings"]), 2)

    def test_day_or_month_first_is_flagged(self):
        response = self.preview("a.csv", b"day\n01/02/2026\n")

        self.assertEqual(
            self.fields(response)["day"]["validation_rules"], {"format": "DD/MM/YYYY"}
        )
        self.assertIn("day/month/year", response.data["warnings"][0])

    def test_workbook_with_a_record_per_sheet(self):
        workbook = Workbook()
        first = workbook.active
        first.title = "Claims"
        first.append(["id", "amount", "paid", "note"])
        first.append([1, 2.5, True, "a"])
        first.append([2, 3, False, None])
        second = workbook.create_sheet("Payers")
        second.append(["code"])
        second.append(["007"])
        workbook.create_sheet("Empty")
        buffer = io.BytesIO()
        workbook.save(buffer)

        found = self.round_trip("book.xlsx", buffer.getvalue())

        self.assertEqual([r["name"] for r in found["records"]], ["Claims", "Payers"])
        self.assertEqual(
            [f["field_type"] for f in found["records"][0]["fields"]],
            ["integer", "decimal", "boolean", "string"],
        )
        self.assertEqual(found["records"][1]["fields"][0]["field_type"], "string")
        self.assertIn("Empty", found["warnings"][0])

    def test_nested_json(self):
        items = [
            {"id": 1, "who": {"name": "A", "tags": ["x"]}, "code": "5", "lines": [{}]},
            {"id": 2, "who": None, "code": "6", "extra": True, "a.b": 1},
        ]

        found = self.round_trip("a.json", json.dumps(items).encode())
        record = found["records"][0]
        fields = {f["name"]: f for f in record["fields"]}

        self.assertEqual(
            list(fields), ["id", "who.name", "who.tags", "code", "extra"]
        )
        self.assertEqual(
            record["format_settings"],
            {"root_type": "array", "array_paths": ["who.tags"]},
        )
        self.assertEqual(fields["code"]["field_type"], "string")
        self.assertTrue(fields["id"]["required"])
        self.assertFalse(fields["extra"]["required"])
        self.assertEqual(len(found["warnings"]), 2)

    def test_single_json_object(self):
        found = self.round_trip("a.json", b'{"total": 1.5, "on": "2026-03-04"}')

        self.assertEqual(found["records"][0]["format_settings"], {"root_type": "object"})

    def test_bad_files(self):
        cases = {
            "a.pdf": b"%PDF",
            "empty.csv": b"",
            "binary.csv": b"a\x00b",
            "quote.csv": b'a,b\n"1,2\n',
            "a.json": b"{",
            "list.json": b"[1, 2]",
            "nan.json": b'{"a": NaN}',
            "deep.json": b"[" * 100_000,
            "a.xlsx": b"not a zip",
        }

        for name, content in cases.items():
            with self.subTest(name=name):
                response = self.preview(name, content)
                self.assertEqual(response.status_code, 400)
                self.assertTrue(response.data["detail"])

    def test_missing_and_oversized_files(self):
        self.assertEqual(self.preview("a.csv", None).status_code, 400)

        big = b"a\n" + b"1\n" * (3 * 1024 * 1024)
        self.assertEqual(self.preview("big.csv", big).status_code, 400)

    def test_viewers_cannot_import(self):
        viewer = self.make_user("viewer", "viewer")

        self.assertEqual(self.preview("a.csv", b"a\n1\n", viewer).status_code, 403)
        self.assertEqual(Contract.objects.count(), 0)
