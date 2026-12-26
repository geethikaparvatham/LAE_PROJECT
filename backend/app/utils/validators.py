"""Input validation and sanitization helpers for mathematical expressions."""

from __future__ import annotations

import re

MAX_EXPRESSION_LENGTH = 500
MAX_POLYNOMIAL_DEGREE = 20
MAX_EXPONENT_LITERAL = 30

# Explicit allowlist of safe identifiers in expressions.
ALLOWED_IDENTIFIERS = frozenset({"x", "sqrt"})

# Forbidden keywords or patterns (defense-in-depth before SymPy parsing).
FORBIDDEN_PATTERNS = (
    "__",
    "import",
    "exec",
    "eval",
    "open",
    "compile",
    "globals",
    "locals",
    "getattr",
    "setattr",
    "delattr",
    "lambda",
    "class",
    "def",
    "os.",
    "sys.",
)

# Unicode mathematical symbol normalization map.
UNICODE_REPLACEMENTS = {
    "\u2212": "-",  # minus sign
    "\u2013": "-",  # en dash
    "\u2014": "-",  # em dash
    "\u00d7": "*",  # multiplication sign
    "\u00b7": "*",  # middle dot
    "\u22c5": "*",  # dot operator
    "\u00f7": "/",  # division sign
    "\u00b0": "",   # strip stray degree? No, leave invalid
    "\u2070": "^0",
    "\u00b9": "^1",
    "\u00b2": "^2",
    "\u00b3": "^3",
    "\u2074": "^4",
    "\u2075": "^5",
    "\u2076": "^6",
    "\u2077": "^7",
    "\u2078": "^8",
    "\u2079": "^9",
    "\u207a": "+",
    "\u207b": "-",
    "\u00a0": " ",  # non-breaking space
}

ALLOWED_CHAR_REGEX = re.compile(r"^[0-9a-zA-Z\s\+\-\*/\^\(\)\.=]+$")
IDENTIFIER_REGEX = re.compile(r"[a-zA-Z_][a-zA-Z0-9_]*")
EXPONENT_REGEX = re.compile(r"(?:\^|\*\*)\s*\(?\s*(\d+)\s*\)?")


class ExpressionValidationError(ValueError):
    """Raised when an equation string is empty, unsafe, or syntactically invalid."""


def normalize_equation_text(raw: str) -> str:
    """Normalize whitespace and common Unicode mathematical symbols."""
    if not isinstance(raw, str):
        raise ExpressionValidationError("Equation input must be a text string.")

    text = raw.strip()
    for ch, replacement in UNICODE_REPLACEMENTS.items():
        if ch != "\u00b0":
            text = text.replace(ch, replacement)

    # Collapse repeated spaces for clean display and parsing.
    text = re.sub(r"\s+", " ", text)
    return text


def validate_equation_string(raw: str, *, allow_division_by_x: bool = False) -> tuple[str, str, bool]:
    """Validate and split an equation string into (lhs_text, rhs_text, had_equals).

    Raises ExpressionValidationError with a user-friendly message on invalid input.
    """
    text = normalize_equation_text(raw)

    if not text:
        raise ExpressionValidationError("Please enter an equation before submitting.")

    if len(text) > MAX_EXPRESSION_LENGTH:
        raise ExpressionValidationError(
            f"Expression is too long ({len(text)} characters). Maximum supported length is {MAX_EXPRESSION_LENGTH}."
        )

    lowered = text.lower()
    for pattern in FORBIDDEN_PATTERNS:
        if pattern in lowered:
            raise ExpressionValidationError(
                "Expression contains disallowed syntax. Use standard polynomial notation in variable x."
            )

    if not ALLOWED_CHAR_REGEX.match(text):
        bad_chars = sorted(set(re.findall(r"[^0-9a-zA-Z\s\+\-\*/\^\(\)\.=]", text)))
        raise ExpressionValidationError(
            f"Unsupported character(s) found: {', '.join(repr(c) for c in bad_chars)}. "
            "Allowed symbols are x, digits, +, -, *, /, ^, parentheses, decimal point, and =."
        )

    # Validate parentheses balance.
    balance = 0
    for ch in text:
        if ch == "(":
            balance += 1
        elif ch == ")":
            balance -= 1
            if balance < 0:
                raise ExpressionValidationError("Unmatched closing parenthesis ')' found.")
    if balance != 0:
        raise ExpressionValidationError("Unmatched opening parenthesis '(' found. Please check parentheses.")

    # Check identifiers against allowlist.
    identifiers = IDENTIFIER_REGEX.findall(text)
    for ident in identifiers:
        if ident not in ALLOWED_IDENTIFIERS:
            if ident.lower() == "x":
                raise ExpressionValidationError(
                    "Please use lowercase 'x' as the variable instead of uppercase 'X'."
                )
            if ident.lower() in {"sin", "cos", "tan", "cot", "sec", "csc", "log", "ln", "exp", "asin", "acos", "atan"}:
                raise ExpressionValidationError(
                    f"Unsupported function '{ident}'. Only algebraic polynomial expressions in x are supported."
                )
            if ident.lower() in {"i", "j"}:
                raise ExpressionValidationError(
                    f"Complex literal '{ident}' is not supported in polynomial input coefficients."
                )
            raise ExpressionValidationError(
                f"Unsupported symbol '{ident}'. Only variable 'x' (and optional 'sqrt') is allowed."
            )

    # Prevent huge literal exponents that could stall symbolic computation.
    for match in EXPONENT_REGEX.finditer(text):
        exp_val = int(match.group(1))
        if exp_val > MAX_EXPONENT_LITERAL:
            raise ExpressionValidationError(
                f"Exponent {exp_val} is too large. Please keep exponents at or below {MAX_EXPONENT_LITERAL}."
            )

    # Split on '='.
    equals_count = text.count("=")
    if equals_count > 1:
        raise ExpressionValidationError("Invalid equation: more than one '=' sign found.")

    if equals_count == 1:
        lhs_text, rhs_text = [part.strip() for part in text.split("=", 1)]
        if not lhs_text or not rhs_text:
            raise ExpressionValidationError("Both sides of '=' must contain a valid expression (e.g., ... = 0).")
        had_equals = True
    else:
        lhs_text = text
        rhs_text = "0"
        had_equals = False

    # Reject dangling operators at the start/end or doubled binary operators (except **).
    for side_label, side_text in (("left side", lhs_text), ("right side", rhs_text)):
        if re.search(r"[\+\-\*/\^]\s*$", side_text):
            raise ExpressionValidationError(f"Incomplete expression on the {side_label}: ends with an operator.")
        if re.search(r"^\s*[\*/\^]", side_text):
            raise ExpressionValidationError(f"Invalid expression on the {side_label}: starts with an operator.")
        if re.search(r"\*{3,}", side_text):
            raise ExpressionValidationError(f"Invalid operator '***' on the {side_label}.")
        if re.search(r"[\+\-]\s*[\*/\^]", side_text):
            raise ExpressionValidationError(f"Invalid operator sequence on the {side_label}.")
        if re.search(r"/{2,}", side_text):
            raise ExpressionValidationError(f"Unsupported operator '//' on the {side_label}. Use '/' for division.")

    # Gentle pre-check for x inside division is done accurately after parsing,
    # so numeric fractions like (1/2)x^2 still work cleanly.
    _ = allow_division_by_x
    return lhs_text, rhs_text, had_equals


def validate_graph_range(x_min: float, x_max: float) -> tuple[float, float]:
    """Validate plotting domain bounds."""
    if not (-1e6 <= x_min <= 1e6) or not (-1e6 <= x_max <= 1e6):
        raise ExpressionValidationError("Graph range bounds must lie within [-1,000,000, 1,000,000].")
    if x_min >= x_max:
        raise ExpressionValidationError("x_min must be strictly less than x_max.")
    if (x_max - x_min) < 1e-6:
        raise ExpressionValidationError("Graph range width is too small. Please widen the interval.")
    return float(x_min), float(x_max)
