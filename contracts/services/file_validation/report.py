from dataclasses import dataclass, field
from typing import Callable, Optional

from contracts.services.file_validation.limits import DEFAULT_MAX_ROWS

MAX_FINDINGS = 100
PROGRESS_EVERY_ROWS = 2000


class UnreadableFile(Exception):
    """The upload cannot be read as the contract's format."""


@dataclass
class Report:
    findings: list = field(default_factory=list)
    error_count: int = 0
    rows_checked: int = 0
    max_rows: Optional[int] = DEFAULT_MAX_ROWS
    # Called with the number of rows checked; may raise to stop the run.
    on_progress: Optional[Callable[[int], None]] = None

    def add(self, level: str, message: str, **where) -> None:
        """`where` may hold sheet, row and column."""
        if level == "error":
            self.error_count += 1

        if len(self.findings) < MAX_FINDINGS:
            self.findings.append({"level": level, "message": message[:500], **where})

    def error(self, message: str, **where) -> None:
        self.add("error", message, **where)

    def warn(self, message: str, **where) -> None:
        self.add("warn", message, **where)

    def check_row_limit(self, rows: int) -> None:
        if self.max_rows and rows > self.max_rows:
            raise UnreadableFile(
                f"Only files with up to {self.max_rows:,} rows can be tested."
            )

    def count_row(self) -> None:
        self.rows_checked += 1
        self.check_row_limit(self.rows_checked)

        if self.on_progress and self.rows_checked % PROGRESS_EVERY_ROWS == 0:
            self.on_progress(self.rows_checked)
