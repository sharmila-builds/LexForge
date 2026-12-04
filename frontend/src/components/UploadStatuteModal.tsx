import { useEffect, useRef, useState } from 'react'
import { FileUp, PlusCircle, ShieldAlert, Upload, X } from 'lucide-react'
import { FOCUS_RING } from '../styles'
import type { StatuteJurisdiction } from '../types'

const MAX_CLIENT_BYTES = 512 * 1024
const ALLOWED_EXTS = ['.json', '.txt', '.md']
const JURISDICTION_OPTIONS: StatuteJurisdiction[] = ['EU', 'India', 'US', 'Global']

interface UploadStatuteModalProps {
  open: boolean
  submitting: boolean
  error: string | null
  onSubmit: (formData: FormData) => Promise<boolean>
  onClose: () => void
}

export function UploadStatuteModal({
  open,
  submitting,
  error,
  onSubmit,
  onClose,
}: UploadStatuteModalProps) {
  const [mode, setMode] = useState<'manual' | 'file'>('manual')
  const [sectionId, setSectionId] = useState<string>('')
  const [jurisdiction, setJurisdiction] = useState<StatuteJurisdiction>('EU')
  const [title, setTitle] = useState<string>('')
  const [statuteName, setStatuteName] = useState<string>('')
  const [verbatimText, setVerbatimText] = useState<string>('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)

  const closeButtonRef = useRef<HTMLButtonElement | null>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return
    previousFocusRef.current = document.activeElement as HTMLElement | null
    closeButtonRef.current?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      previousFocusRef.current?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null

  const handleFileChange = (file: File | null) => {
    setLocalError(null)
    if (!file) {
      setSelectedFile(null)
      return
    }
    const lowerName = file.name.toLowerCase()
    const validExt = ALLOWED_EXTS.some((ext) => lowerName.endsWith(ext))
    if (!validExt) {
      setLocalError('Unsupported file type. Upload a .json, .txt, or .md regulatory file.')
      setSelectedFile(null)
      return
    }
    if (file.size > MAX_CLIENT_BYTES) {
      setLocalError('File exceeds the strict 512 KB upload limit.')
      setSelectedFile(null)
      return
    }
    setSelectedFile(file)
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLocalError(null)
    const formData = new FormData()

    if (mode === 'file') {
      if (!selectedFile) {
        setLocalError('Select a .json, .txt, or .md file to upload.')
        return
      }
      formData.append('file', selectedFile)
      if (sectionId.trim()) formData.append('section_id', sectionId.trim())
      if (title.trim()) formData.append('title', title.trim())
      if (statuteName.trim()) formData.append('statute_name', statuteName.trim())
      formData.append('jurisdiction', jurisdiction)
    } else {
      if (!sectionId.trim() || !title.trim() || verbatimText.trim().length < 20) {
        setLocalError(
          'Enter a Section ID, Title, and Verbatim Legal Text (at least 20 characters).',
        )
        return
      }
      formData.append('section_id', sectionId.trim())
      formData.append('jurisdiction', jurisdiction)
      formData.append('title', title.trim())
      if (statuteName.trim()) formData.append('statute_name', statuteName.trim())
      formData.append('verbatim_text', verbatimText.trim())
    }

    const ok = await onSubmit(formData)
    if (ok) {
      setSectionId('')
      setTitle('')
      setStatuteName('')
      setVerbatimText('')
      setSelectedFile(null)
      onClose()
    }
  }

  const displayError = localError ?? error

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-4"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-statute-modal-title"
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/50 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-200">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Corpus Expansion &amp; Verbatim Indexer</span>
            </div>
            <h3 id="upload-statute-modal-title" className="mt-2 text-lg font-bold text-white">
              Upload or Add Statutory Clause
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">
              Indexes directly into <code className="text-amber-300">backend/verifier.py</code> with
              SHA-256 verification and re-evaluates conflicts.
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close upload statute modal"
            className={`rounded-lg border border-slate-600 bg-slate-800 p-2 text-slate-200 hover:text-white hover:bg-slate-700 cursor-pointer ${FOCUS_RING}`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-slate-950 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('manual')
              setLocalError(null)
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition cursor-pointer ${FOCUS_RING} ${
              mode === 'manual'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Enter Clause Manually</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('file')
              setLocalError(null)
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition cursor-pointer ${FOCUS_RING} ${
              mode === 'file' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upload .json / .txt / .md</span>
          </button>
        </div>

        {displayError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-400/50 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-100 flex items-center gap-2"
          >
            <ShieldAlert className="h-4 w-4 text-rose-300 shrink-0" aria-hidden="true" />
            <span>{displayError}</span>
          </div>
        )}

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-3.5">
          {mode === 'file' && (
            <div>
              <label
                htmlFor="statute-file-input"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1.5"
              >
                Regulatory Document (.json, .txt, .md &bull; max 512 KB)
              </label>
              <input
                id="statute-file-input"
                type="file"
                accept=".json,.txt,.md"
                onChange={(event) => handleFileChange(event.target.files?.[0] ?? null)}
                className={`block w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 file:mr-3 file:rounded-md file:border-0 file:bg-amber-500 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-slate-950 hover:file:bg-amber-400 ${FOCUS_RING}`}
              />
              {selectedFile && (
                <p className="mt-1 text-[11px] font-mono text-emerald-300">
                  Selected: {selectedFile.name} ({Math.ceil(selectedFile.size / 1024)} KB)
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="upload-section-id"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1"
              >
                Section ID {mode === 'file' ? '(Optional for JSON)' : '*'}
              </label>
              <input
                id="upload-section-id"
                type="text"
                value={sectionId}
                onChange={(event) => setSectionId(event.target.value)}
                placeholder="e.g. MAS-TRM-9.1"
                className={`w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-400 ${FOCUS_RING}`}
              />
            </div>

            <div>
              <label
                htmlFor="upload-jurisdiction"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1"
              >
                Jurisdiction
              </label>
              <select
                id="upload-jurisdiction"
                value={jurisdiction}
                onChange={(event) => setJurisdiction(event.target.value as StatuteJurisdiction)}
                className={`w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 ${FOCUS_RING}`}
              >
                {JURISDICTION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="upload-title"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1"
              >
                Clause Title {mode === 'file' ? '(Optional)' : '*'}
              </label>
              <input
                id="upload-title"
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. Mandatory Domestic Key Residency"
                className={`w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-400 ${FOCUS_RING}`}
              />
            </div>

            <div>
              <label
                htmlFor="upload-statute-name"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1"
              >
                Statute / Act Name (Optional)
              </label>
              <input
                id="upload-statute-name"
                type="text"
                value={statuteName}
                onChange={(event) => setStatuteName(event.target.value)}
                placeholder="e.g. Monetary Authority Guidelines"
                className={`w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-400 ${FOCUS_RING}`}
              />
            </div>
          </div>

          {mode === 'manual' && (
            <div>
              <label
                htmlFor="upload-verbatim-text"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1"
              >
                Exact Verbatim Legal Text *
              </label>
              <textarea
                id="upload-verbatim-text"
                rows={4}
                value={verbatimText}
                onChange={(event) => setVerbatimText(event.target.value)}
                placeholder="Paste exact statutory or regulatory clause text (min 20 characters)..."
                className={`w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs leading-relaxed text-slate-100 placeholder:text-slate-400 ${FOCUS_RING}`}
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className={`rounded-lg border border-slate-600 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700 cursor-pointer ${FOCUS_RING}`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50 cursor-pointer ${FOCUS_RING}`}
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{submitting ? 'Verifying & Indexing...' : 'Verify & Add to Corpus'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
