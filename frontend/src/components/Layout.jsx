import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Menu } from 'lucide-react'
import Sidebar from './Sidebar'
import Logo from './Logo'

export default function Layout() {
  const [open, setOpen] = useState(false)

  return (
    <div className="flex min-h-screen">
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-stone-200 bg-paper/90 px-4 backdrop-blur dark:border-ink-700 dark:bg-ink-950/90 lg:hidden">
          <button className="btn-ghost h-9 w-9 p-0" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <Logo to="/dashboard" />
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 animate-fade-in sm:px-8 lg:py-10">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
