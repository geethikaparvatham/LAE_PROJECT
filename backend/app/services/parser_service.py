"""Safe polynomial and rational expression parser powered by SymPy."""

from __future__ import annotations

from dataclasses import dataclass
import re
import sympy as sp
from sympy.parsing.sympy_parser import (
    convert_xor,
    implicit_multiplication_application,
    parse_expr,
    rationalize,
    standard_transformations,
)

from app.utils.validators import (
    MAX_POLYNOMIAL_DEGREE,
    ExpressionValidationError,
    validate_equation_string,
)

X_SYMBOL = sp.Symbol("x")

SAFE_LOCAL_DICT = {
    "x": X_SYMBOL,
    "sqrt": sp.sqrt,
}

SAFE_GLOBAL_DICT = {
    "__builtins__": {},
    "Integer": sp.Integer,
    "Float": sp.Float,
    "Rational": sp.Rational,
    "Symbol": sp.Symbol,
    "Add": sp.Add,
    "Mul": sp.Mul,
    "Pow": sp.Pow,
    "sqrt": sp.sqrt,
    "Number": sp.Number,
}

TRANSFORMATIONS = standard_transformations + (
    convert_xor,
    implicit_multiplication_application,
    rationalize,
)


@dataclass
class ParsedPolynomial:
    original_input: str
    lhs_text: str
    rhs_text: str
    had_equals_sign: bool
    lhs_expr: sp.Expr
    rhs_expr: sp.Expr
    expr: sp.Expr
    poly: sp.Poly | None  # None only for zero polynomial (or represented via Poly(0, x))
    is_zero: bool
    degree: int | None
    warnings: list[str]


@dataclass
class ParsedRational:
    original_input: str
    lhs_text: str
    rhs_text: str
    had_equals_sign: bool
    lhs_expr: sp.Expr
    rhs_expr: sp.Expr
    diff_expr: sp.Expr
    warnings: list[str]


def _preprocess_for_implicit_mul(side: str) -> str:
    """Fix edge cases before SymPy parsing, e.g., 'sqrt(2)x' -> 'sqrt(2)*x'."""
    s = side.replace("^", "**")
    # Insert '*' between closing paren and x / digit / opening paren / sqrt
    s = re.sub(r"\)\s*(?=[x0-9(]|sqrt)", ")*", s)
    # Insert '*' between digit and 'sqrt'
    s = re.sub(r"([0-9])\s*(?=sqrt)", r"\1*", s)
    # Insert '*' between 'x' and 'sqrt'
    s = re.sub(r"\bx\s*(?=sqrt)", "x*", s)
    return s


def _safe_parse_side(side_text: str, side_label: str) -> sp.Expr:
    prepared = _preprocess_for_implicit_mul(side_text)
    try:
        expr = parse_expr(
            prepared,
            local_dict=SAFE_LOCAL_DICT,
            global_dict=SAFE_GLOBAL_DICT,
            transformations=TRANSFORMATIONS,
            evaluate=True,
        )
    except (SyntaxError, TypeError, ValueError, ZeroDivisionError) as exc:
        raise ExpressionValidationError(
            f"Could not parse the {side_label} ('{side_text}'). Please check your syntax and try again."
        ) from exc
    except Exception as exc:
        raise ExpressionValidationError(
            f"Invalid mathematical expression on the {side_label} ('{side_text}')."
        ) from exc

    if not isinstance(expr, sp.Basic):
        raise ExpressionValidationError(f"Unsupported expression on the {side_label}.")

    # Ensure no unexpected free symbols crept in.
    extra_symbols = expr.free_symbols - {X_SYMBOL}
    if extra_symbols:
        names = ", ".join(sorted(str(s) for s in extra_symbols))
        raise ExpressionValidationError(f"Unsupported variable(s) found: {names}. Only 'x' is allowed.")

    # Reject infinite / undefined / imaginary constants.
    if expr.has(sp.oo, -sp.oo, sp.zoo, sp.nan):
        raise ExpressionValidationError(
            f"The {side_label} produces an undefined value or division by zero."
        )

    if expr.has(sp.I):
        raise ExpressionValidationError(
            f"The {side_label} produces complex/imaginary coefficients (such as sqrt of a negative number), "
            "which are not supported as polynomial inputs."
        )

    return expr


def _ensure_polynomial_in_x(expr: sp.Expr) -> None:
    """Ensure expr is a valid polynomial in x with real constant coefficients."""
    # Check for x in denominators or negative/fractional exponents before expanding.
    # Also catch exponential expressions like 2**x and sqrt(x).
    for atom in expr.atoms(sp.Pow):
        base, exp = atom.as_base_exp()
        if exp.has(X_SYMBOL):
            raise ExpressionValidationError(
                "Exponential expressions (with x in the exponent) are not polynomials and are not supported."
            )
        if base.has(X_SYMBOL):
            if not exp.is_integer:
                raise ExpressionValidationError(
                    "Fractional or irrational powers of x (such as sqrt(x) or x^(1/2)) are not polynomials."
                )
            if exp.is_negative:
                raise ExpressionValidationError(
                    "This expression contains a negative power or division by x (a reciprocal/rational expression). "
                    "Please enter a polynomial in the Solver, or use the Equation Modelling page to convert it first."
                )

    expanded = sp.expand(expr)
    if expanded.has(sp.oo, -sp.oo, sp.zoo, sp.nan):
        raise ExpressionValidationError("Expression simplifies to an undefined value.")

    if expanded.has(sp.I):
        raise ExpressionValidationError(
            "Expression simplifies to complex coefficients, which are not supported in polynomial inputs."
        )

    if not expanded.is_polynomial(X_SYMBOL):
        # Distinguish rational expressions with x in the denominator.
        _, denom = sp.fraction(sp.together(expr))
        if denom.has(X_SYMBOL):
            raise ExpressionValidationError(
                "This expression contains division by x (a rational/reciprocal expression). "
                "Please use the Equation Modelling page to convert it into polynomial form first."
            )
        raise ExpressionValidationError(
            "Only polynomial equations in x are supported in the Solver."
        )


def parse_polynomial_equation(raw: str) -> ParsedPolynomial:
    """Parse and validate a polynomial equation in x."""
    lhs_text, rhs_text, had_equals = validate_equation_string(raw, allow_division_by_x=False)
    warnings: list[str] = []

    if not had_equals:
        warnings.append("No '=' sign was provided; the expression was interpreted as equal to 0.")

    lhs_expr = _safe_parse_side(lhs_text, "left side")
    rhs_expr = _safe_parse_side(rhs_text, "right side")

    _ensure_polynomial_in_x(lhs_expr)
    _ensure_polynomial_in_x(rhs_expr)

    diff_expr = sp.expand(lhs_expr - rhs_expr)
    if diff_expr == 0:
        return ParsedPolynomial(
            original_input=raw.strip(),
            lhs_text=lhs_text,
            rhs_text=rhs_text,
            had_equals_sign=had_equals,
            lhs_expr=lhs_expr,
            rhs_expr=rhs_expr,
            expr=sp.Integer(0),
            poly=sp.Poly(0, X_SYMBOL),
            is_zero=True,
            degree=None,
            warnings=warnings,
        )

    try:
        poly = sp.Poly(diff_expr, X_SYMBOL)
    except sp.PolynomialError as exc:
        raise ExpressionValidationError(
            "Could not represent the input as a polynomial in x."
        ) from exc

    deg = int(poly.degree())
    if deg > MAX_POLYNOMIAL_DEGREE:
        raise ExpressionValidationError(
            f"Polynomial degree is {deg}, which exceeds the maximum supported degree of {MAX_POLYNOMIAL_DEGREE}."
        )

    # Check that all coefficients are real finite numbers.
    for coeff in poly.all_coeffs():
        val = complex(sp.N(coeff, 30))
        if abs(val.imag) > 1e-12:
            raise ExpressionValidationError("Only real polynomial coefficients are supported.")

    return ParsedPolynomial(
        original_input=raw.strip(),
        lhs_text=lhs_text,
        rhs_text=rhs_text,
        had_equals_sign=had_equals,
        lhs_expr=lhs_expr,
        rhs_expr=rhs_expr,
        expr=poly.as_expr(),
        poly=poly,
        is_zero=False,
        degree=deg,
        warnings=warnings,
    )


def parse_rational_equation(raw: str) -> ParsedRational:
    """Parse and validate a rational/reciprocal expression or equation in x for Equation Modelling."""
    lhs_text, rhs_text, had_equals = validate_equation_string(raw, allow_division_by_x=True)
    warnings: list[str] = []

    if not had_equals:
        warnings.append("No '=' sign was provided; the expression was interpreted as equal to 0.")

    # Parse without evaluating division by zero to infinity silently where possible.
    lhs_expr = _safe_parse_side(lhs_text, "left side")
    rhs_expr = _safe_parse_side(rhs_text, "right side")

    for atom in (lhs_expr - rhs_expr).atoms(sp.Pow):
        base, exp = atom.as_base_exp()
        if exp.has(X_SYMBOL):
            raise ExpressionValidationError(
                "Exponential expressions (with x in the exponent) cannot be converted into polynomial form."
            )
        if base.has(X_SYMBOL) and not exp.is_integer:
            raise ExpressionValidationError(
                "Fractional powers of x (such as sqrt(x)) cannot be converted into a reciprocal polynomial."
            )

    diff_expr = lhs_expr - rhs_expr
    num, den = sp.fraction(sp.together(diff_expr))
    if not sp.expand(num).is_polynomial(X_SYMBOL) or not sp.expand(den).is_polynomial(X_SYMBOL):
        raise ExpressionValidationError(
            "Expression could not be converted into a rational polynomial in x."
        )

    num_poly = sp.Poly(sp.expand(num), X_SYMBOL)
    if num_poly.total_degree() > MAX_POLYNOMIAL_DEGREE:
        raise ExpressionValidationError(
            f"Resulting polynomial degree ({num_poly.total_degree()}) exceeds the maximum supported degree of {MAX_POLYNOMIAL_DEGREE}."
        )

    return ParsedRational(
        original_input=raw.strip(),
        lhs_text=lhs_text,
        rhs_text=rhs_text,
        had_equals_sign=had_equals,
        lhs_expr=lhs_expr,
        rhs_expr=rhs_expr,
        diff_expr=diff_expr,
        warnings=warnings,
    )


def format_expr_text(expr: sp.Expr) -> str:
    """Format a SymPy expression cleanly for plain-text display using '^'."""
    text = str(expr).replace("**", "^")
    return text


def format_expr_latex(expr: sp.Expr) -> str:
    """Format a SymPy expression cleanly into LaTeX suitable for KaTeX."""
    return sp.latex(expr)


def format_standard_equation(expr: sp.Expr) -> tuple[str, str]:
    """Return (plain_text, latex) for 'P(x) = 0' in descending powers of x."""
    if expr == 0:
        return "0 = 0", "0 = 0"
    poly = sp.Poly(expr, X_SYMBOL)
    terms_text: list[str] = []
    terms_latex: list[str] = []
    for (deg,), coeff in poly.terms():
        c_val = sp.simplify(coeff)
        if c_val == 0:
            continue
        is_neg = False
        if c_val.is_real:
            try:
                is_neg = bool(sp.N(c_val, 30) < 0)
            except Exception:
                is_neg = False
        abs_c = -c_val if is_neg else c_val

        # Plain text term
        if deg == 0:
            t_txt = format_expr_text(abs_c)
            t_tex = sp.latex(abs_c)
        else:
            x_txt = "x" if deg == 1 else f"x^{deg}"
            x_tex = "x" if deg == 1 else f"x^{{{deg}}}"
            if abs_c == 1:
                t_txt = x_txt
                t_tex = x_tex
            else:
                if abs_c.is_Add:
                    t_txt = f"({format_expr_text(abs_c)})*{x_txt}"
                    t_tex = f"\\left({sp.latex(abs_c)}\\right){x_tex}"
                elif abs_c.is_Rational and not abs_c.is_Integer:
                    t_txt = f"({format_expr_text(abs_c)})*{x_txt}"
                    t_tex = f"{sp.latex(abs_c)}{x_tex}"
                else:
                    t_txt = f"{format_expr_text(abs_c)}{x_txt}"
                    t_tex = f"{sp.latex(abs_c)}{x_tex}"

        if not terms_text:
            terms_text.append(f"-{t_txt}" if is_neg else t_txt)
            terms_latex.append(f"-{t_tex}" if is_neg else t_tex)
        else:
            terms_text.append(f" - {t_txt}" if is_neg else f" + {t_txt}")
            terms_latex.append(f" - {t_tex}" if is_neg else f" + {t_tex}")

    if not terms_text:
        return "0 = 0", "0 = 0"
    poly_text = "".join(terms_text)
    poly_latex = "".join(terms_latex)
    return f"{poly_text} = 0", f"{poly_latex} = 0"
