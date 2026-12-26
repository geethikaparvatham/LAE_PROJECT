import { useMemo } from 'react'
import katex from 'katex'

/**
 * Renders LaTeX expressions safely via KaTeX with a plain-text fallback on malformed input.
 */
export default function MathText({ latex, block = false, className = '' }) {
  const html = useMemo(() => {
    if (!latex) return ''
    try {
      return katex.renderToString(String(latex), {
        displayMode: block,
        throwOnError: false,
        strict: 'ignore',
        trust: false,
      })
    } catch {
      return null
    }
  }, [latex, block])

  if (!latex) return null
  if (html === null) {
    return <code className={`font-mono text-sm ${className}`}>{latex}</code>
  }

  return (
    <span
      className={block ? `block overflow-x-auto ${className}` : className}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
