import { useEffect, useRef } from 'react'
import { CheckCircle2, Lock, Upload, X } from 'lucide-react'
import { FOCUS_RING, jurisdictionStyles } from '../styles'
import type { StatuteClause } from '../types'

interface StatuteModalProps {
  statute: StatuteClause | null
  onClose: () => void
}

export function StatuteModal({ statute, onClose }: StatuteModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!statute) return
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
  }, [statute, onClose])

  if (!statute) return null

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/80 backdrop-blur-xs"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="statute-drawer-title"
        className="w-full max-w-xl h-full overflow-y-auto border-l border-slate-700 bg-slate-900 p-6 shadow-2xl space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-md border px-2 py-0.5 text-xs font-mono font-bold ${jurisdictionStyles(statute.jurisdiction)}`}
              >
                {statute.section_id}
              </span>
              <span className="rounded-md border border-slate-600 bg-slate-800 px-2 py-0.5 text-xs font-semibold text-slate-200">
                {statute.jurisdiction}
              </span>
              {statute.locked_right && (
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/45 bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-200">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  LOCKED RIGHT
                </span>
              )}
              {statute.custom_uploaded && (
                <span className="inline-flex items-center gap-1 rounded-md border border-violet-400/45 bg-violet-500/20 px-2 py-0.5 text-[11px] font-semibold text-violet-200">
                  <Upload className="h-3 w-3" aria-hidden="true" />
                  CUSTOM CORPUS
                </span>
              )}
            </div>
            <h3 id="statute-drawer-title" className="mt-2 text-lg font-bold text-white">
              {statute.title}
            </h3>
            <p className="text-xs text-slate-300">{statute.statute_name}</p>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close verbatim statute drawer"
            className={`rounded-lg border border-slate-600 bg-slate-800 p-2 text-slate-200 hover:text-white hover:bg-slate-700 cursor-pointer ${FOCUS_RING}`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {statute.amended_by && (
          <div className="rounded-xl border border-rose-400/50 bg-rose-950/50 p-3.5 text-xs text-rose-100">
            <span className="font-bold">Amended Mid-Run by {statute.amended_by}:</span>{' '}
            {statute.amendment_title}
          </div>
        )}

        <div className="rounded-xl border border-amber-400/35 bg-slate-950 p-4 space-y-2">
          <div className="text-[11px] font-mono uppercase tracking-wider text-amber-300">
            Exact Verbatim Statutory Text (backend/corpus.py)
          </div>
          <p className="text-sm leading-relaxed text-slate-100 font-serif">
            &ldquo;{statute.verbatim_text}&rdquo;
          </p>
        </div>

        <div className="space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Mandatory Engineering Obligations
          </div>
          <ul className="space-y-2">
            {statute.obligations.map((ob) => (
              <li
                key={ob}
                className="rounded-lg border border-slate-700 bg-slate-950/80 p-3 text-xs text-slate-200 flex items-start gap-2"
              >
                <CheckCircle2 className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{ob}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
