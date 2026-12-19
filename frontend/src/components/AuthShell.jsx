import Logo from './Logo'
import ThemeToggle from './ThemeToggle'

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col px-6 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Logo />
          <ThemeToggle />
        </div>
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm animate-slide-up">
            <h1 className="font-display text-3xl font-medium">{title}</h1>
            {subtitle && <p className="muted mt-2">{subtitle}</p>}
            <div className="mt-8">{children}</div>
            {footer && <p className="muted mt-6 text-sm">{footer}</p>}
          </div>
        </div>
      </div>
      <div className="hidden border-l border-stone-200 bg-stone-100 dark:border-ink-700 dark:bg-ink-900 lg:flex lg:flex-col lg:justify-between lg:p-14">
        <div className="overflow-hidden rounded-xl border border-stone-200 shadow-frame dark:border-ink-700">
          <img src="/screenshots/ats.jpg" alt="ATS analysis results in the app" className="w-full" />
        </div>
        <figure className="mt-10 max-w-md">
          <blockquote className="font-display text-2xl leading-snug">
            &ldquo;Most resumes are rejected by software before a person ever reads them. This shows you what that software sees.&rdquo;
          </blockquote>
          <figcaption className="muted mt-4 text-sm">Why we built it</figcaption>
        </figure>
      </div>
    </div>
  )
}
