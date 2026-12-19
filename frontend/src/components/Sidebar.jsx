import { NavLink } from 'react-router-dom'
import {
  Briefcase,
  Files,
  FileText,
  GitCompareArrows,
  LayoutDashboard,
  LogOut,
  MessagesSquare,
  Mic,
  Target,
  X,
} from 'lucide-react'
import Logo from './Logo'
import ThemeToggle from './ThemeToggle'
import { useAuth } from '../context/AuthContext'
import { SITE } from '../config/site'

const SECTIONS = [
  {
    title: null,
    links: [{ to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    title: 'Your documents',
    links: [
      { to: '/resume', label: 'Resumes', icon: FileText },
      { to: '/jd', label: 'Job descriptions', icon: Briefcase },
      { to: '/documents', label: 'Other documents', icon: Files },
    ],
  },
  {
    title: 'Analyze',
    links: [
      { to: '/ats', label: 'ATS analysis', icon: Target },
      { to: '/match', label: 'Match report', icon: GitCompareArrows },
    ],
  },
  {
    title: 'Prepare',
    links: [
      { to: '/chat', label: 'Assistant', icon: MessagesSquare },
      { to: '/interview', label: 'Interview questions', icon: Mic },
    ],
  },
]

function initials(name = '') {
  return name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '?'
}

export default function Sidebar({ open, onClose }) {
  const { logout, user } = useAuth()

  return (
    <>
      {open && <div className="fixed inset-0 z-40 bg-stone-900/40 backdrop-blur-sm lg:hidden" onClick={onClose} />}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-stone-200 bg-paper transition-transform dark:border-ink-700 dark:bg-ink-950 lg:sticky lg:top-0 lg:h-screen lg:transtone-x-0 ${
          open ? 'transtone-x-0' : '-transtone-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <Logo to="/dashboard" />
          <button className="btn-ghost h-8 w-8 p-0 lg:hidden" onClick={onClose} aria-label="Close menu">
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
          {SECTIONS.map((section, i) => (
            <div key={i}>
              {section.title && (
                <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-stone-400 dark:text-stone-500">{section.title}</p>
              )}
              <div className="space-y-0.5">
                {section.links.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                        isActive
                          ? 'bg-stone-200/70 text-stone-900 dark:bg-ink-800 dark:text-white'
                          : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-ink-800 dark:hover:text-stone-100'
                      }`
                    }
                  >
                    <link.icon className="h-4 w-4" />
                    {link.label}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-stone-200 p-3 dark:border-ink-700/70">
          <div className="flex items-center gap-3 rounded-xl p-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-stone-200 text-xs font-semibold text-stone-700 dark:bg-ink-700 dark:text-stone-200">
              {initials(user?.full_name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{user?.full_name}</p>
              <p className="truncate text-xs text-stone-500">{user?.email}</p>
            </div>
            <ThemeToggle />
          </div>
          <button onClick={logout} className="btn-ghost mt-1 w-full justify-start text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-500/10">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
          <p className="mt-2 px-3 text-[11px] text-stone-400 dark:text-stone-500">
            Built by <a href={`https://github.com/supabhinav`} target="_blank" rel="noreferrer" className="hover:text-stone-600 dark:hover:text-stone-300">{SITE.author}</a>
          </p>
        </div>
      </aside>
    </>
  )
}
