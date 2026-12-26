"""Graph data generation and Matplotlib static PNG rendering service."""

from __future__ import annotations

import base64
import io
import math
import os
import tempfile
os.environ.setdefault("MPLCONFIGDIR", os.path.join(tempfile.gettempdir(), "matplotlib"))
import matplotlib
matplotlib.use("Agg")  # Non-interactive headless backend for server rendering.
import matplotlib.pyplot as plt
import numpy as np
import sympy as sp

from app.schemas.equation_schema import (
    ComplexRootMarker,
    GraphImageResult,
    GraphResult,
    RealRootMarker,
)
from app.services.parser_service import ParsedPolynomial, X_SYMBOL
from app.services.solver_service import solve_polynomial
from app.utils.validators import validate_graph_range


def _compute_auto_range(real_root_xs: list[float], poly_expr: sp.Expr) -> tuple[float, float]:
    """Select an informative default x-interval that frames real roots and local extrema."""
    interesting_xs = list(real_root_xs)

    # Include real critical points (P'(x) = 0) when reasonably bounded.
    try:
        deriv = sp.diff(poly_expr, X_SYMBOL)
        if deriv != 0 and sp.Poly(deriv, X_SYMBOL).degree() <= 8:
            crit_roots = sp.Poly(deriv, X_SYMBOL).nroots(n=15, maxsteps=100)
            for cr in crit_roots:
                re, im = cr.as_real_imag()
                if abs(float(im)) < 1e-6:
                    rx = float(re)
                    if abs(rx) <= 50:
                        interesting_xs.append(rx)
    except Exception:
        pass

    if not interesting_xs:
        return -5.0, 5.0

    lo = min(interesting_xs)
    hi = max(interesting_xs)
    span = hi - lo
    if span < 2.0:
        center = (lo + hi) / 2.0
        lo = center - 3.0
        hi = center + 3.0
    else:
        pad = max(1.5, span * 0.35)
        lo -= pad
        hi += pad

    # Clean nice rounded bounds.
    return round(lo, 2), round(hi, 2)


def _evaluate_polynomial_array(poly_expr: sp.Expr, xs: np.ndarray) -> np.ndarray:
    """Evaluate polynomial safely across a NumPy float array."""
    poly = sp.Poly(poly_expr, X_SYMBOL) if poly_expr != 0 else None
    if poly is None:
        return np.zeros_like(xs, dtype=float)
    coeffs = [float(sp.N(c, 25).as_real_imag()[0]) for c in poly.all_coeffs()]
    return np.polyval(coeffs, xs)


def generate_graph_data(
    parsed: ParsedPolynomial,
    *,
    x_min: float | None = None,
    x_max: float | None = None,
    num_points: int = 500,
) -> GraphResult:
    """Generate curve samples, real root markers, and separated complex roots."""
    solved = solve_polynomial(parsed)
    analysis = solved.analysis

    real_markers: list[RealRootMarker] = []
    complex_markers: list[ComplexRootMarker] = []

    for r in solved.roots:
        if r.is_real:
            real_markers.append(
                RealRootMarker(
                    x=r.real,
                    y=0.0,
                    label=f"x{r.index} = {r.numeric_display}" + (f" (mult. {r.multiplicity})" if r.multiplicity > 1 else ""),
                    exact_latex=r.exact_latex,
                    multiplicity=r.multiplicity,
                    verified=r.verified,
                )
            )
        else:
            complex_markers.append(
                ComplexRootMarker(
                    real=r.real,
                    imag=r.imag,
                    magnitude=round(math.hypot(r.real, r.imag), 6),
                    label=f"x{r.index} = {r.numeric_display}" + (f" (mult. {r.multiplicity})" if r.multiplicity > 1 else ""),
                    exact_latex=r.exact_latex,
                    multiplicity=r.multiplicity,
                    verified=r.verified,
                    reciprocal_pair_index=r.reciprocal_pair_index,
                )
            )

    auto_min, auto_max = _compute_auto_range([m.x for m in real_markers], parsed.expr)

    if x_min is not None and x_max is not None:
        plot_min, plot_max = validate_graph_range(x_min, x_max)
    elif x_min is not None:
        plot_min, plot_max = validate_graph_range(x_min, max(x_min + 10.0, auto_max))
    elif x_max is not None:
        plot_min, plot_max = validate_graph_range(min(x_max - 10.0, auto_min), x_max)
    else:
        plot_min, plot_max = auto_min, auto_max

    xs = np.linspace(plot_min, plot_max, num_points)
    ys = _evaluate_polynomial_array(parsed.expr, xs)

    # Filter non-finite points cleanly for JSON serialization.
    y_list: list[float | None] = []
    finite_ys: list[float] = []
    for y in ys:
        if np.isfinite(y) and abs(y) < 1e15:
            yf = float(y)
            y_list.append(yf)
            finite_ys.append(yf)
        else:
            y_list.append(None)

    if finite_ys:
        # Use robust percentile clipping only when extreme tails exist so roots stay visible.
        y_arr = np.array(finite_ys)
        y_lo = float(np.min(y_arr))
        y_hi = float(np.max(y_arr))
        if y_hi - y_lo < 1e-6:
            y_lo -= 2.0
            y_hi += 2.0
        else:
            # Ensure x-axis y = 0 stays nicely in frame when near roots.
            if any(plot_min <= m.x <= plot_max for m in real_markers):
                y_lo = min(y_lo, -0.15 * (y_hi - y_lo))
                y_hi = max(y_hi, 0.15 * (y_hi - y_lo))
            pad = (y_hi - y_lo) * 0.12
            y_lo -= pad
            y_hi += pad
    else:
        y_lo, y_hi = -10.0, 10.0

    is_const_or_zero = analysis.classification in {"zero_polynomial", "constant_polynomial"}
    note = None
    if analysis.classification == "zero_polynomial":
        note = "The zero polynomial lies identically along the x-axis (y = 0)."
    elif analysis.classification == "constant_polynomial":
        note = "A nonzero constant polynomial is a horizontal line that never intersects the x-axis."
    elif not real_markers and complex_markers:
        note = (
            f"This polynomial has no real roots, so the curve does not intersect the x-axis. "
            f"Its {solved.complex_roots_count} complex root(s) are displayed separately on the Complex Plane (Argand diagram)."
        )
    elif complex_markers:
        note = (
            f"Only real roots are plotted on the Cartesian graph. "
            f"The {solved.complex_roots_count} complex root(s) are shown separately and are NOT x-axis intersections."
        )

    return GraphResult(
        equation=analysis.standard_form,
        polynomial_latex=analysis.polynomial_latex,
        degree=analysis.degree,
        classification_label=analysis.classification_label,
        x_min=plot_min,
        x_max=plot_max,
        y_min=y_lo,
        y_max=y_hi,
        auto_x_min=auto_min,
        auto_x_max=auto_max,
        x_values=[float(v) for v in xs],
        y_values=y_list,
        real_roots=real_markers,
        complex_roots=complex_markers,
        is_constant_or_zero=is_const_or_zero,
        note=note,
    )


def render_matplotlib_png_bytes(
    parsed: ParsedPolynomial,
    *,
    x_min: float | None = None,
    x_max: float | None = None,
    num_points: int = 600,
) -> tuple[bytes, GraphResult]:
    """Render a publication-quality static PNG graph using Matplotlib and return (png_bytes, graph_data)."""
    data = generate_graph_data(parsed, x_min=x_min, x_max=x_max, num_points=num_points)

    fig, ax = plt.subplots(figsize=(8.2, 4.8), dpi=160)
    fig.patch.set_facecolor("#FFFFFF")
    ax.set_facecolor("#F8FAFC")

    xs = np.array(data.x_values, dtype=float)
    ys = np.array([np.nan if v is None else v for v in data.y_values], dtype=float)

    ax.axhline(0, color="#334155", linewidth=1.2, zorder=2)
    ax.axvline(0, color="#334155", linewidth=1.2, zorder=2)
    ax.grid(True, linestyle="--", linewidth=0.6, color="#CBD5E1", zorder=1)

    ax.plot(xs, ys, color="#1E3A8A", linewidth=2.2, label=f"P(x): {data.equation}", zorder=3)

    visible_roots = [r for r in data.real_roots if data.x_min <= r.x <= data.x_max]
    if visible_roots:
        ax.scatter(
            [r.x for r in visible_roots],
            [0.0 for _ in visible_roots],
            color="#4F46E5",
            edgecolor="#FFFFFF",
            linewidth=1.5,
            s=75,
            zorder=5,
            label="Real Roots",
        )
        for r in visible_roots:
            ax.annotate(
                r.label,
                xy=(r.x, 0.0),
                xytext=(0, 12),
                textcoords="offset points",
                ha="center",
                fontsize=8,
                color="#1E293B",
                bbox=dict(boxstyle="round,pad=0.25", fc="#EEF2FF", ec="#C7D2FE", lw=0.8),
            )

    ax.set_xlim(data.x_min, data.x_max)
    ax.set_ylim(data.y_min, data.y_max)
    ax.set_xlabel("x", fontsize=11, fontweight="bold", color="#0F172A")
    ax.set_ylabel("P(x)", fontsize=11, fontweight="bold", color="#0F172A")
    ax.set_title(f"{data.equation}  ({data.classification_label})", fontsize=11, fontweight="bold", color="#0F172A", pad=12)
    ax.legend(loc="best", fontsize=8.5, frameon=True, facecolor="#FFFFFF", edgecolor="#CBD5E1")

    if data.complex_roots:
        ax.text(
            0.99,
            0.03,
            f"Note: {len(data.complex_roots)} distinct complex root(s) not plotted on real axes.",
            transform=ax.transAxes,
            ha="right",
            va="bottom",
            fontsize=7.5,
            color="#475569",
            bbox=dict(boxstyle="round,pad=0.3", fc="#FFFFFF", ec="#CBD5E1", lw=0.7, alpha=0.9),
        )

    fig.tight_layout()
    buffer = io.BytesIO()
    fig.savefig(buffer, format="png", dpi=160)
    plt.close(fig)
    buffer.seek(0)
    return buffer.read(), data


def render_matplotlib_png(
    parsed: ParsedPolynomial,
    *,
    x_min: float | None = None,
    x_max: float | None = None,
    num_points: int = 600,
) -> GraphImageResult:
    """Render a publication-quality static PNG graph using Matplotlib (base64 JSON)."""
    png_bytes, data = render_matplotlib_png_bytes(
        parsed, x_min=x_min, x_max=x_max, num_points=num_points
    )
    b64 = base64.b64encode(png_bytes).decode("ascii")
    return GraphImageResult(equation=data.equation, image_base64=b64)
