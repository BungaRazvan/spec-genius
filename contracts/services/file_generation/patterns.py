"""Makes random text that matches a simple regular expression."""

import random
import string

try:  # Python 3.11 moved the parser.
    from re import _constants as constants
    from re import _parser as parser
except ImportError:  # pragma: no cover
    import sre_constants as constants
    import sre_parse as parser

# Patterns come from tenants, so the work and the result are both bounded.
MAX_LENGTH = 200
MAX_STEPS = 2000
EXTRA_REPEATS = 4

_PRINTABLE = string.ascii_letters + string.digits + " -_."
_CATEGORIES = {
    constants.CATEGORY_DIGIT: string.digits,
    constants.CATEGORY_NOT_DIGIT: string.ascii_letters,
    constants.CATEGORY_WORD: string.ascii_letters + string.digits,
    constants.CATEGORY_NOT_WORD: "-. ",
    constants.CATEGORY_SPACE: " ",
    constants.CATEGORY_NOT_SPACE: string.ascii_letters + string.digits,
}


class _Unsupported(Exception):
    pass


def _members(items) -> str:
    """The characters a [...] class allows."""
    negated, found = False, []

    for kind, value in items:
        if kind == constants.NEGATE:
            negated = True
        elif kind == constants.LITERAL:
            found.append(chr(value))
        elif kind == constants.RANGE:
            low, high = value
            found.extend(chr(code) for code in range(low, min(high, low + 500) + 1))
        elif kind == constants.CATEGORY and value in _CATEGORIES:
            found.extend(_CATEGORIES[value])
        else:
            raise _Unsupported()

    if negated:
        return "".join(c for c in _PRINTABLE if c not in found)

    return "".join(found)


class _Builder:
    def __init__(self, rng: random.Random):
        self.rng = rng
        self.out: list[str] = []
        self.groups: dict[int, str] = {}
        self.steps = 0

    def emit(self, nodes) -> None:
        for kind, value in nodes:
            self.steps += 1

            if self.steps > MAX_STEPS or len(self.out) > MAX_LENGTH:
                raise _Unsupported()

            self._one(kind, value)

    def _one(self, kind, value) -> None:
        if kind == constants.LITERAL:
            self.out.append(chr(value))
        elif kind == constants.NOT_LITERAL:
            self.out.append(self.rng.choice(_PRINTABLE.replace(chr(value), "")))
        elif kind == constants.ANY:
            self.out.append(self.rng.choice(string.ascii_letters + string.digits))
        elif kind == constants.IN:
            self.out.append(self.rng.choice(_members(value) or " "))
        elif kind == constants.CATEGORY and value in _CATEGORIES:
            self.out.append(self.rng.choice(_CATEGORIES[value]))
        elif kind in (constants.MAX_REPEAT, constants.MIN_REPEAT):
            low, high, inner = value
            for _ in range(self.rng.randint(low, min(high, low + EXTRA_REPEATS))):
                self.steps += 1
                if self.steps > MAX_STEPS:
                    raise _Unsupported()
                self.emit(inner)
        elif kind == constants.SUBPATTERN:
            start = len(self.out)
            self.emit(value[-1])
            self.groups[value[0]] = "".join(self.out[start:])
        elif kind == constants.BRANCH:
            self.emit(self.rng.choice(value[1]))
        elif kind == constants.GROUPREF:
            self.out.extend(self.groups.get(value, ""))
        elif kind != constants.AT:  # ^ and $ add nothing
            raise _Unsupported()


def from_pattern(pattern: str, rng: random.Random) -> str | None:
    """A matching string, or None for patterns this cannot follow."""
    if len(pattern) > MAX_LENGTH:
        return None

    builder = _Builder(rng)

    try:
        builder.emit(parser.parse(pattern))
    except Exception:  # a bad or unsupported pattern
        return None

    return "".join(builder.out)
