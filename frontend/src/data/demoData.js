/**
 * Input-only example equations and strictly opt-in temporary UI demo previews.
 *
 * IMPORTANT:
 * - Live calculations ALWAYS come from the FastAPI/SymPy backend when online.
 * - Preview entries below are explicitly flagged with `isDemoPreview: true` and
 *   are only shown when the user intentionally activates "Preview Demo Data"
 *   while the backend is offline.
 */

export const FALLBACK_EXAMPLES = [
  {
    id: 'even-recip-complex',
    label: 'Even Reciprocal (Complex Repeated)',
    equation: 'x^4 + 2x^3 + 3x^2 + 2x + 1 = 0',
    category: 'Reciprocal (Type I)',
    description: 'Classic degree-4 palindromic equation reducing to (y + 1)² = 0.',
  },
  {
    id: 'non-recip-quad',
    label: 'Non-Reciprocal Quadratic',
    equation: 'x^2 - 3x + 2 = 0',
    category: 'Non-Reciprocal',
    description: 'Asymmetric quadratic where reciprocal substitution does not apply.',
  },
  {
    id: 'odd-recip-cubic',
    label: 'Odd Reciprocal Cubic',
    equation: 'x^3 + 2x^2 + 2x + 1 = 0',
    category: 'Reciprocal (Type I)',
    description: 'Odd-degree palindromic polynomial with guaranteed root x = −1.',
  },
  {
    id: 'even-recip-real',
    label: 'Even Reciprocal (4 Real Roots)',
    equation: 'x^4 - 10x^3 + 26x^2 - 10x + 1 = 0',
    category: 'Reciprocal (Type I)',
    description: 'Produces two distinct reciprocal pairs: 2 ± √3 and 3 ± 2√2.',
  },
  {
    id: 'even-anti-recip',
    label: 'Even Anti-Reciprocal',
    equation: 'x^4 - 1 = 0',
    category: 'Anti-Reciprocal (Type II)',
    description: 'Anti-palindromic with zero middle term; factors via (x² − 1).',
  },
  {
    id: 'odd-anti-recip',
    label: 'Odd Anti-Reciprocal (Degree 5)',
    equation: 'x^5 - 1 = 0',
    category: 'Anti-Reciprocal (Type II)',
    description: 'Guaranteed root x = 1; reduced quartic solves via golden-ratio y roots.',
  },
  {
    id: 'deg6-anti-recip',
    label: 'Degree-6 Anti-Reciprocal',
    equation: 'x^6 + 2x^5 + x^4 - x^2 - 2x - 1 = 0',
    category: 'Anti-Reciprocal (Type II)',
    description: 'Factors out (x² − 1) to leave an even Type I reciprocal quartic.',
  },
  {
    id: 'mixed-signs-trap',
    label: 'Mixed Signs (Not Reciprocal)',
    equation: 'x^4 + 2x^3 + 3x^2 - 2x + 1 = 0',
    category: 'Non-Reciprocal',
    description: 'Looks visually similar to a reciprocal polynomial, but opposite signs break symmetry.',
  },
]

function normalizeEq(eq) {
  return String(eq || '').replace(/\s+/g, '').toLowerCase()
}

const DEMO_RESULTS_BY_KEY = {
  'x^4+2x^3+3x^2+2x+1=0': {
    isDemoPreview: true,
    demoCoeffsDesc: [1, 2, 3, 2, 1],
    autoRange: [-3, 3],
    analysis: {
      original_input: 'x^4 + 2x^3 + 3x^2 + 2x + 1 = 0',
      had_equals_sign: true,
      standard_form: 'x^4 + 2x^3 + 3x^2 + 2x + 1 = 0',
      standard_form_latex: 'x^{4} + 2x^{3} + 3x^{2} + 2x + 1 = 0',
      polynomial_latex: 'x^{4} + 2x^{3} + 3x^{2} + 2x + 1',
      degree: 4,
      leading_coefficient: '1',
      constant_term: '1',
      coefficients: [
        { degree: 4, coefficient: '1', coefficient_latex: '1', coefficient_numeric: 1 },
        { degree: 3, coefficient: '2', coefficient_latex: '2', coefficient_numeric: 2 },
        { degree: 2, coefficient: '3', coefficient_latex: '3', coefficient_numeric: 3 },
        { degree: 1, coefficient: '2', coefficient_latex: '2', coefficient_numeric: 2 },
        { degree: 0, coefficient: '1', coefficient_latex: '1', coefficient_numeric: 1 },
      ],
      symmetry_pattern: '[1, 2, 3, 2, 1] — Palindromic symmetry (a_k = a_{n-k})',
      symmetry_pairs: [
        { high_degree: 4, low_degree: 0, high_coeff: '1', high_coeff_latex: '1', low_coeff: '1', low_coeff_latex: '1', relation: 'equal', matches_reciprocal: true, matches_anti_reciprocal: false },
        { high_degree: 3, low_degree: 1, high_coeff: '2', high_coeff_latex: '2', low_coeff: '2', low_coeff_latex: '2', relation: 'equal', matches_reciprocal: true, matches_anti_reciprocal: false },
        { high_degree: 2, low_degree: 2, high_coeff: '3', high_coeff_latex: '3', low_coeff: '3', low_coeff_latex: '3', relation: 'middle_term', matches_reciprocal: true, matches_anti_reciprocal: false },
      ],
      classification: 'reciprocal',
      classification_label: 'Reciprocal Equation (Type I, Even Degree)',
      reciprocal_type: 'Type I (Even-Degree Reciprocal)',
      parity: 'even',
      is_reciprocal: true,
      is_anti_reciprocal: false,
      reciprocal_check_latex: 'x^{4} P\\!\\left(\\frac{1}{x}\\right) = x^{4} + 2x^{3} + 3x^{2} + 2x + 1',
      explanation:
        'Demo preview: Every pair of symmetric coefficients is equal (a₄ = a₀ = 1, a₃ = a₁ = 2), confirming P(x) = x⁴P(1/x).',
      properties: [
        'Satisfies P(x) = x⁴ P(1/x) identically.',
        'Every nonzero root r is paired with 1/r of the same multiplicity.',
        'Substitution y = x + 1/x reduces the degree from 4 to 2.',
      ],
      guaranteed_roots: [],
      substitution_applicable: true,
      substitution_reason: 'Even-degree Type I reciprocal polynomial suitable for y = x + 1/x.',
      factored_reciprocal_info: null,
      warnings: [],
    },
    method_used: 'Reciprocal Substitution (y = x + 1/x)',
    method_code: 'reciprocal_substitution',
    method_explanation: 'Preview walkthrough using y = x + 1/x to reduce the degree-4 equation to a quadratic in y.',
    factorization: '(x^2 + x + 1)^2',
    factorization_latex: '\\left(x^{2} + x + 1\\right)^{2}',
    solution_status: 'solved',
    roots: [
      {
        index: 1,
        exact: '-1/2 + sqrt(3)*I/2',
        exact_latex: '- \\frac{1}{2} + \\frac{\\sqrt{3} i}{2}',
        numeric_display: '-0.5 + 0.866025i',
        real: -0.5,
        imag: Math.sqrt(3) / 2,
        is_real: false,
        multiplicity: 2,
        source: 'demo_preview',
        verification_type: 'exact_symbolic',
        verified: true,
        residual_display: '0 (demo preview)',
        residual_abs: 0,
        tolerance_used: 1e-8,
        reciprocal_pair_index: 2,
        reciprocal_relation_note: 'Reciprocal of r2 (1/r ≈ r2)',
      },
      {
        index: 2,
        exact: '-1/2 - sqrt(3)*I/2',
        exact_latex: '- \\frac{1}{2} - \\frac{\\sqrt{3} i}{2}',
        numeric_display: '-0.5 - 0.866025i',
        real: -0.5,
        imag: -Math.sqrt(3) / 2,
        is_real: false,
        multiplicity: 2,
        source: 'demo_preview',
        verification_type: 'exact_symbolic',
        verified: true,
        residual_display: '0 (demo preview)',
        residual_abs: 0,
        tolerance_used: 1e-8,
        reciprocal_pair_index: 1,
        reciprocal_relation_note: 'Reciprocal of r1 (1/r ≈ r1)',
      },
    ],
    real_roots_count: 0,
    complex_roots_count: 4,
    transformation: {
      used_reciprocal_substitution: true,
      variable_definition: 'y = x + 1/x',
      reduced_polynomial_latex: 'x^{4} + 2x^{3} + 3x^{2} + 2x + 1 = 0',
      transformed_equation_latex: 'y^{2} + 2y + 1 = 0',
      y_roots: [{ index: 1, exact: '-1', latex: '-1', numeric_display: '-1', multiplicity: 2, mode: 'exact' }],
      factored_out: [],
    },
    steps: [
      { step_number: 1, title: 'Original Equation', description: 'Record the submitted equation.', latex: 'x^{4} + 2x^{3} + 3x^{2} + 2x + 1 = 0', substeps: [] },
      { step_number: 2, title: 'Standard Polynomial Form', description: 'Write P(x) = 0 in descending powers of x.', latex: 'P(x) = x^{4} + 2x^{3} + 3x^{2} + 2x + 1 = 0', substeps: [] },
      { step_number: 3, title: 'Coefficient Extraction', description: 'Degree n = 4. Extract coefficients from x⁴ to x⁰.', latex: '\\left[1, \\; 2, \\; 3, \\; 2, \\; 1\\right]', substeps: [] },
      { step_number: 4, title: 'Reciprocal Classification', description: 'All mirror pairs match: a₄ = a₀ = 1 and a₃ = a₁ = 2.', latex: 'x^{4} P\\!\\left(\\frac{1}{x}\\right) = x^{4} + 2x^{3} + 3x^{2} + 2x + 1', method_note: 'Reciprocal Equation (Type I, Even Degree)', substeps: [] },
      { step_number: 5, title: 'Selected Mathematical Method', description: 'Apply y = x + 1/x to reduce the degree from 4 to 2.', latex: 'y = x + \\frac{1}{x}', method_note: 'Reciprocal Substitution (y = x + 1/x)', substeps: [] },
      { step_number: 6, title: 'Transformation Steps', description: 'Divide by x² and group symmetric powers.', latex: null, substeps: [
        { label: 'Divide by x²', description: 'Since a₀ ≠ 0, x = 0 is not a root.', latex: '\\left(x^{2} + \\frac{1}{x^{2}}\\right) + 2\\left(x + \\frac{1}{x}\\right) + 3 = 0' },
        { label: 'Reciprocal substitution', description: 'Use x² + 1/x² = y² − 2.', latex: 'y = x + \\frac{1}{x}, \\quad x^{2} + \\frac{1}{x^{2}} = y^{2} - 2' },
      ] },
      { step_number: 7, title: 'Simplification', description: 'Substitute y-identities and combine like terms.', latex: 'y^{2} + 2y + 1 = 0', substeps: [
        { label: 'Substitute and simplify', description: 'Combine constants −2 + 3 = 1.', latex: '(y^{2} - 2) + 2y + 3 = 0 \\implies y^{2} + 2y + 1 = 0' },
      ] },
      { step_number: 8, title: 'Solving the Transformed Equation', description: 'Factor or apply the quadratic formula in y.', latex: null, substeps: [
        { label: 'Repeated root in y', description: 'Discriminant Δ_y = 2² − 4(1)(1) = 0.', latex: '(y + 1)^{2} = 0 \\implies y = -1 \\;(\\text{multiplicity } 2)' },
      ] },
      { step_number: 9, title: 'Recovering Original Roots', description: 'Solve x + 1/x = −1, i.e., x² + x + 1 = 0.', latex: null, substeps: [
        { label: 'Case y₁ = −1 (mult. 2)', description: 'Apply quadratic formula.', latex: 'x^{2} + x + 1 = 0 \\implies x = -\\frac{1}{2} \\pm \\frac{\\sqrt{3}}{2}i \\;(\\text{each mult. } 2)' },
      ] },
      { step_number: 10, title: 'Final Answer', description: 'Preview sample complete. Connect FastAPI for live SymPy verification.', latex: 'x_{1} = - \\frac{1}{2} + \\frac{\\sqrt{3} i}{2}\\;(\\text{mult. }2), \\quad x_{2} = - \\frac{1}{2} - \\frac{\\sqrt{3} i}{2}\\;(\\text{mult. }2)', substeps: [] },
    ],
    verification_summary: {
      total_roots_with_multiplicity: 4,
      distinct_roots: 2,
      verified_count: 2,
      exact_verified_count: 2,
      numerical_verified_count: 0,
      failed_count: 0,
      all_verified: true,
      reciprocal_pairs_verified: true,
      note: 'Temporary demo preview data — start the FastAPI backend for live SymPy verification.',
    },
    final_answer_latex: 'x_{1} = - \\frac{1}{2} + \\frac{\\sqrt{3} i}{2}\\;(\\text{mult. }2), \\quad x_{2} = - \\frac{1}{2} - \\frac{\\sqrt{3} i}{2}\\;(\\text{mult. }2)',
    final_answer_text: 'x₁ = -1/2 + (√3/2)i (mult. 2), x₂ = -1/2 - (√3/2)i (mult. 2)',
  },

  'x^2-3x+2=0': {
    isDemoPreview: true,
    demoCoeffsDesc: [1, -3, 2],
    autoRange: [-1, 4],
    analysis: {
      original_input: 'x^2 - 3x + 2 = 0',
      had_equals_sign: true,
      standard_form: 'x^2 - 3x + 2 = 0',
      standard_form_latex: 'x^{2} - 3x + 2 = 0',
      polynomial_latex: 'x^{2} - 3x + 2',
      degree: 2,
      leading_coefficient: '1',
      constant_term: '2',
      coefficients: [
        { degree: 2, coefficient: '1', coefficient_latex: '1', coefficient_numeric: 1 },
        { degree: 1, coefficient: '-3', coefficient_latex: '-3', coefficient_numeric: -3 },
        { degree: 0, coefficient: '2', coefficient_latex: '2', coefficient_numeric: 2 },
      ],
      symmetry_pattern: '[1, -3, 2] — Asymmetric coefficients',
      symmetry_pairs: [
        { high_degree: 2, low_degree: 0, high_coeff: '1', high_coeff_latex: '1', low_coeff: '2', low_coeff_latex: '2', relation: 'mismatch', matches_reciprocal: false, matches_anti_reciprocal: false },
        { high_degree: 1, low_degree: 1, high_coeff: '-3', high_coeff_latex: '-3', low_coeff: '-3', low_coeff_latex: '-3', relation: 'middle_term', matches_reciprocal: true, matches_anti_reciprocal: false },
      ],
      classification: 'non_reciprocal',
      classification_label: 'Non-Reciprocal Equation',
      reciprocal_type: null,
      parity: 'even',
      is_reciprocal: false,
      is_anti_reciprocal: false,
      reciprocal_check_latex: 'x^{2} P\\!\\left(\\frac{1}{x}\\right) = 2x^{2} - 3x + 1',
      explanation: 'Demo preview: a₂ = 1 ≠ 2 = a₀, so this quadratic is neither reciprocal nor anti-reciprocal.',
      properties: [
        'Fails both P(x) = x² P(1/x) and P(x) = −x² P(1/x).',
        'Reciprocal substitution y = x + 1/x is NOT valid.',
      ],
      guaranteed_roots: [],
      substitution_applicable: false,
      substitution_reason: 'Coefficients are asymmetric (a₂ ≠ ±a₀), so reciprocal substitution cannot be applied.',
      factored_reciprocal_info: null,
      warnings: [],
    },
    method_used: 'Quadratic Formula',
    method_code: 'standard_symbolic',
    method_explanation: 'Preview walkthrough using the quadratic formula since reciprocal substitution is not applicable.',
    factorization: '(x - 1)(x - 2)',
    factorization_latex: '\\left(x - 1\\right)\\left(x - 2\\right)',
    solution_status: 'solved',
    roots: [
      { index: 1, exact: '1', exact_latex: '1', numeric_display: '1', real: 1, imag: 0, is_real: true, multiplicity: 1, source: 'demo_preview', verification_type: 'exact_symbolic', verified: true, residual_display: '0 (demo preview)', residual_abs: 0, tolerance_used: 1e-8 },
      { index: 2, exact: '2', exact_latex: '2', numeric_display: '2', real: 2, imag: 0, is_real: true, multiplicity: 1, source: 'demo_preview', verification_type: 'exact_symbolic', verified: true, residual_display: '0 (demo preview)', residual_abs: 0, tolerance_used: 1e-8 },
    ],
    real_roots_count: 2,
    complex_roots_count: 0,
    transformation: { used_reciprocal_substitution: false, factored_out: [] },
    steps: [
      { step_number: 1, title: 'Original Equation', description: 'Record input equation.', latex: 'x^{2} - 3x + 2 = 0', substeps: [] },
      { step_number: 2, title: 'Standard Polynomial Form', description: 'Descending powers of x.', latex: 'P(x) = x^{2} - 3x + 2 = 0', substeps: [] },
      { step_number: 3, title: 'Coefficient Extraction', description: 'Degree n = 2.', latex: '\\left[1, \\; -3, \\; 2\\right]', substeps: [] },
      { step_number: 4, title: 'Reciprocal Classification', description: 'a₂ = 1 ≠ ±2 = a₀, so non-reciprocal.', latex: 'x^{2} P\\!\\left(\\frac{1}{x}\\right) = 2x^{2} - 3x + 1', method_note: 'Non-Reciprocal Equation', substeps: [] },
      { step_number: 5, title: 'Selected Mathematical Method', description: 'Reciprocal substitution does not apply; use the quadratic formula.', latex: null, method_note: 'Quadratic Formula', substeps: [] },
      { step_number: 6, title: 'Transformation Steps', description: 'Reciprocal substitution y = x + 1/x is NOT applied.', latex: null, substeps: [] },
      { step_number: 7, title: 'Simplification', description: 'Factored form over integers.', latex: 'P(x) = (x - 1)(x - 2) = 0', substeps: [] },
      { step_number: 8, title: 'Solving the Polynomial Equation', description: 'Evaluate discriminant Δ = (−3)² − 4(1)(2) = 1.', latex: null, substeps: [
        { label: 'Apply quadratic formula', description: 'Δ > 0 yields two distinct real roots.', latex: 'x = \\frac{3 \\pm \\sqrt{1}}{2} \\implies x_1 = 1, \\; x_2 = 2' },
      ] },
      { step_number: 9, title: 'Recovering Original Roots', description: 'No substitution was used; roots apply directly.', latex: null, substeps: [] },
      { step_number: 10, title: 'Final Answer', description: 'Temporary preview result (connect FastAPI for live calculations).', latex: 'x_{1} = 1, \\quad x_{2} = 2', substeps: [] },
    ],
    verification_summary: {
      total_roots_with_multiplicity: 2,
      distinct_roots: 2,
      verified_count: 2,
      exact_verified_count: 2,
      numerical_verified_count: 0,
      failed_count: 0,
      all_verified: true,
      reciprocal_pairs_verified: null,
      note: 'Temporary demo preview data — start the FastAPI backend for live SymPy verification.',
    },
    final_answer_latex: 'x_{1} = 1, \\quad x_{2} = 2',
    final_answer_text: 'x₁ = 1, x₂ = 2',
  },

  'x^3+2x^2+2x+1=0': {
    isDemoPreview: true,
    demoCoeffsDesc: [1, 2, 2, 1],
    autoRange: [-3, 2],
    analysis: {
      original_input: 'x^3 + 2x^2 + 2x + 1 = 0',
      had_equals_sign: true,
      standard_form: 'x^3 + 2x^2 + 2x + 1 = 0',
      standard_form_latex: 'x^{3} + 2x^{2} + 2x + 1 = 0',
      polynomial_latex: 'x^{3} + 2x^{2} + 2x + 1',
      degree: 3,
      leading_coefficient: '1',
      constant_term: '1',
      coefficients: [
        { degree: 3, coefficient: '1', coefficient_latex: '1', coefficient_numeric: 1 },
        { degree: 2, coefficient: '2', coefficient_latex: '2', coefficient_numeric: 2 },
        { degree: 1, coefficient: '2', coefficient_latex: '2', coefficient_numeric: 2 },
        { degree: 0, coefficient: '1', coefficient_latex: '1', coefficient_numeric: 1 },
      ],
      symmetry_pattern: '[1, 2, 2, 1] — Palindromic symmetry (a_k = a_{n-k})',
      symmetry_pairs: [
        { high_degree: 3, low_degree: 0, high_coeff: '1', high_coeff_latex: '1', low_coeff: '1', low_coeff_latex: '1', relation: 'equal', matches_reciprocal: true, matches_anti_reciprocal: false },
        { high_degree: 2, low_degree: 1, high_coeff: '2', high_coeff_latex: '2', low_coeff: '2', low_coeff_latex: '2', relation: 'equal', matches_reciprocal: true, matches_anti_reciprocal: false },
      ],
      classification: 'reciprocal',
      classification_label: 'Reciprocal Equation (Type I, Odd Degree)',
      reciprocal_type: 'Type I (Odd-Degree Reciprocal)',
      parity: 'odd',
      is_reciprocal: true,
      is_anti_reciprocal: false,
      reciprocal_check_latex: 'x^{3} P\\!\\left(\\frac{1}{x}\\right) = x^{3} + 2x^{2} + 2x + 1',
      explanation: 'Demo preview: Odd-degree palindromic polynomial. x = −1 is always a guaranteed root.',
      properties: [
        'Satisfies P(x) = x³ P(1/x) identically.',
        'Guaranteed root: x = −1.',
        'Dividing by (x + 1) yields an even-degree Type I reciprocal quadratic.',
      ],
      guaranteed_roots: ['-1'],
      substitution_applicable: true,
      substitution_reason: 'After factoring out (x + 1), the quotient x² + x + 1 is even Type I reciprocal.',
      factored_reciprocal_info: null,
      warnings: [],
    },
    method_used: 'Reciprocal Substitution (y = x + 1/x)',
    method_code: 'reciprocal_substitution',
    method_explanation: 'Preview walkthrough: factor out (x + 1), then reduce the remaining even reciprocal quadratic.',
    factorization: '(x + 1)(x^2 + x + 1)',
    factorization_latex: '\\left(x + 1\\right)\\left(x^{2} + x + 1\\right)',
    solution_status: 'solved',
    roots: [
      { index: 1, exact: '-1', exact_latex: '-1', numeric_display: '-1', real: -1, imag: 0, is_real: true, multiplicity: 1, source: 'demo_preview', verification_type: 'exact_symbolic', verified: true, residual_display: '0 (demo preview)', residual_abs: 0, tolerance_used: 1e-8, reciprocal_pair_index: 1, reciprocal_relation_note: 'Self-reciprocal (1/r = r)' },
      { index: 2, exact: '-1/2 + sqrt(3)*I/2', exact_latex: '- \\frac{1}{2} + \\frac{\\sqrt{3} i}{2}', numeric_display: '-0.5 + 0.866025i', real: -0.5, imag: Math.sqrt(3) / 2, is_real: false, multiplicity: 1, source: 'demo_preview', verification_type: 'exact_symbolic', verified: true, residual_display: '0 (demo preview)', residual_abs: 0, tolerance_used: 1e-8, reciprocal_pair_index: 3, reciprocal_relation_note: 'Reciprocal of r3 (1/r ≈ r3)' },
      { index: 3, exact: '-1/2 - sqrt(3)*I/2', exact_latex: '- \\frac{1}{2} - \\frac{\\sqrt{3} i}{2}', numeric_display: '-0.5 - 0.866025i', real: -0.5, imag: -Math.sqrt(3) / 2, is_real: false, multiplicity: 1, source: 'demo_preview', verification_type: 'exact_symbolic', verified: true, residual_display: '0 (demo preview)', residual_abs: 0, tolerance_used: 1e-8, reciprocal_pair_index: 2, reciprocal_relation_note: 'Reciprocal of r2 (1/r ≈ r2)' },
    ],
    real_roots_count: 1,
    complex_roots_count: 2,
    transformation: {
      used_reciprocal_substitution: true,
      variable_definition: 'y = x + 1/x',
      reduced_polynomial_latex: 'x^{2} + x + 1 = 0',
      transformed_equation_latex: 'y + 1 = 0',
      y_roots: [{ index: 1, exact: '-1', latex: '-1', numeric_display: '-1', multiplicity: 1, mode: 'exact' }],
      factored_out: ['(x + 1)'],
    },
    steps: [
      { step_number: 1, title: 'Original Equation', description: 'Record the equation.', latex: 'x^{3} + 2x^{2} + 2x + 1 = 0', substeps: [] },
      { step_number: 2, title: 'Standard Polynomial Form', description: 'Descending powers of x.', latex: 'P(x) = x^{3} + 2x^{2} + 2x + 1 = 0', substeps: [] },
      { step_number: 3, title: 'Coefficient Extraction', description: 'Degree n = 3.', latex: '\\left[1, \\; 2, \\; 2, \\; 1\\right]', substeps: [] },
      { step_number: 4, title: 'Reciprocal Classification', description: 'Odd-degree Type I reciprocal; x = −1 is guaranteed.', latex: 'x^{3} P\\!\\left(\\frac{1}{x}\\right) = x^{3} + 2x^{2} + 2x + 1', method_note: 'Reciprocal Equation (Type I, Odd Degree)', substeps: [] },
      { step_number: 5, title: 'Selected Mathematical Method', description: 'Factor out (x + 1), then apply y = x + 1/x.', latex: 'y = x + \\frac{1}{x}', method_note: 'Reciprocal Substitution (y = x + 1/x)', substeps: [] },
      { step_number: 6, title: 'Transformation Steps', description: 'Extract (x + 1) and divide the quotient by x.', latex: null, substeps: [
        { label: 'Factor out (x + 1)', description: 'Guaranteed root x = −1.', latex: '(x + 1)(x^{2} + x + 1) = 0' },
        { label: 'Divide by x', description: 'Group x + 1/x.', latex: '\\left(x + \\frac{1}{x}\\right) + 1 = 0' },
      ] },
      { step_number: 7, title: 'Simplification', description: 'Substitute y = x + 1/x.', latex: 'y + 1 = 0', substeps: [] },
      { step_number: 8, title: 'Solving the Transformed Equation', description: 'Isolate y.', latex: 'y = -1', substeps: [] },
      { step_number: 9, title: 'Recovering Original Roots', description: 'Combine x = −1 with solutions of x² + x + 1 = 0.', latex: null, substeps: [
        { label: 'Solve x² + x + 1 = 0', description: 'Quadratic formula yields complex conjugate roots.', latex: 'x = -\\frac{1}{2} \\pm \\frac{\\sqrt{3}}{2}i' },
      ] },
      { step_number: 10, title: 'Final Answer', description: 'Temporary preview result (connect FastAPI for live calculations).', latex: 'x_{1} = -1, \\quad x_{2} = -\\frac{1}{2} + \\frac{\\sqrt{3}i}{2}, \\quad x_{3} = -\\frac{1}{2} - \\frac{\\sqrt{3}i}{2}', substeps: [] },
    ],
    verification_summary: {
      total_roots_with_multiplicity: 3,
      distinct_roots: 3,
      verified_count: 3,
      exact_verified_count: 3,
      numerical_verified_count: 0,
      failed_count: 0,
      all_verified: true,
      reciprocal_pairs_verified: true,
      note: 'Temporary demo preview data — start the FastAPI backend for live SymPy verification.',
    },
    final_answer_latex: 'x_{1} = -1, \\quad x_{2} = -\\frac{1}{2} + \\frac{\\sqrt{3}i}{2}, \\quad x_{3} = -\\frac{1}{2} - \\frac{\\sqrt{3}i}{2}',
    final_answer_text: 'x₁ = -1, x₂ = -1/2 + (√3/2)i, x₃ = -1/2 - (√3/2)i',
  },
}

export function findDemoPreview(equationText) {
  return DEMO_RESULTS_BY_KEY[normalizeEq(equationText)] || null
}

export function listDemoPreviewKeys() {
  return Object.values(DEMO_RESULTS_BY_KEY).map((d) => d.analysis.original_input)
}

function evalPolyHorner(coeffsDesc, x) {
  let acc = 0
  for (let i = 0; i < coeffsDesc.length; i += 1) {
    acc = acc * x + coeffsDesc[i]
  }
  return acc
}

/**
 * Evaluate exact polynomial coordinates client-side strictly for opt-in UI demo preview mode.
 */
export function buildDemoGraphData(solveResult, { xMin = null, xMax = null, numPoints = 400 } = {}) {
  const [autoMin, autoMax] = solveResult.autoRange || [-4, 4]
  const lo = Number.isFinite(Number(xMin)) && xMin !== null && xMin !== '' ? Number(xMin) : autoMin
  const hi = Number.isFinite(Number(xMax)) && xMax !== null && xMax !== '' ? Number(xMax) : autoMax
  const coeffs = solveResult.demoCoeffsDesc || [1, 0]

  const xs = []
  const ys = []
  for (let i = 0; i < numPoints; i += 1) {
    const x = lo + ((hi - lo) * i) / (numPoints - 1)
    xs.push(x)
    ys.push(evalPolyHorner(coeffs, x))
  }

  let yLo = Math.min(...ys)
  let yHi = Math.max(...ys)
  const pad = Math.max(1, (yHi - yLo) * 0.12)
  const realRoots = solveResult.roots
    .filter((r) => r.is_real)
    .map((r) => ({
      x: r.real,
      y: 0,
      label: `x${r.index} = ${r.numeric_display}` + (r.multiplicity > 1 ? ` (mult. ${r.multiplicity})` : ''),
      exact_latex: r.exact_latex,
      multiplicity: r.multiplicity,
      verified: r.verified,
    }))
  const complexRoots = solveResult.roots
    .filter((r) => !r.is_real)
    .map((r) => ({
      real: r.real,
      imag: r.imag,
      magnitude: Math.hypot(r.real, r.imag),
      label: `x${r.index} = ${r.numeric_display}` + (r.multiplicity > 1 ? ` (mult. ${r.multiplicity})` : ''),
      exact_latex: r.exact_latex,
      multiplicity: r.multiplicity,
      verified: r.verified,
      reciprocal_pair_index: r.reciprocal_pair_index,
    }))

  if (realRoots.some((r) => r.x >= lo && r.x <= hi)) {
    yLo = Math.min(yLo, -0.15 * (yHi - yLo))
    yHi = Math.max(yHi, 0.15 * (yHi - yLo))
  }

  return {
    isDemoPreview: true,
    equation: solveResult.analysis.standard_form,
    polynomial_latex: solveResult.analysis.polynomial_latex,
    degree: solveResult.analysis.degree,
    classification_label: `${solveResult.analysis.classification_label} (Demo Preview)`,
    x_min: lo,
    x_max: hi,
    y_min: yLo - pad,
    y_max: yHi + pad,
    auto_x_min: autoMin,
    auto_x_max: autoMax,
    x_values: xs,
    y_values: ys,
    real_roots: realRoots,
    complex_roots: complexRoots,
    is_constant_or_zero: false,
    note:
      complexRoots.length > 0 && realRoots.length === 0
        ? 'Demo Preview Mode: No real roots exist; complex roots are plotted separately on the Argand diagram.'
        : complexRoots.length > 0
        ? 'Demo Preview Mode: Only real roots are plotted on the x-axis; complex roots appear separately.'
        : 'Demo Preview Mode: Interactive curve plotted locally from temporary preview data.',
  }
}
