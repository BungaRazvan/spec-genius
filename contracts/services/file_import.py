"""Works out a contract's records and fields from a sample data file.

Nothing is stored. No example values are copied into the result, because the
file may hold personal data and contracts are shared with clients. The one
exception is the list of allowed values of an enum.
"""

import csv
import io
import json
import re
import zipfile
from datetime import date, datetime
from decimal import Decimal
from typing import Any, BinaryIO, Optional

from openpyxl import load_workbook

from contracts.services.field_rules import MAX_VALUE_LENGTH, parses_as_date
from contracts.services.file_generation.guess import words
from contracts.services.file_generation.providers.delimited import csv_options
from contracts.services.file_layout import MAX_COLUMNS, Layout
from contracts.services.file_validation.delimited import MAX_LINE_LENGTH
from contracts.services.file_validation.report import UnreadableFile
from contracts.services.file_validation.xlsx import check_size

FORMATS = {"csv": "csv", "txt": "txt", "xlsx": "excel", "json": "json"}
DELIMITERS = (",", ";", "\t", "|")
# Rows looked at to find the delimiter.
SNIFF_ROWS = 50
MAX_ROWS = 10_000
MAX_SHEETS = 50
MAX_NAME_LENGTH = 255
MAX_JSON_DEPTH = 20
MAX_WARNINGS = 30

ENUM_MIN_VALUES = 20
ENUM_MAX_DISTINCT = 10
ENUM_MAX_RATIO = 0.2
ENUM_MAX_LENGTH = 50

BOOLEAN_WORDS = {"true", "false", "yes", "no"}
# Leading zeros mean a reference, not a number.
INTEGER = re.compile(r"-?(0|[1-9]\d*)")
DECIMAL = re.compile(r"-?(0|[1-9]\d*)(\.\d+)?")

DATE_FORMATS = ("YYYY-MM-DD", "DD/MM/YYYY", "MM/DD/YYYY", "DD-MM-YYYY", "DD.MM.YYYY")
# None is ISO 8601.
DATETIME_FORMATS = (
    None,
    "DD/MM/YYYY HH:mm",
    "MM/DD/YYYY HH:mm",
    "DD/MM/YYYY HH:mm:ss",
    "MM/DD/YYYY HH:mm:ss",
)
# Eight digits are only read as a date when the name says so.
DATE_WORDS = {"date", "dob", "day"}


class ImportFileError(ValueError):
    """The file cannot be turned into a contract."""


class _Warnings(list):
    def add(self, message: str) -> None:
        if message not in self and len(self) < MAX_WARNINGS:
            self.append(message)


def _cut_off(where: str, warnings: _Warnings) -> None:
    warnings.add(
        f"Only the first {MAX_ROWS:,} rows of {where} were read. "
        "Check the types and required flags."
    )


def _decode(data: bytes) -> tuple[str, str]:
    """(text, encoding)"""
    if data.startswith((b"\xff\xfe", b"\xfe\xff")):
        candidates = ("utf-16",)
    elif data.startswith(b"\xef\xbb\xbf"):
        candidates = ("utf-8-sig",)
    else:
        candidates = ("utf-8", "cp1252", "latin-1")

    for encoding in candidates:
        try:
            text = data.decode(encoding)
        except UnicodeError:
            continue

        if "\x00" in text:
            break

        return text, encoding

    raise ImportFileError("This does not look like a text file.")


def _line_ending(text: str) -> str:
    if "\r\n" in text:
        return "crlf"

    return "cr" if "\r" in text and "\n" not in text else "lf"


def _type_of_text(values: list[str], name: str) -> tuple[str, dict, bool]:
    """(field type, rules, whether day and month could be swapped)"""
    if all(value.lower() in BOOLEAN_WORDS for value in values):
        return "boolean", {}, False

    compact = ("YYYYMMDD",) if DATE_WORDS & set(words(name)) else ()

    for kind, formats in (
        ("date", compact + DATE_FORMATS),
        ("datetime", DATETIME_FORMATS),
    ):
        fitting = [
            declared
            for declared in formats
            if all(parses_as_date(value, declared) for value in values)
        ]

        if fitting:
            declared = fitting[0]
            ambiguous = bool(
                declared
                and declared.startswith("DD/MM")
                and declared.replace("DD/MM", "MM/DD") in fitting
            )

            return kind, {"format": declared} if declared else {}, ambiguous

    if all(INTEGER.fullmatch(value) for value in values):
        return "integer", {}, False

    if all(DECIMAL.fullmatch(value) for value in values):
        return "decimal", {}, False

    return "string", {}, False


def _enum(values: list[str]) -> Optional[list[str]]:
    distinct = list(dict.fromkeys(values))

    if (
        len(values) >= ENUM_MIN_VALUES
        and len(distinct) <= ENUM_MAX_DISTINCT
        and len(distinct) / len(values) <= ENUM_MAX_RATIO
        and all(0 < len(value) <= ENUM_MAX_LENGTH for value in distinct)
    ):
        return sorted(distinct)

    return None


def _infer(values: list, name: str, source: str, warnings: _Warnings) -> tuple:
    """(field type, validation rules) for a column's non-empty values."""
    if not values:
        return "string", {}

    if any(len(str(value)) > MAX_VALUE_LENGTH for value in values):
        warnings.add(
            f"'{name}' has values over {MAX_VALUE_LENGTH} characters, "
            "which fail file tests."
        )

    if all(isinstance(value, bool) for value in values):
        return "boolean", {}

    if all(
        isinstance(value, (int, float, Decimal)) and not isinstance(value, bool)
        for value in values
    ):
        whole = all(value == int(value) for value in values)
        # 1.0 in JSON stays a decimal; Excel has only one kind of number.
        if source == "json":
            whole = all(isinstance(value, int) for value in values)

        return "integer" if whole else "decimal", {}

    if all(isinstance(value, (date, datetime)) for value in values):
        midnight = all(
            not isinstance(value, datetime) or value.time() == datetime.min.time()
            for value in values
        )

        return "date" if midnight else "datetime", {}

    if all(isinstance(value, str) for value in values):
        kind, rules, ambiguous = _type_of_text(values, name)

        # A JSON string is never a number or a boolean.
        if source == "json" and kind not in ("date", "datetime"):
            kind, rules = "string", {}

        if ambiguous:
            warnings.add(
                f"'{name}' was read as day/month/year. Check that it is not "
                "month/day/year."
            )

        if kind == "string":
            allowed = _enum(values)

            if allowed:
                return "enum", {"allowed_values": allowed}

        return kind, rules

    if source == "json":
        warnings.add(f"'{name}' mixes types, so some values will fail file tests.")

    return "string", {}


def _field(order: int, name: str, kind: str, rules: dict, required, nullable) -> dict:
    return {
        "order": order,
        "name": name,
        "target_name": "",
        "field_type": kind,
        "required": required,
        "nullable": nullable,
        "sensitivity": "none",
        "business_note": "",
        "technical_note": "",
        "validation_rules": rules,
        "sample_config": {},
        "is_deprecated": False,
    }


def _record(name: str, order: int, fields: list, settings: dict) -> dict:
    return {
        "name": name,
        "description": "",
        "order": order,
        "format_settings": settings,
        "rules": [],
        "fields": fields,
    }


def _column_names(header: list, warnings: _Warnings) -> list[str]:
    names, seen = [], set()

    for position, cell in enumerate(header, start=1):
        name = "" if cell is None else str(cell).strip()

        if not name:
            name = f"column_{position}"
            warnings.add(f"Column {position} has no header, so it was named '{name}'.")

        if len(name) > MAX_NAME_LENGTH:
            name = name[:MAX_NAME_LENGTH].strip()
            warnings.add(f"The header of column {position} was shortened.")

        base, number = name, 2

        while name in seen:
            name = f"{base[: MAX_NAME_LENGTH - 5]}_{number}"
            number += 1

        if name != base:
            warnings.add(f"Column '{base}' appears twice, so one became '{name}'.")

        seen.add(name)
        names.append(name)

    return names


def _table_fields(rows: list, has_header: bool, warnings: _Warnings) -> list[dict]:
    """Fields for the rows of a delimited file or a sheet."""
    header = rows[0] if has_header else []
    body = [
        row
        for row in rows[1 if has_header else 0 :]
        if any(value not in (None, "") for value in row)
    ]
    width = max(len(row) for row in [header, *body])

    if width > MAX_COLUMNS:
        raise ImportFileError(f"A record can have at most {MAX_COLUMNS} columns.")

    if has_header:
        if any(len(row) > len(header) for row in body):
            warnings.add("Some rows have more values than there are headers.")

        names = _column_names(
            list(header) + [None] * (width - len(header)), warnings
        )
    else:
        names = [f"column_{position}" for position in range(1, width + 1)]

    fields = []

    for index, name in enumerate(names):
        cells = [row[index] if index < len(row) else None for row in body]
        values = [value for value in cells if value not in (None, "")]
        complete = bool(body) and len(values) == len(body)
        kind, rules = _infer(values, name, "table", warnings)
        fields.append(_field(index, name, kind, rules, complete, not complete))

    return fields


def _csv_rows(text: str, delimiter: str, limit: int) -> list[list[str]]:
    layout = Layout(name="", columns=(), delimiter=delimiter)
    reader = csv.reader(
        io.StringIO(text, newline=""), strict=True, **csv_options(layout)
    )
    rows = []

    for row in reader:
        rows.append(row)

        if len(rows) >= limit:
            break

    return rows


def _delimiter(text: str) -> str:
    """The candidate that splits the most rows into the same number of columns."""
    best, best_score = ",", (0.0, 0)

    for delimiter in DELIMITERS:
        try:
            rows = [row for row in _csv_rows(text, delimiter, SNIFF_ROWS) if row]
        except csv.Error:
            continue

        if not rows or len(rows[0]) < 2:
            continue

        width = len(rows[0])
        score = (sum(len(row) == width for row in rows) / len(rows), width)

        if score > best_score:
            best, best_score = delimiter, score

    return best


def _read_delimited(data: bytes, has_header: bool, warnings: _Warnings):
    text, encoding = _decode(data)

    if any(len(line) > MAX_LINE_LENGTH for line in text.splitlines()):
        raise ImportFileError("A line in the file is too long.")

    delimiter = _delimiter(text)

    try:
        # One for the header and one to see whether there is more.
        rows = _csv_rows(text, delimiter, MAX_ROWS + has_header + 1)
    except csv.Error as exc:
        raise ImportFileError(f"The file could not be read: {exc}.") from exc

    if len(rows) > MAX_ROWS + has_header:
        rows.pop()
        _cut_off("the file", warnings)

    if not rows or not any(rows[0]):
        raise ImportFileError("The first line of the file is empty.")

    fields = _table_fields(rows, has_header, warnings)
    settings = {"delimiter": delimiter, "has_header": has_header}
    record = _record("MainRecord", 0, fields, settings)

    return (
        [record],
        encoding,
        {"line_ending": _line_ending(text)},
        max(len(rows) - has_header, 0),
    )


def _sheet_rows(sheet, has_header: bool, title: str, warnings: _Warnings) -> list:
    rows = []

    for number, row in enumerate(
        sheet.iter_rows(values_only=True, max_col=MAX_COLUMNS + 1), start=1
    ):
        if number > MAX_ROWS + has_header:
            _cut_off(f"sheet '{title}'", warnings)
            break

        values = list(row)

        while values and values[-1] in (None, ""):
            values.pop()

        rows.append(values)

    # Empty rows at the end are only formatting.
    while rows and not rows[-1]:
        rows.pop()

    if rows and not rows[0]:
        warnings.add(
            f"Sheet '{title}' starts with empty rows. File tests expect the data "
            "to start on the first row."
        )

        while not rows[0]:
            rows.pop(0)

    return rows


def _read_xlsx(stream: BinaryIO, has_header: bool, warnings: _Warnings):
    try:
        check_size(stream)
        workbook = load_workbook(stream, read_only=True, data_only=True)
    except UnreadableFile as exc:
        raise ImportFileError(str(exc)) from exc
    except Exception as exc:  # openpyxl raises many unrelated types on bad input
        raise ImportFileError("The file is not a readable .xlsx workbook.") from exc

    records, total = [], 0

    try:
        sheets = workbook.worksheets

        if len(sheets) > MAX_SHEETS:
            raise ImportFileError(f"A workbook can have at most {MAX_SHEETS} sheets.")

        for sheet in sheets:
            rows = _sheet_rows(sheet, has_header, sheet.title, warnings)

            if not rows:
                warnings.add(f"Sheet '{sheet.title}' is empty, so it was left out.")
                continue

            fields = _table_fields(rows, has_header, warnings)
            records.append(
                _record(
                    sheet.title, len(records), fields, {"has_header": has_header}
                )
            )
            total += len(rows) - has_header
    except ImportFileError:
        raise
    except Exception as exc:  # a damaged sheet only fails while being read
        raise ImportFileError("The file is not a readable .xlsx workbook.") from exc
    finally:
        workbook.close()

    if not records:
        raise ImportFileError("The workbook has no data.")

    return records, "utf-8", {}, total


def _walk(item: dict, prefix: str, depth: int, found: dict, warnings: _Warnings):
    """Adds each property of one item to `found`, keyed by its dotted path."""
    for key, value in item.items():
        path = f"{prefix}{key}"

        if not key or "." in key or key != key.strip() or len(path) > MAX_NAME_LENGTH:
            warnings.add(f"Property '{path[:100]}' was left out: unsupported name.")
            continue

        entry = found.setdefault(path, {"kinds": set(), "values": [], "count": 0})
        entry["count"] += 1

        if isinstance(value, dict):
            entry["kinds"].add("object")

            if depth >= MAX_JSON_DEPTH:
                raise ImportFileError("The JSON is nested too deeply.")

            _walk(value, f"{path}.", depth + 1, found, warnings)
        elif isinstance(value, list):
            entry["kinds"].add("list")
            entry["values"].extend(value)
        elif value is None:
            entry["kinds"].add("null")
            entry["values"].append(value)
        else:
            entry["kinds"].add("value")
            entry["values"].append(value)

        if len(found) > MAX_COLUMNS * 2:
            raise ImportFileError(f"A record can have at most {MAX_COLUMNS} fields.")


def _reject_constant(name: str):
    raise ValueError(f"{name} is not valid JSON.")


def _read_json(data: bytes, warnings: _Warnings):
    text, encoding = _decode(data)

    try:
        document = json.loads(
            text, parse_float=Decimal, parse_constant=_reject_constant
        )
    except (ValueError, RecursionError) as exc:
        raise ImportFileError("The file is not valid JSON.") from exc

    root_type = "array" if isinstance(document, list) else "object"
    items = document if isinstance(document, list) else [document]

    if len(items) > MAX_ROWS:
        items = items[:MAX_ROWS]
        _cut_off("the file", warnings)

    if not items or not all(isinstance(item, dict) for item in items):
        raise ImportFileError("The JSON must be an object or a list of objects.")

    found: dict = {}

    for item in items:
        _walk(item, "", 1, found, warnings)

    fields, array_paths, skipped = [], [], []

    for path, entry in found.items():
        if path.startswith(tuple(skipped)):
            continue

        kinds = entry["kinds"] - {"null"}

        if len(kinds) > 1:
            warnings.add(f"'{path}' changes shape between items, so it was left out.")
            skipped.append(f"{path}.")
            continue

        # Its properties become fields of their own.
        if kinds == {"object"}:
            continue

        values = entry["values"]

        if any(isinstance(value, (dict, list)) for value in values):
            warnings.add(f"'{path}' is a list of objects, so it was left out.")
            continue

        if kinds == {"list"}:
            array_paths.append(path)

        present = [value for value in values if value is not None]
        kind, rules = _infer(present, path, "json", warnings)
        fields.append(
            _field(
                len(fields),
                path,
                kind,
                rules,
                entry["count"] == len(items),
                len(present) != len(values) or not values,
            )
        )

    if not fields:
        raise ImportFileError("No fields were found in the JSON.")

    if len(fields) > MAX_COLUMNS:
        raise ImportFileError(f"A record can have at most {MAX_COLUMNS} fields.")

    settings = {"root_type": root_type}

    if array_paths:
        settings["array_paths"] = array_paths

    record = _record("MainRecord", 0, fields, settings)

    return [record], encoding, {}, len(items)


def analyse_file(filename: str, stream: BinaryIO, has_header: bool = True) -> dict:
    extension = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    file_format = FORMATS.get(extension)

    if not file_format:
        raise ImportFileError("Choose a .csv, .txt, .xlsx or .json file.")

    warnings = _Warnings()
    stream.seek(0)

    if not stream.read(1):
        raise ImportFileError("The file is empty.")

    stream.seek(0)

    if file_format == "excel":
        result = _read_xlsx(stream, has_header, warnings)
    elif file_format == "json":
        result = _read_json(stream.read(), warnings)
    else:
        result = _read_delimited(stream.read(), has_header, warnings)

    records, encoding, format_config, rows_read = result

    return {
        "format": file_format,
        "encoding": encoding,
        "format_config": format_config,
        "records": records,
        "rows_read": rows_read,
        "warnings": list(warnings),
    }
