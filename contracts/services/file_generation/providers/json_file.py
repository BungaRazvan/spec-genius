import json
from decimal import Decimal

from contracts.services.file_generation.providers.base import GenerationProvider, Rows
from contracts.services.file_layout import FileLayout, Layout, LayoutError


def _item(record: Layout, values) -> dict:
    item: dict = {}

    for column, value in zip(record.active_columns, values):
        *parents, leaf = column.path.split(".")
        cursor = item

        for part in parents:
            cursor = cursor.setdefault(part, {})

        cursor[leaf] = [value] if column.path in record.array_paths else value

    return item


class JsonProvider(GenerationProvider):
    formats = ("json",)
    source = "json"

    def write(self, layout: FileLayout, rows: Rows) -> bytes:
        record = layout.layouts[0]
        items = [_item(record, values) for values in rows[0]]
        document = items if record.root_type == "array" else items[0]
        text = json.dumps(
            document,
            indent=2,
            ensure_ascii=False,
            default=lambda value: float(value) if isinstance(value, Decimal) else str(value),
        )

        try:
            return text.replace("\n", layout.line_ending).encode(layout.encoding)
        except UnicodeEncodeError as exc:
            raise LayoutError(
                f"Some values cannot be written as {layout.encoding}."
            ) from exc
