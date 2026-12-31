import random
from dataclasses import dataclass, field
from datetime import date
from typing import Callable, Iterable, List, Optional

from faker import Faker

from contracts.services.file_generation.providers.base import GenerationProvider
from contracts.services.file_generation.providers.delimited import DelimitedProvider
from contracts.services.file_generation.providers.json_file import JsonProvider
from contracts.services.file_generation.providers.xlsx import XlsxProvider
from contracts.services.file_generation.values import (
    invalid_value,
    valid_value,
    wants_ai,
)
from contracts.services.file_layout import (
    CONTENT_TYPES,
    FileLayout,
    LayoutError,
)
from contracts.services.field_rules import check_value
from contracts.services.filenames import build_filename


@dataclass
class GeneratedFile:
    filename: str
    content_type: str
    content: bytes
    warnings: List[str] = field(default_factory=list)


class FileGenerationService:
    def __init__(self, providers: Optional[Iterable[GenerationProvider]] = None):
        self._providers = {}

        for provider in providers or [
            DelimitedProvider(),
            XlsxProvider(),
            JsonProvider(),
        ]:
            for format_name in provider.formats:
                self._providers[format_name] = provider

    def generate(
        self,
        layout: FileLayout,
        row_count: int = 10,
        include_invalid_row: bool = False,
        seed: Optional[int] = None,
        locale: str = "en_GB",
        ai_source: Optional[Callable] = None,
    ) -> GeneratedFile:
        provider = self._providers.get(layout.format)

        if not provider:
            raise LayoutError(f"Unsupported generation format '{layout.format}'.")

        rng = random.Random(seed)
        fake = Faker(locale)

        if seed is not None:
            fake.seed_instance(seed)

        warnings: dict[str, None] = {}

        if layout.format == "json" and layout.layouts[0].root_type == "object":
            if row_count > 1:
                warnings["The root is a single object, so one item was generated."] = None

            row_count, single_object = 1, True
        else:
            single_object = False

        rows = []

        for record in layout.layouts:
            record_rows = []
            suggested = {}
            ai_columns = [c for c in record.active_columns if wants_ai(c)]

            if ai_source and ai_columns:
                suggested = ai_source(ai_columns, row_count)

            for index in range(row_count):
                values = []

                for column in record.active_columns:
                    value, warning = valid_value(column, rng, fake, provider.source)
                    pool = suggested.get(column.name)

                    if pool:
                        offered = pool[index % len(pool)]

                        if check_value(column, offered, provider.source) is None:
                            value, warning = offered, None
                        else:
                            warnings[
                                f"Some AI values for '{column.name}' broke its "
                                "rules and were replaced."
                            ] = None
                    elif column.sample_config.get("provider") == "ai":
                        warnings[
                            f"'{column.name}' is set to use AI. Pick an AI "
                            "provider to fill it."
                        ] = None
                    values.append(value)

                    if warning:
                        warnings[warning] = None

                record_rows.append(values)

            rows.append(record_rows)

        if include_invalid_row:
            self._break_a_row(layout, rows, provider.source, single_object, warnings)

        return GeneratedFile(
            filename=build_filename(layout, date.today()),
            content_type=CONTENT_TYPES[layout.format],
            content=provider.write(layout, rows),
            warnings=list(warnings),
        )

    def _break_a_row(self, layout, rows, source, single_object, warnings) -> None:
        """Adds one row (or, for a single object, edits it) that must fail."""
        for index, record in enumerate(layout.layouts):
            for position, column in enumerate(record.active_columns):
                found, value = invalid_value(column, source)

                if not found:
                    continue

                row = list(rows[index][-1])
                row[position] = value

                if single_object:
                    rows[index][-1] = row
                else:
                    rows[index].append(row)

                return

        warnings["No field has a rule that can be broken, so no bad row was added."] = None
