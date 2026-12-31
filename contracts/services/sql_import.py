"""Reads table definitions out of a SQL script. Nothing here runs the SQL."""

from dataclasses import dataclass, field

import sqlglot
from sqlglot import exp
from sqlglot.errors import SqlglotError
from sqlglot.tokens import TokenType

DIALECTS = ("mysql", "postgres")
MAX_SQL_LENGTH = 1024 * 1024
MAX_NAME_LENGTH = 255
MAX_WARNINGS = 50

INTEGER_TYPES = {
    "TINYINT",
    "SMALLINT",
    "MEDIUMINT",
    "INT",
    "BIGINT",
    "UTINYINT",
    "USMALLINT",
    "UMEDIUMINT",
    "UINT",
    "UBIGINT",
    "SERIAL",
    "SMALLSERIAL",
    "BIGSERIAL",
}
DECIMAL_TYPES = {"DECIMAL", "UDECIMAL", "FLOAT", "DOUBLE", "UDOUBLE", "MONEY"}
DATETIME_TYPES = {"DATETIME", "TIMESTAMP", "TIMESTAMPTZ", "TIMESTAMPLTZ"}
STRING_TYPES = {
    "CHAR",
    "NCHAR",
    "VARCHAR",
    "NVARCHAR",
    "TEXT",
    "TINYTEXT",
    "MEDIUMTEXT",
    "LONGTEXT",
    "UUID",
}


class SqlImportError(Exception):
    pass


@dataclass
class Column:
    name: str
    field_type: str = "string"
    required: bool = False
    validation_rules: dict = field(default_factory=dict)
    is_primary_key: bool = False
    is_unique: bool = False
    # (table name, column name or None for "its primary key")
    references: tuple | None = None


@dataclass
class Table:
    name: str
    columns: dict = field(default_factory=dict)

    def column(self, name: str) -> Column | None:
        return self.columns.get(name.casefold())


@dataclass
class Schema:
    tables: dict = field(default_factory=dict)
    warnings: list = field(default_factory=list)

    def warn(self, message: str) -> None:
        if len(self.warnings) < MAX_WARNINGS:
            self.warnings.append(message)


def _statements(sql: str, dialect: str):
    """The CREATE TABLE and ALTER TABLE statements, each as its own text."""
    try:
        tokens = sqlglot.tokenize(sql, dialect=dialect)
    except SqlglotError as exc:
        raise SqlImportError("This SQL could not be read.") from exc

    group = []

    for token in [*tokens, None]:
        if token is not None and token.token_type != TokenType.SEMICOLON:
            group.append(token)
            continue

        words = [item.text.upper() for item in group[:4]]

        if words and words[0] in ("CREATE", "ALTER") and "TABLE" in words:
            yield sql[group[0].start : group[-1].end + 1]

        group = []


def _names(expressions) -> list[str]:
    """Column names from the shapes sqlglot uses in key lists."""
    names = []

    for item in expressions:
        if isinstance(item, exp.Ordered):
            item = item.this

        if isinstance(item, exp.Column):
            item = item.this

        names.append(item.name)

    return names


def _column(definition: exp.ColumnDef, schema: Schema, table: str) -> Column:
    column = Column(name=definition.name)
    kind = definition.args.get("kind")
    type_name = kind.this.name if kind is not None else ""
    params = [item.name for item in kind.expressions] if kind is not None else []

    if type_name in ("BOOLEAN", "BIT") or (type_name == "TINYINT" and params == ["1"]):
        column.field_type = "boolean"
    elif type_name in INTEGER_TYPES:
        column.field_type = "integer"
    elif type_name in DECIMAL_TYPES:
        column.field_type = "decimal"
    elif type_name == "DATE":
        column.field_type = "date"
    elif type_name in DATETIME_TYPES:
        column.field_type = "datetime"
    elif type_name == "ENUM":
        column.field_type = "enum"
        column.validation_rules = {"allowed_values": params}
    elif type_name in STRING_TYPES:
        if params and params[0].isdigit():
            column.validation_rules = {"max_length": int(params[0])}
    else:
        written = kind.sql() if kind is not None else "no type"
        schema.warn(f"{table}.{column.name}: {written} is imported as text.")

    for constraint in definition.args.get("constraints") or []:
        rule = constraint.args.get("kind")

        if isinstance(rule, exp.NotNullColumnConstraint):
            column.required = not rule.args.get("allow_null")
        elif isinstance(rule, exp.PrimaryKeyColumnConstraint):
            column.is_primary_key = column.required = True
        elif isinstance(rule, exp.UniqueColumnConstraint):
            column.is_unique = True
        elif isinstance(rule, exp.Reference):
            _set_reference(column, rule, schema, table)

    return column


def _set_reference(column: Column, reference, schema: Schema, table: str) -> None:
    target = reference.this

    if isinstance(target, exp.Schema):
        names = _names(target.expressions)
        target = target.this
    else:
        names = []

    if len(names) > 1:
        schema.warn(f"{table}.{column.name}: links over several columns are skipped.")
        return

    column.references = (target.name, names[0] if names else None)


def _constraint(table: Table, node, schema: Schema) -> None:
    """A table-level key, whether written inside CREATE TABLE or added later."""
    if isinstance(node, exp.Constraint):
        for item in node.expressions:
            _constraint(table, item, schema)
        return

    if isinstance(node, exp.PrimaryKey):
        for name in _names(node.expressions):
            column = table.column(name)

            if column:
                column.is_primary_key = column.required = True
    elif isinstance(node, exp.UniqueColumnConstraint):
        names = _names(node.this.expressions) if node.this else []

        # Only a single column can be marked unique on its own.
        if len(names) == 1 and table.column(names[0]):
            table.column(names[0]).is_unique = True
    elif isinstance(node, exp.ForeignKey):
        names = _names(node.expressions)

        if len(names) != 1:
            schema.warn(f"{table.name}: links over several columns are skipped.")
            return

        column = table.column(names[0])
        reference = node.args.get("reference")

        if column and reference is not None:
            _set_reference(column, reference, schema, table.name)


def parse(sql: str, dialect: str) -> Schema:
    if dialect not in DIALECTS:
        raise SqlImportError("Choose MySQL or PostgreSQL.")

    if not isinstance(sql, str) or not sql.strip():
        raise SqlImportError("Paste some CREATE TABLE statements.")

    if len(sql) > MAX_SQL_LENGTH:
        raise SqlImportError("The SQL is larger than 1 MB. Leave out the data.")

    schema = Schema()
    added = []

    for text in _statements(sql, dialect):
        try:
            statement = sqlglot.parse_one(text, dialect=dialect)
        except (SqlglotError, RecursionError):
            statement = None

        if isinstance(statement, exp.Alter):
            added.append(statement)
            continue

        if not isinstance(statement, exp.Create) or not isinstance(
            statement.this, exp.Schema
        ):
            schema.warn(f"Skipped a statement that could not be read: {text[:60]}…")
            continue

        name = statement.this.this.name
        table = Table(name=name)

        if name.casefold() in schema.tables:
            schema.warn(f"{name} is defined twice; the first is used.")
            continue

        for node in statement.this.expressions:
            if isinstance(node, exp.ColumnDef):
                column = _column(node, schema, name)
                table.columns[column.name.casefold()] = column

        for node in statement.this.expressions:
            if not isinstance(node, exp.ColumnDef):
                _constraint(table, node, schema)

        if not table.columns:
            schema.warn(f"{name} has no columns and was skipped.")
            continue

        if any(len(item) > MAX_NAME_LENGTH for item in (name, *table.columns)):
            raise SqlImportError("A table or column name is too long.")

        schema.tables[name.casefold()] = table

    # pg_dump adds keys after every table has been created.
    for statement in added:
        table = schema.tables.get(statement.this.name.casefold())

        if not table:
            continue

        for action in statement.args.get("actions") or []:
            if isinstance(action, exp.AddConstraint):
                for node in action.expressions:
                    _constraint(table, node, schema)

    if not schema.tables:
        raise SqlImportError("No CREATE TABLE statements were found.")

    return schema
