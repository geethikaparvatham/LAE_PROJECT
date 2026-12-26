"""Mathematical solver supporting reciprocal substitution, symbolic solving, and numerical fallbacks."""

from __future__ import annotations

import cmath
import numpy as np
import sympy as sp

from app.schemas.equation_schema import (
    AnalysisResult,
    RootInfo,
    SolutionStep,
    SolveResult,
    SubStep,
    TransformationSummary,
)
from app.services.parser_service import (
    ParsedPolynomial,
    X_SYMBOL,
    format_expr_latex,
    format_expr_text,
    format_standard_equation,
)
from app.services.reciprocal_service import analyze_polynomial
from app.services.verification_service import RawRoot, format_complex_display, verify_roots

Y_SYMBOL = sp.Symbol("y")


def _safe_simplify_expr(expr: sp.Expr) -> sp.Expr:
    """Simplify expression safely without hanging on very large radical trees."""
    if expr.count_ops() > 50:
        return expr
    try:
        simplified = sp.simplify(expr)
        return simplified
    except Exception:
        return expr


def _to_complex(expr: sp.Expr) -> complex:
    val = sp.N(expr, 30)
    re, im = val.as_real_imag()
    return complex(float(re), float(im))


def _is_close_complex(a: complex, b: complex, tol: float = 1e-7) -> bool:
    return abs(a - b) <= tol * max(1.0, abs(a), abs(b))


def _merge_raw_roots(raw_roots: list[RawRoot]) -> list[RawRoot]:
    """Merge duplicate roots (exact or numerically identical) by summing multiplicities."""
    merged: list[RawRoot] = []
    for candidate in raw_roots:
        matched = False
        for existing in merged:
            if candidate.exact is not None and existing.exact is not None:
                try:
                    if candidate.exact == existing.exact or sp.simplify(candidate.exact - existing.exact) == 0:
                        existing.multiplicity += candidate.multiplicity
                        matched = True
                        break
                except Exception:
                    pass
            if _is_close_complex(candidate.numeric, existing.numeric, tol=1e-7):
                # Prefer keeping an exact representation if one exists.
                if existing.exact is None and candidate.exact is not None:
                    existing.exact = candidate.exact
                    existing.numeric = candidate.numeric
                    existing.source = candidate.source
                existing.multiplicity += candidate.multiplicity
                matched = True
                break
        if not matched:
            merged.append(candidate)

    # Sort: real roots first (ascending), then complex roots by real part then imag part descending.
    def sort_key(r: RawRoot):
        is_real = abs(r.numeric.imag) < 1e-9
        return (0 if is_real else 1, round(r.numeric.real, 8), -round(r.numeric.imag, 8))

    merged.sort(key=sort_key)
    return merged


def _build_power_sum_poly(max_k: int) -> dict[int, sp.Expr]:
    """Return mapping k -> T_k(y) such that T_k(x + 1/x) = x^k + x^(-k)."""
    power_sums: dict[int, sp.Expr] = {0: sp.Integer(2)}
    if max_k >= 1:
        power_sums[1] = Y_SYMBOL
    if max_k >= 2:
        power_sums[2] = Y_SYMBOL**2 - 2
    for k in range(3, max_k + 1):
        power_sums[k] = sp.expand(Y_SYMBOL * power_sums[k - 1] - power_sums[k - 2])
    return power_sums


def _numeric_roots_poly(poly: sp.Poly) -> list[tuple[complex, int]]:
    """Compute all roots numerically using SymPy nroots with NumPy companion-matrix fallback."""
    deg = int(poly.degree())
    if deg <= 0:
        return []
    raw_vals: list[complex] = []
    try:
        nroots = poly.nroots(n=30, maxsteps=300)
        for r in nroots:
            re, im = r.as_real_imag()
            raw_vals.append(complex(float(re), float(im)))
    except Exception:
        coeffs_f = [float(sp.N(c, 25).as_real_imag()[0]) for c in poly.all_coeffs()]
        raw_vals = [complex(v) for v in np.roots(coeffs_f)]

    # Group nearly identical numerical roots into multiplicities.
    grouped: list[tuple[complex, int]] = []
    for z in raw_vals:
        found = False
        for i, (gz, mult) in enumerate(grouped):
            if _is_close_complex(z, gz, tol=1e-5):
                # Running average improves stability slightly.
                new_z = (gz * mult + z) / (mult + 1)
                grouped[i] = (new_z, mult + 1)
                found = True
                break
        if not found:
            grouped.append((z, 1))
    return grouped


def _solve_standard_poly(poly_expr: sp.Expr, source_label: str = "symbolic_factoring") -> tuple[list[RawRoot], list[SubStep], str, str | None, str | None]:
    """Solve a polynomial using exact symbolic methods with numerical fallback.

    Returns (roots, substeps, method_desc, factor_text, factor_latex).
    """
    poly = sp.Poly(poly_expr, X_SYMBOL)
    deg = int(poly.degree())
    substeps: list[SubStep] = []

    factor_text: str | None = None
    factor_latex: str | None = None
    try:
        factored = sp.factor(poly_expr)
        if factored != poly_expr:
            factor_text = format_expr_text(factored)
            factor_latex = format_expr_latex(factored)
    except Exception:
        pass

    if deg == 1:
        a, b = poly.all_coeffs()
        root = _safe_simplify_expr(-b / a)
        substeps.append(
            SubStep(
                label="Linear isolation",
                description="Solve ax + b = 0 directly for x.",
                latex=f"x = -\\frac{{{format_expr_latex(b)}}}{{{format_expr_latex(a)}}} = {format_expr_latex(root)}",
            )
        )
        return [RawRoot(exact=root, numeric=_to_complex(root), multiplicity=1, source="linear_isolation")], substeps, "Linear Equation Solving", factor_text, factor_latex

    if deg == 2:
        a, b, c = poly.all_coeffs()
        disc = _safe_simplify_expr(b**2 - 4 * a * c)
        disc_num = float(sp.N(disc, 25).as_real_imag()[0])
        disc_nature = (
            "two distinct real roots" if disc_num > 1e-12
            else "one repeated real root" if abs(disc_num) <= 1e-12
            else "two complex conjugate roots"
        )
        substeps.append(
            SubStep(
                label="Compute discriminant",
                description=f"Evaluate Δ = b² − 4ac. Since Δ indicates {disc_nature}.",
                latex=f"\\Delta = \\left({format_expr_latex(b)}\\right)^2 - 4\\left({format_expr_latex(a)}\\right)\\left({format_expr_latex(c)}\\right) = {format_expr_latex(disc)}",
            )
        )
        if abs(disc_num) <= 1e-12:
            r = _safe_simplify_expr(-b / (2 * a))
            substeps.append(
                SubStep(
                    label="Apply quadratic formula",
                    description="With Δ = 0, there is a double root x = −b / (2a).",
                    latex=f"x = {format_expr_latex(r)} \\quad (\\text{{multiplicity }} 2)",
                )
            )
            return [RawRoot(exact=r, numeric=_to_complex(r), multiplicity=2, source="quadratic_formula")], substeps, "Quadratic Formula", factor_text, factor_latex

        r1 = _safe_simplify_expr((-b + sp.sqrt(disc)) / (2 * a))
        r2 = _safe_simplify_expr((-b - sp.sqrt(disc)) / (2 * a))
        substeps.append(
            SubStep(
                label="Apply quadratic formula",
                description="Substitute a, b, and Δ into the quadratic formula.",
                latex=(
                    f"x = \\frac{{-({format_expr_latex(b)}) \\pm \\sqrt{{{format_expr_latex(disc)}}}}}"
                    f"{{2({format_expr_latex(a)})}} \\implies x_1 = {format_expr_latex(r1)},\\; x_2 = {format_expr_latex(r2)}"
                ),
            )
        )
        return (
            [
                RawRoot(exact=r1, numeric=_to_complex(r1), multiplicity=1, source="quadratic_formula"),
                RawRoot(exact=r2, numeric=_to_complex(r2), multiplicity=1, source="quadratic_formula"),
            ],
            substeps,
            "Quadratic Formula",
            factor_text,
            factor_latex,
        )

    # Degree >= 3: attempt symbolic roots first (if degree <= 6, or factorable).
    roots_out: list[RawRoot] = []
    if deg <= 4:
        try:
            sym_roots = sp.roots(poly)
            if sum(sym_roots.values()) == deg:
                for r_expr, mult in sym_roots.items():
                    r_simp = _safe_simplify_expr(r_expr)
                    roots_out.append(
                        RawRoot(
                            exact=r_simp,
                            numeric=_to_complex(r_simp),
                            multiplicity=int(mult),
                            source=source_label,
                        )
                    )
                if factor_latex:
                    substeps.append(
                        SubStep(
                            label="Symbolic factorization",
                            description="Factor the polynomial over exact algebraic terms.",
                            latex=f"P(x) = {factor_latex}",
                        )
                    )
                substeps.append(
                    SubStep(
                        label="Exact symbolic roots",
                        description=f"Solved degree-{deg} polynomial symbolically using SymPy.",
                        latex=", \\; ".join(
                            f"x = {format_expr_latex(r.exact)}" if r.exact and len(format_expr_latex(r.exact)) < 80
                            else f"x \\approx {format_complex_display(r.numeric)[0]}"
                            for r in roots_out
                        ),
                    )
                )
                return roots_out, substeps, "Symbolic Factorization & Exact Root Solving", factor_text, factor_latex
        except Exception:
            pass
    else:
        # Try factoring out rational/low-degree factors first for degree >= 5.
        try:
            _, factors = sp.factor_list(poly_expr)
            if len(factors) > 1 or (factors and factors[0][1] > 1):
                substeps.append(
                    SubStep(
                        label="Factor polynomial",
                        description="Decompose into irreducible factors before solving each factor.",
                        latex=f"P(x) = {format_expr_latex(sp.factor(poly_expr))}",
                    )
                )
                all_symbolic = True
                for f_expr, f_mult in factors:
                    f_poly = sp.Poly(f_expr, X_SYMBOL)
                    f_deg = int(f_poly.degree())
                    if f_deg == 0:
                        continue
                    f_roots = sp.roots(f_poly) if f_deg <= 4 else {}
                    if sum(f_roots.values()) == f_deg:
                        for r_expr, r_mult in f_roots.items():
                            r_simp = _safe_simplify_expr(r_expr)
                            roots_out.append(
                                RawRoot(
                                    exact=r_simp,
                                    numeric=_to_complex(r_simp),
                                    multiplicity=int(r_mult * f_mult),
                                    source=source_label,
                                )
                            )
                    else:
                        all_symbolic = False
                        for z, r_mult in _numeric_roots_poly(f_poly):
                            roots_out.append(
                                RawRoot(
                                    exact=None,
                                    numeric=z,
                                    multiplicity=int(r_mult * f_mult),
                                    source="numerical",
                                )
                            )
                if roots_out:
                    substeps.append(
                        SubStep(
                            label="Solve each factor",
                            description=(
                                "Each factor was solved symbolically."
                                if all_symbolic
                                else "Low-degree factors were solved symbolically; higher-degree irreducible factor(s) were solved numerically."
                            ),
                            latex=None,
                        )
                    )
                    method = (
                        "Symbolic Factorization & Exact Root Solving"
                        if all_symbolic
                        else "Hybrid Symbolic Factoring & Numerical Root Finding"
                    )
                    return roots_out, substeps, method, factor_text, factor_latex
        except Exception:
            pass

    # Numerical fallback (SymPy high-precision nroots / NumPy companion matrix).
    num_roots = _numeric_roots_poly(poly)
    for z, mult in num_roots:
        roots_out.append(RawRoot(exact=None, numeric=z, multiplicity=mult, source="numerical"))
    substeps.append(
        SubStep(
            label="Numerical root finding",
            description=(
                f"No compact closed-form radical solution was obtained for this degree-{deg} polynomial; "
                "all roots were computed numerically using high-precision iterative root finding (SymPy nroots / NumPy)."
            ),
            latex=", \\; ".join(
                f"x \\approx {format_complex_display(z)[0]}" + (f"\\;(\\text{{mult. }}{m})" if m > 1 else "")
                for z, m in num_roots
            ),
        )
    )
    return roots_out, substeps, "Numerical Root Finding (SymPy nroots / NumPy)", factor_text, factor_latex


def _apply_reciprocal_substitution(
    even_recip_expr: sp.Expr,
    *,
    existing_roots: list[RawRoot],
    factored_out_labels: list[str],
) -> tuple[list[RawRoot], list[SubStep], list[SubStep], list[SubStep], list[SubStep], TransformationSummary, bool]:
    """Apply y = x + 1/x to an even-degree Type I reciprocal polynomial.

    Returns (all_roots, transform_substeps, simplify_substeps, solve_y_substeps, recover_substeps, summary, all_exact).
    """
    poly = sp.Poly(even_recip_expr, X_SYMBOL)
    deg = int(poly.degree())
    m = deg // 2
    coeffs = list(poly.all_coeffs())  # length 2m + 1; coeffs[0] == coeffs[2m]

    power_sums = _build_power_sum_poly(m)
    transform_sub: list[SubStep] = []
    simplify_sub: list[SubStep] = []
    solve_y_sub: list[SubStep] = []
    recover_sub: list[SubStep] = []

    # Build grouped expression string and LaTeX for dividing by x^m
    grouped_terms_latex: list[str] = []
    for k in range(m, 0, -1):
        c_k = _safe_simplify_expr(coeffs[m - k])
        if c_k == 0:
            continue
        pair_tex = r"\left(x + \frac{1}{x}\right)" if k == 1 else rf"\left(x^{{{k}}} + \frac{{1}}{{x^{{{k}}}}}\right)"
        is_neg = bool(sp.N(c_k, 25).as_real_imag()[0] < 0)
        abs_c = -c_k if is_neg else c_k
        c_tex = "" if abs_c == 1 else (rf"\left({format_expr_latex(abs_c)}\right)" if abs_c.is_Add else format_expr_latex(abs_c))
        if not grouped_terms_latex:
            grouped_terms_latex.append(f"-{c_tex}{pair_tex}" if is_neg else f"{c_tex}{pair_tex}")
        else:
            grouped_terms_latex.append(f" - {c_tex}{pair_tex}" if is_neg else f" + {c_tex}{pair_tex}")

    c_mid = _safe_simplify_expr(coeffs[m])
    if c_mid != 0:
        is_neg = bool(sp.N(c_mid, 25).as_real_imag()[0] < 0)
        abs_c = -c_mid if is_neg else c_mid
        if not grouped_terms_latex:
            grouped_terms_latex.append(format_expr_latex(c_mid))
        else:
            grouped_terms_latex.append(f" - {format_expr_latex(abs_c)}" if is_neg else f" + {format_expr_latex(abs_c)}")

    div_latex = "".join(grouped_terms_latex) + " = 0"
    transform_sub.append(
        SubStep(
            label=f"Divide by x^{m}",
            description=f"Since x = 0 is not a root (a₀ ≠ 0), divide every term by x^{m} and group symmetric powers.",
            latex=div_latex,
        )
    )

    # Show identities used for x^k + 1/x^k
    ident_parts = []
    for k in range(1, m + 1):
        if _safe_simplify_expr(coeffs[m - k]) != 0:
            lhs_k = r"x + \frac{1}{x}" if k == 1 else rf"x^{{{k}}} + \frac{{1}}{{x^{{{k}}}}}"
            ident_parts.append(f"{lhs_k} = {format_expr_latex(power_sums[k])}")

    transform_sub.append(
        SubStep(
            label="Reciprocal substitution",
            description="Introduce y = x + 1/x and express each symmetric pair in terms of y.",
            latex="y = x + \\frac{1}{x}, \\quad " + ", \\quad ".join(ident_parts),
        )
    )

    # Construct G(y)
    g_unsimplified = c_mid
    substituted_terms_latex: list[str] = []
    for k in range(m, 0, -1):
        c_k = _safe_simplify_expr(coeffs[m - k])
        if c_k == 0:
            continue
        t_k = power_sums[k]
        g_unsimplified = g_unsimplified + c_k * t_k
        is_neg = bool(sp.N(c_k, 25).as_real_imag()[0] < 0)
        abs_c = -c_k if is_neg else c_k
        c_tex = "" if abs_c == 1 else (rf"\left({format_expr_latex(abs_c)}\right)" if abs_c.is_Add else format_expr_latex(abs_c))
        tk_tex = format_expr_latex(t_k) if k == 1 else rf"\left({format_expr_latex(t_k)}\right)"
        if not substituted_terms_latex:
            substituted_terms_latex.append(f"-{c_tex}{tk_tex}" if is_neg else f"{c_tex}{tk_tex}")
        else:
            substituted_terms_latex.append(f" - {c_tex}{tk_tex}" if is_neg else f" + {c_tex}{tk_tex}")
    if c_mid != 0:
        is_neg = bool(sp.N(c_mid, 25).as_real_imag()[0] < 0)
        abs_c = -c_mid if is_neg else c_mid
        substituted_terms_latex.append(f" - {format_expr_latex(abs_c)}" if is_neg else f" + {format_expr_latex(abs_c)}")

    g_expr = sp.expand(g_unsimplified)
    g_poly = sp.Poly(g_expr, Y_SYMBOL)

    # Rigorous self-check: G(x + 1/x) * x^m === Q(x)
    check = sp.expand(g_expr.subs(Y_SYMBOL, X_SYMBOL + 1 / X_SYMBOL) * (X_SYMBOL**m) - even_recip_expr)
    if sp.simplify(check) != 0:
        raise RuntimeError("Internal consistency check failed during reciprocal substitution.")

    simplify_sub.append(
        SubStep(
            label="Substitute into equation",
            description="Replace each x^k + 1/x^k with its polynomial in y.",
            latex="".join(substituted_terms_latex) + " = 0",
        )
    )
    simplify_sub.append(
        SubStep(
            label="Collect like terms in y",
            description=f"Expanding and combining like terms yields a reduced polynomial of degree {m} (half the degree of {deg}).",
            latex=f"{format_expr_latex(g_expr)} = 0",
        )
    )

    # Solve G(y) = 0
    y_roots: list[tuple[sp.Expr | None, complex, int, str]] = []
    all_exact = True

    if m == 1:
        a_y, b_y = g_poly.all_coeffs()
        y_val = _safe_simplify_expr(-b_y / a_y)
        y_roots.append((y_val, _to_complex(y_val), 1, "exact"))
        solve_y_sub.append(
            SubStep(
                label="Solve linear equation in y",
                description="Isolate y directly.",
                latex=f"y = {format_expr_latex(y_val)}",
            )
        )
    elif m == 2:
        a_y, b_y, c_y = g_poly.all_coeffs()
        disc_y = _safe_simplify_expr(b_y**2 - 4 * a_y * c_y)
        disc_y_num = float(sp.N(disc_y, 25).as_real_imag()[0])
        solve_y_sub.append(
            SubStep(
                label="Discriminant in y",
                description="Apply the quadratic formula to the transformed equation in y.",
                latex=f"\\Delta_y = \\left({format_expr_latex(b_y)}\\right)^2 - 4\\left({format_expr_latex(a_y)}\\right)\\left({format_expr_latex(c_y)}\\right) = {format_expr_latex(disc_y)}",
            )
        )
        if abs(disc_y_num) <= 1e-12:
            y_val = _safe_simplify_expr(-b_y / (2 * a_y))
            y_roots.append((y_val, _to_complex(y_val), 2, "exact"))
            solve_y_sub.append(
                SubStep(
                    label="Repeated root in y",
                    description="The transformed equation has a double root.",
                    latex=f"y = {format_expr_latex(y_val)} \\quad (\\text{{multiplicity }} 2)",
                )
            )
        else:
            y1 = _safe_simplify_expr((-b_y + sp.sqrt(disc_y)) / (2 * a_y))
            y2 = _safe_simplify_expr((-b_y - sp.sqrt(disc_y)) / (2 * a_y))
            y_roots.append((y1, _to_complex(y1), 1, "exact"))
            y_roots.append((y2, _to_complex(y2), 1, "exact"))
            solve_y_sub.append(
                SubStep(
                    label="Roots of transformed equation",
                    description="Evaluate both roots y₁ and y₂.",
                    latex=f"y_1 = {format_expr_latex(y1)}, \\quad y_2 = {format_expr_latex(y2)}",
                )
            )
    else:
        try:
            g_factored = sp.factor(g_expr)
            if g_factored != g_expr:
                solve_y_sub.append(
                    SubStep(
                        label="Factor G(y)",
                        description="Factor the reduced polynomial in y.",
                        latex=f"{format_expr_latex(g_factored)} = 0",
                    )
                )
        except Exception:
            pass

        sym_y_roots = sp.roots(g_poly) if m <= 4 else {}
        if sum(sym_y_roots.values()) == m:
            for yr, mult in sym_y_roots.items():
                y_simp = _safe_simplify_expr(yr)
                y_roots.append((y_simp, _to_complex(y_simp), int(mult), "exact"))
            solve_y_sub.append(
                SubStep(
                    label="Exact roots in y",
                    description=f"Solved the degree-{m} equation G(y) = 0 symbolically.",
                    latex=", \\; ".join(
                        (
                            f"y = {format_expr_latex(yr)}" if yr is not None and len(format_expr_latex(yr)) < 70
                            else f"y \\approx {format_complex_display(yn)[0]}"
                        )
                        + (f"\\;(\\text{{mult. }}{mu})" if mu > 1 else "")
                        for yr, yn, mu, _ in y_roots
                    ),
                )
            )
        else:
            all_exact = False
            num_y = _numeric_roots_poly(g_poly)
            for zn, mult in num_y:
                y_roots.append((None, zn, mult, "numerical"))
            solve_y_sub.append(
                SubStep(
                    label="Numerical roots in y",
                    description=f"Solved the degree-{m} equation G(y) = 0 numerically.",
                    latex=", \\; ".join(
                        f"y \\approx {format_complex_display(zn)[0]}" + (f"\\;(\\text{{mult. }}{mu})" if mu > 1 else "")
                        for _, zn, mu, _ in y_roots
                    ),
                )
            )

    # Recover x from each y_i via x + 1/x = y_i <=> x^2 - y_i*x + 1 = 0
    recovered_roots: list[RawRoot] = list(existing_roots)
    y_roots_summary: list[dict] = []

    for idx_y, (y_exact, y_num, y_mult, y_mode) in enumerate(y_roots, start=1):
        y_disp, _ = format_complex_display(y_num)
        y_tex = format_expr_latex(y_exact) if (y_exact is not None and len(format_expr_latex(y_exact)) < 60) else y_disp
        y_roots_summary.append(
            {
                "index": idx_y,
                "exact": format_expr_text(y_exact) if (y_exact is not None and len(format_expr_text(y_exact)) < 60) else None,
                "latex": y_tex,
                "numeric_display": y_disp,
                "multiplicity": y_mult,
                "mode": y_mode,
            }
        )

        if y_exact is not None and y_exact.count_ops() <= 35:
            disc_x = _safe_simplify_expr(y_exact**2 - 4)
            disc_x_num = _to_complex(disc_x)
            if abs(disc_x_num) < 1e-12:
                rx = _safe_simplify_expr(y_exact / 2)
                recovered_roots.append(
                    RawRoot(exact=rx, numeric=_to_complex(rx), multiplicity=2 * y_mult, source="reciprocal_substitution")
                )
                recover_sub.append(
                    SubStep(
                        label=f"Case y_{idx_y} = {y_disp}" + (f" (mult. {y_mult})" if y_mult > 1 else ""),
                        description="Solving x² − y·x + 1 = 0 gives a repeated self-reciprocal root.",
                        latex=f"x^2 - \\left({y_tex}\\right)x + 1 = 0 \\implies x = {format_expr_latex(rx)} \\;(\\text{{mult. }}{2 * y_mult})",
                    )
                )
            else:
                rx1 = _safe_simplify_expr((y_exact + sp.sqrt(disc_x)) / 2)
                rx2 = _safe_simplify_expr((y_exact - sp.sqrt(disc_x)) / 2)
                recovered_roots.append(
                    RawRoot(exact=rx1, numeric=_to_complex(rx1), multiplicity=y_mult, source="reciprocal_substitution")
                )
                recovered_roots.append(
                    RawRoot(exact=rx2, numeric=_to_complex(rx2), multiplicity=y_mult, source="reciprocal_substitution")
                )
                rx1_tex = format_expr_latex(rx1) if len(format_expr_latex(rx1)) < 75 else format_complex_display(_to_complex(rx1))[0]
                rx2_tex = format_expr_latex(rx2) if len(format_expr_latex(rx2)) < 75 else format_complex_display(_to_complex(rx2))[0]
                recover_sub.append(
                    SubStep(
                        label=f"Case y_{idx_y} = {y_disp}" + (f" (mult. {y_mult})" if y_mult > 1 else ""),
                        description="Solve x + 1/x = y ⟺ x² − y·x + 1 = 0 using the quadratic formula.",
                        latex=(
                            f"x^2 - \\left({y_tex}\\right)x + 1 = 0 \\implies "
                            f"x = {rx1_tex}, \\; {rx2_tex}"
                        ),
                    )
                )
        else:
            all_exact = False
            s = cmath.sqrt(y_num**2 - 4)
            z1 = (y_num + s) / 2.0
            z2 = (y_num - s) / 2.0
            if abs(z1 - z2) < 1e-8:
                recovered_roots.append(RawRoot(exact=None, numeric=z1, multiplicity=2 * y_mult, source="numerical"))
                recover_sub.append(
                    SubStep(
                        label=f"Case y_{idx_y} ≈ {y_disp}",
                        description="Solve x² − y·x + 1 = 0 numerically (repeated root).",
                        latex=f"x \\approx {format_complex_display(z1)[0]} \\;(\\text{{mult. }}{2 * y_mult})",
                    )
                )
            else:
                recovered_roots.append(RawRoot(exact=None, numeric=z1, multiplicity=y_mult, source="numerical"))
                recovered_roots.append(RawRoot(exact=None, numeric=z2, multiplicity=y_mult, source="numerical"))
                recover_sub.append(
                    SubStep(
                        label=f"Case y_{idx_y} ≈ {y_disp}",
                        description="Solve x² − y·x + 1 = 0 numerically.",
                        latex=(
                            f"x \\approx {format_complex_display(z1)[0]}, \\; {format_complex_display(z2)[0]}"
                        ),
                    )
                )

    _, red_latex = format_standard_equation(even_recip_expr)
    summary = TransformationSummary(
        used_reciprocal_substitution=True,
        variable_definition="y = x + 1/x",
        reduced_polynomial_latex=red_latex,
        transformed_equation_latex=f"{format_expr_latex(g_expr)} = 0",
        y_roots=y_roots_summary,
        factored_out=factored_out_labels,
    )

    return recovered_roots, transform_sub, simplify_sub, solve_y_sub, recover_sub, summary, all_exact


def _format_final_answer(roots: list[RootInfo]) -> tuple[str, str]:
    if not roots:
        return "No solutions", "\\text{No solutions}"
    txt_parts: list[str] = []
    tex_parts: list[str] = []
    for r in roots:
        mult_suffix_txt = f" (mult. {r.multiplicity})" if r.multiplicity > 1 else ""
        mult_suffix_tex = f"\\;(\\text{{mult. }}{r.multiplicity})" if r.multiplicity > 1 else ""
        if r.exact and len(r.exact) <= 60:
            txt_parts.append(f"x_{r.index} = {r.exact}{mult_suffix_txt}")
        else:
            txt_parts.append(f"x_{r.index} ≈ {r.numeric_display}{mult_suffix_txt}")

        if r.exact_latex and len(r.exact_latex) <= 90:
            tex_parts.append(f"x_{{{r.index}}} = {r.exact_latex}{mult_suffix_tex}")
        else:
            tex_parts.append(f"x_{{{r.index}}} \\approx {r.numeric_display.replace('i', 'i')}{mult_suffix_tex}")
    return ",  ".join(txt_parts), ", \\quad ".join(tex_parts)


def solve_polynomial(parsed: ParsedPolynomial, analysis: AnalysisResult | None = None) -> SolveResult:
    """Solve a parsed polynomial equation and return a complete 10-step verified solution."""
    if analysis is None:
        analysis = analyze_polynomial(parsed)

    coeff_list_latex = "\\left[" + ", \\; ".join(c.coefficient_latex for c in analysis.coefficients) + "\\right]"

    # Common Steps 1–4
    step1 = SolutionStep(
        step_number=1,
        title="Original Equation",
        description=(
            "Record the submitted equation verbatim."
            if parsed.had_equals_sign
            else "No '=' sign was entered, so the expression is set equal to 0."
        ),
        latex=analysis.standard_form_latex if not parsed.had_equals_sign else (
            f"{format_expr_latex(parsed.lhs_expr)} = {format_expr_latex(parsed.rhs_expr)}"
        ),
    )
    step2 = SolutionStep(
        step_number=2,
        title="Standard Polynomial Form",
        description="Move all terms to the left-hand side and write the polynomial P(x) = 0 in descending powers of x.",
        latex=f"P(x) = {analysis.polynomial_latex} = 0" if analysis.classification != "zero_polynomial" else "0 = 0",
    )
    step3 = SolutionStep(
        step_number=3,
        title="Coefficient Extraction",
        description=(
            f"Degree n = {analysis.degree}. Extract coefficients in descending order from x^{analysis.degree} down to x^0 (including zeros for missing terms)."
            if analysis.degree is not None
            else "The zero polynomial has no finite degree or nonzero coefficients."
        ),
        latex=coeff_list_latex,
    )
    step4 = SolutionStep(
        step_number=4,
        title="Reciprocal Classification",
        description=analysis.explanation,
        latex=analysis.reciprocal_check_latex,
        method_note=analysis.classification_label,
    )

    # Special Case A: Zero polynomial
    if analysis.classification == "zero_polynomial":
        steps = [
            step1, step2, step3, step4,
            SolutionStep(step_number=5, title="Selected Mathematical Method", description="Identity inspection — no root extraction needed."),
            SolutionStep(step_number=6, title="Transformation Steps", description="Not applicable: 0 = 0 is already simplified identically.", latex="0 = 0"),
            SolutionStep(step_number=7, title="Simplification", description="Every substitution x ∈ ℂ evaluates to 0 = 0."),
            SolutionStep(step_number=8, title="Solving the Transformed Equation", description="No transformed equation is required."),
            SolutionStep(step_number=9, title="Recovering Original Roots", description="All real and complex numbers satisfy the identity.", latex="x \\in \\mathbb{C}"),
            SolutionStep(step_number=10, title="Final Answer", description="Infinitely many solutions (every complex number is a solution).", latex="x \\in \\mathbb{C}"),
        ]
        return SolveResult(
            analysis=analysis,
            method_used="Identity Inspection (Zero Polynomial)",
            method_code="identity",
            method_explanation="The equation simplifies to 0 = 0, so every complex number is a solution.",
            solution_status="infinitely_many_solutions",
            roots=[],
            real_roots_count=0,
            complex_roots_count=0,
            transformation=TransformationSummary(used_reciprocal_substitution=False),
            steps=steps,
            verification_summary={
                "total_roots_with_multiplicity": 0,
                "distinct_roots": 0,
                "verified_count": 0,
                "exact_verified_count": 0,
                "numerical_verified_count": 0,
                "failed_count": 0,
                "all_verified": True,
                "reciprocal_pairs_verified": None,
                "note": "Zero polynomial identity: satisfied by all x ∈ ℂ.",
            },
            final_answer_latex="x \\in \\mathbb{C} \\; (\\text{infinitely many solutions})",
            final_answer_text="All real and complex numbers (infinitely many solutions)",
        )

    # Special Case B: Constant nonzero polynomial
    if analysis.classification == "constant_polynomial":
        steps = [
            step1, step2, step3, step4,
            SolutionStep(step_number=5, title="Selected Mathematical Method", description="Constant inconsistency check."),
            SolutionStep(step_number=6, title="Transformation Steps", description="No transformation applies because the equation contains no variable x.", latex=analysis.standard_form_latex),
            SolutionStep(step_number=7, title="Simplification", description="The constant term is nonzero, contradicting equality with 0."),
            SolutionStep(step_number=8, title="Solving the Transformed Equation", description="No value of x can satisfy a nonzero constant = 0 statement."),
            SolutionStep(step_number=9, title="Recovering Original Roots", description="The solution set is empty.", latex="x \\in \\varnothing"),
            SolutionStep(step_number=10, title="Final Answer", description="No solution (inconsistent equation).", latex="\\text{No solution } (\\varnothing)"),
        ]
        return SolveResult(
            analysis=analysis,
            method_used="Inconsistency Check (Constant Polynomial)",
            method_code="constant_inconsistent",
            method_explanation="A nonzero constant cannot equal zero; the equation has no solutions.",
            solution_status="no_solution",
            roots=[],
            real_roots_count=0,
            complex_roots_count=0,
            transformation=TransformationSummary(used_reciprocal_substitution=False),
            steps=steps,
            verification_summary={
                "total_roots_with_multiplicity": 0,
                "distinct_roots": 0,
                "verified_count": 0,
                "exact_verified_count": 0,
                "numerical_verified_count": 0,
                "failed_count": 0,
                "all_verified": True,
                "reciprocal_pairs_verified": None,
                "note": "Inconsistent constant equation: empty solution set.",
            },
            final_answer_latex="\\text{No solution } (\\varnothing)",
            final_answer_text="No solution (inconsistent equation)",
        )

    # Working polynomial & extracted guaranteed/zero factors
    working_expr = parsed.expr
    extracted_roots: list[RawRoot] = []
    factored_out_labels: list[str] = []
    pre_transform_sub: list[SubStep] = []

    # Exact factorization display of the original polynomial
    factor_text: str | None = None
    factor_latex: str | None = None
    try:
        fac = sp.factor(parsed.expr)
        if fac != parsed.expr:
            factor_text = format_expr_text(fac)
            factor_latex = format_expr_latex(fac)
    except Exception:
        pass

    # Track whether the remaining factor qualifies for reciprocal substitution
    working_class = analysis.classification
    working_parity = analysis.parity

    if analysis.classification == "not_applicable_zero_constant" and analysis.factored_reciprocal_info:
        zpow = analysis.factored_reciprocal_info.zero_factor_power
        extracted_roots.append(RawRoot(exact=sp.Integer(0), numeric=0j, multiplicity=zpow, source="zero_factor"))
        factor_label = "x" if zpow == 1 else f"x^{zpow}"
        factored_out_labels.append(factor_label)
        working_expr = sp.expand(parsed.expr / (X_SYMBOL**zpow))
        red_deg = analysis.factored_reciprocal_info.reduced_degree
        working_class = analysis.factored_reciprocal_info.reduced_classification  # type: ignore[assignment]
        working_parity = "even" if red_deg % 2 == 0 else "odd"
        _, red_tex = format_standard_equation(working_expr)
        pre_transform_sub.append(
            SubStep(
                label=f"Factor out {factor_label}",
                description=(
                    f"Extract x = 0 (multiplicity {zpow}) before analyzing the nonzero-root factor Q(x)."
                ),
                latex=f"{format_expr_latex(sp.Symbol('x')**zpow)}\\left({red_tex.replace(' = 0', '')}\\right) = 0",
            )
        )

    # Check working degree
    working_deg = int(sp.Poly(working_expr, X_SYMBOL).degree()) if working_expr != 0 else 0

    # Handle guaranteed ±1 factor stripping for odd reciprocal and even/odd anti-reciprocal
    if working_deg >= 1 and working_class == "reciprocal" and working_parity == "odd":
        q, r = sp.div(sp.Poly(working_expr, X_SYMBOL), sp.Poly(X_SYMBOL + 1, X_SYMBOL))
        if r.is_zero:
            extracted_roots.append(RawRoot(exact=sp.Integer(-1), numeric=-1 + 0j, multiplicity=1, source="guaranteed_root"))
            factored_out_labels.append("(x + 1)")
            working_expr = sp.expand(q.as_expr())
            working_deg = int(sp.Poly(working_expr, X_SYMBOL).degree())
            _, q_tex = format_standard_equation(working_expr)
            pre_transform_sub.append(
                SubStep(
                    label="Factor out guaranteed root (x + 1)",
                    description=(
                        "Because this is an odd-degree Type I reciprocal polynomial, x = −1 is guaranteed to be a root. "
                        f"Dividing by (x + 1) yields an even-degree Type I reciprocal polynomial of degree {working_deg}."
                    ),
                    latex=f"(x + 1)\\left({q_tex.replace(' = 0', '')}\\right) = 0",
                )
            )
            working_class = "reciprocal"
            working_parity = "even"

    elif working_deg >= 1 and working_class == "anti_reciprocal" and working_parity == "odd":
        q, r = sp.div(sp.Poly(working_expr, X_SYMBOL), sp.Poly(X_SYMBOL - 1, X_SYMBOL))
        if r.is_zero:
            extracted_roots.append(RawRoot(exact=sp.Integer(1), numeric=1 + 0j, multiplicity=1, source="guaranteed_root"))
            factored_out_labels.append("(x − 1)")
            working_expr = sp.expand(q.as_expr())
            working_deg = int(sp.Poly(working_expr, X_SYMBOL).degree())
            _, q_tex = format_standard_equation(working_expr)
            pre_transform_sub.append(
                SubStep(
                    label="Factor out guaranteed root (x − 1)",
                    description=(
                        "Because this is an odd-degree Type II anti-reciprocal polynomial, x = 1 is guaranteed to be a root. "
                        f"Dividing by (x − 1) yields an even-degree Type I reciprocal polynomial of degree {working_deg}."
                    ),
                    latex=f"(x - 1)\\left({q_tex.replace(' = 0', '')}\\right) = 0",
                )
            )
            working_class = "reciprocal"
            working_parity = "even"

    elif working_deg >= 2 and working_class == "anti_reciprocal" and working_parity == "even":
        q, r = sp.div(sp.Poly(working_expr, X_SYMBOL), sp.Poly(X_SYMBOL**2 - 1, X_SYMBOL))
        if r.is_zero:
            extracted_roots.append(RawRoot(exact=sp.Integer(1), numeric=1 + 0j, multiplicity=1, source="guaranteed_root"))
            extracted_roots.append(RawRoot(exact=sp.Integer(-1), numeric=-1 + 0j, multiplicity=1, source="guaranteed_root"))
            factored_out_labels.append("(x² − 1)")
            working_expr = sp.expand(q.as_expr())
            working_deg = int(sp.Poly(working_expr, X_SYMBOL).degree())
            _, q_tex = format_standard_equation(working_expr)
            pre_transform_sub.append(
                SubStep(
                    label="Factor out guaranteed roots (x² − 1)",
                    description=(
                        "Because this is an even-degree Type II anti-reciprocal polynomial, both x = 1 and x = −1 are guaranteed roots. "
                        f"Dividing by (x² − 1) yields an even-degree Type I reciprocal polynomial of degree {working_deg}."
                    ),
                    latex=f"(x^2 - 1)\\left({q_tex.replace(' = 0', '')}\\right) = 0",
                )
            )
            working_class = "reciprocal"
            working_parity = "even"

    # Decide solving branch truthfully
    if working_deg == 0:
        # Entire polynomial consisted of extracted factors (e.g. x^3 = 0, x + 1 = 0, x - 1 = 0, x^2 - 1 = 0)
        method_used = "Guaranteed Root / Factor Extraction"
        method_code = "guaranteed_factor_extraction"
        method_explanation = (
            "Factoring out the guaranteed root(s) reduced the remaining quotient to a nonzero constant, "
            "so all roots are already recovered without needing reciprocal substitution."
        )
        all_raw_roots = extracted_roots
        transform_summary = TransformationSummary(
            used_reciprocal_substitution=False,
            factored_out=factored_out_labels,
        )
        step5 = SolutionStep(step_number=5, title="Selected Mathematical Method", description=method_explanation, method_note=method_used)
        step6 = SolutionStep(
            step_number=6,
            title="Transformation Steps",
            description="No y = x + 1/x substitution is needed because all factors are already linear or x² − 1.",
            substeps=pre_transform_sub,
        )
        step7 = SolutionStep(step_number=7, title="Simplification", description="The remaining quotient is a nonzero constant.", latex=format_expr_latex(working_expr))
        step8 = SolutionStep(step_number=8, title="Solving the Transformed Equation", description="No transformed equation in y was required.")
        step9 = SolutionStep(
            step_number=9,
            title="Recovering Original Roots",
            description="Collect the roots from the extracted factors directly.",
            latex=", \\; ".join(f"x = {format_expr_latex(r.exact)}" for r in all_raw_roots if r.exact is not None),
        )
        all_exact = True

    elif working_class == "reciprocal" and working_parity == "even" and working_deg >= 2:
        (
            all_raw_roots,
            t_sub,
            simp_sub,
            solve_y_sub,
            rec_sub,
            transform_summary,
            all_exact,
        ) = _apply_reciprocal_substitution(
            working_expr,
            existing_roots=extracted_roots,
            factored_out_labels=factored_out_labels,
        )
        prefix = (
            f"Factor out {', '.join(factored_out_labels)}, then apply "
            if factored_out_labels
            else "Apply "
        )
        method_used = (
            "Reciprocal Substitution (y = x + 1/x)"
            if all_exact
            else "Reciprocal Substitution (y = x + 1/x) with Numerical Root Finding"
        )
        method_code = "reciprocal_substitution" if all_exact else "reciprocal_substitution_numerical"
        method_explanation = (
            f"{prefix}the reciprocal substitution y = x + 1/x to reduce the degree-{working_deg} even "
            f"Type I reciprocal polynomial into a degree-{working_deg // 2} equation in y."
        )
        step5 = SolutionStep(
            step_number=5,
            title="Selected Mathematical Method",
            description=method_explanation,
            latex="y = x + \\frac{1}{x}",
            method_note=method_used,
        )
        step6 = SolutionStep(
            step_number=6,
            title="Transformation Steps",
            description=(
                "Extract guaranteed/zero factors if present, divide the even Type I reciprocal factor by x^(n/2), "
                "and apply the substitution y = x + 1/x."
                if pre_transform_sub
                else "Divide by x^(n/2), group symmetric terms, and substitute y = x + 1/x."
            ),
            substeps=pre_transform_sub + t_sub,
        )
        step7 = SolutionStep(
            step_number=7,
            title="Simplification",
            description="Substitute the y-identities and collect like terms to obtain the reduced polynomial G(y) = 0.",
            latex=transform_summary.transformed_equation_latex,
            substeps=simp_sub,
        )
        step8 = SolutionStep(
            step_number=8,
            title="Solving the Transformed Equation",
            description="Solve G(y) = 0 for all values of y (accounting for multiplicity).",
            substeps=solve_y_sub,
        )
        step9 = SolutionStep(
            step_number=9,
            title="Recovering Original Roots",
            description="For each root y_i, solve x + 1/x = y_i (equivalently x² − y_i·x + 1 = 0) and include any previously factored roots.",
            substeps=(
                (
                    [SubStep(
                        label="Previously extracted roots",
                        description="Retain the roots extracted before substitution.",
                        latex=", \\; ".join(
                            f"x = {format_expr_latex(r.exact)}" + (f"\\;(\\text{{mult. }}{r.multiplicity})" if r.multiplicity > 1 else "")
                            for r in extracted_roots
                            if r.exact is not None
                        ),
                    )]
                    if extracted_roots
                    else []
                )
                + rec_sub
            ),
        )
    else:
        # Non-reciprocal (or zero constant whose reduced factor is also non-reciprocal).
        solved_roots, std_sub, std_method, sub_fac_txt, sub_fac_tex = _solve_standard_poly(working_expr)
        if factor_text is None and sub_fac_txt is not None:
            factor_text = sub_fac_txt
            factor_latex = sub_fac_tex
        all_raw_roots = extracted_roots + solved_roots
        all_exact = all(r.exact is not None for r in all_raw_roots)
        transform_summary = TransformationSummary(
            used_reciprocal_substitution=False,
            factored_out=factored_out_labels,
        )
        method_used = std_method
        method_code = "standard_symbolic" if all_exact else "standard_numerical"
        method_explanation = (
            analysis.substitution_reason + f" Therefore, {std_method} was selected instead."
        )
        step5 = SolutionStep(
            step_number=5,
            title="Selected Mathematical Method",
            description=method_explanation,
            method_note=method_used,
        )
        step6 = SolutionStep(
            step_number=6,
            title="Transformation Steps",
            description=(
                "Reciprocal substitution y = x + 1/x is NOT applied because this polynomial does not satisfy the required symmetry condition."
                if not pre_transform_sub
                else "Factored out x^m first; the remaining factor is non-reciprocal, so y = x + 1/x is NOT applied."
            ),
            substeps=pre_transform_sub,
        )
        step7 = SolutionStep(
            step_number=7,
            title="Simplification",
            description=(
                "Factor the polynomial where possible to simplify solving."
                if factor_latex
                else "The polynomial is already in simplified expanded form over the rationals."
            ),
            latex=f"P(x) = {factor_latex} = 0" if factor_latex else analysis.standard_form_latex,
        )
        step8 = SolutionStep(
            step_number=8,
            title="Solving the Polynomial Equation",
            description=f"Solve the equation directly using {std_method}.",
            substeps=std_sub,
        )
        step9 = SolutionStep(
            step_number=9,
            title="Recovering Original Roots",
            description=(
                "No variable transformation was used, so the solved roots are directly the roots of P(x) = 0."
                if not extracted_roots
                else "Combine the previously extracted zero root(s) with the roots of the reduced polynomial."
            ),
        )

    merged_roots = _merge_raw_roots(all_raw_roots)
    verified_roots, verification_summary = verify_roots(
        parsed.expr,
        merged_roots,
        is_reciprocal_or_anti=(analysis.is_reciprocal or analysis.is_anti_reciprocal),
    )

    real_count = sum(r.multiplicity for r in verified_roots if r.is_real)
    complex_count = sum(r.multiplicity for r in verified_roots if not r.is_real)
    final_txt, final_tex = _format_final_answer(verified_roots)

    step10 = SolutionStep(
        step_number=10,
        title="Final Answer",
        description=(
            f"Found {len(verified_roots)} distinct root(s) ({real_count} real, {complex_count} complex counted with multiplicity). "
            + verification_summary["note"]
        ),
        latex=final_tex,
    )

    status = "solved" if all_exact else "partial_numerical"
    steps = [step1, step2, step3, step4, step5, step6, step7, step8, step9, step10]

    return SolveResult(
        analysis=analysis,
        method_used=method_used,
        method_code=method_code,
        method_explanation=method_explanation,
        factorization=factor_text,
        factorization_latex=factor_latex,
        solution_status=status,
        roots=verified_roots,
        real_roots_count=real_count,
        complex_roots_count=complex_count,
        transformation=transform_summary,
        steps=steps,
        verification_summary=verification_summary,
        final_answer_latex=final_tex,
        final_answer_text=final_txt,
    )
