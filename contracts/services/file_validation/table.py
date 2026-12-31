"""Row checks shared by delimited files and spreadsheet sheets."""

from typing import Any, Iterable

from contracts.services.field_rules import check_value, is_empty
from contracts.services.file_generation.providers.delimited import safe_text
from contracts.services.file_layout import Layout
from contracts.services.file_validation.report import Report


def _columns_from_header(record: Layout, header: list, report: Report, where: dict):
    """The column for each position in the file (None for unknown ones)."""
    by_name = {safe_text(column.name): column for column in record.columns}
    columns, seen = [], set()

    for cell in header:
        name = "" if cell is None else str(cell).strip()
        column = by_name.get(name)

        if column is None:
            report.error(f"Unexpected column '{name}'.", row=1, **where)
        elif column.name in seen:
            report.error(f"Column '{name}' appears twice.", row=1, **where)

        if column:
            seen.add(column.name)

        columns.append(column)

    for column in record.active_columns:
        if column.name not in seen:
            report.error(f"Missing column '{column.name}'.", row=1, **where)

    return columns


def check_table(
    record: Layout,
    rows: Iterable[tuple[int, list[Any]]],
    report: Report,
    source: str,
    **where,
) -> None:
    columns = None
    found_rows = False

    for number, row in rows:
        if columns is None:
            if record.has_header:
                columns = _columns_from_header(record, row, report, where)
                continue

            # Without a header, deprecated columns may or may not be there.
            all_columns = len(row) == len(record.columns)
            columns = list(record.columns if all_columns else record.active_columns)

        if all(is_empty(value) for value in row):
            continue

        report.count_row()
        found_rows = True

        if len(row) != len(columns):
            report.error(
                f"Expected {len(columns)} values, found {len(row)}.",
                row=number,
                **where,
            )
            continue

        for column, value in zip(columns, row):
            if column is None:
                continue

            problem = check_value(column, value, source)

            if problem:
                report.error(
                    f"'{column.name}' {problem}.",
                    row=number,
                    column=column.name,
                    **where,
                )

    if not found_rows:
        report.error("The file has no data rows.", **where)
