import codecs
import csv
import io

from contracts.services.file_generation.providers.delimited import csv_options
from contracts.services.file_layout import FileLayout
from contracts.services.file_validation.report import Report, UnreadableFile
from contracts.services.file_validation.table import check_table

# A file with no line breaks must not be read into memory as one line.
MAX_LINE_LENGTH = 1024 * 1024


def text_encoding(encoding: str) -> str:
    # Accept a byte order mark on UTF-8 files.
    name = codecs.lookup(encoding).name

    return "utf-8-sig" if name == "utf-8" else name


def _lines(text):
    while line := text.readline(MAX_LINE_LENGTH + 1):
        if len(line) > MAX_LINE_LENGTH:
            raise UnreadableFile("A line in the file is too long.")

        yield line


def _rows(reader, encoding: str):
    while True:
        try:
            row = next(reader)
        except StopIteration:
            return
        except csv.Error as exc:
            raise UnreadableFile(f"Line {reader.line_num}: {exc}.") from exc
        except UnicodeError as exc:
            raise UnreadableFile(f"The file is not valid {encoding} text.") from exc

        yield reader.line_num, row


def validate_delimited(stream, layout: FileLayout, report: Report) -> None:
    record = layout.layouts[0]
    encoding = text_encoding(layout.encoding)
    text = io.TextIOWrapper(stream, encoding=encoding, newline="")

    try:
        reader = csv.reader(_lines(text), strict=True, **csv_options(record))
        check_table(record, _rows(reader, layout.encoding), report, "text")
    finally:
        # The caller owns the stream, so it must not be closed with the wrapper.
        text.detach()
