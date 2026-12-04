import { useEffect, useRef } from 'react'
import { Flame, X, Zap } from 'lucide-react'
import { FOCUS_RING, jurisdictionStyles } from '../styles'
import type { AmendmentDiff, SimulatedAmendment } from '../types'

interface AmendmentModalProps {
  open: boolean
  amendments: SimulatedAmendment[]
  selectedAmendmentId: string
  appliedAmendments: string[]
  latestDiff: AmendmentDiff | null
  runningAmend: boolean
  onSelectAmendment: (id: string) => void
  onInject: () => void
  onClose: () => void
}

export function AmendmentModal({
  open,
  amendments,
  selectedAmendmentId,
  appliedAmendments,
  latestDiff,
  runningAmend,
  onSelectAmendment,
  onInject,
  onClose,
}: AmendmentModalProps) {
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
        aria-labelledby="amendment-modal-title"
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/50 bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-rose-200">
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mid-Run Regulatory Shock Simulator</span>
            </div>
            <h3 id="amendment-modal-title" className="mt-2 text-lg font-bold text-white">
              Inject Simulated Statutory Amendment
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">
              Mutates the live corpus on the FastAPI backend via{' '}
              <code className="text-amber-300">POST /api/amend</code>, re-runs all 4 agents, and
              computes invalidated architecture modules.
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close amendment simulator modal"
            className={`rounded-lg border border-slate-600 bg-slate-800 p-2 text-slate-200 hover:text-white hover:bg-slate-700 cursor-pointer ${FOCUS_RING}`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <fieldset className="space-y-2.5">
          <legend className="sr-only">Choose a simulated regulatory amendment</legend>
          {amendments.map((amend) => {
            const selected = selectedAmendmentId === amend.amendment_id
            const alreadyApplied = appliedAmendments.includes(amend.amendment_id)
            const radioId = `amend-radio-${amend.amendment_id}`
            return (
              <label
                key={amend.amendment_id}
                htmlFor={radioId}
                className={`block rounded-xl border p-4 cursor-pointer transition ${
                  selected
                    ? 'border-rose-400/80 bg-rose-500/15'
                    : 'border-slate-700 bg-slate-950/80 hover:border-slate-500'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    id={radioId}
                    type="radio"
                    name="amendment"
                    value={amend.amendment_id}
                    checked={selected}
                    onChange={() => onSelectAmendment(amend.amendment_id)}
                    className={`mt-1 accent-rose-500 ${FOCUS_RING}`}
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-amber-300">
                        {amend.amendment_id}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[11px] font-semibold ${jurisdictionStyles(amend.jurisdiction)}`}
                      >
                        {amend.jurisdiction} &rarr; {amend.target_section_id}
                      </span>
                      {alreadyApplied && (
                        <span className="rounded bg-emerald-500/25 px-1.5 py-0.5 text-[10px] font-mono text-emerald-200">
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-sm font-semibold text-white">{amend.title}</div>
                    <p className="mt-1 text-xs text-slate-300">{amend.summary}</p>
                  </div>
                </div>
              </label>
            )
          })}
        </fieldset>

        {latestDiff && (
          <div className="rounded-xl border border-rose-400/50 bg-rose-950/40 p-4 space-y-2 text-xs">
            <div className="font-bold text-rose-200">
              Latest Mid-Run Re-Evaluation Alert ({latestDiff.amendment_id})
            </div>
            <div className="text-rose-200">
              Invalidated:{' '}
              {latestDiff.invalidated_components.length > 0
                ? latestDiff.invalidated_components.map((c) => c.component_id).join(', ')
                : latestDiff.invalidated_patterns.join(', ')}
            </div>
            <div className="text-emerald-200">
              Patched:{' '}
              {[
                ...latestDiff.newly_added_components.map((c) => c.component_id),
                ...latestDiff.modified_components.map((m) => m.component_id),
              ].join(', ') || 'Policy SLAs updated'}
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className={`rounded-lg border border-slate-600 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700 cursor-pointer ${FOCUS_RING}`}
          >
            Close
          </button>
          <button
            type="button"
            onClick={onInject}
            disabled={runningAmend}
            className={`inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-amber-500 to-rose-600 px-4 py-2 text-xs font-semibold text-white hover:from-amber-400 hover:to-rose-500 disabled:opacity-50 cursor-pointer ${FOCUS_RING}`}
          >
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {runningAmend
                ? 'Mutating Corpus & Re-Running...'
                : `Inject ${selectedAmendmentId} Now`}
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}
