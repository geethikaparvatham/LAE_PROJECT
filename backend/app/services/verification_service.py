"""Root verification and reciprocal root pairing service."""

from __future__ import annotations

from dataclasses import dataclass
import math
import sympy as sp

from app.schemas.equation_schema import RootInfo
from app.services.parser_service import X_SYMBOL, format_expr_latex, format_expr_text


@dataclass
class RawRoot:
    exact: sp.Expr | None
    numeric: complex
    multiplicity: int
    source: str  # e.g., "reciprocal_substitution", "quadratic_formula", "symbolic_factoring", "numerical"


def _format_number(val: float, digits: int = 6) -> str:
    if abs(val) < 1e-12:
        return "0"
    if abs(val - round(val)) < 1e-11 and abs(val) < 1e12:
        return str(int(round(val)))
    formatted = f"{val:.{digits}f}".rstrip("0").rstrip(".")
    return "0" if formatted == "-0" else formatted


def format_complex_display(z: complex, digits: int = 6) -> tuple[str, bool]:
    """Return (readable_string, is_real) for a complex number."""
    re = 0.0 if abs(z.real) < 1e-11 else float(z.real)
    im = 0.0 if abs(z.imag) < 1e-11 else float(z.imag)

    if im == 0.0:
        return _format_number(re, digits), True

    im_abs = _format_number(abs(im), digits)
    im_part = "i" if im_abs == "1" else f"{im_abs}i"

    if re == 0.0:
        return (f"-{im_part}" if im < 0 else im_part), False

    re_part = _format_number(re, digits)
    sign = " + " if im > 0 else " - "
    return f"{re_part}{sign}{im_part}", False


def _format_sci(val: float) -> str:
    if val == 0.0:
        return "0"
    if val < 1e-3 or val >= 1e5:
        return f"{val:.3e}"
    return f"{val:.6f}".rstrip("0").rstrip(".")


def _safe_eval_complex(expr: sp.Expr, z: complex) -> complex:
    """Evaluate polynomial expression at complex z using high-precision SymPy when possible."""
    try:
        # Use Horner/direct substitution at high precision to reduce cancellation error.
        val = sp.N(expr.subs(X_SYMBOL, sp.Float(z.real, 30) + sp.I * sp.Float(z.imag, 30)), 30)
        re, im = val.as_real_imag()
        return complex(float(re), float(im))
    except Exception:
        f = sp.lambdify(X_SYMBOL, expr, "numpy")
        return complex(f(z))


def _check_exact_is_real(exact: sp.Expr | None, z: complex) -> bool:
    if exact is not None:
        if exact.is_real is True:
            return True
        if exact.is_real is False and exact.has(sp.I):
            # Note: sometimes casus irreducibilis has I in radicals but cancels out numerically!
            pass
    return abs(z.imag) < 1e-9


def verify_roots(
    poly_expr: sp.Expr,
    raw_roots: list[RawRoot],
    *,
    is_reciprocal_or_anti: bool = False,
) -> tuple[list[RootInfo], dict]:
    """Verify every calculated root by substituting it back into the original polynomial."""
    if poly_expr == 0:
        return [], {
            "total_roots_with_multiplicity": 0,
            "distinct_roots": 0,
            "verified_count": 0,
            "exact_verified_count": 0,
            "numerical_verified_count": 0,
            "failed_count": 0,
            "all_verified": True,
            "reciprocal_pairs_verified": None,
            "note": "Zero polynomial: every complex number is identically a solution.",
        }

    # Estimate coefficient scale for relative tolerance calculation.
    poly = sp.Poly(poly_expr, X_SYMBOL)
    coeffs_abs = [abs(complex(sp.N(c, 25))) for c in poly.all_coeffs()]
    degree = int(poly.degree())

    verified_roots: list[RootInfo] = []
    exact_verified = 0
    num_verified = 0
    failed = 0
    total_mult = 0

    for idx, item in enumerate(raw_roots, start=1):
        z = item.numeric
        is_real = _check_exact_is_real(item.exact, z)
        if is_real and abs(z.imag) < 1e-9:
            z = complex(z.real, 0.0)

        num_display, _ = format_complex_display(z)
        exact_str: str | None = None
        exact_latex: str | None = None
        if item.exact is not None and not item.exact.has(sp.CRootOf):
            try:
                exact_str = format_expr_text(item.exact)
                exact_latex = format_expr_latex(item.exact)
                if len(exact_str) > 160 or len(exact_latex) > 260:
                    # Keep huge Ferrari/Cardano nested radicals from blowing up the UI.
                    exact_str = None
                    exact_latex = None
            except Exception:
                exact_str = None
                exact_latex = None

        # Compute magnitude-scaled tolerance (slightly relaxed for high multiplicity numerical roots).
        mag = abs(z)
        poly_scale = sum(c * (mag ** (degree - k)) for k, c in enumerate(coeffs_abs))
        base_tol = 1e-8 * max(1.0, poly_scale)
        if item.source == "numerical" and item.multiplicity > 1:
            tol = max(base_tol, 1e-4 * max(1.0, poly_scale))
        else:
            tol = max(base_tol, 1e-7 * max(1.0, poly_scale))

        v_type = "numerical"
        is_verified = False
        res_abs: float | None = None
        res_display = "N/A"

        # 1. Try exact symbolic verification first.
        if item.exact is not None and not item.exact.has(sp.CRootOf) and item.exact.count_ops() <= 60:
            try:
                substituted = poly_expr.subs(X_SYMBOL, item.exact)
                if substituted == 0:
                    v_type = "exact_symbolic"
                    is_verified = True
                    res_abs = 0.0
                    res_display = "0 (exact)"
                else:
                    expanded = sp.expand(substituted)
                    if expanded == 0:
                        v_type = "exact_symbolic"
                        is_verified = True
                        res_abs = 0.0
                        res_display = "0 (exact)"
                    else:
                        simplified = sp.simplify(expanded)
                        if simplified == 0:
                            v_type = "exact_symbolic"
                            is_verified = True
                            res_abs = 0.0
                            res_display = "0 (exact)"
            except Exception:
                pass

        # 2. If exact symbolic simplification didn't confirm 0, evaluate at high precision.
        if not is_verified:
            if item.exact is not None and not item.exact.has(sp.CRootOf):
                try:
                    hp_val = sp.N(poly_expr.subs(X_SYMBOL, item.exact), 50)
                    re, im = hp_val.as_real_imag()
                    hp_abs = math.hypot(float(re), float(im))
                    res_abs = hp_abs
                    v_type = "high_precision_numerical"
                    if hp_abs <= tol:
                        is_verified = True
                        res_display = _format_sci(hp_abs)
                    else:
                        res_display = _format_sci(hp_abs)
                except Exception:
                    pass

            if res_abs is None:
                res_c = _safe_eval_complex(poly_expr, z)
                res_abs = abs(res_c)
                v_type = "numerical"
                is_verified = res_abs <= tol
                res_display = _format_sci(res_abs)

        if is_verified:
            if v_type == "exact_symbolic":
                exact_verified += 1
            else:
                num_verified += 1
        else:
            failed += 1

        total_mult += item.multiplicity

        verified_roots.append(
            RootInfo(
                index=idx,
                exact=exact_str,
                exact_latex=exact_latex,
                numeric_display=num_display,
                real=0.0 if abs(z.real) < 1e-11 else float(z.real),
                imag=0.0 if abs(z.imag) < 1e-11 else float(z.imag),
                is_real=is_real,
                multiplicity=item.multiplicity,
                source=item.source,
                verification_type=v_type,  # type: ignore[arg-type]
                verified=is_verified,
                residual_display=res_display,
                residual_abs=res_abs,
                tolerance_used=tol,
            )
        )

    # Check reciprocal pairing for reciprocal / anti-reciprocal polynomials.
    pairs_verified: bool | None = None
    if is_reciprocal_or_anti and verified_roots:
        all_paired = True
        for root in verified_roots:
            z = complex(root.real, root.imag)
            if abs(z) < 1e-10:
                all_paired = False
                continue
            inv = 1.0 / z
            if abs(z - inv) < 1e-5:
                root.reciprocal_pair_index = root.index
                root.reciprocal_relation_note = "Self-reciprocal (1/r = r)"
                continue
            best_match: RootInfo | None = None
            best_dist = float("inf")
            for other in verified_roots:
                dist = abs(complex(other.real, other.imag) - inv)
                if dist < best_dist:
                    best_dist = dist
                    best_match = other
            match_tol = 1e-4 * max(1.0, abs(inv))
            if best_match is not None and best_dist <= match_tol:
                root.reciprocal_pair_index = best_match.index
                root.reciprocal_relation_note = f"Reciprocal of r{best_match.index} (1/r ≈ r{best_match.index})"
            else:
                all_paired = False
                root.reciprocal_relation_note = "Reciprocal pair not matched within tolerance"
        pairs_verified = all_paired

    summary = {
        "total_roots_with_multiplicity": total_mult,
        "distinct_roots": len(verified_roots),
        "verified_count": exact_verified + num_verified,
        "exact_verified_count": exact_verified,
        "numerical_verified_count": num_verified,
        "failed_count": failed,
        "all_verified": failed == 0,
        "reciprocal_pairs_verified": pairs_verified,
        "note": (
            "All roots verified within tolerance."
            if failed == 0
            else f"{failed} root(s) exceeded numerical verification tolerance."
        ),
    }

    return verified_roots, summary
