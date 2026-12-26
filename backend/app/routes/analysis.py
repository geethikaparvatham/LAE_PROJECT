"""Routes for polynomial parsing and reciprocal equation analysis."""

from __future__ import annotations

from fastapi import APIRouter

from app.schemas.equation_schema import AnalysisResult, EquationRequest, ExampleEquation
from app.services.parser_service import parse_polynomial_equation
from app.services.reciprocal_service import analyze_polynomial

router = APIRouter(prefix="/api", tags=["Analysis"])

EXAMPLE_EQUATIONS: list[ExampleEquation] = [
    ExampleEquation(
        id="even-recip-complex",
        label="Even Reciprocal (Complex Repeated)",
        equation="x^4 + 2x^3 + 3x^2 + 2x + 1 = 0",
        category="Reciprocal (Type I)",
        description="Classic degree-4 palindromic equation reducing to (y + 1)² = 0.",
    ),
    ExampleEquation(
        id="non-recip-quad",
        label="Non-Reciprocal Quadratic",
        equation="x^2 - 3x + 2 = 0",
        category="Non-Reciprocal",
        description="Asymmetric quadratic where reciprocal substitution does not apply.",
    ),
    ExampleEquation(
        id="odd-recip-cubic",
        label="Odd Reciprocal Cubic",
        equation="x^3 + 2x^2 + 2x + 1 = 0",
        category="Reciprocal (Type I)",
        description="Odd-degree palindromic polynomial with guaranteed root x = −1.",
    ),
    ExampleEquation(
        id="even-recip-real",
        label="Even Reciprocal (4 Real Roots)",
        equation="x^4 - 10x^3 + 26x^2 - 10x + 1 = 0",
        category="Reciprocal (Type I)",
        description="Produces two distinct reciprocal pairs: 2 ± √3 and 3 ± 2√2.",
    ),
    ExampleEquation(
        id="even-anti-recip",
        label="Even Anti-Reciprocal",
        equation="x^4 - 1 = 0",
        category="Anti-Reciprocal (Type II)",
        description="Anti-palindromic with zero middle term; factors via (x² − 1).",
    ),
    ExampleEquation(
        id="odd-anti-recip",
        label="Odd Anti-Reciprocal (Degree 5)",
        equation="x^5 - 1 = 0",
        category="Anti-Reciprocal (Type II)",
        description="Guaranteed root x = 1; reduced quartic solves via golden-ratio y roots.",
    ),
    ExampleEquation(
        id="deg6-anti-recip",
        label="Degree-6 Anti-Reciprocal",
        equation="x^6 + 2x^5 + x^4 - x^2 - 2x - 1 = 0",
        category="Anti-Reciprocal (Type II)",
        description="Factors out (x² − 1) to leave an even Type I reciprocal quartic.",
    ),
    ExampleEquation(
        id="mixed-signs-trap",
        label="Mixed Signs (Not Reciprocal)",
        equation="x^4 + 2x^3 + 3x^2 - 2x + 1 = 0",
        category="Non-Reciprocal",
        description="Looks visually similar to a reciprocal polynomial, but opposite signs break symmetry.",
    ),
]


@router.get("/examples", response_model=list[ExampleEquation])
async def get_examples() -> list[ExampleEquation]:
    """Return curated input examples (calculations are always performed live by the backend)."""
    return EXAMPLE_EQUATIONS


@router.post("/analyze", response_model=AnalysisResult)
@router.post("/analysis/analyze", response_model=AnalysisResult)
async def analyze_equation_endpoint(payload: EquationRequest) -> AnalysisResult:
    """Parse a polynomial equation and perform rigorous reciprocal/anti-reciprocal classification."""
    parsed = parse_polynomial_equation(payload.equation)
    return analyze_polynomial(parsed)
