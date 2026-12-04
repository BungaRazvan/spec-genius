from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional


@dataclass
class FieldSpec:
    name: str
    field_type: str = "string"  # string, integer, decimal, date, boolean, enum
    required: bool = False
    nullable: bool = True
    validation_rules: Dict[str, Any] = field(default_factory=dict)
    format_bindings: Dict[str, Any] = field(default_factory=dict)
    sample_config: Dict[str, Any] = field(default_factory=dict)


@dataclass
class GenerationRequest:
    format_name: str
    fields: List[FieldSpec]
    row_count: int = 10
    include_invalid_row: bool = False
    seed: Optional[int] = None
    locale: str = "en_GB"
    format_options: Dict[str, Any] = field(default_factory=dict)


@dataclass
class GeneratedFile:
    format_name: str
    filename: str
    content_type: str
    content: bytes
    row_count: int
