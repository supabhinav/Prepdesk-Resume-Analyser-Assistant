import { useState } from 'react'
import { FileText } from 'lucide-react'
import { toast } from 'sonner'
import DocPicker from '../components/DocPicker'
import PageHeader from '../components/ui/PageHeader'
import EmptyState from '../components/ui/EmptyState'
import Spinner, { PageLoader } from '../components/ui/Spinner'
import { useSelection } from '../hooks/useSelection'
import { formatApiError, generateAPI } from '../services/api'

const CATEGORIES = [
  { key: 'hr_questions', label: 'Behavioural' },
  { key: 'technical_questions', label: 'Technical' },
  { key: 'resume_based_questions', label: 'About your resume' },
  { key: 'project_based_questions', label: 'About your projects' },
]

export default function InterviewQuestions() {
  const sel = useSelection()
  const [result, setResult] = useState(null)
  const [tab, setTab] = useState(CATEGORIES[0].key)
  const [generating, setGenerating] = useState(false)

  const generate = async () => {
    setGenerating(true)
    try {
      const { data } = await generateAPI.interviewQuestions({
        resume_id: parseInt(sel.resumeId),
        jd_id: sel.jdId ? parseInt(sel.jdId) : null,
        count_per_category: 5,
      })
      setResult(data)
    } catch (err) {
      toast.error('Could not generate questions', { description: formatApiError(err) })
    } finally {
      setGenerating(false)
    }
  }

  if (sel.loading) return <PageLoader />

  const header = <PageHeader title="Interview questions" description="Practice questions written for your background and the role you're applying for." />

  if (!sel.resumes.length) {
    return (
      <div className="animate-slide-up">
        {header}
        <EmptyState icon={FileText} title="Upload a resume first" description="Questions are based on what's in your resume." actionLabel="Upload resume" actionTo="/resume" />
      </div>
    )
  }

  const questions = result?.[tab] || []

  return (
    <div className="animate-slide-up">
      {header}
      <DocPicker {...sel}>
        <button onClick={generate} disabled={!sel.resumeId || generating} className="btn-primary w-full md:w-auto">
          {generating && <Spinner />} {generating ? 'Writing questions…' : result ? 'Regenerate' : 'Generate questions'}
        </button>
      </DocPicker>

      {result && (
        <div className="mt-8 animate-slide-up">
          <div className="flex gap-6 overflow-x-auto border-b border-stone-200 dark:border-ink-700">
            {CATEGORIES.map((c) => (
              <button
                key={c.key}
                onClick={() => setTab(c.key)}
                className={`-mb-px whitespace-nowrap border-b-2 pb-3 text-sm font-medium transition ${
                  tab === c.key ? 'border-stone-900 text-stone-900 dark:border-white dark:text-white' : 'muted border-transparent hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                {c.label} <span className="text-stone-400">{(result[c.key] || []).length}</span>
              </button>
            ))}
          </div>
          <ol className="divide-y divide-stone-200 dark:divide-ink-700">
            {questions.map((q, i) => (
              <li key={i} className="flex gap-4 py-5">
                <span className="w-6 shrink-0 font-display text-lg text-stone-400">{i + 1}</span>
                <p className="leading-relaxed">{q}</p>
              </li>
            ))}
            {!questions.length && <li className="muted py-5 text-sm">No questions in this category.</li>}
          </ol>
        </div>
      )}
    </div>
  )
}
