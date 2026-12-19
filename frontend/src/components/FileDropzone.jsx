import { useRef, useState } from 'react'
import { FileUp, Loader2 } from 'lucide-react'

const MAX_MB = 5

export default function FileDropzone({ onFile, busy = false, label = 'Drop your PDF here', hint = `PDF up to ${MAX_MB} MB` }) {
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef(null)

  const handleFile = (file) => {
    setError('')
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.pdf')) return setError('Please choose a PDF file.')
    if (file.size > MAX_MB * 1024 * 1024) return setError(`That file is larger than ${MAX_MB} MB.`)
    onFile(file)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files[0]) }}
        className={`flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition disabled:cursor-wait ${
          dragging
            ? 'border-stone-900 bg-stone-50 dark:border-stone-300 dark:bg-ink-850'
            : 'border-stone-300 bg-white hover:border-stone-400 hover:bg-stone-50 dark:border-ink-700 dark:bg-ink-900 dark:hover:border-ink-600 dark:hover:bg-ink-850'
        }`}
      >
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-stone-100 text-stone-600 dark:bg-ink-800 dark:text-stone-300">
          {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <FileUp className="h-6 w-6" />}
        </div>
        <p className="font-semibold">{busy ? 'Uploading and analyzing…' : label}</p>
        <p className="muted mt-1 text-sm">
          {busy ? 'This usually takes a few seconds.' : <>Drag and drop or <span className="link">browse</span> · {hint}</>}
        </p>
      </button>
      <input ref={inputRef} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => handleFile(e.target.files[0])} />
      {error && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
    </div>
  )
}
