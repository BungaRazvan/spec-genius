"""Reads JSON one item at a time, so a large list never sits in memory."""

import codecs

import ijson
from ijson.common import ObjectBuilder

from contracts.services.field_rules import check_value
from contracts.services.file_layout import FileLayout, Layout
from contracts.services.file_validation.delimited import text_encoding
from contracts.services.file_validation.report import Report, UnreadableFile

_MISSING = object()
MAX_DEPTH = 100
MAX_EVENTS_PER_ITEM = 200_000
# Bytes the parser may consume without producing anything (one huge string).
MAX_TOKEN_BYTES = 4 * 1024 * 1024
MAX_OBJECT_ROOT_BYTES = 50 * 1024 * 1024


class _Utf8Stream:
    """Re-encodes the file as UTF-8 for the parser and watches how far it reads."""

    def __init__(self, stream, encoding: str):
        self.stream = stream
        self.decoder = codecs.getincrementaldecoder(text_encoding(encoding))()
        self.since_event = 0
        self.total = 0

    def read(self, size: int = 65536) -> bytes:
        if size == 0:
            return b""

        while True:
            chunk = self.stream.read(size)
            text = self.decoder.decode(chunk, final=not chunk)

            if text or not chunk:
                break

        data = text.encode("utf-8")
        self.since_event += len(data)
        self.total += len(data)

        if self.since_event > MAX_TOKEN_BYTES:
            raise UnreadableFile("A value in the JSON is too large.")

        return data


def _lookup(item: dict, path: str):
    cursor = item

    for part in path.split("."):
        if not isinstance(cursor, dict) or part not in cursor:
            return _MISSING

        cursor = cursor[part]

    return cursor


def _extra_paths(item: dict, known: set, prefix: str = ""):
    for key, value in item.items():
        path = f"{prefix}{key}"

        if path in known:
            continue

        if isinstance(value, dict) and any(k.startswith(f"{path}.") for k in known):
            yield from _extra_paths(value, known, f"{path}.")
        else:
            yield path


def _check_item(record: Layout, item, number: int, report: Report) -> None:
    if not isinstance(item, dict):
        report.error("Each item must be a JSON object.", row=number)
        return

    for column in record.columns:
        value = _lookup(item, column.path)

        if value is _MISSING:
            if column.required and not column.deprecated:
                report.error(
                    f"'{column.path}' is missing.", row=number, column=column.path
                )
            continue

        if column.path in record.array_paths and value is not None:
            if not isinstance(value, list):
                report.error(
                    f"'{column.path}' must be a list.", row=number, column=column.path
                )
                continue

            values = value
        else:
            values = [value]

        for entry in values:
            problem = check_value(column, entry, "json")

            if problem:
                report.error(
                    f"'{column.path}' {problem}.", row=number, column=column.path
                )
                break

    if not record.allow_additional:
        known = {column.path for column in record.columns}

        for path in _extra_paths(item, known):
            report.error(f"Unexpected property '{path[:100]}'.", row=number)


def _items(source: _Utf8Stream, root_type: str):
    """Yields each list item, or the single root object."""
    builder, depth, events = None, 0, 0
    # How deep an item starts: inside the list, or at the root.
    item_depth = 1 if root_type == "array" else 0
    first = True

    for event, value in ijson.basic_parse(source):
        source.since_event = 0

        if first:
            expected = "start_array" if root_type == "array" else "start_map"

            if event != expected:
                kind = "list" if root_type == "array" else "object"
                raise UnreadableFile(f"The top level must be a JSON {kind}.")

            first = False

            if root_type == "array":
                depth = 1
                continue

        opens = event in ("start_map", "start_array")
        closes = event in ("end_map", "end_array")

        if builder is None:
            if closes:  # the end of the root list
                depth -= 1
                continue

            builder, events = ObjectBuilder(), 0

        builder.event(event, value)
        events += 1
        depth += opens - closes

        if depth > MAX_DEPTH or events > MAX_EVENTS_PER_ITEM:
            raise UnreadableFile("An item in the JSON is too large or deeply nested.")

        if root_type == "object" and source.total > MAX_OBJECT_ROOT_BYTES:
            raise UnreadableFile("A single JSON object can be at most 50 MB.")

        if depth == item_depth and not opens and event != "map_key":
            yield builder.value
            builder = None


def validate_json(stream, layout: FileLayout, report: Report) -> None:
    record = layout.layouts[0]
    number = 0

    try:
        source = _Utf8Stream(stream, layout.encoding)

        for number, item in enumerate(_items(source, record.root_type), start=1):
            report.count_row()
            _check_item(record, item, number, report)
    except UnicodeError as exc:
        raise UnreadableFile(f"The file is not valid {layout.encoding} text.") from exc
    except ijson.JSONError as exc:
        where = f" after item {number}" if number else ""
        raise UnreadableFile(f"Invalid JSON{where}.") from exc

    if not number:
        report.error("The file has no items.")
