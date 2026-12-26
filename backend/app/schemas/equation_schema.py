"""Pydantic schemas for request validation and structured API responses."""

from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


# ---------------------------------------------------------------------------
# Request Models
# ---------------------------------------------------------------------------

class EquationRequest(BaseModel):
    equation: str = Field(..., min_length=1, max_length=500, description="Polynomial equation or expression in x")


class GraphRequest(BaseModel):
    equation: str = Field(..., min_length=1, max_length=500, description="Polynomial equation or expression in x")
    x_min: Optional[float] = Field(default=None, description="Optional lower x bound for plotting")
    x_max: Optional[float] = Field(default=None, description="Optional upper x bound for plotting")
    num_points: int = Field(default=500, ge=100, le=2000, description="Number of sampled points along the curve")


class ModellingRequest(BaseModel):
    expression: str = Field(
        ...,
        min_length=1,
        max_length=500,
        description="Reciprocal or rational relationship in x to convert into polynomial form",
    )
    solve_resulting: bool = Field(
        default=True,
        description="Whether to also analyze and solve the resulting polynomial",
    )


class VerifyRootsRequest(BaseModel):
    equation: str = Field(..., min_length=1, max_length=500, description="Polynomial equation in x")
    roots: Optional[list[str]] = Field(
        default=None,
        max_length=40,
        description=(
            "Optional list of candidate root expressions (real or complex, e.g. '-1', '2 + sqrt(3)', "
            "'-1/2 + sqrt(3)*i/2'). If omitted, the backend solves the equation and verifies every root."
        ),
    )


class VerifyRootsResponse(BaseModel):
    equation: str
    standard_form: str
    standard_form_latex: str
    degree: Optional[int]
    roots: list[RootInfo]
    verification_summary: dict[str, Any]


# ---------------------------------------------------------------------------
# Shared Data Models
# ---------------------------------------------------------------------------

class CoefficientItem(BaseModel):
    degree: int
    coefficient: str
    coefficient_latex: str
    coefficient_numeric: float


class SymmetryPair(BaseModel):
    high_degree: int
    low_degree: int
    high_coeff: str
    high_coeff_latex: str
    low_coeff: str
    low_coeff_latex: str
    relation: Literal["equal", "opposite", "middle_term", "middle_zero", "mismatch"]
    matches_reciprocal: bool
    matches_anti_reciprocal: bool


class FactoredReciprocalInfo(BaseModel):
    zero_factor_power: int
    reduced_equation: str
    reduced_latex: str
    reduced_degree: int
    reduced_classification: str
    reduced_classification_label: str
    note: str


class AnalysisResult(BaseModel):
    original_input: str
    had_equals_sign: bool
    standard_form: str
    standard_form_latex: str
    polynomial_latex: str
    degree: Optional[int]
    leading_coefficient: Optional[str]
    constant_term: Optional[str]
    coefficients: list[CoefficientItem]
    symmetry_pattern: str
    symmetry_pairs: list[SymmetryPair]
    classification: Literal[
        "reciprocal",
        "anti_reciprocal",
        "non_reciprocal",
        "zero_polynomial",
        "constant_polynomial",
        "not_applicable_zero_constant",
    ]
    classification_label: str
    reciprocal_type: Optional[str] = None
    parity: Optional[Literal["even", "odd"]] = None
    is_reciprocal: bool
    is_anti_reciprocal: bool
    reciprocal_check_latex: Optional[str] = None
    explanation: str
    properties: list[str]
    guaranteed_roots: list[str]
    substitution_applicable: bool
    substitution_reason: str
    factored_reciprocal_info: Optional[FactoredReciprocalInfo] = None
    warnings: list[str] = Field(default_factory=list)


class RootInfo(BaseModel):
    index: int
    exact: Optional[str] = None
    exact_latex: Optional[str] = None
    numeric_display: str
    real: float
    imag: float
    is_real: bool
    multiplicity: int
    source: str
    verification_type: Literal["exact_symbolic", "high_precision_numerical", "numerical", "identity", "skipped"]
    verified: bool
    residual_display: str
    residual_abs: Optional[float] = None
    tolerance_used: float
    reciprocal_pair_index: Optional[int] = None
    reciprocal_relation_note: Optional[str] = None


class SubStep(BaseModel):
    label: str
    description: str
    latex: Optional[str] = None


class SolutionStep(BaseModel):
    step_number: int
    title: str
    description: str
    latex: Optional[str] = None
    substeps: list[SubStep] = Field(default_factory=list)
    method_note: Optional[str] = None


class TransformationSummary(BaseModel):
    used_reciprocal_substitution: bool
    variable_definition: Optional[str] = None
    reduced_polynomial_latex: Optional[str] = None
    transformed_equation_latex: Optional[str] = None
    y_roots: list[dict[str, Any]] = Field(default_factory=list)
    factored_out: list[str] = Field(default_factory=list)


class SolveResult(BaseModel):
    analysis: AnalysisResult
    method_used: str
    method_code: str
    method_explanation: str
    factorization: Optional[str] = None
    factorization_latex: Optional[str] = None
    solution_status: Literal["solved", "infinitely_many_solutions", "no_solution", "partial_numerical"]
    roots: list[RootInfo]
    real_roots_count: int
    complex_roots_count: int
    transformation: TransformationSummary
    steps: list[SolutionStep]
    verification_summary: dict[str, Any]
    final_answer_latex: str
    final_answer_text: str


class PlotPoint(BaseModel):
    x: float
    y: float


class RealRootMarker(BaseModel):
    x: float
    y: float = 0.0
    label: str
    exact_latex: Optional[str] = None
    multiplicity: int
    verified: bool


class ComplexRootMarker(BaseModel):
    real: float
    imag: float
    magnitude: float
    label: str
    exact_latex: Optional[str] = None
    multiplicity: int
    verified: bool
    reciprocal_pair_index: Optional[int] = None


class GraphResult(BaseModel):
    equation: str
    polynomial_latex: str
    degree: Optional[int]
    classification_label: str
    x_min: float
    x_max: float
    y_min: float
    y_max: float
    auto_x_min: float
    auto_x_max: float
    x_values: list[float]
    y_values: list[Optional[float]]
    real_roots: list[RealRootMarker]
    complex_roots: list[ComplexRootMarker]
    is_constant_or_zero: bool
    note: Optional[str] = None


class GraphImageResult(BaseModel):
    equation: str
    image_base64: str
    mime_type: str = "image/png"


class ConversionStep(BaseModel):
    step_number: int
    title: str
    description: str
    latex: str


class ModellingResult(BaseModel):
    original_expression: str
    standard_equation: str
    standard_equation_latex: str
    polynomial_equation: str
    polynomial_latex: str
    common_denominator: str
    common_denominator_latex: str
    excluded_values: list[str]
    excluded_values_latex: list[str]
    extraneous_roots: list[str]
    conversion_steps: list[ConversionStep]
    solution: Optional[SolveResult] = None
    warnings: list[str] = Field(default_factory=list)


class ExampleEquation(BaseModel):
    id: str
    label: str
    equation: str
    category: str
    description: str


class ErrorResponse(BaseModel):
    error: str
    detail: str
    code: str
