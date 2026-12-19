import { useEffect, useState } from 'react'
import { prettySkills } from '../lib/skills'
import { Link } from 'react-router-dom'
import { CategoryScale, Chart as ChartJS, Filler, LinearScale, LineElement, PointElement, Tooltip } from 'chart.js'
import { Line } from 'react-chartjs-2'
import { ArrowRight, FileText } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import EmptyState from '../components/ui/EmptyState'
import { PageLoader } from '../components/ui/Spinner'
import ScoreGauge from '../components/ScoreGauge'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { dashboardAPI, formatApiError } from '../services/api'

ChartJS.register(CategoryScale, LinearScale, LineElement, PointElement, Tooltip, Filler)

function Stat({ label, value, to }) {
  return (
    <Link to={to} className="group block px-5 py-4 transition hover:bg-stone-50 dark:hover:bg-ink-850">
      <p className="muted text-sm">{label}</p>
      <p className="mt-1 flex items-baseline justify-between text-2xl font-semibold tracking-tight">
        {value}
        <ArrowRight className="h-4 w-4 text-stone-300 transition group-hover:translate-x-0.5 group-hover:text-stone-500" />
      </p>
    </Link>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const { dark } = useTheme()
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    dashboardAPI.stats().then((res) => setStats(res.data)).catch((e) => setError(formatApiError(e))).finally(() => setLoading(false))
  }, [])

  if (loading) return <PageLoader />
  if (error) return <EmptyState title="Couldn't load your dashboard" description={error} />

  const firstName = user?.full_name?.split(' ')[0]
  const grid = dark ? '#30302c' : '#e7e5e4'
  const tick = dark ? '#a8a29e' : '#78716c'

  // Oldest first, so the line reads left-to-right as progress.
  const history = [...stats.ats_history].sort((a, b) => new Date(a.date) - new Date(b.date))
  const sameDay = new Set(history.map((h) => new Date(h.date).toDateString())).size < history.length
  const lineData = {
    labels: history.map((h) =>
      new Date(h.date).toLocaleString(undefined, sameDay ? { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' } : { month: 'short', day: 'numeric' }),
    ),
    datasets: [{
      data: history.map((h) => Math.round(h.score)),
      borderColor: '#17795c',
      backgroundColor: dark ? 'rgba(37,150,115,0.12)' : 'rgba(23,121,92,0.08)',
      pointBackgroundColor: '#17795c',
      pointRadius: 3,
      borderWidth: 2,
      tension: 0.3,
      fill: true,
    }],
  }

  if (!stats.total_resumes) {
    return (
      <div className="animate-slide-up">
        <PageHeader title={`Welcome${firstName ? `, ${firstName}` : ''}`} description="Start by uploading the resume you're sending out." />
        <EmptyState icon={FileText} title="No resume yet" description="Upload a PDF and we'll score it in a few seconds." actionLabel="Upload resume" actionTo="/resume" />
      </div>
    )
  }

  return (
    <div className="animate-slide-up">
      <PageHeader
        title={`Welcome back${firstName ? `, ${firstName}` : ''}`}
        description="Here's where your resume stands."
        actions={<Link to="/ats" className="btn-primary">Run a new check</Link>}
      />

      <div className="card grid divide-y divide-stone-200 p-0 dark:divide-ink-700 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <Stat label="Resumes" value={stats.total_resumes} to="/resume" />
        <Stat label="Job descriptions" value={stats.total_jds} to="/jd" />
        <Stat label="Analyses run" value={stats.total_analyses} to="/ats" />
        <Stat label="Latest match" value={stats.latest_match_score != null ? `${Math.round(stats.latest_match_score)}%` : '—'} to="/match" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_280px]">
        <div className="card">
          <h2 className="font-semibold">ATS score over time</h2>
          <div className="mt-4 h-56">
            {history.length ? (
              <Line
                data={lineData}
                options={{
                  maintainAspectRatio: false,
                  plugins: { legend: { display: false } },
                  scales: {
                    y: { min: 0, max: 100, grid: { color: grid }, ticks: { color: tick, stepSize: 25 }, border: { display: false } },
                    x: { grid: { display: false }, ticks: { color: tick }, border: { display: false } },
                  },
                }}
              />
            ) : (
              <p className="muted text-sm">Run an ATS check to start tracking your score.</p>
            )}
          </div>
        </div>
        <div className="card flex flex-col items-center justify-center">
          {stats.latest_ats_score != null ? (
            <ScoreGauge score={stats.latest_ats_score} label="Latest ATS score" size={150} />
          ) : (
            <p className="muted text-center text-sm">No ATS score yet.<br /><Link to="/ats" className="link">Run your first check</Link></p>
          )}
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 className="font-semibold">Skills on your resume</h2>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {stats.top_skills.length ? prettySkills(stats.top_skills).map((s) => <span key={s} className="chip-green">{s}</span>) : <p className="muted text-sm">No skills detected yet.</p>}
          </div>
        </div>
        <div className="card">
          <h2 className="font-semibold">Worth adding</h2>
          {stats.missing_skills.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">{prettySkills(stats.missing_skills).map((s) => <span key={s} className="chip-red">{s}</span>)}</div>
          )}
          {stats.recent_suggestions.length > 0 ? (
            <ul className="mt-4 space-y-2 text-sm text-stone-600 dark:text-stone-300">
              {stats.recent_suggestions.map((s, i) => <li key={i} className="flex gap-2"><span className="text-stone-400">–</span>{s}</li>)}
            </ul>
          ) : !stats.missing_skills.length && <p className="muted mt-4 text-sm">Compare against a job description to see gaps.</p>}
        </div>
      </div>
    </div>
  )
}
