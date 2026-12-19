import { useState } from 'react'
import { prettySkills } from '../lib/skills'
import { Briefcase, CheckCircle2, FileText, GitCompareArrows, Lightbulb, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import DocPicker from '../components/DocPicker'
import ScoreGauge from '../components/ScoreGauge'
import PageHeader from '../components/ui/PageHeader'
import EmptyState from '../components/ui/EmptyState'
import Spinner, { PageLoader } from '../components/ui/Spinner'
import { useSelection } from '../hooks/useSelection'
import { analyzeAPI, formatApiError } from '../services/api'

export default function MatchReport() {
  const sel = useSelection()
  const [result, setResult] = useState(null)
  const [analyzing, setAnalyzing] = useState(false)

  const runMatch = async () => {
    setAnalyzing(true)
    try {
      const { data } = await analyzeAPI.match({ resume_id: parseInt(sel.resumeId), jd_id: parseInt(sel.jdId) })
      setResult(data)
    } catch (err) {
      toast.error('Match failed', { description: formatApiError(err) })
    } finally {
      setAnalyzing(false)
    }
  }

  if (sel.loading) return <PageLoader />

  const header = <PageHeader icon={GitCompareArrows} title="Match report" description="Compare your resume against a specific job description." />

  if (!sel.resumes.length || !sel.jds.length) {
    const needResume = !sel.resumes.length
    return (
      <div className="animate-slide-up">
        {header}
        <EmptyState
          icon={needResume ? FileText : Briefcase}
          title={needResume ? 'Upload a resume first' : 'Add a job description first'}
          description="A match report needs both a resume and a job description."
          actionLabel={needResume ? 'Upload resume' : 'Add job description'}
          actionTo={needResume ? '/resume' : '/jd'}
        />
      </div>
    )
  }

  return (
    <div className="animate-slide-up">
      {header}
      <DocPicker {...sel} jdOptional={false}>
        <button onClick={runMatch} disabled={!sel.resumeId || !sel.jdId || analyzing} className="btn-primary w-full md:w-auto">
          {analyzing && <Spinner />} {analyzing ? 'Comparing…' : 'Compare'}
        </button>
      </DocPicker>

      {analyzing && !result && <div className="mt-8"><PageLoader /></div>}

      {result && (
        <div className="mt-8 space-y-6 animate-slide-up">
          <div className="card grid items-center gap-8 md:grid-cols-[220px_1fr]">
            <ScoreGauge score={result.match_percentage} label="Match score" size={170} />
            <div>
              <h3 className="font-semibold">Summary</h3>
              <p className="muted mt-2 leading-relaxed">{result.summary}</p>
            </div>
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card">
              <h3 className="flex items-center gap-2 font-semibold"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Matching skills <span className="muted font-normal">({result.matching_skills.length})</span></h3>
              <div className="mt-4 flex flex-wrap gap-1.5">{prettySkills(result.matching_skills).map((s) => <span key={s} className="chip-green">{s}</span>)}</div>
            </div>
            <div className="card">
              <h3 className="flex items-center gap-2 font-semibold"><XCircle className="h-4 w-4 text-red-500" /> Missing <span className="muted font-normal">({result.missing_technologies.length})</span></h3>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {result.missing_technologies.length ? prettySkills(result.missing_technologies).map((s) => <span key={s} className="chip-red">{s}</span>) : <p className="muted text-sm">Nothing missing.</p>}
              </div>
            </div>
          </div>
          <div className="card">
            <h3 className="flex items-center gap-2 font-semibold"><Lightbulb className="h-4 w-4 text-brand-500" /> How to close the gap</h3>
            <ol className="mt-4 space-y-3 text-sm">
              {result.recommended_improvements.map((r, i) => (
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
