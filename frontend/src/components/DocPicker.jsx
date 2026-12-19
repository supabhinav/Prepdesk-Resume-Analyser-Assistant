import { Briefcase, FileText } from 'lucide-react'

/** Resume + job description selectors shared by the analysis pages. */
export default function DocPicker({ resumes, jds, resumeId, setResumeId, jdId, setJdId, jdOptional = true, children }) {
  return (
    <div className="card flex flex-col gap-4 p-5 md:flex-row md:items-end">
      <div className="flex-1">
        <label className="label flex items-center gap-1.5"><FileText className="h-3.5 w-3.5" /> Resume</label>
        <select className="input-field" value={resumeId} onChange={(e) => setResumeId(e.target.value)}>
          {resumes.map((r) => <option key={r.id} value={r.id}>{r.filename}</option>)}
        </select>
      </div>
      <div className="flex-1">
        <label className="label flex items-center gap-1.5"><Briefcase className="h-3.5 w-3.5" /> Job description</label>
        <select className="input-field" value={jdId} onChange={(e) => setJdId(e.target.value)}>
          {jdOptional && <option value="">None (general check)</option>}
          {jds.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
        </select>
      </div>
      {children && <div className="md:w-auto">{children}</div>}
    </div>
  )
}
