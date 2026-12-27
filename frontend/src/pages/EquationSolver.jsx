import { useEffect, useMemo, useState } from 'react'
import {
  ChevronDown,
  ChevronUp,
  Download,
  Eraser,
  Loader2,
  Play,
  RefreshCw,
  SearchCheck,
} from 'lucide-react'
import { useSession } from '../context/SessionContext'
import { extractApiErrorAsync, fetchGraphData, generateGraphImage } from '../services/api'
import Alert from '../components/Alert'
import { ClassificationBadge } from '../components/Badge'
import MathText from '../components/MathText'
import PlotlyChart from '../components/PlotlyChart'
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
  const {
    activeEquation,
    currentResult,
    lastAnalysis,
    theme,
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
    retryLastFailed,
    clearCurrent,
  } = useSession()

  const [inputValue, setInputValue] = useState(activeEquation || '')
  const [localError, setLocalError] = useState(null)
  const [graphData, setGraphData] = useState(null)
  const [graphLoading, setGraphLoading] = useState(false)
  const [graphError, setGraphError] = useState(null)
  const [downloadingPng, setDownloadingPng] = useState(false)
  const [stepsCollapsed, setStepsCollapsed] = useState(false)

  useEffect(() => {
    if (activeEquation && !inputValue) {
      setInputValue(activeEquation)
    }
  }, [activeEquation]) // eslint-disable-line react-hooks/exhaustive-deps

  // Automatically fetch graph data whenever a new equation is solved.
  const solvedEquation = currentResult?.analysis?.original_input || ''
  useEffect(() => {
    if (!solvedEquation) {
      setGraphData(null)
      setGraphError(null)
      return
    }
    let cancelled = false
    setGraphLoading(true)
    setGraphError(null)
    fetchGraphData({ equation: solvedEquation, numPoints: 500 })
      .then((data) => {
        if (!cancelled) setGraphData(data)
      })
      .catch(async (err) => {
        const msg = (await extractApiErrorAsync(err)) || 'Could not load graph.'
        if (!cancelled) setGraphError(msg)
      })
      .finally(() => {
        if (!cancelled) setGraphLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [solvedEquation])

  const validateClientSide = (raw) => {
    const trimmed = raw.trim()
    if (!trimmed) {
      return 'Please enter a polynomial equation.'
    }
    if (trimmed.length > 500) {
      return 'Equation is too long. Please keep it under 500 characters.'
    }
    return null
  }

  const handleSolve = async (e) => {
    if (e) e.preventDefault()
    const clientMsg = validateClientSide(inputValue)
    if (clientMsg) {
      setLocalError(clientMsg)
      setStatusMessage(null)
      return
    }
    setLocalError(null)
    await runAnalysisAndSolve(inputValue)
  }

  const handleAnalyze = async () => {
    const clientMsg = validateClientSide(inputValue)
    if (clientMsg) {
      setLocalError(clientMsg)
      setStatusMessage(null)
      return
    }
    setLocalError(null)
    await analyzeOnly(inputValue)
  }

  const handleClear = () => {
    setInputValue('')
    setLocalError(null)
    setGraphData(null)
    setGraphError(null)
    clearCurrent()
  }

  const handleInsert = (token) => {
    setInputValue((prev) => `${prev}${token}`)
    setLocalError(null)
  }

  const handleDownloadPng = async () => {
    if (!solvedEquation || !graphData) return
    setDownloadingPng(true)
    try {
      const imgRes = await generateGraphImage({
        equation: solvedEquation,
        xMin: graphData.x_min,
        xMax: graphData.x_max,
        numPoints: 800,
      })
      const url = URL.createObjectURL(imgRes.blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'equation-graph.png'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    } catch (err) {
      const msg = (await extractApiErrorAsync(err)) || 'Failed to download PNG.'
      setGraphError(msg)
    } finally {
      setDownloadingPng(false)
    }
  }

  const isDark = theme === 'dark'
  const gridColor = isDark ? '#334155' : '#e2e8f0'
  const axisColor = isDark ? '#94a3b8' : '#334155'
  const textColor = isDark ? '#e2e8f0' : '#0f172a'
  const bgPaper = isDark ? '#0f172a' : '#ffffff'
  const bgPlot = isDark ? '#0b1222' : '#f8fafc'

  const realPlotConfig = useMemo(() => {
    if (!graphData) return null
    const traces = [
      {
        x: graphData.x_values,
        y: graphData.y_values,
        type: 'scatter',
        mode: 'lines',
        name: 'P(x)',
        line: { color: isDark ? '#818cf8' : '#1e3a8a', width: 2.5 },
        hovertemplate: 'x = %{x:.4f}<br>P(x) = %{y:.4f}<extra></extra>',
      },
    ]

    if (graphData.real_roots.length > 0) {
      traces.push({
        x: graphData.real_roots.map((r) => r.x),
        y: graphData.real_roots.map(() => 0),
        type: 'scatter',
        mode: 'markers+text',
        name: 'Real Roots',
        text: graphData.real_roots.map((r) => r.label.split(' = ')[0]),
        textposition: 'top center',
        textfont: { size: 11, color: textColor },
        marker: { size: 10, color: '#4f46e5', line: { width: 2, color: '#ffffff' } },
        customdata: graphData.real_roots.map((r) => [r.label, r.multiplicity]),
        hovertemplate: '<b>%{customdata[0]}</b><br>Multiplicity: %{customdata[1]}<extra></extra>',
      })
    }

    return {
      data: traces,
      layout: {
        autosize: true,
        paper_bgcolor: bgPaper,
        plot_bgcolor: bgPlot,
        font: { family: 'Inter, sans-serif', color: textColor },
        margin: { l: 50, r: 20, t: 20, b: 44 },
        hovermode: 'closest',
        legend: { orientation: 'h', y: 1.1, x: 0 },
        xaxis: {
          title: { text: 'x', font: { size: 12 } },
          range: [graphData.x_min, graphData.x_max],
          gridcolor: gridColor,
          zeroline: true,
          zerolinecolor: axisColor,
          zerolinewidth: 1.8,
        },
        yaxis: {
          title: { text: 'P(x)', font: { size: 12 } },
          range: [graphData.y_min, graphData.y_max],
          gridcolor: gridColor,
          zeroline: true,
          zerolinecolor: axisColor,
          zerolinewidth: 1.8,
        },
        dragmode: 'pan',
      },
    }
  }, [graphData, isDark, gridColor, axisColor, textColor, bgPaper, bgPlot])

  const complexPlotConfig = useMemo(() => {
    if (!graphData || graphData.complex_roots.length === 0) return null
    const theta = Array.from({ length: 121 }, (_, i) => (2 * Math.PI * i) / 120)
    const maxExtent = Math.max(
      1.5,
      ...graphData.complex_roots.map((r) => Math.max(Math.abs(r.real), Math.abs(r.imag)) * 1.35),
    )

    return {
      data: [
        {
          x: theta.map((t) => Math.cos(t)),
          y: theta.map((t) => Math.sin(t)),
          type: 'scatter',
          mode: 'lines',
          name: '|z| = 1',
          line: { color: isDark ? '#475569' : '#94a3b8', width: 1.3, dash: 'dash' },
          hoverinfo: 'skip',
        },
        {
          x: graphData.complex_roots.map((r) => r.real),
          y: graphData.complex_roots.map((r) => r.imag),
          type: 'scatter',
          mode: 'markers+text',
          name: 'Complex Roots',
          text: graphData.complex_roots.map((r) => r.label.split(' = ')[0]),
          textposition: 'top center',
          textfont: { size: 11, color: textColor },
          marker: { size: 10, color: '#0284c7', symbol: 'diamond', line: { width: 1.5, color: '#ffffff' } },
          customdata: graphData.complex_roots.map((r) => [r.label, r.magnitude.toFixed(4)]),
          hovertemplate: '<b>%{customdata[0]}</b><br>|z| = %{customdata[1]}<extra></extra>',
        },
      ],
      layout: {
        autosize: true,
        paper_bgcolor: bgPaper,
        plot_bgcolor: bgPlot,
        font: { family: 'Inter, sans-serif', color: textColor },
        margin: { l: 50, r: 20, t: 20, b: 44 },
        legend: { orientation: 'h', y: 1.12, x: 0 },
        xaxis: {
          title: { text: 'Re(z)', font: { size: 12 } },
          range: [-maxExtent, maxExtent],
          gridcolor: gridColor,
          zeroline: true,
          zerolinecolor: axisColor,
          zerolinewidth: 1.5,
          scaleanchor: 'y',
          scaleratio: 1,
        },
        yaxis: {
          title: { text: 'Im(z)', font: { size: 12 } },
          range: [-maxExtent, maxExtent],
          gridcolor: gridColor,
          zeroline: true,
          zerolinecolor: axisColor,
          zerolinewidth: 1.5,
        },
        dragmode: 'pan',
      },
    }
  }, [graphData, isDark, gridColor, axisColor, textColor, bgPaper, bgPlot])

  const displayedError = localError || error
  const activeSummaryAnalysis = currentResult?.analysis || lastAnalysis

  return (
    <div className="space-y-6">
      {/* Input Panel */}
      <section className="sci-card p-6">
        <form onSubmit={handleSolve} className="space-y-4" noValidate>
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
              placeholder="Enter polynomial equation..."
              className="sci-input font-mono text-base"
              disabled={loading}
              autoComplete="off"
              spellCheck="false"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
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
              <button type="button" onClick={handleClear} disabled={loading} className="btn-secondary">
                <Eraser className="h-4 w-4" />
                Clear
              </button>
              <button
                type="button"
                onClick={handleAnalyze}
                disabled={loading}
                className="btn-secondary min-w-[110px]"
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
              <button type="submit" disabled={loading} className="btn-primary min-w-[110px]">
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
            <Alert variant="error">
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
      </section>

      {isStaleResult && activeSummaryAnalysis && (
        <StaleResultBanner equationLabel={activeSummaryAnalysis.standard_form} />
      )}

      {/* Analysis-Only Card */}
      {lastAnalysis && !currentResult && (
        <section className="sci-card space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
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
            <button
              type="button"
              disabled={loading}
              onClick={() => runAnalysisAndSolve(lastAnalysis.original_input)}
              className="btn-primary px-3.5 py-1.5 text-xs"
            >
              <Play className="h-3.5 w-3.5" />
              Solve
            </button>
          </div>
          <div className="text-lg text-slate-900 dark:text-white">
            <MathText latex={lastAnalysis.standard_form_latex} block />
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400">{lastAnalysis.explanation}</p>
        </section>
      )}

      {/* All-in-One Solved View: 1. Roots & Method, 2. Graph, 3. Steps */}
      {currentResult && (
        <>
          {/* 1. Method & Roots */}
          <section className="sci-card space-y-5 p-6">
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

            <div className="text-xl text-slate-900 dark:text-white">
              <MathText latex={currentResult.analysis.standard_form_latex} block />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="sci-card-muted p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Method Used
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                  {currentResult.method_used}
                </p>
              </div>
              <div className="sci-card-muted p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {currentResult.factorization_latex ? 'Factorization' : 'Final Answer'}
                </p>
                <div className="mt-1.5 text-sm text-slate-900 dark:text-white">
                  <MathText
                    latex={
                      currentResult.factorization_latex
                        ? `${currentResult.factorization_latex} = 0`
                        : currentResult.final_answer_latex
                    }
                    block
                  />
                </div>
              </div>
            </div>

            {currentResult.roots.length > 0 ? (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    Roots
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {currentResult.real_roots_count} Real · {currentResult.complex_roots_count} Complex
                  </span>
                </div>
                <RootsTable roots={currentResult.roots} />
              </div>
            ) : (
              <Alert variant="info">{currentResult.final_answer_text}</Alert>
            )}
          </section>

          {/* 2. Graph */}
          <section className="sci-card space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Graph
              </h3>
              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={graphLoading || downloadingPng || !graphData}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                {downloadingPng ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                Download PNG
              </button>
            </div>

            {graphError && <Alert variant="error">{graphError}</Alert>}

            {graphLoading && !graphData ? (
              <div className="flex h-[340px] items-center justify-center text-sm text-slate-500">
                <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
                Loading graph…
              </div>
            ) : (
              realPlotConfig && (
                <div className={`grid grid-cols-1 gap-5 ${complexPlotConfig ? 'lg:grid-cols-5' : ''}`}>
                  <div className={complexPlotConfig ? 'lg:col-span-3' : ''}>
                    <p className="mb-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                      Real Plane — y = P(x)
                    </p>
                    <PlotlyChart
                      data={realPlotConfig.data}
                      layout={realPlotConfig.layout}
                      className="h-[340px] w-full"
                    />
                  </div>
                  {complexPlotConfig && (
                    <div className="lg:col-span-2">
                      <p className="mb-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                        Complex Roots (Argand Plane)
                      </p>
                      <PlotlyChart
                        data={complexPlotConfig.data}
                        layout={complexPlotConfig.layout}
                        className="h-[340px] w-full"
                      />
                    </div>
                  )}
                </div>
              )
            )}
          </section>

          {/* 3. Step-by-Step Solution */}
          <section className="sci-card overflow-hidden">
            <button
              type="button"
              onClick={() => setStepsCollapsed((prev) => !prev)}
              className="flex w-full items-center justify-between gap-4 p-6 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
            >
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Step-by-Step Solution
              </h3>
              {stepsCollapsed ? (
                <ChevronDown className="h-5 w-5 text-slate-400" />
              ) : (
                <ChevronUp className="h-5 w-5 text-slate-400" />
              )}
            </button>

            {!stepsCollapsed && (
              <ol className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
                {currentResult.steps.map((step) => (
                  <li key={step.step_number} className="space-y-2.5 px-6 py-4">
                    <div className="flex items-center gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy-50 text-xs font-bold text-navy-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                        {step.step_number}
                      </span>
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {step.title}
                      </span>
                    </div>
                    <p className="pl-9 text-sm text-slate-600 dark:text-slate-400">
                      {step.description}
                    </p>
                    {step.latex && (
                      <div className="sci-card-muted ml-9 px-3.5 py-2.5 text-slate-900 dark:text-white">
                        <MathText latex={step.latex} block />
                      </div>
                    )}
                    {step.substeps?.length > 0 && (
                      <div className="space-y-2 pl-9">
                        {step.substeps.map((sub, i) => (
                          <div
                            key={i}
                            className="rounded-lg border border-slate-200/80 bg-slate-50/60 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/50"
                          >
                            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                              {sub.label}
                            </p>
                            {sub.latex && (
                              <div className="mt-1 overflow-x-auto text-sm text-slate-900 dark:text-slate-100">
                                <MathText latex={sub.latex} block />
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      )}
    </div>
  )
}
