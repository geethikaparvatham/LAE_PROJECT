"""Equation modelling service converting reciprocal/rational expressions to polynomial form."""

from __future__ import annotations

import sympy as sp

from app.schemas.equation_schema import ConversionStep, ModellingResult
from app.services.parser_service import (
    X_SYMBOL,
    format_expr_latex,
    format_expr_text,
    format_standard_equation,
    parse_polynomial_equation,
    parse_rational_equation,
)
from app.services.solver_service import solve_polynomial


def _collect_denominators(expr: sp.Expr) -> list[sp.Expr]:
    """Collect denominator factors involving x from the original expression before cancellation."""
    denoms: list[sp.Expr] = []
    for atom in expr.atoms(sp.Pow):
        base, exp = atom.as_base_exp()
        if base.has(X_SYMBOL) and exp.is_negative:
            den_factor = sp.expand(base ** (-exp))
            if den_factor not in denoms:
                denoms.append(den_factor)
    return denoms


def model_reciprocal_expression(raw: str, *, solve_resulting: bool = True) -> ModellingResult:
    """Convert a supported reciprocal or rational expression in x into standard polynomial form."""
    parsed = parse_rational_equation(raw)
    warnings = list(parsed.warnings)
    steps: list[ConversionStep] = []

    lhs_tex = format_expr_latex(parsed.lhs_expr)
    rhs_tex = format_expr_latex(parsed.rhs_expr)

    # Step 1: Original relationship
    steps.append(
        ConversionStep(
            step_number=1,
            title="Original Mathematical Relationship",
            description="Start from the entered expression or equation in x.",
            latex=f"{lhs_tex} = {rhs_tex}",
        )
    )

    # Step 2: Move all terms to one side
    diff_expr = parsed.diff_expr
    diff_tex = format_expr_latex(diff_expr)
    steps.append(
        ConversionStep(
            step_number=2,
            title="Bring All Terms to One Side",
            description="Subtract the right-hand side from the left-hand side so the expression equals 0.",
            latex=f"{diff_tex} = 0",
        )
    )

    # Step 3: Domain restrictions from denominators BEFORE cancellation
    raw_denoms = _collect_denominators(diff_expr)
    excluded_vals_expr: list[sp.Expr] = []
    for d in raw_denoms:
        try:
            d_poly = sp.Poly(sp.expand(d), X_SYMBOL)
            if d_poly.degree() >= 1:
                for r_val in sp.roots(d_poly).keys():
                    if not any(sp.simplify(r_val - existing) == 0 for existing in excluded_vals_expr):
                        excluded_vals_expr.append(sp.simplify(r_val))
        except Exception:
            pass

    # Also include denominator roots from together(diff_expr)
    together_expr = sp.together(diff_expr)
    raw_num, raw_den = sp.fraction(together_expr)
    raw_den_exp = sp.expand(raw_den)
    if raw_den_exp.has(X_SYMBOL):
        try:
            d_poly = sp.Poly(raw_den_exp, X_SYMBOL)
            for r_val in sp.roots(d_poly).keys():
                if not any(sp.simplify(r_val - existing) == 0 for existing in excluded_vals_expr):
                    excluded_vals_expr.append(sp.simplify(r_val))
        except Exception:
            pass

    excluded_txt = [format_expr_text(v) for v in excluded_vals_expr]
    excluded_tex = [format_expr_latex(v) for v in excluded_vals_expr]

    if excluded_tex:
        domain_tex = ", \\quad ".join(f"x \\neq {v}" for v in excluded_tex)
        domain_desc = "Denominators cannot be zero; record these excluded domain values so extraneous roots are detected."
    else:
        domain_tex = "x \\in \\mathbb{C} \\; (\\text{no variable denominator})"
        domain_desc = "No variable appears in any denominator, so there are no excluded values."

    steps.append(
        ConversionStep(
            step_number=3,
            title="Identify Domain Restrictions",
            description=domain_desc,
            latex=domain_tex,
        )
    )

    # Step 4: Combine over common denominator
    num_exp = sp.expand(raw_num)
    den_exp = sp.expand(raw_den)

    # Clear numeric denominator factors too (e.g., 5/2 -> multiply through by 2) for clean polynomial coefficients.
    cleared_expr = sp.together(diff_expr)
    c_num, c_den = sp.fraction(cleared_expr)
    c_num_exp = sp.expand(c_num)
    c_den_exp = sp.expand(c_den)

    steps.append(
        ConversionStep(
            step_number=4,
            title="Combine Over a Common Denominator",
            description="Combine all rational and polynomial terms into a single fraction.",
            latex=rf"\frac{{{format_expr_latex(c_num_exp)}}}{{{format_expr_latex(c_den_exp)}}} = 0",
        )
    )

    # Step 5: Cancel common factors (tracking any removed factors in warnings) and extract numerator
    cancelled = sp.cancel(cleared_expr)
    final_num, final_den = sp.fraction(cancelled)
    final_num_exp = sp.expand(final_num)
    final_den_exp = sp.expand(final_den)

    cancelled_domain_factor = (
        bool(excluded_vals_expr) and not final_den_exp.has(X_SYMBOL)
    ) or (
        sp.simplify(final_den_exp - c_den_exp) != 0 and c_den_exp.has(X_SYMBOL)
    )
    if cancelled_domain_factor:
        warnings.append(
            f"A common factor involving excluded domain value(s) (x ≠ {', '.join(excluded_txt)}) was cancelled "
            "during simplification; excluded values are NOT valid solutions of the original equation."
        )

    # Ensure standard sign convention (positive leading coefficient where possible).
    if final_num_exp != 0:
        n_poly = sp.Poly(final_num_exp, X_SYMBOL)
        lead_num = float(sp.N(n_poly.LC(), 20).as_real_imag()[0])
        if lead_num < 0:
            final_num_exp = sp.expand(-final_num_exp)

    poly_eq_txt, poly_eq_tex = format_standard_equation(final_num_exp)
    poly_tex = poly_eq_tex.rsplit(" = 0", 1)[0] if poly_eq_tex.endswith(" = 0") else poly_eq_tex

    steps.append(
        ConversionStep(
            step_number=5,
            title="Clear the Denominator",
            description=(
                f"Multiply both sides by {format_expr_text(final_den_exp)} (valid for the permitted domain) to isolate the numerator polynomial."
                if final_den_exp != 1
                else "No denominator remains to clear."
            ),
            latex=f"{format_expr_latex(final_num_exp)} = 0",
        )
    )

    steps.append(
        ConversionStep(
            step_number=6,
            title="Standard Polynomial Form",
            description="Write the resulting polynomial in descending powers of x, ready for reciprocal analysis and solving.",
            latex=poly_eq_tex,
        )
    )

    solution = None
    extraneous: list[str] = []
    if solve_resulting:
        poly_parsed = parse_polynomial_equation(poly_eq_txt)
        solution = solve_polynomial(poly_parsed)

        # Check for extraneous roots that violate excluded domain values.
        if excluded_vals_expr:
            for r in solution.roots:
                r_c = complex(r.real, r.imag)
                for ev in excluded_vals_expr:
                    ev_val = sp.N(ev, 25)
                    re, im = ev_val.as_real_imag()
                    if abs(r_c - complex(float(re), float(im))) < 1e-8:
                        extraneous.append(format_expr_text(ev))
            if extraneous:
                warnings.append(
                    f"Extraneous root(s) detected: x = {', '.join(extraneous)}. "
                    "These satisfy the polynomial numerator but make an original denominator equal to 0, so they are NOT valid solutions of the original relationship."
                )

    return ModellingResult(
        original_expression=raw.strip(),
        standard_equation=f"{format_expr_text(diff_expr)} = 0",
        standard_equation_latex=f"{diff_tex} = 0",
        polynomial_equation=poly_eq_txt,
        polynomial_latex=poly_tex,
        common_denominator=format_expr_text(c_den_exp),
        common_denominator_latex=format_expr_latex(c_den_exp),
        excluded_values=excluded_txt,
        excluded_values_latex=excluded_tex,
        extraneous_roots=extraneous,
        conversion_steps=steps,
        solution=solution,
        warnings=warnings,
    )
