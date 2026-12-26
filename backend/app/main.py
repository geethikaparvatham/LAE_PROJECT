"""FastAPI application entry point for the Reciprocal Equation Solver and Mathematical Analysis System."""

from __future__ import annotations

import logging
import os

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.routes import analysis, graph, modelling, solver, verification
from app.utils.validators import ExpressionValidationError

logger = logging.getLogger("reciprocal_solver")

app = FastAPI(
    title="Reciprocal Equation Solver and Mathematical Analysis System API",
    description="Symbolic & numerical mathematics backend powered by SymPy, NumPy, SciPy, and Matplotlib.",
    version="1.0.0",
)

# Configure CORS for local development and optional custom origins.
default_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]
extra_origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "").split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=default_origins + extra_origins,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Real-Roots-Count", "X-Complex-Roots-Count", "X-Plot-Range"],
)


@app.exception_handler(ExpressionValidationError)
async def expression_validation_handler(_request: Request, exc: ExpressionValidationError) -> JSONResponse:
    return JSONResponse(
        status_code=400,
        content={
            "error": "Invalid Equation",
            "detail": str(exc),
            "code": "VALIDATION_ERROR",
        },
    )


@app.exception_handler(RequestValidationError)
async def request_validation_handler(_request: Request, exc: RequestValidationError) -> JSONResponse:
    first_err = exc.errors()[0] if exc.errors() else {}
    msg = first_err.get("msg", "Request payload validation failed.")
    return JSONResponse(
        status_code=422,
        content={
            "error": "Invalid Request",
            "detail": msg,
            "code": "INVALID_REQUEST",
        },
    )


@app.exception_handler(Exception)
async def generic_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
    # Log details server-side only; never leak stack traces to the client.
    logger.exception("Unhandled error while processing request: %s", exc)
    return JSONResponse(
        status_code=500,
        content={
            "error": "Computation Error",
            "detail": "An unexpected error occurred while processing the mathematical expression. Please verify the input and try again.",
            "code": "INTERNAL_ERROR",
        },
    )


@app.get("/api/health", tags=["Health"])
async def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "reciprocal-equation-solver"}


app.include_router(analysis.router)
app.include_router(solver.router)
app.include_router(graph.router)
app.include_router(modelling.router)
app.include_router(verification.router)
