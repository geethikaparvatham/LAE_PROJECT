import { ArrowRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

export default function Home() {
  const navigate = useNavigate()

  return (
    <div
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-navy-950 bg-cover bg-center px-6 pb-24 pt-12 sm:pb-32"
      style={{ backgroundImage: "url('/home-bg.jpg?v=2')" }}
    >
      {/* Layered atmospheric scrim & soft radial glow behind the title */}
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/50 via-slate-950/20 to-slate-950/55"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute left-1/2 top-[38%] h-[340px] w-[680px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-500/20 blur-[110px]"
        aria-hidden="true"
      />

      {/* Subtle top-bottom hairline accents */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sky-300/30 to-transparent"
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto max-w-4xl text-center">
        <div className="animate-hero-fade inline-flex items-center rounded-full border border-sky-300/30 bg-slate-950/40 px-4 py-1.5 backdrop-blur-md">
          <span className="text-xs font-semibold uppercase tracking-[0.28em] text-sky-200">
            Equatrix
          </span>
        </div>

        <h1 className="animate-hero-fade-delay-1 mt-6 bg-gradient-to-b from-white via-white to-sky-100 bg-clip-text text-2xl font-bold leading-[1.2] tracking-tight text-transparent drop-shadow-[0_6px_24px_rgba(2,6,23,0.65)] sm:text-4xl lg:text-[2.6rem]">
          Reciprocal Equation Solver
          <span className="mt-1 block">and Mathematical Analysis System</span>
        </h1>

        <div className="animate-hero-fade-delay-2 mt-10">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="inline-flex items-center justify-center gap-2.5 rounded-xl border border-sky-300/40 bg-sky-400/15 px-8 py-3.5 text-base font-semibold text-sky-50 backdrop-blur-md transition-colors hover:bg-sky-400/25 focus:outline-none focus:ring-2 focus:ring-sky-300/50"
          >
            <span>Open Dashboard</span>
            <ArrowRight className="h-5 w-5 text-sky-200" />
          </button>
        </div>
      </div>
    </div>
  )
}
