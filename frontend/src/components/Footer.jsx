import { Github } from 'lucide-react'
import Logo from './Logo'
import { SITE } from '../config/site'

export default function Footer() {
  return (
    <footer className="border-t border-stone-200 dark:border-ink-700/70">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-5 py-10 md:flex-row">
        <div className="flex flex-col items-center gap-2 md:items-start">
          <Logo />
          <p className="muted text-sm">{SITE.tagline}</p>
        </div>
        <div className="flex items-center gap-6 text-sm">
          <a href="/#features" className="muted hover:text-stone-900 dark:hover:text-white">Features</a>
          <a href="/#faq" className="muted hover:text-stone-900 dark:hover:text-white">FAQ</a>
          <a href={SITE.github} target="_blank" rel="noreferrer" className="muted inline-flex items-center gap-1.5 hover:text-stone-900 dark:hover:text-white">
            <Github className="h-4 w-4" /> GitHub
          </a>
        </div>
      </div>
      <div className="border-t border-stone-200/70 py-5 text-center text-xs text-stone-400 dark:border-ink-800">
        © {new Date().getFullYear()} {SITE.name}. Built by {SITE.author}.
      </div>
    </footer>
  )
}
