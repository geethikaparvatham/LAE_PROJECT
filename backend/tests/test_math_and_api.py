"""Comprehensive unit and API integration tests for Equatrix backend."""

from __future__ import annotations

import base64
import math
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Ensure backend/ is importable regardless of cwd.
BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app  # noqa: E402
from app.services.parser_service import parse_polynomial_equation  # noqa: E402
from app.services.reciprocal_service import analyze_polynomial  # noqa: E402
from app.services.solver_service import solve_polynomial  # noqa: E402
from app.services.modelling_service import model_reciprocal_expression  # noqa: E402
from app.utils.validators import ExpressionValidationError  # noqa: E402

client = TestClient(app)


# ---------------------------------------------------------------------------
# Classification & Reciprocal Analysis
# ---------------------------------------------------------------------------

def test_even_reciprocal_complex_repeated():
    parsed = parse_polynomial_equation("x^4 + 2x^3 + 3x^2 + 2x + 1 = 0")
    result = solve_polynomial(parsed)

    assert result.analysis.classification == "reciprocal"
    assert result.analysis.is_reciprocal is True
    assert result.analysis.is_anti_reciprocal is False
    assert result.analysis.parity == "even"
    assert result.analysis.degree == 4
    assert result.analysis.substitution_applicable is True
    assert result.transformation.used_reciprocal_substitution is True
    assert result.real_roots_count == 0
    assert result.complex_roots_count == 4
    assert len(result.roots) == 2
    assert all(r.multiplicity == 2 for r in result.roots)
    assert all(r.verified for r in result.roots)
    assert all(r.verification_type == "exact_symbolic" for r in result.roots)
    assert result.verification_summary["reciprocal_pairs_verified"] is True
    assert len(result.steps) == 10


def test_even_reciprocal_four_real_roots():
    parsed = parse_polynomial_equation("x^4 - 10x^3 + 26x^2 - 10x + 1 = 0")
    result = solve_polynomial(parsed)

    assert result.analysis.classification == "reciprocal"
    assert result.transformation.used_reciprocal_substitution is True
    assert result.real_roots_count == 4
    assert result.complex_roots_count == 0
    assert result.verification_summary["all_verified"] is True
    assert result.verification_summary["reciprocal_pairs_verified"] is True

    xs = sorted(r.real for r in result.roots)
    expected = sorted([2 - math.sqrt(3), 2 + math.sqrt(3), 3 - 2 * math.sqrt(2), 3 + 2 * math.sqrt(2)])
    for got, exp in zip(xs, expected):
        assert abs(got - exp) < 1e-8


def test_odd_reciprocal_cubic():
    parsed = parse_polynomial_equation("x^3 + 2x^2 + 2x + 1 = 0")
    result = solve_polynomial(parsed)

    assert result.analysis.classification == "reciprocal"
    assert result.analysis.parity == "odd"
    assert "-1" in result.analysis.guaranteed_roots
    assert result.real_roots_count == 1
    assert result.complex_roots_count == 2
    assert any(abs(r.real + 1.0) < 1e-9 and r.is_real for r in result.roots)
    assert result.verification_summary["all_verified"] is True
    assert result.verification_summary["reciprocal_pairs_verified"] is True


def test_even_anti_reciprocal_x4_minus_1():
    parsed = parse_polynomial_equation("x^4 - 1 = 0")
    result = solve_polynomial(parsed)

    assert result.analysis.classification == "anti_reciprocal"
    assert result.analysis.is_anti_reciprocal is True
    assert result.analysis.is_reciprocal is False
    assert result.analysis.parity == "even"
    assert set(result.analysis.guaranteed_roots) == {"1", "-1"}
    assert result.real_roots_count == 2
    assert result.complex_roots_count == 2
    assert result.verification_summary["all_verified"] is True
    assert result.verification_summary["reciprocal_pairs_verified"] is True


def test_odd_anti_reciprocal_degree_5():
    parsed = parse_polynomial_equation("x^5 - 1 = 0")
    result = solve_polynomial(parsed)

    assert result.analysis.classification == "anti_reciprocal"
    assert result.analysis.parity == "odd"
    assert result.analysis.guaranteed_roots == ["1"]
    assert result.transformation.used_reciprocal_substitution is True
    assert result.real_roots_count == 1
    assert result.complex_roots_count == 4
    assert result.verification_summary["all_verified"] is True
    assert result.verification_summary["reciprocal_pairs_verified"] is True


def test_degree_6_anti_reciprocal():
    parsed = parse_polynomial_equation("x^6 + 2x^5 + x^4 - x^2 - 2x - 1 = 0")
    result = solve_polynomial(parsed)

    assert result.analysis.classification == "anti_reciprocal"
    assert result.analysis.degree == 6
    assert result.transformation.used_reciprocal_substitution is True
    assert result.real_roots_count + result.complex_roots_count == 6
    assert result.verification_summary["all_verified"] is True


def test_degree_6_even_reciprocal():
    parsed = parse_polynomial_equation("x^6 - 1 = 0")
    result = solve_polynomial(parsed)
    assert result.analysis.classification == "anti_reciprocal"
    assert result.verification_summary["all_verified"] is True

    parsed2 = parse_polynomial_equation("x^6 + 1 = 0")
    result2 = solve_polynomial(parsed2)
    assert result2.analysis.classification == "reciprocal"
    assert result2.transformation.used_reciprocal_substitution is True
    assert result2.complex_roots_count == 6
    assert result2.verification_summary["all_verified"] is True


def test_irrational_and_decimal_coefficients():
    parsed = parse_polynomial_equation("sqrt(2)x^2 + 3x + sqrt(2) = 0")
    result = solve_polynomial(parsed)
    assert result.analysis.classification == "reciprocal"
    assert result.real_roots_count == 2
    assert result.verification_summary["all_verified"] is True

    parsed_dec = parse_polynomial_equation("0.5x^2 - 1.25x + 0.5 = 0")
    result_dec = solve_polynomial(parsed_dec)
    assert result_dec.analysis.classification == "reciprocal"
    xs = sorted(r.real for r in result_dec.roots)
    assert abs(xs[0] - 0.5) < 1e-9
    assert abs(xs[1] - 2.0) < 1e-9


def test_non_reciprocal_quadratic_never_uses_substitution():
    parsed = parse_polynomial_equation("x^2 - 3x + 2 = 0")
    result = solve_polynomial(parsed)

    assert result.analysis.classification == "non_reciprocal"
    assert result.analysis.substitution_applicable is False
    assert result.transformation.used_reciprocal_substitution is False
    assert sorted(r.real for r in result.roots) == [1.0, 2.0]
    assert result.verification_summary["all_verified"] is True


def test_visually_symmetric_mixed_signs_not_reciprocal():
    parsed = parse_polynomial_equation("x^4 + 2x^3 + 3x^2 - 2x + 1 = 0")
    analysis = analyze_polynomial(parsed)
    assert analysis.classification == "non_reciprocal"
    assert analysis.is_reciprocal is False
    assert analysis.is_anti_reciprocal is False
    assert "mix" in analysis.symmetry_pattern.lower() or "mixed" in analysis.explanation.lower()


def test_missing_term_breaks_symmetry():
    parsed = parse_polynomial_equation("x^4 + 2x^2 + 2x + 1 = 0")
    analysis = analyze_polynomial(parsed)
    assert analysis.classification == "non_reciprocal"
    assert analysis.coefficients[1].coefficient == "0"  # x^3 term missing


def test_zero_constant_term_handled_rigorously():
    parsed = parse_polynomial_equation("x^4 + 2x^3 + 2x^2 + x = 0")
    result = solve_polynomial(parsed)

    assert result.analysis.classification == "not_applicable_zero_constant"
    assert result.analysis.is_reciprocal is False
    assert result.analysis.factored_reciprocal_info is not None
    assert result.analysis.factored_reciprocal_info.reduced_classification == "reciprocal"
    assert any(abs(r.real) < 1e-9 and r.is_real for r in result.roots)
    assert result.verification_summary["all_verified"] is True


def test_zero_and_constant_polynomials():
    zero_res = solve_polynomial(parse_polynomial_equation("0 = 0"))
    assert zero_res.analysis.classification == "zero_polynomial"
    assert zero_res.solution_status == "infinitely_many_solutions"

    zero_cancel = solve_polynomial(parse_polynomial_equation("x^2 - x^2 = 0"))
    assert zero_cancel.analysis.classification == "zero_polynomial"

    const_res = solve_polynomial(parse_polynomial_equation("5 = 0"))
    assert const_res.analysis.classification == "constant_polynomial"
    assert const_res.solution_status == "no_solution"
    assert const_res.roots == []


def test_repeated_roots_multiplicity():
    res1 = solve_polynomial(parse_polynomial_equation("(x - 1)^4 = 0"))
    assert res1.analysis.classification == "reciprocal"
    assert len(res1.roots) == 1
    assert res1.roots[0].multiplicity == 4
    assert abs(res1.roots[0].real - 1.0) < 1e-9

    res2 = solve_polynomial(parse_polynomial_equation("(x + 1)^3 = 0"))
    assert res2.analysis.classification == "reciprocal"
    assert len(res2.roots) == 1
    assert res2.roots[0].multiplicity == 3
    assert abs(res2.roots[0].real + 1.0) < 1e-9


def test_irreducible_quintic_numerical_fallback():
    res = solve_polynomial(parse_polynomial_equation("x^5 - x - 1 = 0"))
    assert res.analysis.classification == "non_reciprocal"
    assert res.transformation.used_reciprocal_substitution is False
    assert res.real_roots_count == 1
    assert res.complex_roots_count == 4
    assert res.verification_summary["all_verified"] is True


def test_expression_without_equals_and_nonzero_rhs():
    parsed1 = parse_polynomial_equation("x^2 - 5x + 6")
    assert parsed1.had_equals_sign is False
    assert len(parsed1.warnings) >= 1
    assert sorted(r.real for r in solve_polynomial(parsed1).roots) == [2.0, 3.0]

    parsed2 = parse_polynomial_equation("x^4 + 2x^3 + 3x^2 = -2x - 1")
    res2 = solve_polynomial(parsed2)
    assert res2.analysis.classification == "reciprocal"
    assert res2.verification_summary["all_verified"] is True


# ---------------------------------------------------------------------------
# Validation & Security Rejection
# ---------------------------------------------------------------------------

@pytest.mark.parametrize(
    "bad_input",
    [
        "",
        "   ",
        "x = 1 = 2",
        "x^2 + (2x + 1 = 0",
        "sin(x) = 0",
        "2^x - 4 = 0",
        "sqrt(x) = 2",
        "y^2 + 1 = 0",
        "x + 1/x = 2",
        "x^99 = 0",
        "__import__('os').system('echo hi')",
        "x^2 + = 0",
    ],
)
def test_invalid_inputs_rejected(bad_input):
    with pytest.raises(ExpressionValidationError):
        parse_polynomial_equation(bad_input)


# ---------------------------------------------------------------------------
# Equation Modelling
# ---------------------------------------------------------------------------

def test_modelling_reciprocal_conversion():
    res = model_reciprocal_expression("x^2 + 1/x^2 - 3(x + 1/x) + 4 = 0", solve_resulting=True)
    assert "0" in res.excluded_values
    assert res.solution is not None
    assert res.solution.analysis.classification == "reciprocal"
    assert res.solution.analysis.degree == 4
    assert res.solution.verification_summary["all_verified"] is True
    assert len(res.conversion_steps) == 6


def test_modelling_x_plus_inv_x():
    res = model_reciprocal_expression("x + 1/x = 5/2", solve_resulting=True)
    assert "0" in res.excluded_values
    assert res.solution is not None
    xs = sorted(r.real for r in res.solution.roots)
    assert abs(xs[0] - 0.5) < 1e-9
    assert abs(xs[1] - 2.0) < 1e-9


def test_modelling_extraneous_root_detection():
    res = model_reciprocal_expression("(x^2 - 1)/(x - 1) = 0", solve_resulting=True)
    assert "1" in res.excluded_values
    assert len(res.warnings) >= 1
    assert res.solution is not None
    assert [r.real for r in res.solution.roots] == [-1.0]

    # Common factor (x - 1) cancels to 1 = 0 (no solution), never returning the excluded x = 1!
    res_ext = model_reciprocal_expression("x/(x - 1) = 1/(x - 1)", solve_resulting=True)
    assert "1" in res_ext.excluded_values
    assert res_ext.polynomial_equation == "1 = 0"
    assert res_ext.solution is not None
    assert res_ext.solution.solution_status == "no_solution"
    assert res_ext.solution.roots == []
    assert any("cancelled" in w.lower() for w in res_ext.warnings)


def test_modelling_x_plus_inv_x_equals_minus_1():
    res = model_reciprocal_expression("x + 1/x = -1", solve_resulting=True)
    assert res.polynomial_equation == "x^2 + x + 1 = 0"
    assert "0" in res.excluded_values
    assert res.solution is not None
    assert res.solution.analysis.classification == "reciprocal"
    assert res.solution.complex_roots_count == 2
    assert res.solution.verification_summary["all_verified"] is True


def test_negative_coefficients_reciprocal_and_non_reciprocal():
    res = solve_polynomial(parse_polynomial_equation("-x^4 + 10x^3 - 26x^2 + 10x - 1 = 0"))
    assert res.analysis.classification == "reciprocal"
    assert res.real_roots_count == 4
    assert res.verification_summary["all_verified"] is True

    res_anti = solve_polynomial(parse_polynomial_equation("-2x^3 + 3x^2 - 3x + 2 = 0"))
    assert res_anti.analysis.classification == "anti_reciprocal"
    assert res_anti.verification_summary["all_verified"] is True


# ---------------------------------------------------------------------------
# REST API Integration Tests
# ---------------------------------------------------------------------------

def test_api_health_and_examples():
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"

    ex = client.get("/api/examples")
    assert ex.status_code == 200
    assert len(ex.json()) >= 3


def test_api_analyze_and_solve_endpoints():
    r1 = client.post("/api/analyze", json={"equation": "x^4 + 2x^3 + 3x^2 + 2x + 1 = 0"})
    assert r1.status_code == 200
    assert r1.json()["classification"] == "reciprocal"

    r2 = client.post("/api/solve", json={"equation": "x^3 + 2x^2 + 2x + 1 = 0"})
    assert r2.status_code == 200
    body = r2.json()
    assert len(body["steps"]) == 10
    assert body["verification_summary"]["all_verified"] is True


def test_api_error_handling_no_stack_trace():
    r = client.post("/api/solve", json={"equation": "sin(x) + 1 = 0"})
    assert r.status_code == 400
    body = r.json()
    assert body["code"] == "VALIDATION_ERROR"
    assert "Traceback" not in str(body)
    assert "sin" in body["detail"].lower()


def test_api_graph_and_matplotlib_png():
    r_data = client.post("/api/graph", json={"equation": "x^4 + 2x^3 + 3x^2 + 2x + 1 = 0"})
    assert r_data.status_code == 200
    g = r_data.json()
    assert len(g["x_values"]) == 500
    assert len(g["real_roots"]) == 0
    assert len(g["complex_roots"]) == 2  # 2 distinct complex roots (each mult. 2)

    r_bad = client.post("/api/graph", json={"equation": "x^2 - 1 = 0", "x_min": 5, "x_max": -5})
    assert r_bad.status_code == 400

    r_img = client.post("/api/graph/plot-image", json={"equation": "x^4 - 10x^3 + 26x^2 - 10x + 1 = 0"})
    assert r_img.status_code == 200
    img_b64 = r_img.json()["image_base64"]
    raw_bytes = base64.b64decode(img_b64)
    assert raw_bytes.startswith(b"\x89PNG\r\n\x1a\n")


def test_api_model_endpoint():
    r = client.post("/api/model", json={"expression": "x^3 + 1/x^3 = 18", "solve_resulting": True})
    assert r.status_code == 200
    data = r.json()
    assert data["solution"]["analysis"]["classification"] == "reciprocal"
    assert data["solution"]["analysis"]["degree"] == 6
    assert data["solution"]["verification_summary"]["all_verified"] is True


def test_api_canonical_endpoints_all_present():
    # POST /api/analysis/analyze
    r_a = client.post("/api/analysis/analyze", json={"equation": "x^4 + 2x^3 + 3x^2 + 2x + 1 = 0"})
    assert r_a.status_code == 200
    assert r_a.json()["classification"] == "reciprocal"

    # POST /api/solver/solve
    r_s = client.post("/api/solver/solve", json={"equation": "x^4 + 2x^3 + 3x^2 + 2x + 1 = 0"})
    assert r_s.status_code == 200
    assert len(r_s.json()["steps"]) == 10
    assert r_s.json()["verification_summary"]["all_verified"] is True

    # POST /api/modelling/convert
    r_m = client.post("/api/modelling/convert", json={"expression": "x + 1/x = -1", "solve_resulting": True})
    assert r_m.status_code == 200
    assert r_m.json()["polynomial_equation"] == "x^2 + x + 1 = 0"
    assert "0" in r_m.json()["excluded_values"]

    # POST /api/graph/generate (direct image/png bytes)
    r_g = client.post("/api/graph/generate", json={"equation": "x^2 - 3x + 2 = 0", "x_min": -1, "x_max": 4})
    assert r_g.status_code == 200
    assert r_g.headers["content-type"] == "image/png"
    assert r_g.content.startswith(b"\x89PNG\r\n\x1a\n")
    assert r_g.headers["x-real-roots-count"] == "2"
    assert r_g.headers["x-complex-roots-count"] == "0"


def test_api_verification_verify_endpoint():
    # Exact symbolic complex roots for x^4 + 2x^3 + 3x^2 + 2x + 1 = 0
    r_ok = client.post(
        "/api/verification/verify",
        json={
            "equation": "x^4 + 2x^3 + 3x^2 + 2x + 1 = 0",
            "roots": ["-1/2 + sqrt(3)*i/2", "-1/2 - sqrt(3)*i/2"],
        },
    )
    assert r_ok.status_code == 200
    body = r_ok.json()
    assert body["verification_summary"]["all_verified"] is True
    assert all(r["verification_type"] == "exact_symbolic" for r in body["roots"])
    assert all(not r["is_real"] for r in body["roots"])

    # Invalid candidate root (not a root of x^2 - 3x + 2)
    r_false = client.post(
        "/api/verification/verify",
        json={"equation": "x^2 - 3x + 2 = 0", "roots": ["1", "5"]},
    )
    assert r_false.status_code == 200
    assert r_false.json()["roots"][0]["verified"] is True
    assert r_false.json()["roots"][1]["verified"] is False
    assert r_false.json()["verification_summary"]["failed_count"] == 1

    # Omitting roots verifies all computed roots automatically
    r_auto = client.post("/api/verification/verify", json={"equation": "x^3 + 2x^2 + 2x + 1 = 0"})
    assert r_auto.status_code == 200
    assert r_auto.json()["verification_summary"]["all_verified"] is True
    assert len(r_auto.json()["roots"]) == 3

    # Reject unsafe candidate root expressions
    r_bad = client.post(
        "/api/verification/verify",
        json={"equation": "x^2 - 1 = 0", "roots": ["__import__('os').system('ls')"]},
    )
    assert r_bad.status_code == 400
    assert "Traceback" not in r_bad.text
