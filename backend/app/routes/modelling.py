"""Routes for converting reciprocal/rational expressions into polynomial equations."""

from __future__ import annotations

from fastapi import APIRouter

from app.schemas.equation_schema import ModellingRequest, ModellingResult
from app.services.modelling_service import model_reciprocal_expression

router = APIRouter(prefix="/api", tags=["Modelling"])


@router.post("/model", response_model=ModellingResult)
@router.post("/modelling/convert", response_model=ModellingResult)
async def model_equation_endpoint(payload: ModellingRequest) -> ModellingResult:
    """Convert a supported reciprocal relationship into polynomial form and optionally solve it."""
    return model_reciprocal_expression(
        payload.expression,
        solve_resulting=payload.solve_resulting,
    )
