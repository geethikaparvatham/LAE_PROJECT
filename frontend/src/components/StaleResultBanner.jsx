import { History } from 'lucide-react'
import Alert from './Alert'

/**
 * Shown whenever a new backend request failed and the UI is preserving the
 * last successful calculation result so the user never mistakes it for fresh output.
 */
export default function StaleResultBanner({ equationLabel }) {
  return (
    <Alert variant="warning" title="Showing Previous Calculation">
      <span className="inline-flex flex-wrap items-center gap-1.5">
        <History className="h-3.5 w-3.5 shrink-0" />
        <span>
          Your latest request failed, so the result below is preserved from your previous successful calculation
          {equationLabel ? (
            <>
              {' '}
              (<code className="font-mono text-xs">{equationLabel}</code>)
            </>
          ) : null}
          .
        </span>
      </span>
    </Alert>
  )
}
