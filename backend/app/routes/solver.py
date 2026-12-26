"""Routes for solving polynomial equations with full step-by-step output and verification."""

from __future__ import annotations

from fastapi import APIRouter

from app.schemas.equation_schema import EquationRequest, SolveResult
from app.services.parser_service import parse_polynomial_equation
from app.services.solver_service import solve_polynomial

router = APIRouter(prefix="/api", tags=["Solver"])


@router.post("/solve", response_model=SolveResult)
@router.post("/solver/solve", response_model=SolveResult)
async def solve_equation_endpoint(payload: EquationRequest) -> SolveResult:
    """Analyze, solve, generate 10-step explanation, and verify all roots."""
    parsed = parse_polynomial_equation(payload.equation)
    return solve_polynomial(parsed)
