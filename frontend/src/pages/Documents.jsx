import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Files, MessagesSquare, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import FileDropzone from '../components/FileDropzone'
import PageHeader from '../components/ui/PageHeader'
import EmptyState from '../components/ui/EmptyState'
import { documentsAPI, formatApiError } from '../services/api'

export const DOC_TYPES = [
  { value: 'prep', label: 'Interview prep' },
  { value: 'company', label: 'Company info' },
  { value: 'transcript', label: 'Transcript' },
  { value: 'certificate', label: 'Certificate' },
  { value: 'notes', label: 'Notes' },
  { value: 'other', label: 'Other' },
]

export default function Documents() {
  const [docs, setDocs] = useState([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [title, setTitle] = useState('')
  const [docType, setDocType] = useState('prep')

  const load = () => documentsAPI.list().then((res) => setDocs(res.data)).finally(() => setLoading(false))
  useEffect(() => { load() }, [])

  const handleUpload = async (file) => {
    setUploading(true)
    try {
      const { data } = await documentsAPI.upload(file, title, docType)
      toast.success('Document added', { description: `${data.title} · ${data.page_count} ${data.page_count === 1 ? 'page' : 'pages'}` })
      setTitle('')
      load()
    } catch (err) {
      toast.error('Upload failed', { description: formatApiError(err) })
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async (doc) => {
    if (!window.confirm(`Remove "${doc.title}"? The assistant will no longer be able to read it.`)) return
    try {
      await documentsAPI.remove(doc.id)
      setDocs((d) => d.filter((x) => x.id !== doc.id))
      toast.success('Document removed')
    } catch (err) {
      toast.error('Could not remove it', { description: formatApiError(err) })
    }
  }

  return (
    <div className="animate-slide-up">
      <PageHeader
        title="Other documents"
        description="Add interview prep guides, company notes, transcripts or certificates. The assistant can read them next to your resume and cite the page it used."
      />

      <div className="mb-4 grid gap-4 sm:grid-cols-[1fr_200px]">
        <div>
          <label className="label" htmlFor="doc-title">Title <span className="muted font-normal">(optional)</span></label>
          <input id="doc-title" className="input-field" placeholder="e.g. Acme interview guide" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
        </div>
        <div>
          <label className="label" htmlFor="doc-type">Type</label>
          <select id="doc-type" className="input-field" value={docType} onChange={(e) => setDocType(e.target.value)}>
            {DOC_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
      </div>
      <FileDropzone onFile={handleUpload} busy={uploading} label="Drop a PDF here" />

      <div className="mt-10">
        <h2 className="mb-4 font-semibold">Your documents {docs.length > 0 && <span className="muted font-normal">({docs.length})</span>}</h2>
        {loading ? (
          <div className="space-y-2"><div className="skeleton h-16" /><div className="skeleton h-16" /></div>
        ) : docs.length === 0 ? (
          <EmptyState icon={Files} title="No documents yet" description="A company's interview guide is a good first one: the assistant can then prepare you for that exact process." />
        ) : (
          <>
            <ul className="divide-y divide-stone-200 overflow-hidden rounded-xl border border-stone-200 bg-white dark:divide-ink-700 dark:border-ink-700 dark:bg-ink-900">
              {docs.map((d) => (
                <li key={d.id} className="flex items-center gap-4 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{d.title}</p>
                    <p className="muted truncate text-xs">
                      {d.type_label} · {d.page_count} {d.page_count === 1 ? 'page' : 'pages'} · {d.filename} · {new Date(d.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}
                    </p>
                  </div>
                  <button onClick={() => handleDelete(d)} className="btn-ghost h-8 w-8 p-0 text-stone-400 hover:text-red-600" aria-label={`Remove ${d.title}`}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
            <Link to="/chat" className="btn-secondary mt-4"><MessagesSquare className="h-4 w-4" /> Ask the assistant about them</Link>
          </>
        )}
      </div>
    </div>
  )
}
