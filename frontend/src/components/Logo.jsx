import { Link } from 'react-router-dom'
import { SITE } from '../config/site'

export function LogoMark({ className = 'h-7 w-7' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="7" className="fill-stone-900 dark:fill-stone-100" />
      <path d="M11 9h7.5l3.5 3.5V23H11z" fill="none" strokeWidth="1.8" strokeLinejoin="round" className="stroke-white dark:stroke-stone-900" />
      <path d="M14 17l2 2 3.5-4" fill="none" stroke="#259673" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export default function Logo({ to = '/', compact = false }) {
  return (
    <Link to={to} className="flex items-center gap-2.5 text-stone-900 dark:text-white">
      <LogoMark />
      {!compact && <span className="text-[15px] font-semibold tracking-tight">{SITE.name}</span>}
    </Link>
  )
}
