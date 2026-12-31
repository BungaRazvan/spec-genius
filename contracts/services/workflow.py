"""The processing steps a team draws for a contract. The app does not run them."""

import json

from rest_framework.exceptions import ValidationError

NODE_TYPES = (
    "file_arrives",
    "validate",
    "transform",
    "load",
    "deliver",
    "notify",
    "archive",
    "quarantine",
    "custom",
)
OUTCOMES = ("", "success", "failure")
MAX_NODES = 40
MAX_EDGES = 80
MAX_BYTES = 10_000
MAX_LABEL = 80
MAX_NOTE = 500
MAX_POSITION = 100_000


def _fail(message: str):
    raise ValidationError({"workflow": message})


def _text(value, limit: int, name: str) -> str:
    if not isinstance(value, str) or len(value) > limit:
        _fail(f"A step's {name} can be up to {limit} characters.")

    return value


def _identifier(value) -> str:
    if not isinstance(value, str) or not 0 < len(value) <= 64:
        _fail("Every step and connection needs an id.")

    return value


def _position(value) -> int:
    if (
        isinstance(value, bool)
        or not isinstance(value, (int, float))
        or not -MAX_POSITION <= value <= MAX_POSITION
    ):
        _fail("A step is off the canvas.")

    return round(value)


def clean(value) -> dict:
    """The workflow with only the keys it is meant to have, or a ValidationError."""
    if not isinstance(value, dict):
        _fail("Send the steps and their connections.")

    nodes, edges = value.get("nodes", []), value.get("edges", [])

    if not all(
        isinstance(items, list) and all(isinstance(item, dict) for item in items)
        for items in (nodes, edges)
    ):
        _fail("Send the steps and their connections.")

    if len(nodes) > MAX_NODES:
        _fail(f"A workflow can have up to {MAX_NODES} steps.")

    if len(edges) > MAX_EDGES:
        _fail(f"A workflow can have up to {MAX_EDGES} connections.")

    cleaned_nodes = []

    for node in nodes:
        if node.get("type") not in NODE_TYPES:
            _fail("Unknown kind of step.")

        cleaned_nodes.append(
            {
                "id": _identifier(node.get("id")),
                "type": node["type"],
                "label": _text(node.get("label", ""), MAX_LABEL, "name"),
                "note": _text(node.get("note", ""), MAX_NOTE, "note"),
                "x": _position(node.get("x")),
                "y": _position(node.get("y")),
            }
        )

    node_ids = {node["id"] for node in cleaned_nodes}

    if len(node_ids) != len(cleaned_nodes):
        _fail("Two steps share an id.")

    cleaned_edges = []

    for edge in edges:
        source, target = edge.get("source"), edge.get("target")

        if (
            not isinstance(source, str)
            or not isinstance(target, str)
            or source not in node_ids
            or target not in node_ids
            or source == target
        ):
            _fail("A connection must join two different steps.")

        if edge.get("outcome", "") not in OUTCOMES:
            _fail("A connection is for success, failure or either.")

        cleaned_edges.append(
            {
                "id": _identifier(edge.get("id")),
                "source": source,
                "target": target,
                "outcome": edge.get("outcome", ""),
            }
        )

    if len({edge["id"] for edge in cleaned_edges}) != len(cleaned_edges):
        _fail("Two connections share an id.")

    result = {"nodes": cleaned_nodes, "edges": cleaned_edges}

    if len(json.dumps(result)) > MAX_BYTES:
        _fail("The workflow is too large. Shorten some notes.")

    # An empty canvas is stored as no workflow at all.
    return result if cleaned_nodes else {}
