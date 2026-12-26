export default function StatCard({ label, value, icon: Icon, tone, sublabel }) {
  return (
    <div className="sci-card flex items-center justify-between gap-3 p-5">
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {label}
        </p>
        <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
          {value}
        </p>
        {sublabel && (
          <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">{sublabel}</p>
        )}
      </div>
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${tone}`}>
        <Icon className="h-5 w-5" />
      </div>
    </div>
  )
}
