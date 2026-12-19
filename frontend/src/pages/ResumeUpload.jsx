import { useEffect, useState } from 'react'
import { prettySkills } from '../lib/skills'
import { Link } from 'react-router-dom'
import { ArrowRight, FileText, GraduationCap, User } from 'lucide-react'
import { toast } from 'sonner'
import FileDropzone from '../components/FileDropzone'
import PageHeader from '../components/ui/PageHeader'
import EmptyState from '../components/ui/EmptyState'
import { formatApiError, resumeAPI } from '../services/api'

export default function ResumeUpload() {
  const [resumes, setResumes] = useState([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)

  const loadResumes = () => resumeAPI.list().then((res) => setResumes(res.data)).finally(() => setLoading(false))
  useEffect(() => { loadResumes() }, [])

  const handleUpload = async (file) => {
    setUploading(true)
    try {
      const { data } = await resumeAPI.upload(file)
      toast.success('Resume analyzed', { description: data.filename })
      loadResumes()
    } catch (err) {
      toast.error('Upload failed', { description: formatApiError(err) })
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="animate-slide-up">
      <PageHeader
        icon={FileText}
        title="Resumes"
        description="Upload a PDF resume. We extract your skills, experience and education automatically."
      />

      <FileDropzone onFile={handleUpload} busy={uploading} label="Drop your resume PDF here" />

      <div className="mt-10">
        <h2 className="mb-4 font-semibold">Your resumes {resumes.length > 0 && <span className="muted font-normal">({resumes.length})</span>}</h2>
        {loading ? (
          <div className="space-y-3"><div className="skeleton h-28" /><div className="skeleton h-28" /></div>
        ) : resumes.length === 0 ? (
          <EmptyState icon={FileText} title="No resumes yet" description="Upload your first resume above to get started." />
        ) : (
          <div className="space-y-3">
            {resumes.map((r) => {
              const p = r.parsed_data || {}
              return (
                <div key={r.id} className="card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-semibold">{r.filename}</p>
                        <p className="muted text-xs">Uploaded {new Date(r.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}</p>
                      </div>
                    </div>
                    <Link to="/ats" className="btn-secondary py-2 text-xs">Run ATS check <ArrowRight className="h-3.5 w-3.5" /></Link>
                  </div>
                  <div className="mt-4 grid gap-4 border-t border-stone-100 pt-4 text-sm dark:border-ink-800 md:grid-cols-[200px_1fr]">
                    <div className="space-y-2">
                      <p className="flex items-center gap-2"><User className="h-4 w-4 text-stone-400" /> {p.name || 'Name not detected'}</p>
                      {p.education && <p className="flex items-start gap-2"><GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" /> <span className="line-clamp-2">{Array.isArray(p.education) ? p.education.join(', ') : String(p.education)}</span></p>}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {prettySkills(p.skills).slice(0, 16).map((s) => <span key={s} className="chip-brand">{s}</span>)}
                      {prettySkills(p.skills).length > 16 && <span className="chip-brand">+{p.skills.length - 16} more</span>}
                      {!prettySkills(p.skills).length && <span className="muted">No skills detected</span>}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
