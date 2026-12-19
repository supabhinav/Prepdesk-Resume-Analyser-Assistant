export function scoreTone(score) {
  if (score >= 80) return { stroke: '#17795c', text: 'text-brand-700 dark:text-brand-300', label: 'Strong' }
  if (score >= 60) return { stroke: '#b7791f', text: 'text-amber-700 dark:text-amber-400', label: 'Fair' }
  return { stroke: '#b91c1c', text: 'text-red-700 dark:text-red-400', label: 'Needs work' }
}

export default function ScoreGauge({ score = 0, label, size = 140 }) {
  const stroke = 8
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(100, score))
  const offset = circumference - (clamped / 100) * circumference
  const tone = scoreTone(clamped)

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className="stroke-stone-100 dark:stroke-ink-800" />
          <circle
            cx={size / 2} cy={size / 2} r={radius} fill="none"
            stroke={tone.stroke} strokeWidth={stroke} strokeLinecap="round"
            strokeDasharray={circumference} strokeDashoffset={offset}
            style={{ transition: 'stroke-dashoffset 0.9s ease' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-4xl font-medium">{Math.round(clamped)}</span>
          <span className={`text-xs font-semibold ${tone.text}`}>{tone.label}</span>
        </div>
      </div>
      {label && <p className="muted mt-3 text-sm font-medium">{label}</p>}
    </div>
  )
}

export function MetricBar({ label, value }) {
  const v = Math.round(value ?? 0)
  const tone = scoreTone(v)
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className={`font-semibold ${tone.text}`}>{v}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-stone-100 dark:bg-ink-800">
        <div className="h-1.5 rounded-full transition-all duration-700" style={{ width: `${v}%`, background: tone.stroke }} />
      </div>
    </div>
  )
}
