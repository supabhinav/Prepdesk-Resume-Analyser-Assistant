import { Link } from 'react-router-dom'

export default function EmptyState({ icon: Icon, title, description, actionLabel, actionTo, onAction }) {
  return (
    <div className="flex flex-col items-start rounded-xl border border-dashed border-stone-300 px-6 py-10 dark:border-ink-600 sm:flex-row sm:items-center sm:gap-5">
      {Icon && <Icon className="mb-3 h-6 w-6 shrink-0 text-stone-400 sm:mb-0" />}
      <div className="flex-1">
        <h3 className="font-semibold">{title}</h3>
        {description && <p className="muted mt-0.5 text-sm">{description}</p>}
      </div>
      {actionLabel && actionTo && <Link to={actionTo} className="btn-primary mt-4 sm:mt-0">{actionLabel}</Link>}
      {actionLabel && onAction && <button onClick={onAction} className="btn-primary mt-4 sm:mt-0">{actionLabel}</button>}
    </div>
  )
}
