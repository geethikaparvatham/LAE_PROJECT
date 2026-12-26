import { useNavigate } from 'react-router-dom'
import { ArrowRight, BookOpen } from 'lucide-react'
import { useSession } from '../context/SessionContext'
import Alert from '../components/Alert'
import MathText from '../components/MathText'
import PageHeader from '../components/PageHeader'

const POWER_SUM_ROWS = [
  { power: 'x + \\frac{1}{x}', expr: 'y', derivation: 'Definition of substitution' },
  {
    power: 'x^2 + \\frac{1}{x^2}',
    expr: 'y^2 - 2',
    derivation: '\\left(x + \\frac{1}{x}\\right)^2 - 2',
  },
  {
    power: 'x^3 + \\frac{1}{x^3}',
    expr: 'y^3 - 3y',
    derivation: 'y(y^2 - 2) - y',
  },
  {
    power: 'x^4 + \\frac{1}{x^4}',
    expr: 'y^4 - 4y^2 + 2',
    derivation: 'y(y^3 - 3y) - (y^2 - 2)',
  },
]

const WORKED_EXAMPLES = [
  {
    title: 'Example 1: Even-Degree Type I Reciprocal',
    equation: 'x^4 + 2x^3 + 3x^2 + 2x + 1 = 0',
    classification: 'Type I Reciprocal (even degree 4)',
    steps: [
      'a_4=1=a_0, \\; a_3=2=a_1, \\; a_2=3 \\implies \\text{reciprocal}.',
      '\\text{Divide by } x^2: \\; \\left(x^2 + \\frac{1}{x^2}\\right) + 2\\left(x + \\frac{1}{x}\\right) + 3 = 0.',
      '\\text{Substitute } y = x + \\frac{1}{x}: \\; (y^2 - 2) + 2y + 3 = 0 \\implies y^2 + 2y + 1 = 0.',
      '(y+1)^2 = 0 \\implies y = -1 \\;(\\text{multiplicity } 2).',
      'x + \\frac{1}{x} = -1 \\implies x^2 + x + 1 = 0 \\implies x = \\frac{-1 \\pm i\\sqrt{3}}{2} \\;(\\text{each mult. } 2).',
    ],
  },
  {
    title: 'Example 2: Odd-Degree Type I Reciprocal',
    equation: 'x^3 + 2x^2 + 2x + 1 = 0',
    classification: 'Type I Reciprocal (odd degree 3)',
    steps: [
      '\\text{Odd degree with } a_k = a_{n-k} \\implies x = -1 \\text{ is guaranteed to be a root.}',
      '\\text{Divide by } (x+1): \\; x^3 + 2x^2 + 2x + 1 = (x+1)(x^2 + x + 1).',
      '\\text{Solve } x^2 + x + 1 = 0 \\implies x = \\frac{-1 \\pm i\\sqrt{3}}{2}.',
      '\\text{Notice } \\left(\\frac{-1 + i\\sqrt{3}}{2}\\right)\\left(\\frac{-1 - i\\sqrt{3}}{2}\\right) = 1 \\text{ (reciprocal pair)}.',
    ],
  },
  {
    title: 'Example 3: Even-Degree Type II Anti-Reciprocal',
    equation: 'x^4 - 1 = 0',
    classification: 'Type II Anti-Reciprocal (even degree 4)',
    steps: [
      '\\text{Coefficients } [1, 0, 0, 0, -1] \\text{ satisfy } a_k = -a_{n-k} \\text{ and } a_2 = 0.',
      '\\text{Guaranteed roots: } x = 1 \\text{ and } x = -1 \\text{, so factor out } (x^2 - 1).',
      'x^4 - 1 = (x^2 - 1)(x^2 + 1) = 0.',
      '\\text{Roots: } x = 1, -1, i, -i \\text{ (all lie on } |z| = 1\\text{)}.',
    ],
  },
]

export default function LearningCentre() {
  const navigate = useNavigate()
  const { runAnalysisAndSolve, loading, error } = useSession()

  const handleTryInSolver = async (eq) => {
    const res = await runAnalysisAndSolve(eq)
    if (res) navigate('/steps')
  }

  return (
    <div className="space-y-6">
      <section className="sci-card p-6">
        <PageHeader
          icon={BookOpen}
          title="Learning Centre: Theory of Reciprocal Equations"
          description="Concise academic notes, formal definitions, symmetry criteria, and worked derivations."
        />
        {error && (
          <Alert variant="error" className="mt-4">
            {error}
          </Alert>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 1. What is a Polynomial? */}
        <article className="sci-card p-6 space-y-3">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            1. What Is a Polynomial?
          </h3>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            A polynomial of degree <MathText latex="n" /> in a single variable <MathText latex="x" /> is
            an algebraic expression of the form:
          </p>
          <div className="sci-card-muted px-4 py-3 text-center">
            <MathText latex="P(x) = a_n x^n + a_{n-1} x^{n-1} + \cdots + a_1 x + a_0, \quad a_n \neq 0" block />
          </div>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            The exponents are non-negative integers and <MathText latex="a_0, \dots, a_n" /> are real
            coefficients. Setting <MathText latex="P(x) = 0" /> yields a polynomial equation with{' '}
            <MathText latex="n" /> roots in <MathText latex="\mathbb{C}" /> counted with multiplicity.
          </p>
        </article>

        {/* 2. Reciprocal Equations */}
        <article className="sci-card p-6 space-y-3">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            2. Reciprocal Equations (Type I)
          </h3>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            A polynomial equation with <MathText latex="a_0 \neq 0" /> is{' '}
            <strong>reciprocal (Type I)</strong> if replacing <MathText latex="x" /> with{' '}
            <MathText latex="1/x" /> and multiplying by <MathText latex="x^n" /> leaves the polynomial unchanged:
          </p>
          <div className="sci-card-muted px-4 py-3 text-center">
            <MathText latex="x^n P\!\left(\frac{1}{x}\right) = P(x) \iff a_k = a_{n-k} \; \forall\, k" block />
          </div>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            For <strong>odd degree</strong> Type I equations, substituting <MathText latex="x = -1" /> gives{' '}
            <MathText latex="P(-1) = -P(-1)" />, so <MathText latex="x = -1" /> is always a root.
          </p>
        </article>

        {/* 3. Anti-Reciprocal Equations */}
        <article className="sci-card p-6 space-y-3">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            3. Anti-Reciprocal Equations (Type II)
          </h3>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            A polynomial equation with <MathText latex="a_0 \neq 0" /> is{' '}
            <strong>anti-reciprocal (Type II)</strong> if symmetric coefficients are negatives of each other:
          </p>
          <div className="sci-card-muted px-4 py-3 text-center">
            <MathText latex="x^n P\!\left(\frac{1}{x}\right) = -P(x) \iff a_k = -a_{n-k} \; \forall\, k" block />
          </div>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-400">
            <li><strong>Odd degree:</strong> <MathText latex="x = 1" /> is always a root; divide by <MathText latex="(x - 1)" />.</li>
            <li><strong>Even degree:</strong> middle term <MathText latex="a_{n/2} = 0" />, and both <MathText latex="x = \pm 1" /> are roots; divide by <MathText latex="(x^2 - 1)" />.</li>
          </ul>
        </article>

        {/* 4. Symmetric Coefficients & Edge Cases */}
        <article className="sci-card p-6 space-y-3">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            4. Symmetric Coefficients &amp; Edge Cases
          </h3>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Always include <strong>zero coefficients for missing terms</strong> before comparing pairs.
            For example, <MathText latex="x^4 + 2x^2 + 2x + 1 = 0" /> has coefficient vector{' '}
            <MathText latex="[1, 0, 2, 2, 1]" />, so <MathText latex="a_3 = 0 \neq 2 = a_1" /> — it is{' '}
            <strong>not</strong> reciprocal.
          </p>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Similarly, mixed signs such as <MathText latex="[1, 2, 3, -2, 1]" /> fail both identities.
            If <MathText latex="a_0 = 0" />, <MathText latex="x = 0" /> is a root and{' '}
            <MathText latex="1/0" /> is undefined, so strict reciprocal classification does not apply
            until <MathText latex="x^m" /> is factored out.
          </p>
        </article>
      </div>

      {/* 5. Reciprocal Root Property */}
      <section className="sci-card p-6 space-y-3">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          5. The Reciprocal Root Property
        </h3>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Suppose <MathText latex="P(x)" /> satisfies <MathText latex="P(x) = \pm x^n P(1/x)" /> and{' '}
          <MathText latex="r \neq 0" /> is a root of <MathText latex="P(x) = 0" />. Then:
        </p>
        <div className="sci-card-muted px-4 py-3 text-center">
          <MathText
            latex="P\!\left(\frac{1}{r}\right) = \pm \left(\frac{1}{r}\right)^n P(r) = \pm \left(\frac{1}{r}\right)^n \cdot 0 = 0"
            block
          />
        </div>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Thus every nonzero root <MathText latex="r" /> is paired with <MathText latex="1/r" /> of the
          same multiplicity. Complex roots of real reciprocal polynomials also occur in conjugate pairs,
          and roots whose magnitude equals 1 (<MathText latex="|r| = 1" />) lie directly on the unit circle
          in the Argand diagram because <MathText latex="1/r = \overline{r}" />.
        </p>
      </section>

      {/* 6. Reciprocal Substitution */}
      <section className="sci-card p-6 space-y-4">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          6. Reciprocal Substitution (<MathText latex="y = x + \frac{1}{x}" />)
        </h3>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          For any even-degree Type I reciprocal equation of degree <MathText latex="2m" />, divide by{' '}
          <MathText latex="x^m" /> and group symmetric powers into{' '}
          <MathText latex="x^k + x^{-k}" />. Using the recurrence{' '}
          <MathText latex="T_k(y) = y\,T_{k-1}(y) - T_{k-2}(y)" /> halves the degree to <MathText latex="m" />:
        </p>

        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
              <tr>
                <th className="px-4 py-2.5">Symmetric Term</th>
                <th className="px-4 py-2.5">Expression in y</th>
                <th className="px-4 py-2.5">Derivation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {POWER_SUM_ROWS.map((row) => (
                <tr key={row.expr}>
                  <td className="px-4 py-2.5">
                    <MathText latex={row.power} />
                  </td>
                  <td className="px-4 py-2.5 font-medium">
                    <MathText latex={row.expr} />
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">
                    {row.derivation.startsWith('\\') ? <MathText latex={row.derivation} /> : row.derivation}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          After finding each root <MathText latex="y_i" />, recover the original roots by solving the
          quadratic equation <MathText latex="x^2 - y_i x + 1 = 0" />.
        </p>
      </section>

      {/* 7. Worked Examples */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          7. Step-by-Step Worked Examples
        </h3>
        <div className="grid grid-cols-1 gap-4">
          {WORKED_EXAMPLES.map((ex) => (
            <article key={ex.equation} className="sci-card p-6 space-y-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{ex.title}</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{ex.classification}</p>
                  <div className="mt-1.5 text-base">
                    <MathText latex={ex.equation.replace(/\^(\d+)/g, '^{$1}')} />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleTryInSolver(ex.equation)}
                  className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
                >
                  Run Live in Solver
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <ol className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                {ex.steps.map((s, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 overflow-x-auto">
                      <MathText latex={s} />
                    </div>
                  </li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}
