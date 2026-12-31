"""Turns a saved contract into the file layout used to generate and test files."""

import codecs
import re
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Tuple

EXTENSIONS = {"csv": "csv", "txt": "txt", "excel": "xlsx", "json": "json"}
CONTENT_TYPES = {
    "csv": "text/csv",
    "txt": "text/plain",
    "excel": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "json": "application/json",
}
LINE_ENDINGS = {"lf": "\n", "crlf": "\r\n", "cr": "\r"}
MAX_COLUMNS = 500


class LayoutError(ValueError):
    """The contract cannot be turned into a file as it is configured."""


@dataclass(frozen=True)
class Column:
    name: str
    path: str
    field_type: str = "string"
    required: bool = False
    nullable: bool = True
    deprecated: bool = False
    rules: Dict[str, Any] = field(default_factory=dict)
    sample_config: Dict[str, Any] = field(default_factory=dict)
    description: str = ""


@dataclass(frozen=True)
class Layout:
    name: str
    columns: Tuple[Column, ...]
    delimiter: str = ","
    quote: str = '"'
    escape: str = '"'
    has_header: bool = True
    root_type: str = "object"
    array_paths: Tuple[str, ...] = ()
    allow_additional: bool = True

    @property
    def active_columns(self) -> List[Column]:
        return [column for column in self.columns if not column.deprecated]


@dataclass(frozen=True)
class FileLayout:
    format: str
    layouts: Tuple[Layout, ...]
    encoding: str = "utf-8"
    line_ending: str = "\n"
    filename_pattern: str = ""
    party_code: str = ""
    slug: str = ""

    @property
    def extension(self) -> str:
        return EXTENSIONS[self.format]


def sheet_titles(layouts) -> List[str]:
    """Worksheet names that Excel accepts: unique, at most 31 characters."""
    titles: List[str] = []

    for layout in layouts:
        base = re.sub(r"[\[\]:*?/\\]", " ", layout.name).strip()[:31] or "Sheet"
        title, number = base, 2

        while title.lower() in (existing.lower() for existing in titles):
            suffix = f" {number}"
            title = base[: 31 - len(suffix)] + suffix
            number += 1

        titles.append(title)

    return titles


def _column(contract_field, file_format: str) -> Column:
    # JSON uses the property path; flat files use the column name.
    path = contract_field.name
    if file_format == "json":
        path = contract_field.target_name or contract_field.name

    return Column(
        name=contract_field.name,
        path=path.strip(),
        field_type=contract_field.field_type,
        required=contract_field.required,
        nullable=contract_field.nullable,
        deprecated=contract_field.is_deprecated,
        rules=contract_field.validation_rules or {},
        sample_config=contract_field.sample_config or {},
        description=" ".join(
            note.strip()
            for note in (contract_field.business_note, contract_field.technical_note)
            if note
        ),
    )


def _check_paths(columns: List[Column], file_format: str) -> None:
    paths = [column.path for column in columns]

    # Only JSON reads dots as nesting; "Amt." is a fine column header.
    if file_format == "json":
        if any(not all(path.split(".")) for path in paths):
            raise LayoutError("Every field needs a name without empty path segments.")
    elif not all(paths):
        raise LayoutError("Every field needs a name.")

    if len(set(paths)) != len(paths):
        raise LayoutError("Field names must be unique within a record.")


def _layout(record, file_format: str) -> Layout:
    settings = record.format_settings or {}
    columns = [_column(item, file_format) for item in record.fields.all()]

    if not any(not column.deprecated for column in columns):
        raise LayoutError(f"Record '{record.name}' has no active fields.")

    if len(columns) > MAX_COLUMNS:
        raise LayoutError(f"A record can have at most {MAX_COLUMNS} fields.")

    _check_paths(columns, file_format)

    delimiter = settings.get("delimiter") or ("\t" if file_format == "txt" else ",")
    quote = settings.get("quote") or '"'
    escape = settings.get("escape") or quote

    if file_format in ("csv", "txt"):
        # "\t" typed into the delimiter box means a tab.
        delimiter = "\t" if delimiter == "\\t" else delimiter

        if any(
            not isinstance(value, str) or len(value) != 1 or value in "\r\n"
            for value in (delimiter, quote, escape)
        ):
            raise LayoutError(
                "Delimiter, quote and escape must each be exactly one character."
            )

        if delimiter == quote:
            raise LayoutError("Delimiter and quote character must differ.")

    if file_format == "json":
        for path in (column.path for column in columns):
            if any(other.path.startswith(f"{path}.") for other in columns):
                raise LayoutError(f"'{path}' is used both as a value and an object.")

    return Layout(
        name=record.name,
        columns=tuple(columns),
        delimiter=delimiter,
        quote=quote,
        escape=escape,
        has_header=settings.get("has_header") is not False,
        root_type="array" if settings.get("root_type") == "array" else "object",
        array_paths=tuple(
            path for path in settings.get("array_paths") or [] if isinstance(path, str)
        ),
        allow_additional=settings.get("allow_additional_properties") is not False,
    )


def build_file_layout(contract, record_id: Optional[str] = None) -> FileLayout:
    """Excel uses every record as a sheet; other formats use one record."""
    file_format = contract.format

    if file_format not in EXTENSIONS:
        raise LayoutError(f"Files cannot be handled for format '{file_format}'.")

    records = list(contract.records.all())

    if record_id:
        records = [record for record in records if str(record.id) == str(record_id)]

    if not records:
        raise LayoutError("This contract has no such record.")

    if file_format != "excel":
        records = records[:1]

    encoding = contract.encoding or "utf-8"

    try:
        codecs.lookup(encoding)
        "".encode(encoding)
    except LookupError as exc:
        raise LayoutError(f"Unsupported text encoding '{encoding}'.") from exc

    line_ending = (contract.format_config or {}).get("line_ending")

    return FileLayout(
        format=file_format,
        layouts=tuple(_layout(record, file_format) for record in records),
        encoding=encoding,
        line_ending=LINE_ENDINGS.get(line_ending, "\n"),
        filename_pattern=contract.filename_pattern.strip(),
        party_code=contract.party.code if contract.party else "",
        slug=contract.slug,
    )
