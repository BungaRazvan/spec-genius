import zipfile

from openpyxl import load_workbook

from contracts.services.file_layout import FileLayout, sheet_titles
from contracts.services.file_validation.report import Report, UnreadableFile
from contracts.services.file_validation.table import check_table

MB = 1024 * 1024
# An .xlsx is a zip, so a small upload can expand enormously.
MIN_UNCOMPRESSED_BYTES = 30 * MB
MAX_UNCOMPRESSED_BYTES = 4096 * MB
# openpyxl holds the workbook's shared text in memory.
MAX_SHARED_TEXT_BYTES = 200 * MB
# The most a worksheet can hold.
EXCEL_MAX_ROWS = 1_048_576


def _rows(sheet, width: int, report: Report):
    # A few spare columns, so that extra ones are still reported.
    for number, row in enumerate(
        sheet.iter_rows(values_only=True, max_col=width + 20), start=1
    ):
        # A far-off cell makes openpyxl yield every empty row before it.
        report.check_row_limit(number - 1)

        if number > EXCEL_MAX_ROWS:
            raise UnreadableFile("A sheet has more rows than Excel allows.")

        values = list(row)

        while values and values[-1] is None:
            values.pop()

        yield number, values


def _padded(rows, has_header: bool, expected: int):
    """Trailing empty cells are dropped by Excel, so put them back."""
    width = None if has_header else expected

    for number, values in rows:
        if width is None:
            width = len(values)
        elif values:
            values += [None] * (width - len(values))

        yield number, values


def _check_size(stream) -> None:
    size = stream.seek(0, 2)
    stream.seek(0)
    limit = min(MAX_UNCOMPRESSED_BYTES, max(MIN_UNCOMPRESSED_BYTES, size * 20))

    with zipfile.ZipFile(stream) as archive:
        parts = archive.infolist()
        shared = sum(p.file_size for p in parts if "sharedStrings" in p.filename)

        if sum(p.file_size for p in parts) > limit or shared > MAX_SHARED_TEXT_BYTES:
            raise UnreadableFile("The workbook is too large when unpacked.")

    stream.seek(0)


def validate_xlsx(stream, layout: FileLayout, report: Report) -> None:
    try:
        _check_size(stream)
        workbook = load_workbook(stream, read_only=True, data_only=True)
    except UnreadableFile:
        raise
    except Exception as exc:  # openpyxl raises many unrelated types on bad input
        raise UnreadableFile("The file is not a readable .xlsx workbook.") from exc

    titles = sheet_titles(layout.layouts)

    try:
        for record, title in zip(layout.layouts, titles):
            if title not in workbook.sheetnames:
                report.error(f"Missing sheet '{title}'.", sheet=title)
                continue

            rows = _rows(workbook[title], len(record.columns), report)
            check_table(
                record,
                _padded(rows, record.has_header, len(record.active_columns)),
                report,
                "xlsx",
                sheet=title,
            )

        for name in workbook.sheetnames:
            if name not in titles:
                report.warn(f"Sheet '{name}' is not part of the contract.", sheet=name)
    finally:
        workbook.close()
