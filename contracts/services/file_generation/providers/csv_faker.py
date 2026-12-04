import csv
import io
import random
from datetime import date, timedelta
from decimal import Decimal
from typing import Any, List
from faker import Faker

from contracts.services.file_generation.providers.base import GenerationProvider
from contracts.services.file_generation.types import (
    FieldSpec,
    GeneratedFile,
    GenerationRequest,
)


class CsvFakerProvider(GenerationProvider):
    format_name = "csv"

    def supports(self, format_name: str) -> bool:
        return format_name.lower() in {"csv"}

    def generate(self, request: GenerationRequest) -> GeneratedFile:
        rng = random.Random(request.seed)
        fake = Faker(request.locale)

        if request.seed is not None:
            fake.seed_instance(request.seed)

        opts = request.format_options or {}
        delimiter = opts.get("delimiter", ",")
        encoding = opts.get("encoding", "utf-8")
        include_header = opts.get("has_header", True)
        filename = opts.get("filename", "sample.csv")

        headers = [self._resolve_header(f) for f in request.fields]
        rows: List[List[Any]] = []

        for row_idx in range(request.row_count):
            rows.append(
                [
                    self._generate_value(f, rng, fake, row_idx, force_invalid=False)
                    for f in request.fields
                ]
            )

        if request.include_invalid_row and request.fields:
            bad_row = [
                self._generate_value(
                    f, rng, fake, request.row_count, force_invalid=False
                )
                for f in request.fields
            ]
            target_idx = self._pick_invalid_target_index(request.fields)
            bad_row[target_idx] = self._generate_value(
                request.fields[target_idx],
                rng,
                fake,
                request.row_count,
                force_invalid=True,
            )
            rows.append(bad_row)

        buffer = io.StringIO()
        writer = csv.writer(buffer, delimiter=delimiter, quoting=csv.QUOTE_MINIMAL)

        if include_header:
            writer.writerow(headers)

        writer.writerows(rows)

        return GeneratedFile(
            format_name=self.format_name,
            filename=filename,
            content_type="text/csv; charset=utf-8",
            content=buffer.getvalue().encode(encoding),
            row_count=len(rows),
        )

    def _resolve_header(self, field: FieldSpec) -> str:
        csv_binding = (field.format_bindings or {}).get("csv") or {}

        return csv_binding.get("column") or csv_binding.get("header") or field.name

    def _pick_invalid_target_index(self, fields: List[FieldSpec]) -> int:
        for idx, f in enumerate(fields):
            if f.required or f.validation_rules:
                return idx

        return 0

    def _generate_value(
        self,
        field: FieldSpec,
        rng: random.Random,
        fake: Faker,
        row_idx: int,
        force_invalid: bool,
    ) -> Any:
        rules = field.validation_rules or {}
        cfg = field.sample_config or {}
        ftype = (field.field_type or "string").lower()

        if force_invalid:
            if field.required:
                return ""

            if rules.get("allowed_values"):
                return "__INVALID_VALUE__"

            if ftype in {"integer", "decimal"}:
                return "NOT_A_NUMBER"

            if ftype == "date":
                return "99/99/9999"

            return ""

        if "fixed_value" in cfg:
            return cfg["fixed_value"]

        allowed_values = rules.get("allowed_values")

        if allowed_values:
            return rng.choice(allowed_values)

        if cfg.get("template"):
            return fake.bothify(cfg["template"])

        provider_name = cfg.get("provider")

        if provider_name and hasattr(fake, provider_name):
            val = getattr(fake, provider_name)()

            if isinstance(val, str) and rules.get("max_length"):
                val = val[: int(rules["max_length"])]

            return val

        if ftype == "integer":
            lo = int(rules.get("min", 1))
            hi = int(rules.get("max", 1000))

            return rng.randint(lo, hi)

        if ftype == "decimal":
            lo = Decimal(str(rules.get("min", "10.00")))
            hi = Decimal(str(rules.get("max", "1000.00")))
            raw = Decimal(str(rng.uniform(float(lo), float(hi)))).quantize(
                Decimal("0.01")
            )

            return max(lo, min(hi, raw))

        if ftype == "date":
            fmt = rules.get("format", "%Y-%m-%d")
            d = date.today() - timedelta(days=rng.randint(0, 365))

            return d.strftime(fmt)

        if ftype == "boolean":
            return rng.choice([True, False])

        return fake.word()
