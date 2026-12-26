"""Mathematically rigorous reciprocal and anti-reciprocal polynomial analyzer."""

from __future__ import annotations

import sympy as sp

from app.schemas.equation_schema import (
    AnalysisResult,
    CoefficientItem,
    FactoredReciprocalInfo,
    SymmetryPair,
)
from app.services.parser_service import (
    ParsedPolynomial,
    X_SYMBOL,
    format_expr_latex,
    format_expr_text,
    format_standard_equation,
)


def _is_zero_exact(expr: sp.Expr) -> bool:
    """Safely test whether a symbolic constant expression equals zero."""
    if expr == 0:
        return True
    try:
        return sp.simplify(expr) == 0
    except Exception:
        return abs(complex(sp.N(expr, 30))) < 1e-18


def _format_sym_coeff(coeff: sp.Expr) -> tuple[str, str, float]:
    c = sp.nsimplify(coeff, rational=True) if coeff.is_Float else sp.simplify(coeff)
    # Keep exact sqrt/rationals clean
    if isinstance(coeff, (sp.Integer, sp.Rational)):
        c = coeff
    txt = format_expr_text(c)
    tex = format_expr_latex(c)
    num = float(sp.N(c, 20).as_real_imag()[0])
    return txt, tex, num


def _check_symmetry(coeffs_desc: list[sp.Expr], degree: int) -> tuple[bool, bool, list[SymmetryPair]]:
    """Compare coefficients symmetrically from outer pairs toward the center."""
    pairs: list[SymmetryPair] = []
    all_equal = True
    all_opposite = True

    half = (degree + 1) // 2
    for i in range(half):
        high_deg = degree - i
        low_deg = i
        c_high = coeffs_desc[i]
        c_low = coeffs_desc[degree - i]

        eq_ok = _is_zero_exact(c_high - c_low)
        opp_ok = _is_zero_exact(c_high + c_low)

        if not eq_ok:
            all_equal = False
        if not opp_ok:
            all_opposite = False

        if eq_ok and opp_ok:
            # Both 0
            relation = "equal"
        elif eq_ok:
            relation = "equal"
        elif opp_ok:
            relation = "opposite"
        else:
            relation = "mismatch"

        h_txt, h_tex, _ = _format_sym_coeff(c_high)
        l_txt, l_tex, _ = _format_sym_coeff(c_low)

        pairs.append(
            SymmetryPair(
                high_degree=high_deg,
                low_degree=low_deg,
                high_coeff=h_txt,
                high_coeff_latex=h_tex,
                low_coeff=l_txt,
                low_coeff_latex=l_tex,
                relation=relation,
                matches_reciprocal=eq_ok,
                matches_anti_reciprocal=opp_ok,
            )
        )

    # For even degree, include the middle term explicitly.
    if degree % 2 == 0:
        mid_i = degree // 2
        c_mid = coeffs_desc[mid_i]
        mid_is_zero = _is_zero_exact(c_mid)
        if not mid_is_zero:
            all_opposite = False
        m_txt, m_tex, _ = _format_sym_coeff(c_mid)
        pairs.append(
            SymmetryPair(
                high_degree=mid_i,
                low_degree=mid_i,
                high_coeff=m_txt,
                high_coeff_latex=m_tex,
                low_coeff=m_txt,
                low_coeff_latex=m_tex,
                relation="middle_zero" if mid_is_zero else "middle_term",
                matches_reciprocal=True,
                matches_anti_reciprocal=mid_is_zero,
            )
        )

    return all_equal, all_opposite, pairs


def analyze_polynomial(parsed: ParsedPolynomial) -> AnalysisResult:
    """Analyze a parsed polynomial for reciprocal and anti-reciprocal properties."""
    std_text, std_latex = format_standard_equation(parsed.expr)
    poly_latex = std_latex.rsplit(" = 0", 1)[0] if std_latex.endswith(" = 0") else std_latex
    warnings = list(parsed.warnings)

    # Case 1: Zero polynomial (0 = 0)
    if parsed.is_zero or parsed.poly is None:
        return AnalysisResult(
            original_input=parsed.original_input,
            had_equals_sign=parsed.had_equals_sign,
            standard_form="0 = 0",
            standard_form_latex="0 = 0",
            polynomial_latex="0",
            degree=None,
            leading_coefficient=None,
            constant_term="0",
            coefficients=[
                CoefficientItem(degree=0, coefficient="0", coefficient_latex="0", coefficient_numeric=0.0)
            ],
            symmetry_pattern="Undefined (zero polynomial)",
            symmetry_pairs=[],
            classification="zero_polynomial",
            classification_label="Zero Polynomial (Not Applicable)",
            reciprocal_type=None,
            parity=None,
            is_reciprocal=False,
            is_anti_reciprocal=False,
            reciprocal_check_latex=None,
            explanation=(
                "The equation simplifies identically to 0 = 0. The zero polynomial has no well-defined finite degree "
                "or nonzero leading coefficient, so reciprocal and anti-reciprocal classifications are not applicable. "
                "Every real and complex number satisfies this identity."
            ),
            properties=[
                "Degree is undefined (conventionally −∞).",
                "Every number x ∈ ℂ is a solution (infinitely many solutions).",
                "Reciprocal transformation y = x + 1/x is not applicable.",
            ],
            guaranteed_roots=[],
            substitution_applicable=False,
            substitution_reason="Not applicable to the zero polynomial (0 = 0).",
            warnings=warnings,
        )

    poly = parsed.poly
    degree = int(poly.degree())
    coeffs_desc = list(poly.all_coeffs())  # [a_n, a_{n-1}, ..., a_0]

    coeff_items: list[CoefficientItem] = []
    for i, c in enumerate(coeffs_desc):
        deg = degree - i
        c_txt, c_tex, c_num = _format_sym_coeff(c)
        coeff_items.append(
            CoefficientItem(
                degree=deg,
                coefficient=c_txt,
                coefficient_latex=c_tex,
                coefficient_numeric=c_num,
            )
        )

    lead_txt, _, _ = _format_sym_coeff(coeffs_desc[0])
    const_txt, _, _ = _format_sym_coeff(coeffs_desc[-1])
    coeff_list_str = "[" + ", ".join(item.coefficient for item in coeff_items) + "]"

    # Case 2: Nonzero constant polynomial (degree 0)
    if degree == 0:
        return AnalysisResult(
            original_input=parsed.original_input,
            had_equals_sign=parsed.had_equals_sign,
            standard_form=std_text,
            standard_form_latex=std_latex,
            polynomial_latex=poly_latex,
            degree=0,
            leading_coefficient=lead_txt,
            constant_term=const_txt,
            coefficients=coeff_items,
            symmetry_pattern=f"{coeff_list_str} — Constant polynomial (no variable x)",
            symmetry_pairs=[],
            classification="constant_polynomial",
            classification_label="Constant Polynomial (Not Applicable)",
            reciprocal_type=None,
            parity="even",
            is_reciprocal=False,
            is_anti_reciprocal=False,
            reciprocal_check_latex=None,
            explanation=(
                f"The equation simplifies to the nonzero constant statement {std_text}, which contains no variable x "
                "and has no roots. Although trivially x⁰·P(1/x) = P(x), reciprocal equation classification and "
                "substitution are not applicable to constant equations."
            ),
            properties=[
                "Polynomial degree is 0 (nonzero constant).",
                "The equation is inconsistent and has no solutions in ℂ.",
                "Reciprocal substitution y = x + 1/x is not applicable.",
            ],
            guaranteed_roots=[],
            substitution_applicable=False,
            substitution_reason="A constant equation has no variable x to substitute.",
            warnings=warnings,
        )

    # Compute exact reciprocal polynomial identity x^n * P(1/x)
    recip_poly_expr = sp.expand(X_SYMBOL**degree * parsed.expr.subs(X_SYMBOL, 1 / X_SYMBOL))
    recip_check_latex = f"x^{{{degree}}} P\\!\\left(\\frac{{1}}{{x}}\\right) = {format_expr_latex(recip_poly_expr)}"

    # Case 3: Zero constant term (a_0 = 0)
    if _is_zero_exact(coeffs_desc[-1]):
        # Find highest power of x dividing P(x)
        zero_power = 0
        for c in reversed(coeffs_desc):
            if _is_zero_exact(c):
                zero_power += 1
            else:
                break

        reduced_expr = sp.expand(parsed.expr / (X_SYMBOL**zero_power))
        reduced_poly = sp.Poly(reduced_expr, X_SYMBOL)
        reduced_deg = int(reduced_poly.degree())
        red_std_txt, red_std_latex = format_standard_equation(reduced_expr)

        factored_info: FactoredReciprocalInfo | None = None
        sub_applicable = False
        sub_reason = (
            "The original polynomial has a zero constant term (a₀ = 0), so x = 0 is a root "
            "and 1/0 is undefined. Direct reciprocal classification does not apply."
        )
        props = [
            f"x = 0 is a root of multiplicity {zero_power}.",
            "For a strict reciprocal polynomial, a₀ must be nonzero because 1/0 is undefined.",
            f"x^{degree} P(1/x) has strictly lower degree than P(x).",
        ]

        if reduced_deg >= 1:
            red_coeffs = list(reduced_poly.all_coeffs())
            red_eq, red_opp, _ = _check_symmetry(red_coeffs, reduced_deg)
            if red_eq:
                red_class = "reciprocal"
                red_label = f"Reciprocal (Type I, {'Even' if reduced_deg % 2 == 0 else 'Odd'} Degree)"
                note = (
                    f"After factoring out x^{zero_power}, the remaining factor Q(x) = {red_std_txt.replace(' = 0', '')} "
                    f"IS a {red_label.lower()}. Reciprocal substitution can be applied to Q(x) after extracting x = 0."
                )
                sub_applicable = reduced_deg >= 2
                sub_reason = (
                    f"Not directly applicable to P(x) because a₀ = 0, but valid for the reduced factor Q(x) "
                    f"after factoring out x^{zero_power}."
                )
                props.append(note)
                factored_info = FactoredReciprocalInfo(
                    zero_factor_power=zero_power,
                    reduced_equation=red_std_txt,
                    reduced_latex=red_std_latex,
                    reduced_degree=reduced_deg,
                    reduced_classification=red_class,
                    reduced_classification_label=red_label,
                    note=note,
                )
            elif red_opp:
                red_class = "anti_reciprocal"
                red_label = f"Anti-Reciprocal (Type II, {'Even' if reduced_deg % 2 == 0 else 'Odd'} Degree)"
                note = (
                    f"After factoring out x^{zero_power}, the remaining factor Q(x) = {red_std_txt.replace(' = 0', '')} "
                    f"IS an {red_label.lower()}."
                )
                sub_applicable = reduced_deg >= 3
                sub_reason = (
                    f"Not directly applicable to P(x) because a₀ = 0, but after factoring out x^{zero_power} "
                    f"and the guaranteed ±1 root(s) of Q(x), reciprocal substitution applies to the reduced even factor."
                )
                props.append(note)
                factored_info = FactoredReciprocalInfo(
                    zero_factor_power=zero_power,
                    reduced_equation=red_std_txt,
                    reduced_latex=red_std_latex,
                    reduced_degree=reduced_deg,
                    reduced_classification=red_class,
                    reduced_classification_label=red_label,
                    note=note,
                )
            else:
                factored_info = FactoredReciprocalInfo(
                    zero_factor_power=zero_power,
                    reduced_equation=red_std_txt,
                    reduced_latex=red_std_latex,
                    reduced_degree=reduced_deg,
                    reduced_classification="non_reciprocal",
                    reduced_classification_label="Non-Reciprocal",
                    note=(
                        f"Even after factoring out x^{zero_power}, the remaining factor Q(x) = "
                        f"{red_std_txt.replace(' = 0', '')} is not reciprocal or anti-reciprocal."
                    ),
                )

        # Build symmetry pairs for transparency
        _, _, pairs = _check_symmetry(coeffs_desc, degree)

        explanation = (
            f"The constant term a₀ is 0, while the leading coefficient a_{degree} = {lead_txt} ≠ 0. "
            f"Consequently, x = 0 is a root (multiplicity {zero_power}), and its reciprocal 1/0 is undefined. "
            f"Therefore, P(x) itself is not a reciprocal equation."
        )
        if factored_info and factored_info.reduced_classification in {"reciprocal", "anti_reciprocal"}:
            explanation += " " + factored_info.note

        return AnalysisResult(
            original_input=parsed.original_input,
            had_equals_sign=parsed.had_equals_sign,
            standard_form=std_text,
            standard_form_latex=std_latex,
            polynomial_latex=poly_latex,
            degree=degree,
            leading_coefficient=lead_txt,
            constant_term=const_txt,
            coefficients=coeff_items,
            symmetry_pattern=f"{coeff_list_str} — Zero constant term (a₀ = 0 ≠ a_{degree})",
            symmetry_pairs=pairs,
            classification="not_applicable_zero_constant",
            classification_label="Not Applicable (Zero Constant Term)",
            reciprocal_type=None,
            parity="even" if degree % 2 == 0 else "odd",
            is_reciprocal=False,
            is_anti_reciprocal=False,
            reciprocal_check_latex=recip_check_latex,
            explanation=explanation,
            properties=props,
            guaranteed_roots=["0"],
            substitution_applicable=sub_applicable,
            substitution_reason=sub_reason,
            factored_reciprocal_info=factored_info,
            warnings=warnings,
        )

    # Case 4: Standard degree >= 1, a_0 != 0, a_n != 0
    is_recip, is_anti, pairs = _check_symmetry(coeffs_desc, degree)
    parity: str = "even" if degree % 2 == 0 else "odd"

    # Cross-check with symbolic polynomial identity x^n P(1/x) == ±P(x)
    ident_recip = _is_zero_exact(sp.expand(recip_poly_expr - parsed.expr))
    ident_anti = _is_zero_exact(sp.expand(recip_poly_expr + parsed.expr))
    is_recip = is_recip and ident_recip
    is_anti = is_anti and ident_anti

    if is_recip:
        guaranteed_roots: list[str] = []
        if parity == "even":
            rec_type = "Type I (Even-Degree Reciprocal)"
            label = "Reciprocal Equation (Type I, Even Degree)"
            sym_pattern = f"{coeff_list_str} — Palindromic symmetry (a_k = a_{{n-k}})"
            props = [
                f"Satisfies P(x) = x^{degree} P(1/x) identically.",
                "Every coefficient satisfies a_k = a_{n-k}.",
                "Reciprocal root property: if r ≠ 0 is a root, then 1/r is also a root with the same multiplicity.",
                "Since the degree is even, there is no forced root at ±1; it is a standard reciprocal equation.",
                f"The substitution y = x + 1/x reduces the degree from {degree} to {degree // 2}.",
            ]
            explanation = (
                f"This is a Type I (palindromic) even-degree reciprocal polynomial of degree {degree}, because "
                f"every pair of symmetric coefficients is equal (a_k = a_{{n-k}}), confirming P(x) = x^{degree}P(1/x). "
                "If r ≠ 0 is any root of P(x) = 0, then P(1/r) = (1/r)ⁿ·P(r) = 0, so 1/r is also a root."
            )
            sub_applicable = True
            if degree == 2:
                sub_reason = (
                    "Valid (degree 2): dividing by x yields a linear equation in y = x + 1/x, "
                    "though the quadratic formula solves it just as directly."
                )
            else:
                sub_reason = (
                    f"Even-degree Type I reciprocal polynomial (degree {degree}): dividing by x^{degree // 2} "
                    f"groups terms into x^k + 1/x^k, reducing it to a degree-{degree // 2} polynomial in y = x + 1/x."
                )
        else:
            rec_type = "Type I (Odd-Degree Reciprocal)"
            label = "Reciprocal Equation (Type I, Odd Degree)"
            sym_pattern = f"{coeff_list_str} — Palindromic symmetry (a_k = a_{{n-k}})"
            guaranteed_roots = ["-1"]
            props = [
                f"Satisfies P(x) = x^{degree} P(1/x) identically.",
                "Every coefficient satisfies a_k = a_{n-k}.",
                "Reciprocal root property: if r ≠ 0 is a root, then 1/r is also a root with the same multiplicity.",
                f"Guaranteed root: x = −1, because P(−1) = (−1)^{degree}P(−1) = −P(−1) ⇒ P(−1) = 0.",
                f"Dividing by (x + 1) yields an even-degree Type I reciprocal polynomial of degree {degree - 1}.",
            ]
            explanation = (
                f"This is a Type I (palindromic) odd-degree reciprocal polynomial of degree {degree}. "
                f"Since P(x) = x^{degree}P(1/x), evaluating at x = −1 forces P(−1) = −P(−1), so x = −1 is always a root. "
                "If r ≠ 0 is any root, then 1/r is also a root."
            )
            if degree == 1:
                sub_applicable = False
                sub_reason = "Degree 1 reciprocal polynomial is simply x + 1 = 0, giving x = −1 directly."
            else:
                sub_applicable = True
                sub_reason = (
                    f"After factoring out the guaranteed root (x + 1), the quotient is an even-degree "
                    f"Type I reciprocal polynomial of degree {degree - 1} suitable for y = x + 1/x."
                )

        return AnalysisResult(
            original_input=parsed.original_input,
            had_equals_sign=parsed.had_equals_sign,
            standard_form=std_text,
            standard_form_latex=std_latex,
            polynomial_latex=poly_latex,
            degree=degree,
            leading_coefficient=lead_txt,
            constant_term=const_txt,
            coefficients=coeff_items,
            symmetry_pattern=sym_pattern,
            symmetry_pairs=pairs,
            classification="reciprocal",
            classification_label=label,
            reciprocal_type=rec_type,
            parity=parity,
            is_reciprocal=True,
            is_anti_reciprocal=False,
            reciprocal_check_latex=recip_check_latex,
            explanation=explanation,
            properties=props,
            guaranteed_roots=guaranteed_roots,
            substitution_applicable=sub_applicable,
            substitution_reason=sub_reason,
            warnings=warnings,
        )

    if is_anti:
        if parity == "odd":
            rec_type = "Type II (Odd-Degree Anti-Reciprocal)"
            label = "Anti-Reciprocal Equation (Type II, Odd Degree)"
            sym_pattern = f"{coeff_list_str} — Anti-palindromic symmetry (a_k = −a_{{n-k}})"
            guaranteed_roots = ["1"]
            props = [
                f"Satisfies P(x) = −x^{degree} P(1/x) identically.",
                "Every coefficient satisfies a_k = −a_{n-k}.",
                "Reciprocal root property: if r ≠ 0 is a root, then 1/r is also a root with the same multiplicity.",
                f"Guaranteed root: x = 1, because P(1) = −1^{degree}P(1) = −P(1) ⇒ P(1) = 0.",
                f"Dividing by (x − 1) yields an even-degree Type I reciprocal polynomial of degree {degree - 1}.",
            ]
            explanation = (
                f"This is a Type II (anti-palindromic) odd-degree anti-reciprocal polynomial of degree {degree}, "
                f"since a_k = −a_{{n-k}} and P(x) = −x^{degree}P(1/x). Evaluating at x = 1 forces P(1) = 0, "
                "so x = 1 is guaranteed to be a root. For every nonzero root r, 1/r is also a root."
            )
            if degree == 1:
                sub_applicable = False
                sub_reason = "Degree 1 anti-reciprocal polynomial is a(x − 1) = 0, giving x = 1 directly."
            else:
                sub_applicable = True
                sub_reason = (
                    f"After factoring out (x − 1), the quotient is an even-degree Type I reciprocal polynomial "
                    f"of degree {degree - 1}, where y = x + 1/x applies."
                )
        else:
            rec_type = "Type II (Even-Degree Anti-Reciprocal)"
            label = "Anti-Reciprocal Equation (Type II, Even Degree)"
            sym_pattern = f"{coeff_list_str} — Anti-palindromic symmetry (a_k = −a_{{n-k}}, middle term = 0)"
            guaranteed_roots = ["1", "-1"]
            props = [
                f"Satisfies P(x) = −x^{degree} P(1/x) identically.",
                "Every coefficient satisfies a_k = −a_{n-k}, which forces the middle coefficient a_{n/2} = 0.",
                "Reciprocal root property: if r ≠ 0 is a root, then 1/r is also a root with the same multiplicity.",
                "Guaranteed roots: both x = 1 and x = −1 are roots, so (x² − 1) divides P(x).",
                f"Dividing by (x² − 1) yields an even-degree Type I reciprocal polynomial of degree {degree - 2}.",
            ]
            explanation = (
                f"This is a Type II (anti-palindromic) even-degree anti-reciprocal polynomial of degree {degree}. "
                f"The condition P(x) = −x^{degree}P(1/x) forces both the middle coefficient to be 0 and P(1) = P(−1) = 0. "
                "Factoring out (x² − 1) transforms the remaining equation into a Type I even-degree reciprocal polynomial. "
                "For every nonzero root r, 1/r is also a root."
            )
            if degree == 2:
                sub_applicable = False
                sub_reason = "Degree 2 anti-reciprocal polynomial has the form a(x² − 1) = 0, directly giving x = ±1."
            else:
                sub_applicable = True
                sub_reason = (
                    f"After factoring out (x² − 1), the quotient is an even-degree Type I reciprocal polynomial "
                    f"of degree {degree - 2}, where y = x + 1/x applies."
                )

        return AnalysisResult(
            original_input=parsed.original_input,
            had_equals_sign=parsed.had_equals_sign,
            standard_form=std_text,
            standard_form_latex=std_latex,
            polynomial_latex=poly_latex,
            degree=degree,
            leading_coefficient=lead_txt,
            constant_term=const_txt,
            coefficients=coeff_items,
            symmetry_pattern=sym_pattern,
            symmetry_pairs=pairs,
            classification="anti_reciprocal",
            classification_label=label,
            reciprocal_type=rec_type,
            parity=parity,
            is_reciprocal=False,
            is_anti_reciprocal=True,
            reciprocal_check_latex=recip_check_latex,
            explanation=explanation,
            properties=props,
            guaranteed_roots=guaranteed_roots,
            substitution_applicable=sub_applicable,
            substitution_reason=sub_reason,
            warnings=warnings,
        )

    # Non-reciprocal
    mismatches = [
        f"a_{p.high_degree} = {p.high_coeff} vs a_{p.low_degree} = {p.low_coeff}"
        for p in pairs
        if p.relation == "mismatch" or (p.relation == "middle_term")
    ]
    # Also flag mixed equal & opposite pairs (e.g., x^4 + 2x^3 + 3x^2 - 2x + 1)
    has_equal_pair = any(p.relation == "equal" for p in pairs if p.high_degree != p.low_degree)
    has_opp_pair = any(p.relation == "opposite" for p in pairs if p.high_degree != p.low_degree)

    if has_equal_pair and has_opp_pair:
        sym_pattern = f"{coeff_list_str} — Mixed signs (visually similar but neither reciprocal nor anti-reciprocal)"
        extra_reason = (
            "Although the coefficient magnitudes appear symmetric, their signs mix equal pairs (a_k = a_{n-k}) "
            "and opposite pairs (a_k = −a_{n-k}), which breaks both reciprocal and anti-reciprocal identities."
        )
    else:
        sym_pattern = f"{coeff_list_str} — Asymmetric coefficients"
        extra_reason = (
            "The coefficients fail both the reciprocal condition (a_k = a_{n-k}) and the anti-reciprocal "
            "condition (a_k = −a_{n-k})."
        )

    mismatch_detail = f" Specific discrepancy: {'; '.join(mismatches[:3])}." if mismatches else ""
    explanation = (
        f"This degree-{degree} polynomial is non-reciprocal. {extra_reason}{mismatch_detail} "
        f"Therefore P(x) ≠ ±x^{degree}P(1/x), and if r is a root, 1/r is not guaranteed to be a root."
    )

    return AnalysisResult(
        original_input=parsed.original_input,
        had_equals_sign=parsed.had_equals_sign,
        standard_form=std_text,
        standard_form_latex=std_latex,
        polynomial_latex=poly_latex,
        degree=degree,
        leading_coefficient=lead_txt,
        constant_term=const_txt,
        coefficients=coeff_items,
        symmetry_pattern=sym_pattern,
        symmetry_pairs=pairs,
        classification="non_reciprocal",
        classification_label="Non-Reciprocal Equation",
        reciprocal_type=None,
        parity=parity,
        is_reciprocal=False,
        is_anti_reciprocal=False,
        reciprocal_check_latex=recip_check_latex,
        explanation=explanation,
        properties=[
            f"Fails P(x) = x^{degree} P(1/x) and P(x) = −x^{degree} P(1/x).",
            "Roots do not in general occur in reciprocal pairs (r, 1/r).",
            "Reciprocal substitution y = x + 1/x is NOT valid because dividing by x^(n/2) cannot combine terms into x^k + 1/x^k.",
        ],
        guaranteed_roots=[],
        substitution_applicable=False,
        substitution_reason=(
            "Reciprocal substitution y = x + 1/x requires symmetric coefficients (a_k = a_{n-k}) "
            "so terms pair as c_k(x^k + x⁻ᵏ). Because this polynomial is non-reciprocal, substitution cannot be used."
        ),
        warnings=warnings,
    )
