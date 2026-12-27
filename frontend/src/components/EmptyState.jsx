import { ArrowRight, FunctionSquare } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

export default function EmptyState({
  title = 'No equation analyzed yet',
  description = 'Enter a polynomial equation in the Equation Solver to inspect its live backend analysis, steps, and plots.',
}) {
  const navigate = useNavigate()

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
    </div>
  )
}
