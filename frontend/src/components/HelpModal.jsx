import { useEffect } from 'react'
import { X } from 'lucide-react'
import { useSession } from '../context/SessionContext'
import MathText from './MathText'

export default function HelpModal() {
  const { helpOpen, setHelpOpen } = useSession()

  useEffect(() => {
    if (!helpOpen) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setHelpOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [helpOpen, setHelpOpen])

  if (!helpOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
      onClick={() => setHelpOpen(false)}
    >
      <div
        className="sci-card max-h-[85vh] w-full max-w-xl overflow-y-auto p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h2 id="help-modal-title" className="text-lg font-semibold text-slate-900 dark:text-white">
              Input &amp; System Guide
            </h2>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              How to enter equations and interpret analysis results
            </p>
          </div>
          <button
            type="button"
            onClick={() => setHelpOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close help dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm text-slate-700 dark:text-slate-300">
          <section>
            <h3 className="font-semibold text-slate-900 dark:text-white">Accepted Polynomial Syntax</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>Use lowercase variable <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs dark:bg-slate-800">x</code>.</li>
              <li>Powers use <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs dark:bg-slate-800">^</code> or <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs dark:bg-slate-800">**</code> (e.g., <code className="font-mono text-xs">x^4 + 2x^3 + 3x^2 + 2x + 1 = 0</code>).</li>
              <li>Implicit multiplication (<code className="font-mono text-xs">2x^3</code>, <code className="font-mono text-xs">2(x+1)</code>) and rational/decimal coefficients are supported.</li>
              <li>Omitting <code className="font-mono text-xs">= 0</code> treats the expression as equal to zero.</li>
              <li>Non-zero RHS equations (e.g., <code className="font-mono text-xs">x^4 + 1 = -2x^2</code>) are rearranged automatically.</li>
            </ul>
          </section>

          <section>
            <h3 className="font-semibold text-slate-900 dark:text-white">Reciprocal vs. Anti-Reciprocal</h3>
            <div className="mt-2 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
              <p>
                <strong>Type I (Reciprocal):</strong>{' '}
                <MathText latex="a_k = a_{n-k} \iff P(x) = x^n P(1/x)" />
              </p>
              <p>
                <strong>Type II (Anti-Reciprocal):</strong>{' '}
                <MathText latex="a_k = -a_{n-k} \iff P(x) = -x^n P(1/x)" />
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Equations with a zero constant term (<MathText latex="a_0 = 0" />), constant polynomials, and zero polynomials are flagged as not directly reciprocal.
              </p>
            </div>
          </section>

          <section>
            <h3 className="font-semibold text-slate-900 dark:text-white">Rational &amp; Reciprocal Expressions</h3>
            <p className="mt-1.5">
              Expressions containing <MathText latex="1/x" /> or <MathText latex="x + 1/x" /> should be entered in the <strong>Equation Modelling</strong> page, which clears denominators, tracks excluded domain values, and checks for extraneous roots before solving.
            </p>
          </section>

          <section>
            <h3 className="font-semibold text-slate-900 dark:text-white">Root Verification &amp; Plots</h3>
            <p className="mt-1.5">
              Every root is substituted back into the original polynomial to verify its residual. Real roots are marked on the Cartesian x-axis; complex roots are plotted separately on an Argand diagram and never as real x-axis intersections.
            </p>
          </section>
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-200 pt-4 dark:border-slate-800">
          <button type="button" onClick={() => setHelpOpen(false)} className="btn-primary">
            Got it
          </button>
        </div>
      </div>
    </div>
  )
}
