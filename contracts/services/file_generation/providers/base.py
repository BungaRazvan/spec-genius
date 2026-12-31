from abc import ABC, abstractmethod
from typing import Any, List

from contracts.services.file_layout import FileLayout

# rows[layout_index][row_index][column_index], in `active_columns` order.
Rows = List[List[List[Any]]]


class GenerationProvider(ABC):
    """Writes already generated values in one or more file formats."""

    formats: tuple[str, ...]
    # How the field rules should read the values this provider writes.
    source: str

    @abstractmethod
    def write(self, layout: FileLayout, rows: Rows) -> bytes:
        """Serialise the rows as file content."""
