import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { FALLBACK_EXAMPLES } from '../data/demoData'
import {
  analyzeEquation,
  checkHealth,
  extractApiError,
  fetchExamples,
  solveEquation,
  verifyRoots,
} from '../services/api'

const HISTORY_STORAGE_KEY = 'recipsolve_session_history_v1'
const CURRENT_STORAGE_KEY = 'recipsolve_current_result_v1'
const ANALYSIS_STORAGE_KEY = 'recipsolve_last_analysis_v1'
const THEME_STORAGE_KEY = 'recipsolve_theme_v1'

const SessionContext = createContext(null)

function readSessionJson(key, fallback) {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    // Purge any stale demo preview payload so only real backend calculations remain.
    if (parsed && parsed.isDemoPreview) return fallback
    return parsed
  } catch {
    return fallback
  }
}

export function SessionProvider({ children }) {
  const [history, setHistory] = useState(() => readSessionJson(HISTORY_STORAGE_KEY, []))
  const [currentResult, setCurrentResult] = useState(() => readSessionJson(CURRENT_STORAGE_KEY, null))
  const [lastAnalysis, setLastAnalysis] = useState(() => readSessionJson(ANALYSIS_STORAGE_KEY, null))
  const [verificationResult, setVerificationResult] = useState(null)

  const [activeEquation, setActiveEquation] = useState(() => {
    const savedSolve = readSessionJson(CURRENT_STORAGE_KEY, null)
    const savedAnalysis = readSessionJson(ANALYSIS_STORAGE_KEY, null)
    return savedSolve?.analysis?.original_input || savedAnalysis?.original_input || ''
  })

  // Input-only example strings (never fabricated results); refreshed from backend when online.
  const [examples, setExamples] = useState(FALLBACK_EXAMPLES)

  const [loadingAction, setLoadingAction] = useState(null) // null | 'analyze' | 'solve' | 'verify'
  const [error, setError] = useState(null)
  const [statusMessage, setStatusMessage] = useState(null)
  const [isStaleResult, setIsStaleResult] = useState(false)
  const [lastFailedAction, setLastFailedAction] = useState(null) // { type, equation, roots? }

  const [backendStatus, setBackendStatus] = useState('checking') // 'checking' | 'online' | 'offline'
  const [helpOpen, setHelpOpen] = useState(false)

  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY)
      if (saved === 'dark' || saved === 'light') return saved
    } catch {
      // ignore
    }
    return 'light'
  })

  const inFlightRef = useRef(false)
  const loading = loadingAction !== null

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'dark') {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // ignore
    }
  }, [theme])

  useEffect(() => {
    try {
      sessionStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history))
    } catch {
      // ignore
    }
  }, [history])

  useEffect(() => {
    try {
      if (currentResult) {
        sessionStorage.setItem(CURRENT_STORAGE_KEY, JSON.stringify(currentResult))
      } else {
        sessionStorage.removeItem(CURRENT_STORAGE_KEY)
      }
    } catch {
      // ignore
    }
  }, [currentResult])

  useEffect(() => {
    try {
      if (lastAnalysis) {
        sessionStorage.setItem(ANALYSIS_STORAGE_KEY, JSON.stringify(lastAnalysis))
      } else {
        sessionStorage.removeItem(ANALYSIS_STORAGE_KEY)
      }
    } catch {
      // ignore
    }
  }, [lastAnalysis])

  const refreshBackendStatus = useCallback(async () => {
    setBackendStatus('checking')
    try {
      await checkHealth()
      setBackendStatus('online')
      const list = await fetchExamples().catch(() => null)
      if (Array.isArray(list) && list.length > 0) {
        setExamples(list)
      }
    } catch {
      setBackendStatus('offline')
    }
  }, [])

  useEffect(() => {
    refreshBackendStatus()
  }, [refreshBackendStatus])

  const recordResult = useCallback((solveResult) => {
    if (!solveResult?.analysis) return
    setCurrentResult(solveResult)
    setLastAnalysis(solveResult.analysis)
    setActiveEquation(solveResult.analysis.original_input)
    setVerificationResult({
      equation: solveResult.analysis.original_input,
      standard_form: solveResult.analysis.standard_form,
      standard_form_latex: solveResult.analysis.standard_form_latex,
      degree: solveResult.analysis.degree,
      roots: solveResult.roots,
      verification_summary: solveResult.verification_summary,
    })
    setError(null)
    setIsStaleResult(false)
    setLastFailedAction(null)

    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      originalInput: solveResult.analysis.original_input,
      standardForm: solveResult.analysis.standard_form,
      standardFormLatex: solveResult.analysis.standard_form_latex,
      classification: solveResult.analysis.classification,
      classificationLabel: solveResult.analysis.classification_label,
      degree: solveResult.analysis.degree,
      methodUsed: solveResult.method_used,
      realRootsCount: solveResult.real_roots_count,
      complexRootsCount: solveResult.complex_roots_count,
      allVerified: Boolean(solveResult.verification_summary?.all_verified),
      solveResult,
    }
    setHistory((prev) => [entry, ...prev].slice(0, 50))
  }, [])

  /** Call POST /api/analysis/analyze only (preserves previous results on failure). */
  const analyzeOnly = useCallback(
    async (equationText) => {
      if (inFlightRef.current) return null
      const trimmed = (equationText || '').trim()
      if (!trimmed) {
        setStatusMessage(null)
        setError('Please enter a polynomial equation before clicking Analyze.')
        return null
      }
      inFlightRef.current = true
      setLoadingAction('analyze')
      setError(null)
      setStatusMessage(null)
      try {
        const analysis = await analyzeEquation(trimmed)
        setBackendStatus('online')
        setLastAnalysis(analysis)
        setActiveEquation(analysis.original_input)
        // If user switched to a new equation, clear prior solve/verification so results never mismatch.
        if (
          currentResult &&
          currentResult.analysis.standard_form !== analysis.standard_form
        ) {
          setCurrentResult(null)
          setVerificationResult(null)
        }
        setIsStaleResult(false)
        setLastFailedAction(null)
        setStatusMessage(`Analysis complete: classified as ${analysis.classification_label}.`)
        return analysis
      } catch (err) {
        const msg = extractApiError(err) || 'Failed to analyze the equation.'
        if (!err.response) setBackendStatus('offline')
        setError(msg)
        setLastFailedAction({ type: 'analyze', equation: trimmed })
        if (lastAnalysis || currentResult) {
          setIsStaleResult(true)
        }
        return null
      } finally {
        setLoadingAction(null)
        inFlightRef.current = false
      }
    },
    [currentResult, lastAnalysis],
  )

  /** Call POST /api/solver/solve (preserves previous results on failure). */
  const runAnalysisAndSolve = useCallback(
    async (equationText) => {
      if (inFlightRef.current) return null
      const trimmed = (equationText || '').trim()
      if (!trimmed) {
        setStatusMessage(null)
        setError('Please enter a polynomial equation before clicking Solve.')
        return null
      }
      inFlightRef.current = true
      setLoadingAction('solve')
      setError(null)
      setStatusMessage(null)
      try {
        const result = await solveEquation(trimmed)
        setBackendStatus('online')
        recordResult(result)
        setStatusMessage(
          `Solved via ${result.method_used}: ${result.real_roots_count} real and ${result.complex_roots_count} complex root(s) (with multiplicity).`,
        )
        return result
      } catch (err) {
        const msg = extractApiError(err) || 'Failed to solve the equation.'
        if (!err.response) setBackendStatus('offline')
        setError(msg)
        setLastFailedAction({ type: 'solve', equation: trimmed })
        if (lastAnalysis || currentResult) {
          setIsStaleResult(true)
        }
        return null
      } finally {
        setLoadingAction(null)
        inFlightRef.current = false
      }
    },
    [recordResult, lastAnalysis, currentResult],
  )

  /** Call POST /api/verification/verify */
  const verifyRootsLive = useCallback(async ({ equation, roots = null }) => {
    if (inFlightRef.current) return null
    const trimmed = (equation || '').trim()
    if (!trimmed) {
      setError('No equation is available to verify.')
      return null
    }
    inFlightRef.current = true
    setLoadingAction('verify')
    setError(null)
    setStatusMessage(null)
    try {
      const res = await verifyRoots({ equation: trimmed, roots })
      setBackendStatus('online')
      setVerificationResult(res)
      setIsStaleResult(false)
      setLastFailedAction(null)
      setStatusMessage(
        roots && roots.length > 0
          ? `Candidate root verification complete: ${res.verification_summary.verified_count}/${res.roots.length} verified.`
          : `Root verification complete: ${res.verification_summary.note}`,
      )
      return res
    } catch (err) {
      const msg = extractApiError(err) || 'Failed to verify roots.'
      if (!err.response) setBackendStatus('offline')
      setError(msg)
      setLastFailedAction({ type: 'verify', equation: trimmed, roots })
      return null
    } finally {
      setLoadingAction(null)
      inFlightRef.current = false
    }
  }, [])

  const retryLastFailed = useCallback(async () => {
    if (!lastFailedAction) return null
    if (lastFailedAction.type === 'analyze') {
      return analyzeOnly(lastFailedAction.equation)
    }
    if (lastFailedAction.type === 'solve') {
      return runAnalysisAndSolve(lastFailedAction.equation)
    }
    if (lastFailedAction.type === 'verify') {
      return verifyRootsLive({
        equation: lastFailedAction.equation,
        roots: lastFailedAction.roots || null,
      })
    }
    return null
  }, [lastFailedAction, analyzeOnly, runAnalysisAndSolve, verifyRootsLive])

  const loadHistoryEntry = useCallback((entry) => {
    if (!entry?.solveResult) return
    setCurrentResult(entry.solveResult)
    setLastAnalysis(entry.solveResult.analysis)
    setVerificationResult({
      equation: entry.solveResult.analysis.original_input,
      standard_form: entry.solveResult.analysis.standard_form,
      standard_form_latex: entry.solveResult.analysis.standard_form_latex,
      degree: entry.solveResult.analysis.degree,
      roots: entry.solveResult.roots,
      verification_summary: entry.solveResult.verification_summary,
    })
    setActiveEquation(entry.originalInput)
    setError(null)
    setStatusMessage(null)
    setIsStaleResult(false)
    setLastFailedAction(null)
  }, [])

  const clearCurrent = useCallback(() => {
    setActiveEquation('')
    setCurrentResult(null)
    setLastAnalysis(null)
    setVerificationResult(null)
    setError(null)
    setStatusMessage(null)
    setIsStaleResult(false)
    setLastFailedAction(null)
  }, [])

  const clearHistory = useCallback(() => {
    setHistory([])
  }, [])

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
  }, [])

  // Derived strictly from live session history — zero fabricated metrics.
  const stats = useMemo(() => {
    const total = history.length
    const reciprocal = history.filter((h) => h.classification === 'reciprocal').length
    const antiReciprocal = history.filter((h) => h.classification === 'anti_reciprocal').length
    const nonReciprocal = history.filter((h) => h.classification === 'non_reciprocal').length
    const notApplicable = history.filter((h) =>
      ['zero_polynomial', 'constant_polynomial', 'not_applicable_zero_constant'].includes(h.classification),
    ).length
    return {
      total,
      reciprocal,
      antiReciprocal,
      nonReciprocal,
      notApplicable,
    }
  }, [history])

  const value = useMemo(
    () => ({
      history,
      currentResult,
      lastAnalysis,
      verificationResult,
      activeEquation,
      setActiveEquation,
      examples,
      loading,
      loadingAction,
      error,
      setError,
      statusMessage,
      setStatusMessage,
      isStaleResult,
      lastFailedAction,
      backendStatus,
      refreshBackendStatus,
      helpOpen,
      setHelpOpen,
      theme,
      toggleTheme,
      stats,
      analyzeOnly,
      runAnalysisAndSolve,
      verifyRootsLive,
      retryLastFailed,
      recordResult,
      loadHistoryEntry,
      clearCurrent,
      clearHistory,
    }),
    [
      history,
      currentResult,
      lastAnalysis,
      verificationResult,
      activeEquation,
      examples,
      loading,
      loadingAction,
      error,
      statusMessage,
      isStaleResult,
      lastFailedAction,
      backendStatus,
      refreshBackendStatus,
      helpOpen,
      theme,
      toggleTheme,
      stats,
      analyzeOnly,
      runAnalysisAndSolve,
      verifyRootsLive,
      retryLastFailed,
      recordResult,
      loadHistoryEntry,
      clearCurrent,
      clearHistory,
    ],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession() {
  const ctx = useContext(SessionContext)
  if (!ctx) {
    throw new Error('useSession must be used inside a SessionProvider')
  }
  return ctx
}
