import { VerificationBadge } from './Badge'
import MathText from './MathText'

/**
 * Reusable accessible table displaying calculated roots, multiplicities,
 * residuals, verification badges, and optional reciprocal pairings.
 */
export default function RootsTable({ roots, showPairColumn = false, showResidual = true }) {
  if (!roots || roots.length === 0) return null

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
          <tr>
            <th className="px-3.5 py-2.5">Root</th>
            <th className="px-3.5 py-2.5">Exact Value</th>
            <th className="px-3.5 py-2.5">Decimal Approx.</th>
            <th className="px-3.5 py-2.5">Type</th>
            <th className="px-3.5 py-2.5">Mult.</th>
            {showResidual && <th className="px-3.5 py-2.5">Residual |P(r)|</th>}
            <th className="px-3.5 py-2.5">Status</th>
            {showPairColumn && <th className="px-3.5 py-2.5">Reciprocal Pair</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {roots.map((r) => (
            <tr key={r.index} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
              <td className="px-3.5 py-2.5 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                r<sub>{r.index}</sub>
              </td>
              <td className="px-3.5 py-2.5 text-slate-900 dark:text-slate-100">
                {r.exact_latex ? (
                  <MathText latex={r.exact_latex} />
                ) : (
                  <span className="text-xs text-slate-400">Numerical</span>
                )}
              </td>
              <td className="px-3.5 py-2.5 font-mono text-xs text-slate-800 dark:text-slate-200">
                {r.numeric_display}
              </td>
              <td className="px-3.5 py-2.5">
                <span
                  className={`rounded px-2 py-0.5 text-xs font-medium ${
                    r.is_real
                      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                      : 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300'
                  }`}
                >
                  {r.is_real ? 'Real' : 'Complex'}
                </span>
              </td>
              <td className="px-3.5 py-2.5 tabular-nums text-xs text-slate-600 dark:text-slate-400">
                {r.multiplicity}
              </td>
              {showResidual && (
                <td className="px-3.5 py-2.5 font-mono text-xs text-slate-600 dark:text-slate-400">
                  {r.residual_display}
                </td>
              )}
              <td className="px-3.5 py-2.5">
                <VerificationBadge verified={r.verified} verificationType={r.verification_type} />
              </td>
              {showPairColumn && (
                <td className="px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-400">
                  {r.reciprocal_relation_note || '—'}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
