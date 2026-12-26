import { RefreshCw } from 'lucide-react'
import { useSession } from '../context/SessionContext'
import Alert from './Alert'

/**
 * Unmissable notice displayed whenever temporary demo preview data is active.
 */
export default function DemoPreviewBanner({ equation }) {
  const { runAnalysisAndSolve, loading, refreshBackendStatus } = useSession()

  const handleRetryLive = async () => {
    await refreshBackendStatus()
    if (equation) {
      await runAnalysisAndSolve(equation)
    }
  }

  return (
    <Alert variant="warning" title="Temporary Demo Preview Data (Backend Not Connected)">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <span>
          Displaying clearly labeled preview data for UI inspection only — not a live SymPy calculation.
          Start FastAPI on port 8000 for real symbolic computation.
        </span>
        <button
          type="button"
          disabled={loading}
          onClick={handleRetryLive}
          className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Retry Live Backend
        </button>
      </div>
    </Alert>
  )
}
