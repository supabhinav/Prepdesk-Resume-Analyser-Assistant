import { useState } from 'react'
import { prettySkills } from '../lib/skills'
import { AlertTriangle, CheckCircle2, FileText, Lightbulb, Target, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import DocPicker from '../components/DocPicker'
import ScoreGauge, { MetricBar } from '../components/ScoreGauge'
import PageHeader from '../components/ui/PageHeader'
import EmptyState from '../components/ui/EmptyState'
import Spinner, { PageLoader } from '../components/ui/Spinner'
import { useSelection } from '../hooks/useSelection'
import { analyzeAPI, formatApiError } from '../services/api'

export default function ATSAnalysis() {
  const sel = useSelection()
  const [result, setResult] = useState(null)
  const [analyzing, setAnalyzing] = useState(false)

  const runAnalysis = async () => {
    setAnalyzing(true)
    try {
      const { data } = await analyzeAPI.atsScore({
        resume_id: parseInt(sel.resumeId),
        jd_id: sel.jdId ? parseInt(sel.jdId) : null,
      })
      setResult(data)
    } catch (err) {
      toast.error('Analysis failed', { description: formatApiError(err) })
    } finally {
      setAnalyzing(false)
    }
  }

  if (sel.loading) return <PageLoader />

  const header = <PageHeader icon={Target} title="ATS analysis" description="See how applicant tracking systems are likely to read your resume." />

  if (!sel.resumes.length) {
    return (
      <div className="animate-slide-up">
        {header}
        <EmptyState icon={FileText} title="Upload a resume first" description="You need at least one resume to run an ATS analysis." actionLabel="Upload resume" actionTo="/resume" />
      </div>
    )
  }

  const metrics = result ? [
    ['Skills', result.skills_match],
    ['Keywords', result.keywords_match],
    ['Experience', result.experience_match],
    ['Education', result.education_match],
    ['Formatting', result.formatting_score],
    ['Project relevance', result.project_relevance],
  ] : []

  return (
    <div className="animate-slide-up">
      {header}
      <DocPicker {...sel}>
        <button onClick={runAnalysis} disabled={!sel.resumeId || analyzing} className="btn-primary w-full md:w-auto">
          {analyzing && <Spinner />} {analyzing ? 'Analyzing…' : 'Run analysis'}
        </button>
      </DocPicker>

      {analyzing && !result && <div className="mt-8"><PageLoader /></div>}

      {result && (
        <div className="mt-8 space-y-6 animate-slide-up">
          <div className="card grid items-center gap-8 md:grid-cols-[220px_1fr]">
            <ScoreGauge score={result.ats_score} label="Overall ATS score" size={170} />
            <div className="grid gap-5 sm:grid-cols-2">
              {metrics.map(([label, v]) => <MetricBar key={label} label={label} value={v} />)}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="card">
              <h3 className="flex items-center gap-2 font-semibold"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Strengths</h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                {result.strengths.map((s, i) => <li key={i} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />{s}</li>)}
              </ul>
            </div>
            <div className="card">
              <h3 className="flex items-center gap-2 font-semibold"><XCircle className="h-4 w-4 text-red-500" /> Weaknesses</h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                {result.weaknesses.map((s, i) => <li key={i} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" />{s}</li>)}
              </ul>
            </div>
            <div className="card">
              <h3 className="flex items-center gap-2 font-semibold"><AlertTriangle className="h-4 w-4 text-amber-500" /> Missing skills</h3>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {result.missing_skills.length ? prettySkills(result.missing_skills).map((s) => <span key={s} className="chip-amber">{s}</span>) : <p className="muted text-sm">None. Nice work!</p>}
              </div>
            </div>
          </div>

          <div className="card">
            <h3 className="flex items-center gap-2 font-semibold"><Lightbulb className="h-4 w-4 text-brand-500" /> Recommendations</h3>
            <ol className="mt-4 space-y-3 text-sm">
              {result.recommendations.map((r, i) => (
                <li key={i} className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-stone-100 text-xs font-semibold text-stone-700 dark:bg-ink-800 dark:text-stone-300">{i + 1}</span>
                  <span className="pt-0.5">{r}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  )
}
