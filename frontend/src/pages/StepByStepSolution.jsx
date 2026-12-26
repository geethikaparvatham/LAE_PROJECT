import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronDown, ChevronUp, LineChart, Printer } from 'lucide-react'
import { useSession } from '../context/SessionContext'
import { ClassificationBadge } from '../components/Badge'
import EmptyState from '../components/EmptyState'
import MathText from '../components/MathText'
import StaleResultBanner from '../components/StaleResultBanner'

export default function StepByStepSolution() {
  const navigate = useNavigate()
  const { currentResult, isStaleResult } = useSession()
  const [collapsed, setCollapsed] = useState({})

  if (!currentResult) {
    return (
      <EmptyState
        title="No step-by-step solution yet"
        description="Run a polynomial equation in the Solver to view all 10 structured derivation steps."
      />
    )
  }

  const { analysis, steps, transformation, method_used: methodUsed, final_answer_latex: finalLatex } =
    currentResult

  const toggleStep = (num) => {
    setCollapsed((prev) => ({ ...prev, [num]: !prev[num] }))
  }

  const expandAll = () => setCollapsed({})
  const collapseAll = () => {
    const next = {}
    steps.forEach((s) => {
      next[s.step_number] = true
    })
    setCollapsed(next)
  }

  return (
    <div className="space-y-6">
      {isStaleResult && (
        <StaleResultBanner equationLabel={analysis.standard_form} />
      )}

      {/* Header Banner */}
      <section className="sci-card p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <ClassificationBadge
                classification={analysis.classification}
                label={analysis.classification_label}
              />
              <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
                Method: {methodUsed}
              </span>
            </div>
            <div className="pt-1 text-lg text-slate-900 dark:text-white">
              <MathText latex={analysis.standard_form_latex} block />
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2 print:hidden">
            <button type="button" onClick={expandAll} className="btn-secondary px-3 py-1.5 text-xs">
              Expand All
            </button>
            <button type="button" onClick={collapseAll} className="btn-secondary px-3 py-1.5 text-xs">
              Collapse All
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-secondary px-3 py-1.5 text-xs"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
            <button type="button" onClick={() => navigate('/graph')} className="btn-primary px-3 py-1.5 text-xs">
              <LineChart className="h-3.5 w-3.5" />
              Plot Graph
            </button>
          </div>
        </div>

        {/* Quick Substitution Overview when used */}
        {transformation.used_reciprocal_substitution && (
          <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-200 pt-5 dark:border-slate-800 md:grid-cols-3">
            <div className="sci-card-muted p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Substitution
              </p>
              <div className="mt-1">
                <MathText latex="y = x + \frac{1}{x}" />
              </div>
              {transformation.factored_out?.length > 0 && (
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  After factoring: {transformation.factored_out.join(', ')}
                </p>
              )}
            </div>
            <div className="sci-card-muted p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Transformed Equation
              </p>
              <div className="mt-1 text-sm">
                <MathText latex={transformation.transformed_equation_latex} block />
              </div>
            </div>
            <div className="sci-card-muted p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Values of y Found
              </p>
              <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
                {transformation.y_roots.map((yr) => (
                  <span
                    key={yr.index}
                    className="rounded border border-indigo-200 bg-white px-2 py-0.5 dark:border-indigo-500/30 dark:bg-slate-900"
                  >
                    <MathText latex={`y_{${yr.index}} = ${yr.latex}`} />
                    {yr.multiplicity > 1 ? ` (×${yr.multiplicity})` : ''}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 10-Step Sequence */}
      <div className="space-y-3">
        {steps.map((step) => {
          const isOpen = !collapsed[step.step_number]
          const isFinal = step.step_number === 10
          return (
            <article
              key={step.step_number}
              className={`sci-card overflow-hidden ${
                isFinal ? 'border-indigo-300 ring-1 ring-indigo-100 dark:border-indigo-500/50 dark:ring-indigo-500/20' : ''
              }`}
            >
              <button
                type="button"
                onClick={() => toggleStep(step.step_number)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                      isFinal
                        ? 'bg-navy-600 text-white dark:bg-indigo-600'
                        : 'bg-navy-50 text-navy-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                    }`}
                  >
                    {step.step_number}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {step.title}
                    </h3>
                    {step.method_note && (
                      <p className="text-xs text-indigo-700 dark:text-indigo-400">{step.method_note}</p>
                    )}
                  </div>
                </div>
                {isOpen ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                )}
              </button>

              {isOpen && (
                <div className="space-y-3 border-t border-slate-100 px-5 pb-5 pt-4 dark:border-slate-800">
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {step.description}
                  </p>

                  {step.latex && (
                    <div className="sci-card-muted px-4 py-3 text-slate-900 dark:text-white">
                      <MathText latex={step.latex} block />
                    </div>
                  )}

                  {step.substeps?.length > 0 && (
                    <div className="space-y-2.5 pt-1">
                      {step.substeps.map((sub, i) => (
                        <div
                          key={i}
                          className="rounded-lg border border-slate-200/80 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-950/60"
                        >
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                            {sub.label}
                          </p>
                          <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                            {sub.description}
                          </p>
                          {sub.latex && (
                            <div className="mt-2 overflow-x-auto text-sm text-slate-900 dark:text-slate-100">
                              <MathText latex={sub.latex} block />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </article>
          )
        })}
      </div>

      {/* Final Answer Highlight */}
      <section className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-6 dark:border-indigo-500/30 dark:bg-indigo-500/10">
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-800 dark:text-indigo-300">
          Verified Final Answer
        </p>
        <div className="mt-2 text-lg text-slate-900 dark:text-white">
          <MathText latex={finalLatex} block />
        </div>
        <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
          {currentResult.verification_summary?.note}
        </p>
      </section>
    </div>
  )
}
