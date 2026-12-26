import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Download, Loader2, RefreshCw, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import { useSession } from '../context/SessionContext'
import { extractApiErrorAsync, fetchGraphData, generateGraphImage } from '../services/api'
import Alert from '../components/Alert'
import { VerificationBadge } from '../components/Badge'
import EmptyState from '../components/EmptyState'
import MathText from '../components/MathText'
import PlotlyChart from '../components/PlotlyChart'
import StaleResultBanner from '../components/StaleResultBanner'

export default function GraphVisualization() {
  const { currentResult, lastAnalysis, theme } = useSession()
  const activeAnalysis = currentResult?.analysis || lastAnalysis
  const equation = activeAnalysis?.original_input || ''

  const [graphData, setGraphData] = useState(null)
  const [pngUrl, setPngUrl] = useState(null)
  const [pngMeta, setPngMeta] = useState(null)
  const [xMinInput, setXMinInput] = useState('')
  const [xMaxInput, setXMaxInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [statusMsg, setStatusMsg] = useState(null)
  const [isStale, setIsStale] = useState(false)
  const [lastArgs, setLastArgs] = useState({})
  const [viewMode, setViewMode] = useState('matplotlib') // 'matplotlib' | 'interactive'

  const pngUrlRef = useRef(null)

  useEffect(() => {
    return () => {
      if (pngUrlRef.current) {
        URL.revokeObjectURL(pngUrlRef.current)
      }
    }
  }, [])

  const loadGraph = useCallback(
    async (opts = {}) => {
      if (!equation) return
      setLoading(true)
      setError(null)
      setStatusMsg(null)
      setLastArgs(opts)
      try {
        // Call both POST /api/graph/generate (Matplotlib PNG) and POST /api/graph (interactive + Argand data).
        const [imgRes, curveRes] = await Promise.all([
          generateGraphImage({
            equation,
            xMin: opts.xMin ?? null,
            xMax: opts.xMax ?? null,
            numPoints: 800,
          }),
          fetchGraphData({
            equation,
            xMin: opts.xMin ?? null,
            xMax: opts.xMax ?? null,
            numPoints: 600,
          }),
        ])

        const nextUrl = URL.createObjectURL(imgRes.blob)
        if (pngUrlRef.current) {
          URL.revokeObjectURL(pngUrlRef.current)
        }
        pngUrlRef.current = nextUrl
        setPngUrl(nextUrl)
        setPngMeta({
          realRootsCount: Number.isFinite(imgRes.realRootsCount) ? imgRes.realRootsCount : curveRes.real_roots.length,
          complexRootsCount: Number.isFinite(imgRes.complexRootsCount) ? imgRes.complexRootsCount : curveRes.complex_roots.length,
          plotRange: imgRes.plotRange || `[${curveRes.x_min}, ${curveRes.x_max}]`,
        })
        setGraphData(curveRes)
        setXMinInput(String(curveRes.x_min))
        setXMaxInput(String(curveRes.x_max))
        setIsStale(false)
        setStatusMsg(`Graph generated successfully for x ∈ [${curveRes.x_min}, ${curveRes.x_max}].`)
      } catch (err) {
        const msg = (await extractApiErrorAsync(err)) || 'Failed to generate graph from backend.'
        setError(msg)
        if (graphData || pngUrlRef.current) {
          setIsStale(true)
        }
      } finally {
        setLoading(false)
      }
    },
    [equation], // eslint-disable-line react-hooks/exhaustive-deps
  )

  useEffect(() => {
    if (equation) {
      loadGraph()
    }
  }, [equation, loadGraph])

  const handleApplyRange = (e) => {
    e.preventDefault()
    const lo = Number(xMinInput)
    const hi = Number(xMaxInput)
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) {
      setError('Please enter valid finite numbers for x min and x max.')
      return
    }
    if (lo >= hi) {
      setError('x min must be strictly less than x max.')
      return
    }
    loadGraph({ xMin: lo, xMax: hi })
  }

  const handleZoom = (factor) => {
    if (!graphData) return
    const center = (graphData.x_min + graphData.x_max) / 2
    const halfSpan = ((graphData.x_max - graphData.x_min) / 2) * factor
    if (halfSpan < 0.05 || halfSpan > 500000) return
    const nextLo = Number((center - halfSpan).toFixed(2))
    const nextHi = Number((center + halfSpan).toFixed(2))
    loadGraph({ xMin: nextLo, xMax: nextHi })
  }

  const handleResetRange = () => {
    loadGraph({ xMin: null, xMax: null })
  }

  const handleDownloadPng = () => {
    if (!pngUrl) return
    const link = document.createElement('a')
    link.href = pngUrl
    link.download = 'polynomial-graph.png'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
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
        marker: {
          size: 10,
          color: '#4f46e5',
          line: { width: 2, color: '#ffffff' },
        },
        customdata: graphData.real_roots.map((r) => [r.label, r.multiplicity, r.verified ? 'Verified' : 'Unverified']),
        hovertemplate: '<b>%{customdata[0]}</b><br>Multiplicity: %{customdata[1]}<br>%{customdata[2]}<extra></extra>',
      })
    }

    const layout = {
      autosize: true,
      paper_bgcolor: bgPaper,
      plot_bgcolor: bgPlot,
      font: { family: 'Inter, sans-serif', color: textColor },
      margin: { l: 55, r: 24, t: 24, b: 48 },
      hovermode: 'closest',
      legend: { orientation: 'h', y: 1.09, x: 0 },
      xaxis: {
        title: { text: 'x', font: { size: 13 } },
        range: [graphData.x_min, graphData.x_max],
        gridcolor: gridColor,
        zeroline: true,
        zerolinecolor: axisColor,
        zerolinewidth: 1.8,
        showline: true,
        linecolor: gridColor,
      },
      yaxis: {
        title: { text: 'P(x)', font: { size: 13 } },
        range: [graphData.y_min, graphData.y_max],
        gridcolor: gridColor,
        zeroline: true,
        zerolinecolor: axisColor,
        zerolinewidth: 1.8,
        showline: true,
        linecolor: gridColor,
      },
      dragmode: 'pan',
    }

    return { data: traces, layout }
  }, [graphData, isDark, gridColor, axisColor, textColor, bgPaper, bgPlot])

  const complexPlotConfig = useMemo(() => {
    if (!graphData || graphData.complex_roots.length === 0) return null

    const theta = Array.from({ length: 121 }, (_, i) => (2 * Math.PI * i) / 120)
    const unitX = theta.map((t) => Math.cos(t))
    const unitY = theta.map((t) => Math.sin(t))

    const maxExtent = Math.max(
      1.5,
      ...graphData.complex_roots.map((r) => Math.max(Math.abs(r.real), Math.abs(r.imag)) * 1.35),
    )

    const traces = [
      {
        x: unitX,
        y: unitY,
        type: 'scatter',
        mode: 'lines',
        name: 'Unit Circle |z| = 1',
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
        marker: {
          size: 11,
          color: '#0284c7',
          symbol: 'diamond',
          line: { width: 1.5, color: '#ffffff' },
        },
        customdata: graphData.complex_roots.map((r) => [r.label, r.magnitude.toFixed(4), r.multiplicity]),
        hovertemplate: '<b>%{customdata[0]}</b><br>|z| = %{customdata[1]}<br>Multiplicity: %{customdata[2]}<extra></extra>',
      },
    ]

    const layout = {
      autosize: true,
      paper_bgcolor: bgPaper,
      plot_bgcolor: bgPlot,
      font: { family: 'Inter, sans-serif', color: textColor },
      margin: { l: 55, r: 24, t: 24, b: 48 },
      legend: { orientation: 'h', y: 1.11, x: 0 },
      xaxis: {
        title: { text: 'Re(z)', font: { size: 12 } },
        range: [-maxExtent, maxExtent],
        gridcolor: gridColor,
        zeroline: true,
        zerolinecolor: axisColor,
        zerolinewidth: 1.6,
        scaleanchor: 'y',
        scaleratio: 1,
      },
      yaxis: {
        title: { text: 'Im(z)', font: { size: 12 } },
        range: [-maxExtent, maxExtent],
        gridcolor: gridColor,
        zeroline: true,
        zerolinecolor: axisColor,
        zerolinewidth: 1.6,
      },
      dragmode: 'pan',
    }

    return { data: traces, layout }
  }, [graphData, isDark, gridColor, axisColor, textColor, bgPaper, bgPlot])

  if (!activeAnalysis) {
    return (
      <EmptyState
        title="No equation available to plot"
        description="Analyze or solve an equation first to generate its live Matplotlib graph and interactive Argand complex-root diagram."
      />
    )
  }

  return (
    <div className="space-y-6">
      {isStale && <StaleResultBanner equationLabel={graphData?.equation || activeAnalysis.standard_form} />}

      {/* Header & Range Controls */}
      <section className="sci-card space-y-4 p-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {graphData?.classification_label || activeAnalysis.classification_label}
            </p>
            <div className="mt-1 text-lg text-slate-900 dark:text-white">
              <MathText latex={activeAnalysis.standard_form_latex} block />
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={loading || !pngUrl}
            className="btn-secondary shrink-0 text-xs"
          >
            <Download className="h-4 w-4" />
            Download PNG
          </button>
        </div>

        <form
          onSubmit={handleApplyRange}
          className="flex flex-wrap items-end gap-2.5 border-t border-slate-200 pt-4 dark:border-slate-800"
        >
          <div className="w-28 sm:w-32">
            <label htmlFor="x-min" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              x min
            </label>
            <input
              id="x-min"
              type="number"
              step="any"
              value={xMinInput}
              onChange={(e) => setXMinInput(e.target.value)}
              className="sci-input py-2 font-mono text-xs"
              disabled={loading}
            />
          </div>
          <div className="w-28 sm:w-32">
            <label htmlFor="x-max" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              x max
            </label>
            <input
              id="x-max"
              type="number"
              step="any"
              value={xMaxInput}
              onChange={(e) => setXMaxInput(e.target.value)}
              className="sci-input py-2 font-mono text-xs"
              disabled={loading}
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary py-2 text-xs">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Update Range
          </button>
          <button
            type="button"
            onClick={() => handleZoom(0.6)}
            disabled={loading || !graphData}
            className="btn-secondary px-3 py-2 text-xs"
            aria-label="Zoom in"
            title="Zoom in"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleZoom(1.6)}
            disabled={loading || !graphData}
            className="btn-secondary px-3 py-2 text-xs"
            aria-label="Zoom out"
            title="Zoom out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={handleResetRange} disabled={loading} className="btn-secondary py-2 text-xs">
            <RotateCcw className="h-3.5 w-3.5" />
            Auto Range
          </button>
        </form>

        {error && (
          <Alert variant="error" title="Graph Generation Failed">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <span>{error}</span>
              <button
                type="button"
                disabled={loading}
                onClick={() => loadGraph(lastArgs)}
                className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>
          </Alert>
        )}
        {!error && statusMsg && <Alert variant="success">{statusMsg}</Alert>}
        {graphData?.note && <Alert variant="info">{graphData.note}</Alert>}
      </section>

      {/* Main Graph Panel with Matplotlib PNG (/api/graph/generate) & Interactive Plotly Toggle */}
      <section className="sci-card p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Cartesian Graph: y = P(x) (Real Plane)
            </h3>
            {pngMeta && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Range {pngMeta.plotRange} · {pngMeta.realRootsCount} real root(s) marked ·{' '}
                {pngMeta.complexRootsCount} complex root(s) separated
              </p>
            )}
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('matplotlib')}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                viewMode === 'matplotlib'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Matplotlib Image
            </button>
            <button
              type="button"
              onClick={() => setViewMode('interactive')}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                viewMode === 'interactive'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Interactive Plot
            </button>
          </div>
        </div>

        {loading && !pngUrl && !graphData ? (
          <div className="flex h-[360px] items-center justify-center text-sm text-slate-500 sm:h-[420px]">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
            Generating graph from FastAPI backend…
          </div>
        ) : viewMode === 'matplotlib' ? (
          pngUrl ? (
            <div className="relative flex justify-center overflow-hidden rounded-lg border border-slate-200 bg-white p-2 dark:border-slate-700">
              {loading && (
                <div className="absolute inset-0 flex items-center justify-center bg-white/70 backdrop-blur-[1px]">
                  <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                </div>
              )}
              <img
                src={pngUrl}
                alt={`Matplotlib graph of ${activeAnalysis.standard_form}`}
                className="max-h-[480px] w-auto max-w-full rounded object-contain"
              />
            </div>
          ) : (
            <p className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
              Graph image could not be generated. Click Retry above once the backend is running.
            </p>
          )
        ) : (
          realPlotConfig && (
            <PlotlyChart
              data={realPlotConfig.data}
              layout={realPlotConfig.layout}
              className="h-[360px] w-full sm:h-[420px]"
            />
          )
        )}
      </section>

      {/* Real vs Complex Root Panels */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="sci-card p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Real Roots (x-Axis Intersections)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Points where P(x) = 0 on the real number line.
          </p>
          {graphData?.real_roots?.length > 0 ? (
            <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {graphData.real_roots.map((r, i) => (
                <li key={i} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-medium text-slate-900 dark:text-white">
                      {r.label}
                    </p>
                    {r.exact_latex && (
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <MathText latex={`x = ${r.exact_latex}`} />
                      </div>
                    )}
                  </div>
                  <VerificationBadge
                    verified={r.verified}
                    verificationType={r.exact_latex ? 'exact_symbolic' : 'numerical'}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
              No real x-axis intersections exist for this polynomial.
            </p>
          )}
        </section>

        <section className="sci-card p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Complex Roots (Displayed Separately)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Non-real complex roots are NOT plotted on the real x-axis.
          </p>
          {graphData?.complex_roots?.length > 0 ? (
            <div className="mt-4 space-y-4">
              {complexPlotConfig && (
                <PlotlyChart
                  data={complexPlotConfig.data}
                  layout={complexPlotConfig.layout}
                  className="h-[280px] w-full sm:h-[300px]"
                />
              )}
              <ul className="divide-y divide-slate-100 border-t border-slate-100 pt-2 dark:divide-slate-800 dark:border-slate-800">
                {graphData.complex_roots.map((r, i) => (
                  <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                    <div>
                      <span className="font-mono font-medium text-slate-900 dark:text-white">
                        {r.label}
                      </span>
                      <span className="ml-2 text-slate-500 dark:text-slate-400">
                        |z| = {r.magnitude.toFixed(4)}
                      </span>
                    </div>
                    {r.exact_latex && <MathText latex={r.exact_latex} />}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
              All roots of this polynomial are real (no non-real complex roots).
            </p>
          )}
        </section>
      </div>
    </div>
  )
}
