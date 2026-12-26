import { useEffect, useRef } from 'react'
import Plotly from 'plotly.js-basic-dist-min'

/**
 * Lightweight React wrapper around plotly.js-basic-dist-min with automatic resize handling.
 */
export default function PlotlyChart({ data, layout, config, className = 'w-full h-[420px]' }) {
  const containerRef = useRef(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const mergedConfig = {
      responsive: true,
      displaylogo: false,
      scrollZoom: true,
      modeBarButtonsToRemove: ['lasso2d', 'select2d'],
      ...config,
    }

    Plotly.react(el, data, layout, mergedConfig)

    const resizeObserver = new ResizeObserver(() => {
      if (containerRef.current) {
        Plotly.Plots.resize(containerRef.current)
      }
    })
    resizeObserver.observe(el)

    return () => {
      resizeObserver.disconnect()
    }
  }, [data, layout, config])

  useEffect(() => {
    const el = containerRef.current
    return () => {
      if (el) {
        Plotly.purge(el)
      }
    }
  }, [])

  return <div ref={containerRef} className={className} />
}
