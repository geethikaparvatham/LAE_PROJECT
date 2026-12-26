import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  BookOpen,
  Calculator,
  GitMerge,
  HelpCircle,
  LayoutDashboard,
  LineChart,
  ListOrdered,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Sigma,
  Sun,
  X,
} from 'lucide-react'
import { useSession } from '../context/SessionContext'
import HelpModal from './HelpModal'

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/solver', label: 'Equation Solver', icon: Calculator },
  { to: '/analysis', label: 'Equation Analysis', icon: Sigma },
  { to: '/steps', label: 'Step-by-Step Solution', icon: ListOrdered },
  { to: '/graph', label: 'Graph Visualization', icon: LineChart },
  { to: '/modelling', label: 'Equation Modelling', icon: GitMerge },
  { to: '/learning', label: 'Learning Centre', icon: BookOpen },
]

const PAGE_TITLES = {
  '/dashboard': 'Dashboard',
  '/solver': 'Equation Solver',
  '/analysis': 'Equation Analysis',
  '/steps': 'Step-by-Step Solution',
  '/graph': 'Graph Visualization',
  '/modelling': 'Equation Modelling',
  '/learning': 'Learning Centre',
}

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [desktopCollapsed, setDesktopCollapsed] = useState(() => {
    try {
      return localStorage.getItem('recipsolve_sidebar_collapsed_v1') === 'true'
    } catch {
      return false
    }
  })
  const { pathname } = useLocation()
  const { theme, toggleTheme, setHelpOpen, backendStatus, refreshBackendStatus } = useSession()
  const currentTitle = PAGE_TITLES[pathname] || 'Equatrix'

  useEffect(() => {
    try {
      localStorage.setItem('recipsolve_sidebar_collapsed_v1', String(desktopCollapsed))
    } catch {
      // ignore
    }
  }, [desktopCollapsed])

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && sidebarOpen) {
        setSidebarOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [sidebarOpen])

  const statusLabel =
    backendStatus === 'online'
      ? 'Backend Online'
      : backendStatus === 'offline'
      ? 'Backend Offline'
      : 'Checking…'

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-[1px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white transition-all duration-200 ease-out dark:border-slate-800 dark:bg-slate-900 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } ${
          desktopCollapsed ? 'lg:invisible lg:w-0 lg:overflow-hidden lg:border-r-0' : 'lg:w-64'
        }`}
        aria-label="Sidebar navigation"
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
          <NavLink to="/" className="flex items-center gap-2.5" onClick={() => setSidebarOpen(false)}>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-600 text-white shadow-sm dark:bg-indigo-600">
              <Sigma className="h-5 w-5" />
            </div>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-bold tracking-tight text-slate-900 dark:text-white">Equatrix</p>
              <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">Reciprocal Analysis</p>
            </div>
          </NavLink>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
          <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Workspace
          </p>
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-navy-50 text-navy-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          <button
            type="button"
            onClick={refreshBackendStatus}
            className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:hover:bg-slate-800"
            title="Click to re-check FastAPI backend status"
          >
            <span className="flex min-w-0 items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  backendStatus === 'online'
                    ? 'bg-emerald-500'
                    : backendStatus === 'offline'
                    ? 'bg-amber-500'
                    : 'bg-sky-400'
                }`}
              />
              <span className="truncate">{statusLabel}</span>
            </span>
            <RefreshCw
              className={`h-3.5 w-3.5 shrink-0 text-slate-400 ${
                backendStatus === 'checking' ? 'animate-spin' : ''
              }`}
            />
          </button>
          <p className="mt-2.5 text-center text-xs text-slate-400 dark:text-slate-500">
            SymPy · NumPy · SciPy · Matplotlib
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 sm:px-6 lg:px-8 print:hidden">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setDesktopCollapsed((prev) => !prev)}
              className="hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:inline-flex dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
              aria-label={desktopCollapsed ? 'Open sidebar' : 'Close sidebar'}
              title={desktopCollapsed ? 'Open sidebar' : 'Close sidebar'}
            >
              {desktopCollapsed ? (
                <PanelLeftOpen className="h-5 w-5" />
              ) : (
                <PanelLeftClose className="h-5 w-5" />
              )}
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold text-slate-900 dark:text-white sm:text-lg">
                {currentTitle}
              </h1>
              <p className="hidden truncate text-xs text-slate-500 dark:text-slate-400 sm:block">
                Reciprocal Equation Solver and Mathematical Analysis System
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="btn-ghost"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="btn-ghost"
              aria-label="Open help guide"
            >
              <HelpCircle className="h-4 w-4" />
              <span className="hidden sm:inline">Help</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>

      <HelpModal />
    </div>
  )
}
