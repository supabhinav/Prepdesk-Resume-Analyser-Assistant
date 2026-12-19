import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Minus, Plus } from 'lucide-react'
import PublicNavbar from '../components/PublicNavbar'
import Footer from '../components/Footer'
import { useAuth } from '../context/AuthContext'

const SHOWCASE = [
  {
    eyebrow: 'ATS check',
    title: 'A score you can actually act on',
    body: 'Your resume is graded on six things applicant tracking systems care about: skills, keywords, experience, education, formatting and how relevant your projects are. You also get the specific skills the job asks for that your resume doesn\'t mention.',
    img: '/screenshots/ats.jpg',
    alt: 'ATS analysis page showing an overall score and six category scores',
  },
  {
    eyebrow: 'Parsing',
    title: 'Your resume, read back to you',
    body: 'Drop in a PDF and the skills, education and experience are pulled out in a few seconds. If something important is missing here, a recruiter\'s software probably can\'t see it either.',
    img: '/screenshots/resumes.jpg',
    alt: 'Resumes page showing a parsed resume with extracted skills',
  },
  {
    eyebrow: 'Document assistant',
    title: 'Prep answers you can check',
    body: 'Add a company\'s interview guide, your notes or a transcript, and ask questions across them alongside your resume and the job post. Every claim is numbered and points to the file and page it came from.',
    img: '/screenshots/assistant.jpg',
    alt: 'Assistant answering a question with numbered citations to an interview guide page, the resume and the job description',
  },
]

const ALSO = [
  ['Gap analysis', 'The skills a job asks for that your resume never mentions, so you know exactly what to add or learn.'],
  ['Interview questions', 'HR, technical, resume and project questions written for the specific role you are applying for.'],
  ['Job match report', 'Paste a job description and see which of its requirements you already cover and which are missing.'],
  ['Progress over time', 'Every check is saved, so you can see whether last night\'s edits actually moved your score.'],
]

const FAQ = [
  ['Is it free?', 'Yes. Make an account and check as many resumes and job descriptions as you like.'],
  ['Which files work?', 'PDF resumes and job descriptions up to 5 MB. You can also paste a job description as text.'],
  ['What happens to my resume?', 'We extract the text to run the analysis and do not keep the original PDF. Only your account can see your documents.'],
  ['How is the score worked out?', 'A rule-based check of skills, keywords, experience, education, formatting and project relevance, combined with feedback from Google Gemini when it is available.'],
]

function Screenshot({ src, alt, className = '' }) {
  return (
    <div className={`overflow-hidden rounded-xl border border-stone-200 bg-white shadow-frame dark:border-ink-700 dark:bg-ink-900 ${className}`}>
      <img src={src} alt={alt} className="block w-full" loading="lazy" />
    </div>
  )
}

function FaqItem({ q, a }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="border-b border-stone-200 dark:border-ink-700">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between gap-4 py-5 text-left font-medium" aria-expanded={open}>
        {q}
        {open ? <Minus className="h-4 w-4 shrink-0 text-stone-400" /> : <Plus className="h-4 w-4 shrink-0 text-stone-400" />}
      </button>
      {open && <p className="muted -mt-1 pb-5 pr-8 text-[15px] leading-relaxed">{a}</p>}
    </div>
  )
}

export default function Home() {
  const { isAuthenticated } = useAuth()
  const primaryTo = isAuthenticated ? '/dashboard' : '/register'

  return (
    <div className="min-h-screen overflow-x-clip">
      <PublicNavbar />

      {/* Hero */}
      <section className="mx-auto grid max-w-6xl gap-12 px-5 pb-20 pt-14 sm:pt-20 lg:grid-cols-[1fr_1.15fr] lg:items-center lg:gap-14">
        <div>
          <h1 className="font-display text-[42px] font-medium leading-[1.05] sm:text-6xl">
            Find out why your resume isn&apos;t getting callbacks.
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-stone-600 dark:text-stone-300">
            Most applications are filtered by software before anyone reads them. Upload your resume and the job you
            want, and see exactly what that software sees: your score, the skills you&apos;re missing, and what to fix first.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to={primaryTo} className="btn-primary btn-lg">
              {isAuthenticated ? 'Go to your dashboard' : 'Check my resume'} <ArrowRight className="h-4 w-4" />
            </Link>
            {!isAuthenticated && <Link to="/login" className="btn-secondary btn-lg">I have an account</Link>}
          </div>
          <p className="muted mt-5 text-sm">Free. Takes about a minute. Your PDF is never stored.</p>
        </div>
        <Screenshot src="/screenshots/dashboard.jpg" alt="Dashboard showing ATS score history, latest score and skills" className="lg:-mr-10 xl:-mr-24" />
      </section>

      {/* Showcase */}
      <section id="features" className="scroll-mt-20 border-t border-stone-200 dark:border-ink-700">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:py-24">
          <p className="eyebrow">What you get</p>
          <h2 className="mt-3 max-w-2xl font-display text-4xl font-medium leading-tight">
            Less guessing about what recruiters want.
          </h2>

          <div className="mt-16 space-y-24">
            {SHOWCASE.map((s, i) => (
              <div key={s.title} className={`grid items-center gap-10 lg:grid-cols-[0.8fr_1.2fr] ${i % 2 ? 'lg:[&>*:first-child]:order-2 lg:grid-cols-[1.2fr_0.8fr]' : ''}`}>
                <div>
                  <p className="text-sm font-medium text-brand-700 dark:text-brand-300">{s.eyebrow}</p>
                  <h3 className="mt-2 text-2xl font-semibold tracking-tight">{s.title}</h3>
                  <p className="mt-3 leading-relaxed text-stone-600 dark:text-stone-300">{s.body}</p>
                </div>
                <Screenshot src={s.img} alt={s.alt} />
              </div>
            ))}
          </div>

          <div className="mt-24 grid gap-x-12 gap-y-8 border-t border-stone-200 pt-12 dark:border-ink-700 sm:grid-cols-2">
            {ALSO.map(([title, body]) => (
              <div key={title}>
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-1.5 leading-relaxed text-stone-600 dark:text-stone-400">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="scroll-mt-20 border-t border-stone-200 bg-stone-100/60 dark:border-ink-700 dark:bg-ink-900/50">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="eyebrow">How it works</p>
            <h2 className="mt-3 font-display text-4xl font-medium leading-tight">Three steps, about a minute.</h2>
          </div>
          <ol className="space-y-8">
            {[
              ['Upload your resume', 'Any PDF works. We pull out the text and structure it in a few seconds.'],
              ['Add the job you want', 'Paste the posting or upload it as a PDF. Add as many roles as you are applying for.'],
              ['Fix what matters', 'Start with the missing skills and the lowest-scoring category, then re-run the check.'],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-5">
                <span className="font-display text-3xl font-medium leading-none text-stone-400">{i + 1}</span>
                <div>
                  <h3 className="font-semibold">{t}</h3>
                  <p className="mt-1 text-stone-600 dark:text-stone-400">{d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20 border-t border-stone-200 dark:border-ink-700">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="eyebrow">FAQ</p>
            <h2 className="mt-3 font-display text-4xl font-medium leading-tight">Questions people ask.</h2>
          </div>
          <div className="border-t border-stone-200 dark:border-ink-700">
            {FAQ.map(([q, a]) => <FaqItem key={q} q={q} a={a} />)}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-stone-200 bg-stone-900 text-white dark:border-ink-700 dark:bg-ink-900">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 py-16 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-3xl font-medium">Send your next application with confidence.</h2>
            <p className="mt-2 text-stone-400">It&apos;s free, and you&apos;ll have your first score in about a minute.</p>
          </div>
          <Link to={primaryTo} className="btn btn-lg shrink-0 bg-white text-stone-900 hover:bg-stone-200">
            {isAuthenticated ? 'Go to your dashboard' : 'Check my resume'} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <Footer />
    </div>
  )
}
