import { ArrowRight, FunctionSquare } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useSession } from '../context/SessionContext'

export default function EmptyState({
  title = 'No equation analyzed yet',
  description = 'Enter a polynomial equation in the Equation Solver or pick an example below to inspect its live backend analysis, steps, and plots.',
}) {
  const navigate = useNavigate()
  const { examples, runAnalysisAndSolve, loading } = useSession()

  const handleQuickExample = async (eq) => {
    await runAnalysisAndSolve(eq)
  }

  return (
    <div className="sci-card mx-auto flex max-w-2xl flex-col items-center px-6 py-12 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-navy-50 text-navy-600 dark:bg-indigo-500/15 dark:text-indigo-300">
        <FunctionSquare className="h-6 w-6" />
      </div>
      <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{title}</h2>
      <p className="mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">{description}</p>
      <button
        type="button"
        onClick={() => navigate('/solver')}
        className="btn-primary mt-6"
      >
        Open Equation Solver
        <ArrowRight className="h-4 w-4" />
      </button>

      {examples.length > 0 && (
        <div className="mt-8 w-full border-t border-slate-200 pt-6 dark:border-slate-800">
          <p className="mb-3 text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Quick Examples (computed live by backend)
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {examples.slice(0, 3).map((ex) => (
              <button
                key={ex.id}
                type="button"
                disabled={loading}
                onClick={() => handleQuickExample(ex.equation)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-800 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-200"
              >
                {ex.equation}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
