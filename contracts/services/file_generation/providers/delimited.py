import csv
import io

from contracts.services.file_generation.providers.base import GenerationProvider, Rows
from contracts.services.file_layout import FileLayout, Layout, LayoutError


def csv_options(layout: Layout) -> dict:
    """Keyword arguments shared by csv.reader and csv.writer."""
    doubled = layout.escape == layout.quote

    return {
        "delimiter": layout.delimiter,
        "quotechar": layout.quote,
        "doublequote": doubled,
        "escapechar": None if doubled else layout.escape,
    }


def safe_text(value) -> str:
    """Stops a value being run as a formula when the file is opened in Excel."""
    if value is None:
        return ""

    if isinstance(value, bool):
        return "true" if value else "false"

    text = str(value)

    if text.startswith(("=", "@", "\t", "\r")):
        return f"'{text}"

    if text.startswith(("+", "-")):
        try:
            float(text)
        except ValueError:
            return f"'{text}"

    return text


class DelimitedProvider(GenerationProvider):
    formats = ("csv", "txt")
    source = "text"

    def write(self, layout: FileLayout, rows: Rows) -> bytes:
        record = layout.layouts[0]
        buffer = io.StringIO()
        writer = csv.writer(
            buffer, lineterminator=layout.line_ending, **csv_options(record)
        )

        try:
            if record.has_header:
                writer.writerow(safe_text(c.name) for c in record.active_columns)

            writer.writerows([safe_text(value) for value in row] for row in rows[0])

            return buffer.getvalue().encode(layout.encoding)
        except UnicodeEncodeError as exc:
            raise LayoutError(
                f"Some values cannot be written as {layout.encoding}."
            ) from exc
        except csv.Error as exc:
            raise LayoutError(f"The file could not be written: {exc}") from exc
