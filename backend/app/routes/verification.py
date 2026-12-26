"""Routes for verifying candidate or solved polynomial roots."""

from __future__ import annotations

import re
import sympy as sp
from fastapi import APIRouter
from sympy.parsing.sympy_parser import (
    convert_xor,
    implicit_multiplication_application,
    parse_expr,
    rationalize,
    standard_transformations,
)

from app.schemas.equation_schema import VerifyRootsRequest, VerifyRootsResponse
from app.services.parser_service import format_standard_equation, parse_polynomial_equation
from app.services.reciprocal_service import analyze_polynomial
from app.services.solver_service import solve_polynomial
from app.services.verification_service import RawRoot, verify_roots
from app.utils.validators import ExpressionValidationError, FORBIDDEN_PATTERNS, normalize_equation_text

router = APIRouter(prefix="/api/verification", tags=["Verification"])

_ROOT_ALLOWED_CHARS = re.compile(r"^[0-9iIjJ\s\+\-\*/\^\(\)\.sqrt]+$")
_ROOT_IDENTIFIERS = re.compile(r"[a-zA-Z_][a-zA-Z0-9_]*")
_ROOT_TRANSFORMATIONS = standard_transformations + (
    convert_xor,
    implicit_multiplication_application,
    rationalize,
)


def _parse_candidate_root(raw: str) -> tuple[sp.Expr, complex]:
    """Safely parse a real or complex root expression without using Python eval()."""
    text = normalize_equation_text(raw)
    if not text:
        raise ExpressionValidationError("Candidate root values cannot be empty.")
    if len(text) > 120:
        raise ExpressionValidationError("Candidate root expression is too long (max 120 characters).")

    lowered = text.lower()
    for pattern in FORBIDDEN_PATTERNS:
        if pattern in lowered:
            raise ExpressionValidationError("Candidate root contains disallowed syntax.")

    if not _ROOT_ALLOWED_CHARS.match(text):
        raise ExpressionValidationError(
            f"Unsupported character(s) in root '{raw}'. Use digits, +, -, *, /, ^, parentheses, sqrt, or i."
        )

    # Check identifiers against strict allowlist: sqrt, i, j, I
    for ident in _ROOT_IDENTIFIERS.findall(text):
        if ident not in {"sqrt", "i", "j", "I"}:
            raise ExpressionValidationError(
                f"Unsupported symbol '{ident}' in root '{raw}'. Only numeric expressions, sqrt, and i are allowed."
            )

    # Validate balanced parentheses.
    bal = 0
    for ch in text:
        if ch == "(":
            bal += 1
        elif ch == ")":
            bal -= 1
            if bal < 0:
                raise ExpressionValidationError(f"Unmatched ')' in candidate root '{raw}'.")
    if bal != 0:
        raise ExpressionValidationError(f"Unmatched '(' in candidate root '{raw}'.")

    # Normalize standalone i/j and adjacent forms like '2i' or 'sqrt(3)i' to SymPy's I.
    prepared = text.replace("^", "**")
    prepared = re.sub(r"([0-9\)])\s*([ijI])\b", r"\1*\2", prepared)
    prepared = re.sub(r"\b([ij])\b", "I", prepared)
    prepared = re.sub(r"\bI\s*([0-9\(]|sqrt)", r"I*\1", prepared)

    try:
        expr = parse_expr(
            prepared,
            local_dict={"I": sp.I, "sqrt": sp.sqrt},
            global_dict={
                "__builtins__": {},
                "Integer": sp.Integer,
                "Float": sp.Float,
                "Rational": sp.Rational,
                "Add": sp.Add,
                "Mul": sp.Mul,
                "Pow": sp.Pow,
                "sqrt": sp.sqrt,
                "I": sp.I,
            },
            transformations=_ROOT_TRANSFORMATIONS,
            evaluate=True,
        )
    except Exception as exc:
        raise ExpressionValidationError(f"Could not parse candidate root '{raw}'.") from exc

    if expr.free_symbols:
        raise ExpressionValidationError(f"Candidate root '{raw}' must be a constant number (no variables).")
    if expr.has(sp.oo, -sp.oo, sp.zoo, sp.nan):
        raise ExpressionValidationError(f"Candidate root '{raw}' evaluates to an undefined value.")

    num_val = sp.N(expr, 30)
    re_part, im_part = num_val.as_real_imag()
    z = complex(float(re_part), float(im_part))
    return expr, z


@router.post("/verify", response_model=VerifyRootsResponse)
async def verify_roots_endpoint(payload: VerifyRootsRequest) -> VerifyRootsResponse:
    """Substitute candidate roots (or all solved roots if omitted) into P(x) and verify residuals."""
    parsed = parse_polynomial_equation(payload.equation)
    analysis = analyze_polynomial(parsed)
    std_text, std_latex = format_standard_equation(parsed.expr)

    if payload.roots is None:
        solved = solve_polynomial(parsed, analysis)
        return VerifyRootsResponse(
            equation=payload.equation.strip(),
            standard_form=std_text,
            standard_form_latex=std_latex,
            degree=analysis.degree,
            roots=solved.roots,
            verification_summary=solved.verification_summary,
        )

    raw_candidates: list[RawRoot] = []
    for root_str in payload.roots:
        exact_expr, z = _parse_candidate_root(root_str)
        raw_candidates.append(
            RawRoot(exact=exact_expr, numeric=z, multiplicity=1, source="user_candidate")
        )

    verified, summary = verify_roots(
        parsed.expr,
        raw_candidates,
        is_reciprocal_or_anti=(analysis.is_reciprocal or analysis.is_anti_reciprocal),
    )

    return VerifyRootsResponse(
        equation=payload.equation.strip(),
        standard_form=std_text,
        standard_form_latex=std_latex,
        degree=analysis.degree,
        roots=verified,
        verification_summary=summary,
    )
