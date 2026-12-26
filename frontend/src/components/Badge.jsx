import { CheckCircle2, Info, MinusCircle, Repeat, Shuffle, XCircle } from 'lucide-react'

const CLASSIFICATION_STYLES = {
  reciprocal: {
    classes: 'border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-200',
    icon: Repeat,
  },
  anti_reciprocal: {
    classes: 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-200',
    icon: Shuffle,
  },
  non_reciprocal: {
    classes: 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
    icon: MinusCircle,
  },
  zero_polynomial: {
    classes: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200',
    icon: Info,
  },
  constant_polynomial: {
    classes: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200',
    icon: Info,
  },
  not_applicable_zero_constant: {
    classes: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200',
    icon: Info,
  },
}

export function ClassificationBadge({ classification, label, compact = false }) {
  const cfg = CLASSIFICATION_STYLES[classification] || CLASSIFICATION_STYLES.non_reciprocal
  const Icon = cfg.icon
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium ${
        compact ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-xs'
      } ${cfg.classes}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  )
}

export function VerificationBadge({ verified, verificationType }) {
  if (!verified) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300">
        <XCircle className="h-3 w-3" />
        Unverified
      </span>
    )
  }
  const isExact = verificationType === 'exact_symbolic'
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${
        isExact
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
          : 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300'
      }`}
    >
      <CheckCircle2 className="h-3 w-3" />
      {isExact ? 'Exact' : 'Numerical'}
    </span>
  )
}
