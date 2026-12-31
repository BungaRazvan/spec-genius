"""Tests a delivered file against a contract, reading it as a stream."""

from typing import BinaryIO, Callable, Optional

from contracts.services.file_layout import FileLayout
from contracts.services.file_validation.delimited import validate_delimited
from contracts.services.file_validation.json_file import validate_json
from contracts.services.file_validation.limits import DEFAULT_MAX_ROWS
from contracts.services.file_validation.report import Report, UnreadableFile
from contracts.services.file_validation.xlsx import validate_xlsx
from contracts.services.filenames import check_filename

VALIDATORS = {
    "csv": validate_delimited,
    "txt": validate_delimited,
    "excel": validate_xlsx,
    "json": validate_json,
}


def validate_file(
    layout: FileLayout,
    filename: str,
    stream: Optional[BinaryIO] = None,
    max_rows: Optional[int] = DEFAULT_MAX_ROWS,
    on_progress: Optional[Callable[[int], None]] = None,
) -> dict:
    """With no stream, only the file name is checked."""
    report = Report(max_rows=max_rows, on_progress=on_progress)

    for finding in check_filename(filename, layout):
        report.add(finding["level"], finding["message"])

    if stream is not None:
        errors_before = report.error_count
        empty = not stream.read(1)
        stream.seek(0)

        if empty:
            report.error("The file is empty.")
        else:
            try:
                VALIDATORS[layout.format](stream, layout, report)
            except UnreadableFile as exc:
                report.error(str(exc))

        if report.error_count == errors_before:
            report.add("pass", f"All {report.rows_checked} rows passed.")

    return {
        "filename": filename,
        "valid": report.error_count == 0,
        "error_count": report.error_count,
        "rows_checked": report.rows_checked,
        "findings": report.findings,
    }
