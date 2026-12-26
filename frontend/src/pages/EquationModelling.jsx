import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Eraser, GitMerge, Loader2, Play, RefreshCw } from 'lucide-react'
import { useSession } from '../context/SessionContext'
import { extractApiError, modelExpression } from '../services/api'
import Alert from '../components/Alert'
import { ClassificationBadge } from '../components/Badge'
import MathText from '../components/MathText'
import PageHeader from '../components/PageHeader'
import RootsTable from '../components/RootsTable'
import StaleResultBanner from '../components/StaleResultBanner'

const MODELLING_EXAMPLES = [
  { label: 'Classic Reciprocal Form', expr: 'x^2 + 1/x^2 - 3(x + 1/x) + 4 = 0' },
  { label: 'Unit-Circle Form', expr: 'x + 1/x = -1' },
  { label: 'Quadratic from x + 1/x', expr: 'x + 1/x = 5/2' },
  { label: 'Balanced Laurent Form', expr: '2x^2 + 5x + 6 + 5/x + 2/x^2 = 0' },
  { label: 'Cubic Power Sum', expr: 'x^3 + 1/x^3 = 18' },
  { label: 'Rational Substitution', expr: '(x + 2)/(x - 1) + (x - 1)/(x + 2) = 5/2' },
]

export default function EquationModelling() {
  const navigate = useNavigate()
  const { recordResult, analyzeOnly } = useSession()

  const [expression, setExpression] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [statusMsg, setStatusMsg] = useState(null)
  const [isStale, setIsStale] = useState(false)
  const [lastAttempted, setLastAttempted] = useState('')

  const handleSubmit = async (e, overrideExpr) => {
    if (e) e.preventDefault()
    const target = (overrideExpr ?? expression).trim()
    if (!target) {
      setError('Please enter a reciprocal or rational relationship in x.')
      setStatusMsg(null)
      return
    }
    if (loading) return
    setLoading(true)
    setError(null)
    setStatusMsg(null)
    setLastAttempted(target)
    try {
      const data = await modelExpression({ expression: target, solveResulting: true })
      setResult(data)
      setIsStale(false)
      setStatusMsg(`Converted successfully to polynomial form: ${data.polynomial_equation}`)
    } catch (err) {
      setError(extractApiError(err) || 'Failed to convert expression.')
      if (result) {
        setIsStale(true)
      }
    } finally {
      setLoading(false)
    }
  }

  const handleExample = (ex) => {
    setExpression(ex)
    handleSubmit(null, ex)
  }

  const handleAnalyzeConverted = async () => {
    if (!result?.polynomial_equation) return
    if (result.solution) {
      recordResult(result.solution)
      navigate('/analysis')
      return
    }
    const res = await analyzeOnly(result.polynomial_equation)
    if (res) navigate('/analysis')
  }

  const handleOpenInWorkspace = (route) => {
    if (!result?.solution) return
    recordResult(result.solution)
    navigate(route)
  }

  return (
    <div className="space-y-6">
      <section className="sci-card p-6">
        <PageHeader
          icon={GitMerge}
          title="Reciprocal & Rational Equation Modelling"
          description={
            <>
              Convert relationships containing <MathText latex="1/x" />,{' '}
              <MathText latex="x + 1/x" />, or rational fractions into standard polynomial form via{' '}
              <code className="font-mono text-xs">POST /api/modelling/convert</code>, tracking excluded
              domain values and extraneous roots.
            </>
          }
        />

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="model-input" className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Mathematical Relationship
            </label>
            <input
              id="model-input"
              type="text"
              value={expression}
              onChange={(e) => {
                setExpression(e.target.value)
                if (error) setError(null)
              }}
              placeholder="e.g. x + 1/x = -1"
              className="sci-input font-mono text-base"
              disabled={loading}
              autoComplete="off"
              spellCheck="false"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2.5">
            <button
              type="button"
              onClick={() => {
                setExpression('')
                setResult(null)
                setError(null)
                setStatusMsg(null)
                setIsStale(false)
              }}
              className="btn-secondary"
              disabled={loading}
            >
              <Eraser className="h-4 w-4" />
              Clear
            </button>
            <button type="submit" disabled={loading} className="btn-primary min-w-[175px]">
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Converting…
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Convert &amp; Analyze
                </>
              )}
            </button>
          </div>

          {error && (
            <Alert variant="error" title="Conversion Failed">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <span>{error}</span>
                {lastAttempted && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleSubmit(null, lastAttempted)}
                    className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry
                  </button>
                )}
              </div>
            </Alert>
          )}
          {!error && statusMsg && <Alert variant="success">{statusMsg}</Alert>}
        </form>

        <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Sample Modelling Expressions
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {MODELLING_EXAMPLES.map((item) => (
              <button
                key={item.expr}
                type="button"
                disabled={loading}
                onClick={() => handleExample(item.expr)}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-left transition-colors hover:border-indigo-300 hover:bg-indigo-50/60 disabled:opacity-60 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-indigo-500/40"
              >
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">{item.label}</p>
                <p className="mt-1 truncate font-mono text-xs text-indigo-700 dark:text-indigo-300">
                  {item.expr}
                </p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {isStale && result && <StaleResultBanner equationLabel={result.original_expression} />}

      {result && (
        <>
          {result.warnings?.length > 0 && (
            <div className="space-y-2">
              {result.warnings.map((w, i) => (
                <Alert key={i} variant="warning">
                  {w}
                </Alert>
              ))}
            </div>
          )}

          {/* Resulting Polynomial Card */}
          <section className="sci-card space-y-5 p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Resulting Standard Polynomial
                </p>
                <div className="mt-1.5 text-xl text-slate-900 dark:text-white">
                  <MathText latex={`${result.polynomial_latex} = 0`} block />
                </div>
                <p className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400">
                  {result.polynomial_equation}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {result.solution && (
                  <ClassificationBadge
                    classification={result.solution.analysis.classification}
                    label={result.solution.analysis.classification_label}
                  />
                )}
                <button
                  type="button"
                  onClick={handleAnalyzeConverted}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  Analyze Converted Equation
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sci-card-muted p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Common Denominator
                </p>
                <div className="mt-1">
                  <MathText latex={result.common_denominator_latex} />
                </div>
              </div>
              <div className="sci-card-muted p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Excluded Domain Values
                </p>
                <div className="mt-1 text-sm">
                  {result.excluded_values_latex.length > 0 ? (
                    <MathText latex={result.excluded_values_latex.map((v) => `x \\neq ${v}`).join(', \\; ')} />
                  ) : (
                    <span className="text-slate-500 dark:text-slate-400">None</span>
                  )}
                </div>
              </div>
            </div>

            {/* Conversion Steps */}
            <div>
              <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
                Conversion Steps
              </h3>
              <ol className="space-y-3">
                {result.conversion_steps.map((step) => (
                  <li
                    key={step.step_number}
                    className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-800/30"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy-600 text-xs font-bold text-white dark:bg-indigo-600">
                        {step.step_number}
                      </span>
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {step.title}
                      </span>
                    </div>
                    <p className="mt-1.5 pl-8 text-xs text-slate-600 dark:text-slate-400">
                      {step.description}
                    </p>
                    <div className="mt-2 overflow-x-auto pl-8 text-sm text-slate-900 dark:text-slate-100">
                      <MathText latex={step.latex} block />
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          {/* Solved Output */}
          {result.solution && (
            <section className="sci-card space-y-4 p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    Solution of Resulting Polynomial
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Method: {result.solution.method_used}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenInWorkspace('/steps')}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    Open Full Steps
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenInWorkspace('/graph')}
                    className="btn-primary px-3 py-1.5 text-xs"
                  >
                    Plot Resulting Polynomial
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {result.solution.roots.length > 0 && (
                <RootsTable roots={result.solution.roots} />
              )}
            </section>
          )}
        </>
      )}
    </div>
  )
}
