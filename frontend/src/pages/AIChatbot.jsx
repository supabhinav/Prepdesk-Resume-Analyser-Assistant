import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUp, Briefcase, Check, FileText, Files, Plus } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import PageHeader from '../components/ui/PageHeader'
import EmptyState from '../components/ui/EmptyState'
import { PageLoader } from '../components/ui/Spinner'
import { useSelection } from '../hooks/useSelection'
import { chatAPI, documentsAPI, formatApiError } from '../services/api'

const BASE_SUGGESTIONS = [
  'Am I a good fit for this role?',
  'Which skills am I missing?',
  'Rewrite my summary for this job',
]
const DOC_SUGGESTIONS = [
  'What does their interview process look like?',
  'How should I prepare, given my resume?',
]

// Turn "[2]" markers into links the markdown renderer can style as citation chips.
const linkCitations = (text) => text.replace(/\[(\d{1,2})\](?!\()/g, '[$1](#cite-$1)')

function CitationChip({ n, citation }) {
  const label = citation ? `${citation.title}${citation.page ? `, page ${citation.page}` : ''}` : `Source ${n}`
  return (
    <span
      title={label}
      className="mx-0.5 inline-flex h-[18px] min-w-[18px] -translate-y-px items-center justify-center rounded bg-stone-200 px-1 align-middle text-[11px] font-semibold tabular-nums text-stone-700 dark:bg-ink-700 dark:text-stone-200"
    >
      {n}
    </span>
  )
}

function Answer({ content, citations = [] }) {
  const byN = useMemo(() => Object.fromEntries(citations.map((c) => [c.n, c])), [citations])
  return (
    <>
      <div className="space-y-2 [&_li]:ml-4 [&_ol]:list-decimal [&_strong]:font-semibold [&_ul]:list-disc">
        <ReactMarkdown
          components={{
            a: ({ href, children }) => {
              const m = href?.match(/^#cite-(\d+)$/)
              if (m) return <CitationChip n={Number(m[1])} citation={byN[Number(m[1])]} />
              return <a href={href} target="_blank" rel="noreferrer" className="link">{children}</a>
            },
          }}
        >
          {linkCitations(content)}
        </ReactMarkdown>
      </div>
      {citations.length > 0 && (
        <div className="mt-3 space-y-1.5 border-t border-stone-200 pt-3 dark:border-ink-700">
          {citations.map((c) => (
            <details key={c.n} className="group text-[13px]">
              <summary className="flex cursor-pointer list-none items-center gap-2 text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100">
                <CitationChip n={c.n} />
                <span className="truncate">
                  {c.kind === 'resume' ? 'Resume' : c.kind === 'jd' ? 'Job description' : c.title}
                  {c.kind !== 'doc' && <span className="muted"> · {c.title}</span>}
                  {c.page && <span className="muted"> · page {c.page}</span>}
                </span>
              </summary>
              <p className="mt-1.5 border-l-2 border-stone-300 pl-3 text-stone-600 dark:border-ink-600 dark:text-stone-400">{c.snippet}</p>
            </details>
          ))}
        </div>
      )}
    </>
  )
}

export default function AIChatbot() {
  const sel = useSelection()
  const [docs, setDocs] = useState([])
  const [docIds, setDocIds] = useState([])
  const [docsLoading, setDocsLoading] = useState(true)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [sessionId, setSessionId] = useState(null)
  const [sending, setSending] = useState(false)
  const bottomRef = useRef(null)

  useEffect(() => {
    documentsAPI.list().then((res) => setDocs(res.data)).finally(() => setDocsLoading(false))
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, sending])

  // Changing what the assistant reads starts a fresh conversation.
  const docKey = docIds.slice().sort().join(',')
  useEffect(() => { setSessionId(null); setMessages([]) }, [sel.resumeId, sel.jdId, docKey])

  const toggleDoc = (id) => setDocIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))
  const hasSource = Boolean(sel.resumeId || sel.jdId || docIds.length)

  const send = async (question) => {
    const q = question.trim()
    if (!q || !hasSource || sending) return
    setMessages((m) => [...m, { role: 'user', content: q }])
    setInput('')
    setSending(true)
    try {
      const { data } = await chatAPI.query({
        resume_id: sel.resumeId ? parseInt(sel.resumeId) : null,
        jd_id: sel.jdId ? parseInt(sel.jdId) : null,
        document_ids: docIds,
        question: q,
        session_id: sessionId,
      })
      setSessionId(data.session_id)
      setMessages((m) => [...m, { role: 'assistant', content: data.answer, citations: data.citations }])
    } catch (err) {
      setMessages((m) => [...m, { role: 'assistant', content: formatApiError(err), error: true }])
    } finally {
      setSending(false)
    }
  }

  if (sel.loading || docsLoading) return <PageLoader />

  if (!sel.resumes.length && !docs.length) {
    return (
      <div className="animate-slide-up">
        <PageHeader title="Assistant" description="Ask questions about your resume, the job you want and your prep material." />
        <EmptyState icon={FileText} title="Upload a resume first" description="The assistant answers from your own documents, and shows where each answer came from." actionLabel="Upload resume" actionTo="/resume" />
      </div>
    )
  }

  const suggestions = docIds.length ? [...DOC_SUGGESTIONS, BASE_SUGGESTIONS[1]] : BASE_SUGGESTIONS

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col animate-slide-up lg:h-[calc(100vh-5rem)]">
      <PageHeader title="Assistant" description="Answers come only from the documents you pick, with a numbered source for each claim." />

      <div className="card space-y-4 p-5">
        <div className="flex flex-col gap-4 md:flex-row">
          <div className="flex-1">
            <label className="label flex items-center gap-1.5"><FileText className="h-3.5 w-3.5" /> Resume</label>
            <select className="input-field" value={sel.resumeId} onChange={(e) => sel.setResumeId(e.target.value)}>
              <option value="">None</option>
              {sel.resumes.map((r) => <option key={r.id} value={r.id}>{r.filename}</option>)}
            </select>
          </div>
          <div className="flex-1">
            <label className="label flex items-center gap-1.5"><Briefcase className="h-3.5 w-3.5" /> Job description</label>
            <select className="input-field" value={sel.jdId} onChange={(e) => sel.setJdId(e.target.value)}>
              <option value="">None</option>
              {sel.jds.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
            </select>
          </div>
        </div>
        <div>
          <p className="label flex items-center gap-1.5"><Files className="h-3.5 w-3.5" /> Other documents</p>
          <div className="flex flex-wrap gap-2">
            {docs.map((d) => {
              const on = docIds.includes(d.id)
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => toggleDoc(d.id)}
                  aria-pressed={on}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[13px] transition ${
                    on
                      ? 'border-stone-900 bg-stone-900 text-white dark:border-stone-100 dark:bg-stone-100 dark:text-stone-900'
                      : 'border-stone-300 text-stone-700 hover:border-stone-400 dark:border-ink-600 dark:text-stone-300'
                  }`}
                >
                  {on && <Check className="h-3.5 w-3.5" />}
                  {d.title}
                  <span className={on ? 'opacity-70' : 'muted'}>· {d.page_count}p</span>
                </button>
              )
            })}
            <Link to="/documents" className="inline-flex items-center gap-1 rounded-lg border border-dashed border-stone-300 px-2.5 py-1 text-[13px] text-stone-500 hover:border-stone-400 hover:text-stone-700 dark:border-ink-600">
              <Plus className="h-3.5 w-3.5" /> Add a document
            </Link>
          </div>
        </div>
      </div>

      <div className="card mt-4 flex min-h-0 flex-1 flex-col p-0">
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {!messages.length && (
            <div className="flex h-full flex-col items-start justify-end">
              <p className="muted mb-3 text-sm">{hasSource ? 'Try one of these:' : 'Pick at least one document above.'}</p>
              {hasSource && (
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((s) => (
                    <button key={s} onClick={() => send(s)} className="btn-secondary py-1.5 text-[13px] font-normal">{s}</button>
                  ))}
                </div>
              )}
            </div>
          )}
          {messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-xl px-4 py-2.5 text-[15px] leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                    : msg.error
                      ? 'bg-red-50 text-red-800 dark:bg-red-500/10 dark:text-red-300'
                      : 'bg-stone-100 text-stone-800 dark:bg-ink-800 dark:text-stone-200'
                }`}
              >
                {msg.role === 'assistant' && !msg.error ? <Answer content={msg.content} citations={msg.citations} /> : msg.content}
              </div>
            </div>
          ))}
          {sending && (
            <div className="flex gap-1 px-1">
              {[0, 150, 300].map((d) => <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-stone-400" style={{ animationDelay: `${d}ms` }} />)}
            </div>
          )}
          <div ref={bottomRef} />
        </div>
        <form onSubmit={(e) => { e.preventDefault(); send(input) }} className="flex gap-2 border-t border-stone-200 p-3 dark:border-ink-700">
          <input
            className="input-field flex-1 border-transparent shadow-none focus:border-transparent focus:ring-0 dark:border-transparent"
            placeholder={hasSource ? 'Ask about your documents…' : 'Pick a document first'}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending || !hasSource}
            maxLength={2000}
          />
          <button type="submit" disabled={sending || !input.trim() || !hasSource} className="btn-primary h-10 w-10 p-0" aria-label="Send">
            <ArrowUp className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  )
}
