import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  CheckCircle2,
  GitBranch,
  LineChart,
  ListOrdered,
  Loader2,
  Minus,
  Play,
  RefreshCw,
  Repeat,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useSession } from '../context/SessionContext'
import Alert from '../components/Alert'
import { ClassificationBadge } from '../components/Badge'
import EmptyState from '../components/EmptyState'
import MathText from '../components/MathText'
import RootsTable from '../components/RootsTable'
import StaleResultBanner from '../components/StaleResultBanner'

function relationDisplay(pair) {
  switch (pair.relation) {
    case 'equal':
      return {
        text: 'Equal (aₖ = aₙ₋ₖ)',
        className: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
        icon: Check,
      }
    case 'opposite':
      return {
        text: 'Opposite (aₖ = −aₙ₋ₖ)',
        className: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
        icon: Repeat,
      }
    case 'middle_zero':
      return {
        text: 'Middle term = 0',
        className: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
        icon: Check,
      }
    case 'middle_term':
      return {
        text: 'Middle term (nonzero)',
        className: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
        icon: Minus,
      }
    default:
      return {
        text: 'Mismatch',
        className: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/30',
        icon: X,
      }
  }
}

export default function EquationAnalysis() {
  const navigate = useNavigate()
  const {
    currentResult,
    lastAnalysis,
    verificationResult,
    runAnalysisAndSolve,
    verifyRootsLive,
    isStaleResult,
    loading,
    loadingAction,
    error,
    statusMessage,
    lastFailedAction,
    retryLastFailed,
  } = useSession()

  const [candidateInput, setCandidateInput] = useState('')
  const [candidateError, setCandidateError] = useState(null)

  const analysis = currentResult?.analysis || lastAnalysis

  if (!analysis) {
    return (
      <EmptyState
        title="No equation selected for analysis"
        description="Analyze or solve a polynomial equation first to inspect its coefficient symmetry, reciprocal classification, and root verification."
      />
    )
  }

  const verifiedData =
    verificationResult && verificationResult.standard_form === analysis.standard_form
      ? verificationResult
      : currentResult
      ? {
          roots: currentResult.roots,
          verification_summary: currentResult.verification_summary,
        }
      : null

  const handleAnalyzeReduced = async () => {
    if (!analysis.factored_reciprocal_info) return
    await runAnalysisAndSolve(analysis.factored_reciprocal_info.reduced_equation)
  }

  const handleVerifyAll = async () => {
    setCandidateError(null)
    await verifyRootsLive({ equation: analysis.original_input, roots: null })
  }

  const handleVerifyCandidates = async (e) => {
    e.preventDefault()
    const parts = candidateInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (parts.length === 0) {
      setCandidateError('Enter one or more comma-separated candidate roots (e.g. -1, -1/2 + sqrt(3)*i/2).')
      return
    }
    setCandidateError(null)
    await verifyRootsLive({ equation: analysis.original_input, roots: parts })
  }

  return (
    <div className="space-y-6">
      {isStaleResult && <StaleResultBanner equationLabel={analysis.standard_form} />}

      {error && (
        <Alert variant="error" title="Operation Failed">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>{error}</span>
            {lastFailedAction && (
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
      {!error && statusMessage && <Alert variant="success">{statusMessage}</Alert>}

      {/* Header Summary Card */}
      <section className="sci-card p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <ClassificationBadge
                classification={analysis.classification}
                label={analysis.classification_label}
              />
              {analysis.parity && analysis.degree !== 0 && (
                <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {analysis.parity} degree
                </span>
              )}
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                  analysis.substitution_applicable
                    ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {analysis.substitution_applicable
                  ? 'y = x + 1/x applicable'
                  : 'Substitution not applicable'}
              </span>
            </div>

            <div className="pt-1 text-xl text-slate-900 dark:text-white">
              <MathText latex={analysis.standard_form_latex} block />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Original input: <code className="font-mono">{analysis.original_input}</code>
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            {!currentResult ? (
              <button
                type="button"
                disabled={loading}
                onClick={() => runAnalysisAndSolve(analysis.original_input)}
                className="btn-primary text-xs"
              >
                {loadingAction === 'solve' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Solving…
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Solve Equation
                  </>
                )}
              </button>
            ) : (
              <button type="button" onClick={() => navigate('/steps')} className="btn-primary text-xs">
                <ListOrdered className="h-4 w-4" />
                View 10-Step Solution
              </button>
            )}
            <button type="button" onClick={() => navigate('/graph')} className="btn-secondary text-xs">
              <LineChart className="h-4 w-4" />
              Plot Graph
            </button>
          </div>
        </div>

        {/* Metadata Grid */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="sci-card-muted p-3.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Degree (n)
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-white">
              {analysis.degree === null ? 'Undefined' : analysis.degree}
            </p>
          </div>
          <div className="sci-card-muted p-3.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Leading Coeff.
            </p>
            <p className="mt-1 truncate font-mono text-base font-bold text-slate-900 dark:text-white">
              {analysis.leading_coefficient ?? '—'}
            </p>
          </div>
          <div className="sci-card-muted p-3.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Constant Term (a₀)
            </p>
            <p className="mt-1 truncate font-mono text-base font-bold text-slate-900 dark:text-white">
              {analysis.constant_term ?? '—'}
            </p>
          </div>
          <div className="sci-card-muted p-3.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Guaranteed Roots
            </p>
            <p className="mt-1 font-mono text-base font-bold text-slate-900 dark:text-white">
              {analysis.guaranteed_roots.length > 0
                ? analysis.guaranteed_roots.map((r) => `x = ${r}`).join(', ')
                : 'None'}
            </p>
          </div>
        </div>
      </section>

      {/* Classification Explanation & Identity Check */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="sci-card space-y-4 p-6">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Classification Explanation
          </h3>
          <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {analysis.explanation}
          </p>

          {analysis.reciprocal_check_latex && (
            <div className="sci-card-muted p-4">
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Symbolic Reciprocal Identity Check
              </p>
              <MathText latex={analysis.reciprocal_check_latex} block />
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                {analysis.is_reciprocal
                  ? 'Exact match: P(x) = xⁿ P(1/x) holds identically.'
                  : analysis.is_anti_reciprocal
                  ? 'Exact anti-match: P(x) = −xⁿ P(1/x) holds identically.'
                  : 'Neither P(x) = xⁿ P(1/x) nor P(x) = −xⁿ P(1/x) holds.'}
              </p>
            </div>
          )}

          <div className="sci-card-muted p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Substitution Eligibility
            </p>
            <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
              {analysis.substitution_reason}
            </p>
          </div>
        </section>

        <section className="sci-card space-y-4 p-6">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Mathematical Properties
          </h3>
          <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
            {analysis.properties.map((prop, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                <span className="leading-relaxed">{prop}</span>
              </li>
            ))}
          </ul>

          {analysis.factored_reciprocal_info && (
            <div className="mt-4 rounded-lg border border-indigo-200 bg-indigo-50/70 p-4 dark:border-indigo-500/30 dark:bg-indigo-500/10">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-indigo-800 dark:text-indigo-300">
                <GitBranch className="h-3.5 w-3.5" />
                Reduced Nonzero Factor Q(x)
              </div>
              <div className="mt-2">
                <MathText latex={analysis.factored_reciprocal_info.reduced_latex} block />
              </div>
              <p className="mt-1.5 text-xs text-indigo-900 dark:text-indigo-200">
                {analysis.factored_reciprocal_info.note}
              </p>
              <button
                type="button"
                disabled={loading}
                onClick={handleAnalyzeReduced}
                className="btn-secondary mt-3 px-3 py-1.5 text-xs"
              >
                Analyze Reduced Factor Q(x)
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Extracted Coefficients */}
      <section className="sci-card p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Coefficient Vector &amp; Symmetry Pattern
          </h3>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {analysis.symmetry_pattern}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap gap-2.5">
          {analysis.coefficients.map((item) => (
            <div
              key={item.degree}
              className="flex min-w-[78px] flex-col items-center rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-700 dark:bg-slate-800/60"
            >
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {item.degree === 0 ? (
                  <>x<sup>0</sup> (const)</>
                ) : item.degree === 1 ? (
                  <>x<sup>1</sup></>
                ) : (
                  <>x<sup>{item.degree}</sup></>
                )}
              </span>
              <span className="mt-1 text-base font-semibold text-slate-900 dark:text-white">
                <MathText latex={item.coefficient_latex} />
              </span>
            </div>
          ))}
        </div>

        {/* Pairwise Symmetry Table */}
        {analysis.symmetry_pairs.length > 0 && (
          <div className="mt-6 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[540px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2.5">Pair</th>
                  <th className="px-4 py-2.5">High-Degree Coeff.</th>
                  <th className="px-4 py-2.5">Mirror Coeff.</th>
                  <th className="px-4 py-2.5">Comparison</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {analysis.symmetry_pairs.map((pair, idx) => {
                  const rel = relationDisplay(pair)
                  const Icon = rel.icon
                  return (
                    <tr key={idx}>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-700 dark:text-slate-300">
                        {pair.high_degree === pair.low_degree ? (
                          <>a<sub>{pair.high_degree}</sub> (center)</>
                        ) : (
                          <>(a<sub>{pair.high_degree}</sub>, a<sub>{pair.low_degree}</sub>)</>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-slate-900 dark:text-white">
                        <MathText latex={pair.high_coeff_latex} />
                      </td>
                      <td className="px-4 py-2.5 text-slate-900 dark:text-white">
                        {pair.high_degree === pair.low_degree ? (
                          <span className="text-xs text-slate-400">—</span>
                        ) : (
                          <MathText latex={pair.low_coeff_latex} />
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${rel.className}`}
                        >
                          <Icon className="h-3 w-3" />
                          {rel.text}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Live Root Verification Panel (/api/verification/verify) */}
      <section className="sci-card space-y-4 p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Root Verification &amp; Reciprocal Pairing
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Substitutes each root into <MathText latex="P(x)" /> via{' '}
              <code className="font-mono">POST /api/verification/verify</code>.
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={handleVerifyAll}
            className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
          >
            {loadingAction === 'verify' ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Verifying…
              </>
            ) : (
              <>
                <ShieldCheck className="h-3.5 w-3.5" />
                Verify Computed Roots
              </>
            )}
          </button>
        </div>

        {(analysis.is_reciprocal || analysis.is_anti_reciprocal) && (
          <Alert variant="info">
            <strong>Reciprocal Root Theorem:</strong> Because{' '}
            <MathText
              latex={analysis.is_reciprocal ? 'P(x) = x^n P(1/x)' : 'P(x) = -x^n P(1/x)'}
            />
            , if <MathText latex="r \neq 0" /> is a root then <MathText latex="1/r" /> is also a root
            with the same multiplicity.
          </Alert>
        )}

        {/* Custom Candidate Root Verifier */}
        <form onSubmit={handleVerifyCandidates} className="flex flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            value={candidateInput}
            onChange={(e) => {
              setCandidateInput(e.target.value)
              if (candidateError) setCandidateError(null)
            }}
            placeholder="Test candidate root(s), comma-separated: e.g. -1, -1/2 + sqrt(3)*i/2"
            className="sci-input flex-1 font-mono text-xs"
            disabled={loading}
            aria-label="Candidate roots to verify"
          />
          <button type="submit" disabled={loading} className="btn-secondary shrink-0 px-3.5 py-2 text-xs">
            Test Candidate(s)
          </button>
        </form>
        {candidateError && <Alert variant="error">{candidateError}</Alert>}

        {verifiedData?.verification_summary && (
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
            <span className="font-medium text-slate-800 dark:text-slate-200">
              {verifiedData.verification_summary.note}
            </span>
            {verifiedData.verification_summary.reciprocal_pairs_verified !== null &&
              verifiedData.verification_summary.reciprocal_pairs_verified !== undefined && (
                <span
                  className={`inline-flex items-center gap-1 font-medium ${
                    verifiedData.verification_summary.reciprocal_pairs_verified
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {verifiedData.verification_summary.reciprocal_pairs_verified
                    ? 'All reciprocal pairs (r, 1/r) verified'
                    : 'Check pairing notes below'}
                </span>
              )}
          </div>
        )}

        {verifiedData?.roots?.length > 0 ? (
          <RootsTable roots={verifiedData.roots} showPairColumn />
        ) : (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Click <strong>Verify Computed Roots</strong> or <strong>Solve Equation</strong> to substitute and inspect root residuals.
          </p>
        )}
      </section>
    </div>
  )
}
