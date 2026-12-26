import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Eraser,
  LineChart,
  ListOrdered,
  Loader2,
  Play,
  RefreshCw,
  SearchCheck,
  ShieldCheck,
  Sigma,
  Sparkles,
} from 'lucide-react'
import { useSession } from '../context/SessionContext'
import Alert from '../components/Alert'
import { ClassificationBadge } from '../components/Badge'
import MathText from '../components/MathText'
import RootsTable from '../components/RootsTable'
import StaleResultBanner from '../components/StaleResultBanner'

const QUICK_INSERT = [
  { label: 'x²', token: 'x^2' },
  { label: 'x³', token: 'x^3' },
  { label: 'x⁴', token: 'x^4' },
  { label: 'x⁵', token: 'x^5' },
  { label: 'sqrt(', token: 'sqrt(' },
  { label: '= 0', token: ' = 0' },
]

export default function EquationSolver() {
  const navigate = useNavigate()
  const {
    activeEquation,
    currentResult,
    lastAnalysis,
    examples,
    loading,
    loadingAction,
    error,
    setError,
    statusMessage,
    setStatusMessage,
    isStaleResult,
    lastFailedAction,
    analyzeOnly,
    runAnalysisAndSolve,
    verifyRootsLive,
    retryLastFailed,
    clearCurrent,
  } = useSession()

  const [inputValue, setInputValue] = useState(activeEquation || '')
  const [localError, setLocalError] = useState(null)

  useEffect(() => {
    if (activeEquation && !inputValue) {
      setInputValue(activeEquation)
    }
  }, [activeEquation]) // eslint-disable-line react-hooks/exhaustive-deps

  const validateClientSide = (raw) => {
    const trimmed = raw.trim()
    if (!trimmed) {
      return 'Please enter a polynomial equation (for example: x^4 + 2x^3 + 3x^2 + 2x + 1 = 0).'
    }
    if (trimmed.length > 500) {
      return 'Equation is too long. Please keep it under 500 characters.'
    }
    return null
  }

  const handleAnalyze = async (e) => {
    if (e) e.preventDefault()
    const clientMsg = validateClientSide(inputValue)
    if (clientMsg) {
      setLocalError(clientMsg)
      setStatusMessage(null)
      return
    }
    setLocalError(null)
    await analyzeOnly(inputValue)
  }

  const handleSolve = async () => {
    const clientMsg = validateClientSide(inputValue)
    if (clientMsg) {
      setLocalError(clientMsg)
      setStatusMessage(null)
      return
    }
    setLocalError(null)
    await runAnalysisAndSolve(inputValue)
  }

  const handleClear = () => {
    setInputValue('')
    setLocalError(null)
    clearCurrent()
  }

  const handleExample = async (eq) => {
    setInputValue(eq)
    setLocalError(null)
    await analyzeOnly(eq)
  }

  const handleInsert = (token) => {
    setInputValue((prev) => `${prev}${token}`)
    setLocalError(null)
  }

  const displayedError = localError || error
  const activeSummaryAnalysis = currentResult?.analysis || lastAnalysis

  return (
    <div className="space-y-6">
      {/* Input Panel */}
      <section className="sci-card p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Polynomial Equation Input
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Enter a polynomial in <code className="font-mono text-xs">x</code>, click{' '}
              <strong>Analyze</strong> to classify symmetry or <strong>Solve</strong> for roots and full steps.
            </p>
          </div>
          <span className="text-xs text-slate-400 dark:text-slate-500">Supports degree up to 20</span>
        </div>

        <form onSubmit={handleAnalyze} className="mt-5 space-y-4" noValidate>
          <div>
            <label htmlFor="equation-input" className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Equation
            </label>
            <input
              id="equation-input"
              type="text"
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value)
                if (localError) setLocalError(null)
                if (error) setError(null)
              }}
              placeholder="e.g. x^4 + 2x^3 + 3x^2 + 2x + 1 = 0"
              className="sci-input font-mono text-base"
              disabled={loading}
              autoComplete="off"
              spellCheck="false"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-medium text-slate-500 dark:text-slate-400">Insert:</span>
              {QUICK_INSERT.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  disabled={loading}
                  onClick={() => handleInsert(item.token)}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-800 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/15"
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleClear}
                disabled={loading}
                className="btn-secondary"
              >
                <Eraser className="h-4 w-4" />
                Clear
              </button>
              <button
                type="submit"
                disabled={loading}
                className="btn-secondary min-w-[116px] border-indigo-200 text-indigo-800 hover:bg-indigo-50 dark:border-indigo-500/40 dark:text-indigo-200 dark:hover:bg-indigo-500/15"
              >
                {loadingAction === 'analyze' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analyzing…
                  </>
                ) : (
                  <>
                    <SearchCheck className="h-4 w-4" />
                    Analyze
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleSolve}
                disabled={loading}
                className="btn-primary min-w-[116px]"
              >
                {loadingAction === 'solve' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Solving…
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Solve
                  </>
                )}
              </button>
            </div>
          </div>

          {displayedError && (
            <Alert variant="error" title="Request Failed">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <span>{displayedError}</span>
                {lastFailedAction && !localError && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={retryLastFailed}
                    className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry
                  </button>
                )}
              </div>
            </Alert>
          )}

          {!displayedError && statusMessage && (
            <Alert variant="success">{statusMessage}</Alert>
          )}
        </form>

        {/* Example Pills */}
        <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
          <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Sparkles className="h-3.5 w-3.5" />
            Example Equations (Click to Analyze Live)
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {examples.map((ex) => (
              <button
                key={ex.id}
                type="button"
                disabled={loading}
                onClick={() => handleExample(ex.equation)}
                className="group rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-left transition-colors hover:border-indigo-300 hover:bg-indigo-50/60 disabled:opacity-60 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/10"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {ex.label}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-600" />
                </div>
                <p className="mt-1 truncate font-mono text-xs text-indigo-700 dark:text-indigo-300">
                  {ex.equation}
                </p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {isStaleResult && activeSummaryAnalysis && (
        <StaleResultBanner equationLabel={activeSummaryAnalysis.standard_form} />
      )}

      {/* Analysis-Only Result Card (when Analyze ran without Solve yet) */}
      {lastAnalysis && !currentResult && (
        <section className="sci-card space-y-5 p-6">
          <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 dark:border-slate-800 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <ClassificationBadge
                  classification={lastAnalysis.classification}
                  label={lastAnalysis.classification_label}
                />
                {lastAnalysis.degree !== null && (
                  <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    Degree {lastAnalysis.degree}
                  </span>
                )}
              </div>
              <div className="pt-1 text-lg text-slate-900 dark:text-white">
                <MathText latex={lastAnalysis.standard_form_latex} block />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => runAnalysisAndSolve(lastAnalysis.original_input)}
                className="btn-primary px-3 py-1.5 text-xs"
              >
                <Play className="h-3.5 w-3.5" />
                Solve Equation
              </button>
              <button type="button" onClick={() => navigate('/analysis')} className="btn-secondary px-3 py-1.5 text-xs">
                <Sigma className="h-3.5 w-3.5" />
                Full Analysis
              </button>
              <button type="button" onClick={() => navigate('/graph')} className="btn-secondary px-3 py-1.5 text-xs">
                <LineChart className="h-3.5 w-3.5" />
                Plot Graph
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="sci-card-muted p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Symmetry Pattern
              </p>
              <p className="mt-1 text-sm font-medium text-slate-900 dark:text-white">
                {lastAnalysis.symmetry_pattern}
              </p>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                {lastAnalysis.substitution_reason}
              </p>
            </div>
            <div className="sci-card-muted p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Mathematical Explanation
              </p>
              <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {lastAnalysis.explanation}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Solved Result Summary */}
      {currentResult && (
        <section className="sci-card space-y-5 p-6">
          <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 dark:border-slate-800 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <ClassificationBadge
                  classification={currentResult.analysis.classification}
                  label={currentResult.analysis.classification_label}
                />
                {currentResult.analysis.degree !== null && (
                  <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    Degree {currentResult.analysis.degree}
                  </span>
                )}
              </div>
              <div className="pt-1 text-lg text-slate-900 dark:text-white">
                <MathText latex={currentResult.analysis.standard_form_latex} block />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={async () => {
                  await verifyRootsLive({ equation: currentResult.analysis.original_input })
                  navigate('/analysis')
                }}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Verify Roots
              </button>
              <button type="button" onClick={() => navigate('/analysis')} className="btn-secondary px-3 py-1.5 text-xs">
                <Sigma className="h-3.5 w-3.5" />
                Analysis
              </button>
              <button type="button" onClick={() => navigate('/steps')} className="btn-secondary px-3 py-1.5 text-xs">
                <ListOrdered className="h-3.5 w-3.5" />
                Full Steps
              </button>
              <button type="button" onClick={() => navigate('/graph')} className="btn-secondary px-3 py-1.5 text-xs">
                <LineChart className="h-3.5 w-3.5" />
                Plot Graph
              </button>
            </div>
          </div>

          {currentResult.analysis.warnings?.length > 0 && (
            <Alert variant="info">
              {currentResult.analysis.warnings.map((w, i) => (
                <p key={i}>{w}</p>
              ))}
            </Alert>
          )}

          {/* Method + Factorization + Final Answer */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="sci-card-muted p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Method Used
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                {currentResult.method_used}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {currentResult.method_explanation}
              </p>
            </div>

            <div className="sci-card-muted p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {currentResult.factorization_latex ? 'Exact Factorization' : 'Final Answer Summary'}
              </p>
              {currentResult.factorization_latex ? (
                <div className="mt-2 text-sm text-slate-900 dark:text-white">
                  <MathText latex={`${currentResult.factorization_latex} = 0`} block />
                </div>
              ) : (
                <div className="mt-2 text-sm text-slate-900 dark:text-white">
                  <MathText latex={currentResult.final_answer_latex} block />
                </div>
              )}
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                {currentResult.verification_summary?.note}
              </p>
            </div>
          </div>

          {/* Roots & Verification Table */}
          {currentResult.roots.length > 0 ? (
            <div>
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Calculated &amp; Verified Roots
                </h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {currentResult.real_roots_count} real · {currentResult.complex_roots_count} complex (with multiplicity)
                </span>
              </div>
              <RootsTable roots={currentResult.roots} />
            </div>
          ) : (
            <Alert variant="info" title={currentResult.solution_status === 'infinitely_many_solutions' ? 'Identity Equation' : 'No Solutions'}>
              {currentResult.final_answer_text}
            </Alert>
          )}
        </section>
      )}
    </div>
  )
}
