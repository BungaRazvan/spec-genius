from contracts.models import Contract, ContractField, ContractSchedule, Party


def _choices(model) -> list[dict[str, str]]:
    return [{"value": value, "label": label} for value, label in model.choices]


def workspace_options() -> dict[str, list[dict[str, str]]]:
    return {
        "domains": [
            {"value": value, "label": label}
            for value, label in [
                ("finance", "Finance"),
                ("healthcare", "Healthcare"),
                ("logistics", "Logistics"),
                ("general", "General"),
            ]
        ],
        "statuses": _choices(Contract.Status),
        "directions": _choices(Contract.Direction),
        "formats": _choices(Contract.Format),
        "delivery_methods": _choices(Contract.DeliveryMethod),
        "cadences": _choices(ContractSchedule.Cadence),
        "party_types": _choices(Party.PartyType),
        "field_types": _choices(ContractField.FieldType),
        "sensitivities": _choices(ContractField.Sensitivity),
        "encodings": [
            {"value": encoding, "label": encoding}
            for encoding in Contract.COMMON_ENCODINGS
        ],
        "line_endings": [
            {"value": "lf", "label": "LF (Unix / Linux)"},
            {"value": "crlf", "label": "CRLF (Windows)"},
            {"value": "cr", "label": "CR (Classic Mac)"},
        ],
    }
