import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  BookOpen,
  Calculator,
  Clock,
  MinusCircle,
  RefreshCw,
  Repeat,
  Shuffle,
  Trash2,
} from 'lucide-react'
import { useSession } from '../context/SessionContext'
import Alert from '../components/Alert'
import { ClassificationBadge } from '../components/Badge'
import StatCard from '../components/StatCard'

export default function Dashboard() {
  const navigate = useNavigate()
  const {
    stats,
    history,
    loading,
    error,
    setError,
    lastFailedAction,
    retryLastFailed,
    backendStatus,
    refreshBackendStatus,
    runAnalysisAndSolve,
    loadHistoryEntry,
    clearHistory,
  } = useSession()
  const [quickEq, setQuickEq] = useState('')

  const handleQuickSubmit = async (e) => {
    e.preventDefault()
    if (!quickEq.trim()) {
      setError('Enter a polynomial equation to start quick analysis.')
      return
    }
    const result = await runAnalysisAndSolve(quickEq)
    if (result) {
      navigate('/analysis')
    }
  }

  const handleOpenHistory = (entry) => {
    loadHistoryEntry(entry)
    navigate('/analysis')
  }

  const statCards = [
    {
      label: 'Total Analyzed',
      value: stats.total,
      icon: Activity,
      tone: 'bg-navy-50 text-navy-700 dark:bg-indigo-500/15 dark:text-indigo-300',
    },
    {
      label: 'Reciprocal Identified',
      value: stats.reciprocal,
      icon: Repeat,
      tone: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300',
    },
    {
      label: 'Anti-Reciprocal',
      value: stats.antiReciprocal,
      icon: Shuffle,
      tone: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
    },
    {
      label: 'Non-Reciprocal',
      value: stats.nonReciprocal,
      icon: MinusCircle,
      tone: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    },
  ]

  return (
    <div className="space-y-6">
      {backendStatus === 'offline' && (
        <Alert variant="warning" title="FastAPI Backend Disconnected">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Start the FastAPI backend (<code className="font-mono text-xs">uvicorn app.main:app --reload</code> inside{' '}
              <code className="font-mono text-xs">backend/</code>) to run live symbolic analysis, solving, verification, and graphing.
            </span>
            <button
              type="button"
              onClick={refreshBackendStatus}
              className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reconnect
            </button>
          </div>
        </Alert>
      )}

      {/* Welcome & Quick Solver Banner */}
      <section className="sci-card p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Analyze &amp; Solve Reciprocal Equations
          </h2>
          <div className="flex shrink-0 flex-wrap gap-2.5">
            <button type="button" onClick={() => navigate('/solver')} className="btn-primary">
              <Calculator className="h-4 w-4" />
              Open Solver
            </button>
            <button type="button" onClick={() => navigate('/learning')} className="btn-secondary">
              <BookOpen className="h-4 w-4" />
              Learning Centre
            </button>
          </div>
        </div>

        <form onSubmit={handleQuickSubmit} className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            value={quickEq}
            onChange={(e) => {
              setQuickEq(e.target.value)
              if (error) setError(null)
            }}
            placeholder="Enter polynomial equation..."
            className="sci-input flex-1 font-mono"
            aria-label="Quick polynomial equation input"
            disabled={loading}
          />
          <button type="submit" disabled={loading} className="btn-primary shrink-0 sm:w-auto">
            {loading ? 'Processing…' : 'Analyze & Solve'}
            {!loading && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>
        {error && (
          <Alert variant="error" className="mt-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <span>{error}</span>
              {lastFailedAction && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={async () => {
                    const res = await retryLastFailed()
                    if (res) navigate('/analysis')
                  }}
                  className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry
                </button>
              )}
            </div>
          </Alert>
        )}
      </section>

      {/* Real Session Statistics */}
      <section aria-label="Current session statistics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => (
          <StatCard key={card.label} {...card} />
        ))}
      </section>

      {/* Recent Session History */}
      <section className="sci-card p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-slate-400" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Recent Analysis History
            </h3>
          </div>
          {history.length > 0 && (
            <button type="button" onClick={clearHistory} className="btn-ghost text-xs text-slate-500">
              <Trash2 className="h-3.5 w-3.5" />
              Clear History
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
            No equations analyzed yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="pb-2.5 pr-4">Equation</th>
                  <th className="pb-2.5 pr-4">Classification</th>
                  <th className="pb-2.5 pr-4">Degree</th>
                  <th className="pb-2.5 pr-4">Roots</th>
                  <th className="pb-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {history.slice(0, 8).map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 pr-4 font-mono text-xs text-slate-800 dark:text-slate-200">
                      {entry.standardForm}
                    </td>
                    <td className="py-3 pr-4">
                      <ClassificationBadge
                        classification={entry.classification}
                        label={entry.classificationLabel}
                        compact
                      />
                    </td>
                    <td className="py-3 pr-4 tabular-nums text-slate-600 dark:text-slate-400">
                      {entry.degree === null ? '—' : entry.degree}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-400">
                      {entry.classification === 'zero_polynomial'
                        ? '∞'
                        : entry.classification === 'constant_polynomial'
                        ? '0'
                        : `${entry.realRootsCount} real, ${entry.complexRootsCount} complex`}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleOpenHistory(entry)}
                        className="text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-400"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
