import { useEffect, useRef, useState } from 'react'
import { ArrowUp, FileText } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import DocPicker from '../components/DocPicker'
import PageHeader from '../components/ui/PageHeader'
import EmptyState from '../components/ui/EmptyState'
import { PageLoader } from '../components/ui/Spinner'
import { useSelection } from '../hooks/useSelection'
import { chatAPI, formatApiError } from '../services/api'

const SUGGESTIONS = [
  'Am I a good fit for this role?',
  'Which skills am I missing?',
  'Rewrite my summary for this job',
  'What should I learn first?',
]

export default function AIChatbot() {
  const sel = useSelection()
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [sessionId, setSessionId] = useState(null)
  const [sending, setSending] = useState(false)
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, sending])

  // A new resume/JD pair starts a fresh conversation.
  useEffect(() => { setSessionId(null); setMessages([]) }, [sel.resumeId, sel.jdId])

  const send = async (question) => {
    const q = question.trim()
    if (!q || !sel.resumeId || sending) return
    setMessages((m) => [...m, { role: 'user', content: q }])
    setInput('')
    setSending(true)
    try {
      const { data } = await chatAPI.query({
        resume_id: parseInt(sel.resumeId),
        jd_id: sel.jdId ? parseInt(sel.jdId) : null,
        question: q,
        session_id: sessionId,
      })
      setSessionId(data.session_id)
      setMessages((m) => [...m, { role: 'assistant', content: data.answer }])
    } catch (err) {
      setMessages((m) => [...m, { role: 'assistant', content: formatApiError(err), error: true }])
    } finally {
      setSending(false)
    }
  }

  if (sel.loading) return <PageLoader />

  if (!sel.resumes.length) {
    return (
      <div className="animate-slide-up">
        <PageHeader title="Resume assistant" description="Ask questions about your resume and the job you want." />
        <EmptyState icon={FileText} title="Upload a resume first" description="The assistant answers based on your resume." actionLabel="Upload resume" actionTo="/resume" />
      </div>
    )
  }

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col animate-slide-up lg:h-[calc(100vh-5rem)]">
      <PageHeader title="Resume assistant" description="Answers are based on the resume and job description you pick below." />
      <DocPicker {...sel} />

      <div className="card mt-4 flex min-h-0 flex-1 flex-col p-0">
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {!messages.length && (
            <div className="flex h-full flex-col items-start justify-end">
              <p className="muted mb-3 text-sm">Try one of these:</p>
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => (
                  <button key={s} onClick={() => send(s)} className="btn-secondary py-1.5 text-[13px] font-normal">{s}</button>
                ))}
              </div>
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
                {msg.role === 'assistant' && !msg.error ? (
                  <div className="space-y-2 [&_li]:ml-4 [&_ol]:list-decimal [&_strong]:font-semibold [&_ul]:list-disc">
                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                  </div>
                ) : msg.content}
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
            placeholder="Ask about your resume…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending}
          />
          <button type="submit" disabled={sending || !input.trim()} className="btn-primary h-10 w-10 p-0" aria-label="Send">
            <ArrowUp className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  )
}
