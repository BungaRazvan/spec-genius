"""Builds and checks file names from a contract's filename pattern.

Tokens: {YYYYMMDD} {YYYY} {MM} {DD} {SEQ} {batch_seq} {party_code}
{client_code} {ext}. Any other {token} matches any text.
"""

import re
from datetime import date, datetime

from contracts.services.file_layout import FileLayout

_TOKEN_RE = re.compile(r"\{([A-Za-z_]+)\}")
DEFAULT_PATTERN = "{party_code}_{YYYYMMDD}.{ext}"


def build_filename(layout: FileLayout, today: date) -> str:
    code = layout.party_code or layout.slug or "sample"
    values = {
        "YYYYMMDD": today.strftime("%Y%m%d"),
        "YYYY": today.strftime("%Y"),
        "MM": today.strftime("%m"),
        "DD": today.strftime("%d"),
        "SEQ": "001",
        "batch_seq": "001",
        "party_code": code,
        "client_code": code,
        "ext": layout.extension,
    }
    name = _TOKEN_RE.sub(
        lambda match: values.get(match[1], match[1]),
        layout.filename_pattern or DEFAULT_PATTERN,
    )
    name = re.sub(r"[^A-Za-z0-9._-]+", "_", name).strip("._") or "sample"

    if not name.lower().endswith(f".{layout.extension}"):
        name = f"{name}.{layout.extension}"

    return name[:200]


def _expression(layout: FileLayout) -> str:
    code = (
        f"(?i:{re.escape(layout.party_code)})"
        if layout.party_code
        else r"[A-Za-z0-9-]+"
    )
    fixed = {
        "YYYY": r"\d{4}",
        "MM": r"\d{2}",
        "DD": r"\d{2}",
        "SEQ": r"\d+",
        "batch_seq": r"\d+",
        "party_code": code,
        "client_code": code,
        "ext": f"(?i:{layout.extension})",
    }
    expression, last, dates = "", 0, 0

    for match in _TOKEN_RE.finditer(layout.filename_pattern):
        expression += re.escape(layout.filename_pattern[last : match.start()])

        if match[1] == "YYYYMMDD":
            dates += 1
            expression += rf"(?P<date{dates}>\d{{8}})"
        else:
            expression += fixed.get(match[1], ".+?")

        last = match.end()

    return expression + re.escape(layout.filename_pattern[last:])


def check_filename(name: str, layout: FileLayout) -> list[dict]:
    """Findings ({level, message}) for a delivered file's name."""
    name = name.strip()

    if not name:
        return [{"level": "error", "message": "The file name is empty."}]

    if len(name) > 255:
        return [{"level": "error", "message": "The file name is too long."}]

    findings = []

    if not name.lower().endswith(f".{layout.extension}"):
        findings.append(
            {
                "level": "error",
                "message": f"Expected a .{layout.extension} file, got '{name}'.",
            }
        )

    if not layout.filename_pattern:
        findings.append(
            {
                "level": "warn",
                "message": "The contract has no filename pattern, so only the "
                "extension was checked.",
            }
        )
        return findings

    match = re.fullmatch(_expression(layout), name)

    try:
        for value in match.groupdict().values() if match else []:
            datetime.strptime(value, "%Y%m%d")
    except ValueError:
        match = None

    findings.append(
        {
            "level": "pass" if match else "error",
            "message": f"'{name}' {'matches' if match else 'does not match'} "
            f"the pattern {layout.filename_pattern}.",
        }
    )

    return findings
