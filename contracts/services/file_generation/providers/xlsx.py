import io

from openpyxl import Workbook
from openpyxl.cell.cell import ILLEGAL_CHARACTERS_RE

from contracts.services.file_generation.providers.base import GenerationProvider, Rows
from contracts.services.file_layout import FileLayout, sheet_titles


def _write_row(sheet, row_number: int, values) -> None:
    for column_number, value in enumerate(values, start=1):
        if isinstance(value, str):
            value = ILLEGAL_CHARACTERS_RE.sub("", value)

        cell = sheet.cell(row=row_number, column=column_number, value=value)

        # A leading "=" must stay text, never become a formula.
        if isinstance(value, str):
            cell.data_type = "s"


class XlsxProvider(GenerationProvider):
    formats = ("excel",)
    source = "xlsx"

    def write(self, layout: FileLayout, rows: Rows) -> bytes:
        workbook = Workbook()
        workbook.remove(workbook.active)

        for record, title, record_rows in zip(
            layout.layouts, sheet_titles(layout.layouts), rows
        ):
            sheet = workbook.create_sheet(title)
            first_row = 1

            if record.has_header:
                _write_row(sheet, 1, [c.name for c in record.active_columns])
                first_row = 2

            for offset, values in enumerate(record_rows):
                _write_row(sheet, first_row + offset, values)

        buffer = io.BytesIO()
        workbook.save(buffer)

        return buffer.getvalue()
