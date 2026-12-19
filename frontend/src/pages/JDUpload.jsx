import { useEffect, useState } from 'react'
import { Briefcase, ClipboardPaste, FileUp } from 'lucide-react'
import { toast } from 'sonner'
import FileDropzone from '../components/FileDropzone'
import PageHeader from '../components/ui/PageHeader'
import EmptyState from '../components/ui/EmptyState'
import Spinner from '../components/ui/Spinner'
import { formatApiError, jdAPI } from '../services/api'

export default function JDUpload() {
  const [mode, setMode] = useState('paste')
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [jds, setJds] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const loadJds = () => jdAPI.list().then((res) => setJds(res.data)).finally(() => setLoading(false))
  useEffect(() => { loadJds() }, [])

  const submitText = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await jdAPI.uploadText({ title: title || 'Job description', text })
      toast.success('Job description saved')
      setText('')
      setTitle('')
      loadJds()
    } catch (err) {
      toast.error('Could not save', { description: formatApiError(err) })
    } finally {
      setSaving(false)
    }
  }

  const submitPdf = async (file) => {
    setSaving(true)
    const form = new FormData()
    form.append('title', title || file.name.replace(/\.pdf$/i, ''))
    form.append('file', file)
    try {
      await jdAPI.upload(form)
      toast.success('Job description uploaded')
      setTitle('')
      loadJds()
    } catch (err) {
      toast.error('Upload failed', { description: formatApiError(err) })
    } finally {
      setSaving(false)
    }
  }

  const tab = (key, Icon, label) => (
    <button
      type="button"
      onClick={() => setMode(key)}
      className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
        mode === key ? 'bg-white shadow-sm dark:bg-ink-700' : 'muted hover:text-stone-900 dark:hover:text-white'
      }`}
    >
      <Icon className="h-4 w-4" /> {label}
    </button>
  )

  return (
    <div className="animate-slide-up">
      <PageHeader icon={Briefcase} title="Job descriptions" description="Add the roles you're applying for, then compare your resume against them." />

      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="card">
          <div className="mb-5 flex gap-1 rounded-xl bg-stone-100 p-1 dark:bg-ink-850">
            {tab('paste', ClipboardPaste, 'Paste text')}
            {tab('pdf', FileUp, 'Upload PDF')}
          </div>
          <div className="mb-4">
            <label htmlFor="jd-title" className="label">Job title</label>
            <input id="jd-title" className="input-field" placeholder="e.g. Senior Frontend Engineer at Acme" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          {mode === 'paste' ? (
            <form onSubmit={submitText}>
              <label htmlFor="jd-text" className="label">Job description</label>
              <textarea id="jd-text" className="input-field min-h-[240px] resize-y" placeholder="Paste the full job posting here…" value={text} onChange={(e) => setText(e.target.value)} />
              <div className="mt-4 flex items-center justify-between">
                <span className="muted text-xs">{text.length.toLocaleString()} characters</span>
                <button type="submit" disabled={saving || text.trim().length < 10} className="btn-primary">
                  {saving && <Spinner />} Save job description
                </button>
              </div>
            </form>
          ) : (
            <FileDropzone onFile={submitPdf} busy={saving} label="Drop the job description PDF here" />
          )}
        </div>

        <div>
          <h2 className="mb-4 font-semibold">Saved roles {jds.length > 0 && <span className="muted font-normal">({jds.length})</span>}</h2>
          {loading ? (
            <div className="space-y-2"><div className="skeleton h-16" /><div className="skeleton h-16" /></div>
          ) : jds.length === 0 ? (
            <EmptyState icon={Briefcase} title="No roles yet" description="Saved job descriptions will show up here." />
          ) : (
            <div className="space-y-2">
              {jds.map((j) => (
                <div key={j.id} className="card flex items-center gap-3 p-4">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-stone-600 dark:bg-ink-800 dark:text-stone-300">
                    <Briefcase className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{j.title}</p>
                    <p className="muted text-xs">{j.source_type === 'pdf' ? 'PDF' : 'Pasted text'} · {new Date(j.created_at).toLocaleDateString()}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
