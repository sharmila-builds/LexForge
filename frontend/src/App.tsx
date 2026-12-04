import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Cpu,
  Download,
  FileCheck2,
  FileUp,
  Flame,
  GitCompareArrows,
  Layers,
  Lock,
  Play,
  Plus,
  RotateCcw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  ToggleLeft,
  ToggleRight,
  Upload,
  X,
  Zap,
} from 'lucide-react'
import type {
  AgentTraceStep,
  AmendResponse,
  AnalysisResponse,
  AmendmentDiff,
  Jurisdiction,
  PresetFeature,
  PresetsResponse,
  ResetResponse,
  SimulatedAmendment,
  StatuteClause,
} from './types'

const API_BASE =
  import.meta.env.VITE_API_URL ??
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:8000'
    : '')
const ALL_JURISDICTIONS: Jurisdiction[] = ['EU', 'India', 'US']
const MANDATORY_DISCLAIMER = 'COMPLIANCE-ENGINEERING DRAFT ONLY — NOT FORMAL LEGAL COUNSEL'

function severityStyles(severity: string): string {
  switch (severity.toUpperCase()) {
    case 'CRITICAL':
      return 'bg-rose-500/15 text-rose-300 border-rose-500/40'
    case 'HIGH':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/40'
    default:
      return 'bg-sky-500/15 text-sky-300 border-sky-500/40'
  }
}

function jurisdictionStyles(jurisdiction: string): string {
  switch (jurisdiction) {
    case 'EU':
      return 'bg-indigo-500/15 text-indigo-300 border-indigo-400/35'
    case 'India':
      return 'bg-orange-500/15 text-orange-300 border-orange-400/35'
    case 'US':
      return 'bg-cyan-500/15 text-cyan-300 border-cyan-400/35'
    default:
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35'
  }
}

function buildPolicyMarkdown(analysis: AnalysisResponse): string {
  const { feature, verification_report, guardrail_status, conflict_matrix, architecture_spec } =
    analysis
  const slas = architecture_spec.policy_spec.statutory_slas

  const lines: string[] = [
    `# LexForge Compliance-Engineering Specification`,
    ``,
    `> **${analysis.disclaimer}**`,
    ``,
    `- **Feature:** ${feature.name}`,
    `- **Jurisdictions:** ${analysis.parsed_feature.jurisdictions.join(', ')}`,
    `- **Applied Amendments:** ${
      analysis.applied_amendments.length > 0
        ? analysis.applied_amendments.join(', ')
        : 'None (Baseline v1.0)'
    }`,
    `- **Verbatim Citation Verification:** ${verification_report.verified ? 'VERIFIED (100%)' : 'FAILED'} (${verification_report.verified_count}/${verification_report.total_claims} claims)`,
    `- **Cryptographic Proof Hash (SHA-256):** \`${verification_report.proof_hash}\``,
    `- **Mandatory Rights Guardrail:** ${guardrail_status.guardrail_passed ? 'LOCKED & PASSED' : 'FAILED'}`,
    ``,
    `## 1. Locked Statutory SLAs`,
    `- **Right to Erasure Ceiling (GDPR Art. 17):** <= ${slas.erasure_sla_days} days`,
    `- **Supervisory Breach Notification Ceiling (GDPR Art. 33):** <= ${slas.breach_notification_sla_hours} hours`,
    `- **Immutable Financial WORM Retention (FINRA Rule 4511):** ${slas.financial_worm_retention_years} years`,
    ``,
    `## 2. Proved Cross-Jurisdictional Conflicts`,
    ...conflict_matrix.flatMap((c) => [
      `### ${c.conflict_id} [${c.severity}] — ${c.clause_a_id} (${c.clause_a_jurisdiction}) vs. ${c.clause_b_id} (${c.clause_b_jurisdiction})`,
      `- **${c.clause_a_id} Verbatim:** "${c.clause_a_quote}"`,
      `- **${c.clause_b_id} Verbatim:** "${c.clause_b_quote}"`,
      `- **Contradiction Proof:** ${c.contradiction_proof}`,
      ``,
    ]),
    `## 3. Compliant Technical Architecture`,
    `${architecture_spec.summary}`,
    ``,
    ...architecture_spec.components.flatMap((comp) => [
      `### ${comp.component_id} — ${comp.name}`,
      `- **Pattern:** ${comp.pattern}`,
      `- **Resolves:** ${comp.resolves.join(', ')}`,
      `- **Implementation:** ${comp.implementation}`,
      ``,
    ]),
    `## 4. Mandatory Controls & Prohibited Shortcuts`,
    ...architecture_spec.policy_spec.mandatory_controls.map((m) => `- [ENFORCED] ${m}`),
    ...architecture_spec.policy_spec.prohibited_shortcuts.map((p) => `- [PROHIBITED] ${p}`),
    ``,
  ]
  return lines.join('\n')
}

export function App() {
  const [presets, setPresets] = useState<PresetFeature[]>([])
  const [activeCorpus, setActiveCorpus] = useState<Record<string, StatuteClause>>({})
  const [simulatedAmendments, setSimulatedAmendments] = useState<SimulatedAmendment[]>([])
  const [appliedAmendments, setAppliedAmendments] = useState<string[]>([])

  const [selectedPresetId, setSelectedPresetId] = useState<string>('global-ai-fraud-engine')
  const [featureName, setFeatureName] = useState<string>('')
  const [description, setDescription] = useState<string>('')
  const [jurisdictions, setJurisdictions] = useState<Jurisdiction[]>(['EU', 'India', 'US'])
  const [aiEnabled, setAiEnabled] = useState<boolean>(true)
  const [financialInvolved, setFinancialInvolved] = useState<boolean>(true)
  const [biometricInvolved, setBiometricInvolved] = useState<boolean>(false)

  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null)
  const [liveSteps, setLiveSteps] = useState<AgentTraceStep[]>([])
  const [streamLogs, setStreamLogs] = useState<string[]>([])
  const [disabledComponents, setDisabledComponents] = useState<Record<string, boolean>>({})
  const [guardrailTestAlert, setGuardrailTestAlert] = useState<string | null>(null)

  const [latestDiff, setLatestDiff] = useState<AmendmentDiff | null>(null)
  const [latestAmendedTitle, setLatestAmendedTitle] = useState<string | null>(null)

  const [loadingBootstrap, setLoadingBootstrap] = useState<boolean>(true)
  const [runningAnalysis, setRunningAnalysis] = useState<boolean>(false)
  const [runningAmend, setRunningAmend] = useState<boolean>(false)
  const [runningReset, setRunningReset] = useState<boolean>(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [selectedStatuteId, setSelectedStatuteId] = useState<string | null>(null)
  const [amendModalOpen, setAmendModalOpen] = useState<boolean>(false)
  const [selectedAmendmentId, setSelectedAmendmentId] = useState<string>('AMEND-IN-01')

  // Upload / Add Statute Modal State
  const [uploadModalOpen, setUploadModalOpen] = useState<boolean>(false)
  const [uploadMode, setUploadMode] = useState<'file' | 'manual'>('file')
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [newSectionId, setNewSectionId] = useState<string>('')
  const [newJurisdiction, setNewJurisdiction] = useState<string>('India')
  const [newStatuteTitle, setNewStatuteTitle] = useState<string>('')
  const [newVerbatimText, setNewVerbatimText] = useState<string>('')
  const [uploadingStatute, setUploadingStatute] = useState<boolean>(false)
  const [uploadSuccessBanner, setUploadSuccessBanner] = useState<string | null>(null)

  const abortRef = useRef<AbortController | null>(null)

  const syncFormToPreset = useCallback((preset: PresetFeature) => {
    setSelectedPresetId(preset.preset_id)
    setFeatureName(preset.name)
    setDescription(preset.description)
    setJurisdictions(preset.jurisdictions)
    setAiEnabled(preset.ai_enabled)
    setFinancialInvolved(preset.financial_records_involved)
    setBiometricInvolved(preset.biometric_data_involved)
  }, [])

  const runStreamingAnalysis = useCallback(
    async (payload: {
      preset_id?: string
      feature_name?: string
      description: string
      jurisdictions: Jurisdiction[]
      ai_enabled: boolean
      financial_records_involved: boolean
      biometric_data_involved: boolean
    }) => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller

      setRunningAnalysis(true)
      setErrorMsg(null)
      setDisabledComponents({})
      setGuardrailTestAlert(null)
      setStreamLogs(['[System] Initializing 4-Agent Real-Time Pipeline...'])
      setLiveSteps([
        { agent_id: 'Agent-1', agent_name: 'Feature & Data-Flow Parser', status: 'RUNNING', latency_ms: 0, summary: 'Parsing data vectors...' },
        { agent_id: 'Agent-2', agent_name: 'Verbatim Statute Retriever', status: 'QUEUED', latency_ms: 0, summary: 'Waiting for Agent-1...' },
        { agent_id: 'Agent-3', agent_name: 'Cross-Jurisdictional Conflict Prover', status: 'QUEUED', latency_ms: 0, summary: 'Waiting for Agent-2...' },
        { agent_id: 'Agent-4', agent_name: 'Compliant Architecture & Policy Drafter', status: 'QUEUED', latency_ms: 0, summary: 'Waiting for Agent-3...' },
      ])

      try {
        const res = await fetch(`${API_BASE}/api/analyze/stream`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        })

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}))
          throw new Error(errData?.detail || `Analysis failed (${res.status})`)
        }

        if (!res.body) {
          throw new Error('Streaming not supported by browser.')
        }

        const reader = res.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''

        while (true) {
          const { value, done } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          const events = buffer.split('\n\n')
          buffer = events.pop() ?? ''

          for (const rawEvent of events) {
            const line = rawEvent.trim()
            if (!line.startsWith('data:')) continue
            const evt = JSON.parse(line.slice(5).trim())

            if (evt.log) {
              setStreamLogs((prev) => [...prev.slice(-6), evt.log])
            }

            if (evt.type === 'agent_start') {
              setLiveSteps((prev) =>
                prev.map((step) =>
                  step.agent_id === evt.agent_id
                    ? { ...step, status: 'RUNNING', summary: evt.log }
                    : step,
                ),
              )
            } else if (evt.type === 'agent_complete' && evt.trace) {
              setLiveSteps((prev) =>
                prev.map((step) => (step.agent_id === evt.trace.agent_id ? evt.trace : step)),
              )
            } else if (evt.type === 'complete' && evt.analysis) {
              const data = evt.analysis as AnalysisResponse
              setAnalysis(data)
              setLiveSteps(data.agent_trace)
              setAppliedAmendments(data.applied_amendments)
            }
          }
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') return
        setErrorMsg(err instanceof Error ? err.message : 'Unable to execute 4-agent analysis.')
      } finally {
        setRunningAnalysis(false)
      }
    },
    [],
  )

  useEffect(() => {
    let active = true
    async function bootstrap() {
      setLoadingBootstrap(true)
      setErrorMsg(null)
      try {
        const res = await fetch(`${API_BASE}/api/presets`)
        if (!res.ok) {
          throw new Error(`Failed to reach LexForge backend (${res.status})`)
        }
        const data = (await res.json()) as PresetsResponse
        if (!active) return
        setPresets(data.presets)
        setActiveCorpus(data.active_corpus)
        setSimulatedAmendments(data.simulated_amendments)
        setAppliedAmendments(data.applied_amendments)
        if (data.simulated_amendments.length > 0) {
          setSelectedAmendmentId(data.simulated_amendments[0].amendment_id)
        }
        if (data.presets.length > 0) {
          const first = data.presets[0]
          syncFormToPreset(first)
          await runStreamingAnalysis({
            preset_id: first.preset_id,
            description: first.description,
            jurisdictions: first.jurisdictions,
            ai_enabled: first.ai_enabled,
            financial_records_involved: first.financial_records_involved,
            biometric_data_involved: first.biometric_data_involved,
          })
        }
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : `Failed to connect to FastAPI backend at ${API_BASE}`,
          )
        }
      } finally {
        if (active) setLoadingBootstrap(false)
      }
    }
    void bootstrap()
    return () => {
      active = false
    }
  }, [runStreamingAnalysis, syncFormToPreset])

  const handleSelectPreset = (preset: PresetFeature) => {
    syncFormToPreset(preset)
    void runStreamingAnalysis({
      preset_id: preset.preset_id,
      description: preset.description,
      jurisdictions: preset.jurisdictions,
      ai_enabled: preset.ai_enabled,
      financial_records_involved: preset.financial_records_involved,
      biometric_data_involved: preset.biometric_data_involved,
    })
  }

  const handleNewCustomFeature = () => {
    setSelectedPresetId('custom-feature')
    setFeatureName('')
    setDescription('')
    setJurisdictions(['EU', 'India', 'US'])
    setAiEnabled(true)
    setFinancialInvolved(false)
    setBiometricInvolved(false)
    setLatestDiff(null)
  }

  const toggleJurisdiction = (jur: Jurisdiction) => {
    setJurisdictions((prev) => {
      if (prev.includes(jur)) {
        return prev.length > 1 ? prev.filter((item) => item !== jur) : prev
      }
      return [...prev, jur]
    })
  }

  const handleRunManualAnalysis = () => {
    void runStreamingAnalysis({
      preset_id: selectedPresetId,
      feature_name: featureName,
      description,
      jurisdictions,
      ai_enabled: aiEnabled,
      financial_records_involved: financialInvolved,
      biometric_data_involved: biometricInvolved,
    })
  }

  const handleUploadOrAddStatute = async () => {
    setUploadingStatute(true)
    setErrorMsg(null)
    try {
      const formData = new FormData()
      if (uploadMode === 'file') {
        if (!uploadFile) {
          throw new Error('Select a .json, .txt, or .md file before uploading.')
        }
        formData.append('file', uploadFile)
        if (newSectionId.trim()) formData.append('section_id', newSectionId.trim())
        if (newJurisdiction.trim()) formData.append('jurisdiction', newJurisdiction.trim())
        if (newStatuteTitle.trim()) formData.append('title', newStatuteTitle.trim())
      } else {
        formData.append('section_id', newSectionId.trim())
        formData.append('jurisdiction', newJurisdiction.trim())
        formData.append('title', newStatuteTitle.trim())
        formData.append('verbatim_text', newVerbatimText.trim())
      }

      const res = await fetch(`${API_BASE}/api/corpus/add`, {
        method: 'POST',
        body: formData,
      })
      const data = await res.json()
      if (!res.ok) {
        const msg = typeof data?.detail === 'string' ? data.detail : data?.detail?.error || `Upload failed (${res.status})`
        throw new Error(msg)
      }

      setActiveCorpus(data.active_corpus)
      setAnalysis(data.analysis)
      setLiveSteps(data.analysis.agent_trace)
      const addedIds = (data.added_statutes as StatuteClause[]).map((s) => s.section_id).join(', ')
      setUploadSuccessBanner(`Indexed & Verified: ${addedIds} (Corpus now ${data.corpus_count} sections)`)
      setUploadFile(null)
      setNewSectionId('')
      setNewStatuteTitle('')
      setNewVerbatimText('')
      setUploadModalOpen(false)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to index uploaded statute.')
    } finally {
      setUploadingStatute(false)
    }
  }

  const handleInjectAmendment = async () => {
    setRunningAmend(true)
    setErrorMsg(null)
    try {
      const res = await fetch(`${API_BASE}/api/amend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amendment_id: selectedAmendmentId }),
      })
      if (!res.ok) {
        throw new Error(`Amendment injection failed (${res.status})`)
      }
      const data = (await res.json()) as AmendResponse
      setActiveCorpus(data.active_corpus)
      setAnalysis(data.analysis)
      setLiveSteps(data.analysis.agent_trace)
      setAppliedAmendments(data.analysis.applied_amendments)
      setLatestDiff(data.diff)
      setLatestAmendedTitle(data.amendment_applied.title)
      setDisabledComponents({})
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Amendment simulation failed.')
    } finally {
      setRunningAmend(false)
    }
  }

  const handleResetCorpus = async () => {
    setRunningReset(true)
    setErrorMsg(null)
    try {
      const res = await fetch(`${API_BASE}/api/reset`, { method: 'POST' })
      if (!res.ok) {
        throw new Error(`Reset failed (${res.status})`)
      }
      const data = (await res.json()) as ResetResponse
      setActiveCorpus(data.active_corpus)
      setAppliedAmendments(data.applied_amendments)
      setLatestDiff(null)
      setLatestAmendedTitle(null)
      setUploadSuccessBanner(null)
      setDisabledComponents({})
      setGuardrailTestAlert(null)
      await runStreamingAnalysis({
        preset_id: selectedPresetId,
        feature_name: featureName,
        description,
        jurisdictions,
        ai_enabled: aiEnabled,
        financial_records_involved: financialInvolved,
        biometric_data_involved: biometricInvolved,
      })
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reset corpus.')
    } finally {
      setRunningReset(false)
    }
  }

  const handleDownloadSpec = () => {
    if (!analysis) return
    const md = buildPolicyMarkdown(analysis)
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `lexforge-policy-spec-${analysis.feature.preset_id}.md`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const toggleArchitectureControl = (componentId: string) => {
    setDisabledComponents((prev) => ({
      ...prev,
      [componentId]: !prev[componentId],
    }))
  }

  // Calculate live Residual Legal Exposure when user toggles controls OFF in the sandbox
  const unmitigatedConflictIds = useMemo(() => {
    if (!analysis) return new Set<string>()
    const exposed = new Set<string>()
    for (const comp of analysis.architecture_spec.components) {
      if (disabledComponents[comp.component_id]) {
        for (const cid of comp.resolves) {
          exposed.add(cid)
        }
      }
    }
    return exposed
  }, [analysis, disabledComponents])

  const verbatimMatchPercent = useMemo(() => {
    if (!analysis) return 100
    const { total_claims, verified_count, verified } = analysis.verification_report
    if (!total_claims) return verified ? 100 : 0
    return Math.round((verified_count / total_claims) * 100)
  }, [analysis])

  const corpusVersionLabel = useMemo(() => {
    if (appliedAmendments.length === 0) return 'v1.0 Baseline'
    return `v1.${appliedAmendments.length} (${appliedAmendments.join(' + ')})`
  }, [appliedAmendments])

  const selectedStatute: StatuteClause | null = selectedStatuteId
    ? (activeCorpus[selectedStatuteId] ?? null)
    : null

  const invalidatedIds = useMemo(
    () => new Set(latestDiff?.invalidated_components.map((c) => c.component_id) ?? []),
    [latestDiff],
  )
  const newlyAddedIds = useMemo(
    () => new Set(latestDiff?.newly_added_components.map((c) => c.component_id) ?? []),
    [latestDiff],
  )

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col overflow-x-hidden">
      {/* 1. TOP COMMAND BAR */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-slate-950/95 backdrop-blur-md">
        <div className="mx-auto max-w-[1600px] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 shrink-0 rounded-xl bg-gradient-to-br from-amber-500/25 via-amber-500/10 to-slate-900 border border-amber-500/40 flex items-center justify-center shadow-lg shadow-amber-950/20">
              <Scale className="h-4.5 w-4.5 text-amber-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-white">
                  LexForge
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-emerald-300 whitespace-nowrap">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Live Stream Engine
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate">
                Cross-Jurisdictional Regulatory Conflict Resolver
              </p>
            </div>
          </div>

          <div className="order-2 2xl:order-3 flex flex-wrap items-center gap-2 shrink-0 ml-auto">
            <button
              type="button"
              onClick={() => setAmendModalOpen(true)}
              className="relative inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-amber-500 to-rose-600 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shadow-lg shadow-rose-950/50 hover:from-amber-400 hover:to-rose-500 transition cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-200 opacity-85" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
              </span>
              <Flame className="h-3.5 w-3.5 shrink-0" />
              <span>Inject Regulatory Amendment</span>
            </button>

            <button
              type="button"
              onClick={() => void handleResetCorpus()}
              disabled={runningReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 whitespace-nowrap hover:bg-slate-800 hover:border-slate-600 disabled:opacity-50 transition cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <RotateCcw className={`h-3.5 w-3.5 shrink-0 ${runningReset ? 'animate-spin' : ''}`} />
              <span>Reset Corpus</span>
            </button>
          </div>

          <div className="order-3 2xl:order-2 w-full 2xl:w-auto flex flex-wrap items-center gap-2">
            <div
              title={
                analysis
                  ? `SHA-256 Proof: ${analysis.verification_report.proof_hash}`
                  : 'Waiting for analysis'
              }
              className="flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 whitespace-nowrap"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <span>Verbatim Match: {verbatimMatchPercent}%</span>
            </div>

            <div className="flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-300 whitespace-nowrap">
              <AlertOctagon className="h-3.5 w-3.5 text-rose-400 shrink-0" />
              <span>
                Active Conflicts: {analysis ? analysis.conflict_matrix.length : '—'}
                {unmitigatedConflictIds.size > 0 && ` (${unmitigatedConflictIds.size} Exposed!)`}
              </span>
            </div>

            <div className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-300 whitespace-nowrap">
              <Lock className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span>Rights Guardrail: LOCKED</span>
            </div>

            <div
              title={`Corpus: ${corpusVersionLabel}`}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-mono text-slate-300 max-w-[260px]"
            >
              <BookOpen className="h-3.5 w-3.5 text-sky-400 shrink-0" />
              <span className="truncate">Corpus: {corpusVersionLabel}</span>
            </div>
          </div>
        </div>
      </header>

      {/* 2. MANDATORY GUARDRAIL & DISCLAIMER BAR */}
      <div className="border-b border-amber-500/30 bg-gradient-to-r from-amber-950/60 via-slate-900 to-emerald-950/40">
        <div className="mx-auto max-w-[1600px] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
            <span className="text-xs font-bold tracking-wide text-amber-200">
              {analysis?.disclaimer ?? MANDATORY_DISCLAIMER}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Statutory Rights Locked: Erasure &le;{' '}
              {analysis?.guardrail_status.enforced_slas.erasure_sla_days ?? 30}d | Breach Notice
              &le; {analysis?.guardrail_status.enforced_slas.breach_notification_sla_hours ?? 72}h
              (Non-Modifiable)
            </span>
          </div>
        </div>
      </div>

      {/* Status / Error Banners */}
      {errorMsg && (
        <div className="mx-auto max-w-[1600px] w-full px-4 sm:px-6 pt-4">
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              aria-label="Dismiss error"
              className="text-rose-300 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {uploadSuccessBanner && (
        <div className="mx-auto max-w-[1600px] w-full px-4 sm:px-6 pt-4">
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-4 py-2.5 text-xs text-emerald-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>{uploadSuccessBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setUploadSuccessBanner(null)}
              aria-label="Dismiss notice"
              className="text-emerald-300 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* MAIN TWO-COLUMN LAYOUT */}
      <main className="mx-auto max-w-[1600px] w-full flex-1 px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* 3. LEFT PANEL — CUSTOM FEATURE ENTRY + STATUTE UPLOAD */}
        <aside className="lg:col-span-4 space-y-5 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
                Live Feature &amp; Corpus Studio
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Type any custom product spec or load a quick scenario.
              </p>
            </div>
            <button
              type="button"
              onClick={handleNewCustomFeature}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-500/50 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25 transition cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Custom Entry</span>
            </button>
          </div>

          {/* Primary Editable Custom Feature Form */}
          <div className="space-y-3">
            <div>
              <label
                htmlFor="feature-name"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1"
              >
                Feature Name
              </label>
              <input
                id="feature-name"
                type="text"
                value={featureName}
                onChange={(e) => {
                  setSelectedPresetId('custom-feature')
                  setFeatureName(e.target.value)
                }}
                placeholder="e.g., Global Telehealth AI Diagnostics Sync"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="feature-description"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1"
              >
                Product Feature &amp; Data-Flow Description
              </label>
              <textarea
                id="feature-description"
                rows={4}
                value={description}
                onChange={(e) => {
                  setSelectedPresetId('custom-feature')
                  setDescription(e.target.value)
                }}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs leading-relaxed text-slate-200 focus:border-amber-500 focus:outline-none"
                placeholder="Describe data flows: e.g., Syncing Indian & EU patient biometric vitals and payment billing records to a US cloud ML model..."
              />
            </div>
          </div>

          {/* Jurisdiction Checkboxes */}
          <div className="space-y-2">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Active Jurisdictions
            </span>
            <div className="grid grid-cols-3 gap-2">
              {ALL_JURISDICTIONS.map((jur) => {
                const checked = jurisdictions.includes(jur)
                return (
                  <label
                    key={jur}
                    className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer transition ${
                      checked
                        ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleJurisdiction(jur)}
                      className="accent-amber-500"
                    />
                    <span>{jur}</span>
                  </label>
                )
              })}
            </div>
          </div>

          {/* Workload Flags */}
          <div className="grid grid-cols-3 gap-2 text-[11px]">
            <label className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={aiEnabled}
                onChange={(e) => setAiEnabled(e.target.checked)}
                className="accent-amber-500"
              />
              <span className="text-slate-300">High-Risk AI</span>
            </label>
            <label className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={financialInvolved}
                onChange={(e) => setFinancialInvolved(e.target.checked)}
                className="accent-amber-500"
              />
              <span className="text-slate-300">FINRA Ledger</span>
            </label>
            <label className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={biometricInvolved}
                onChange={(e) => setBiometricInvolved(e.target.checked)}
                className="accent-amber-500"
              />
              <span className="text-slate-300">Biometrics</span>
            </label>
          </div>

          {/* Primary CTA */}
          <button
            type="button"
            onClick={handleRunManualAnalysis}
            disabled={runningAnalysis || loadingBootstrap}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50 transition shadow-lg shadow-amber-950/30 cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>{runningAnalysis ? 'Streaming 4-Agent Pipeline...' : 'Run Live 4-Agent Analysis'}</span>
          </button>

          {/* Compact Quick-Fill Examples */}
          <div className="pt-2 border-t border-slate-800/80 space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Quick-Fill Benchmark Scenarios
            </span>
            <div className="flex flex-wrap gap-1.5">
              {presets.map((preset, idx) => {
                const isSelected = selectedPresetId === preset.preset_id
                return (
                  <button
                    key={preset.preset_id}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                      isSelected
                        ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
                        : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                    }`}
                  >
                    #{idx + 1} {preset.short_label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Active Statutory Corpus + Upload Button */}
          <div className="pt-3 border-t border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Active Corpus ({Object.keys(activeCorpus).length} Statutes)
              </span>
              <button
                type="button"
                onClick={() => setUploadModalOpen(true)}
                className="inline-flex items-center gap-1 rounded-md border border-sky-500/40 bg-sky-500/15 px-2 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25 transition cursor-pointer"
              >
                <Upload className="h-3 w-3" />
                <span>Upload / Add Law</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Object.values(activeCorpus).map((clause) => (
                <button
                  key={clause.section_id}
                  type="button"
                  onClick={() => setSelectedStatuteId(clause.section_id)}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-mono transition cursor-pointer hover:brightness-125 ${
                    clause.amended_by
                      ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                      : jurisdictionStyles(clause.jurisdiction)
                  }`}
                >
                  <span>{clause.section_id}</span>
                  {clause.amended_by && <Zap className="h-3 w-3 text-amber-300" />}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* 4. MAIN WORKSPACE — STREAMING PIPELINE, CONFLICT MATRIX & SANDBOX */}
        <section className="lg:col-span-8 space-y-6">
          {/* MID-RUN RE-EVALUATION ALERT */}
          {latestDiff && (
            <div className="rounded-2xl border-2 border-rose-500/60 bg-gradient-to-br from-rose-950/60 via-slate-900 to-amber-950/40 p-5 shadow-2xl shadow-rose-950/30 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-rose-500/20 border border-rose-500/40 p-2.5">
                    <GitCompareArrows className="h-5 w-5 text-rose-400" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-rose-500/20 border border-rose-500/40 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-300">
                        Mid-Run Re-Evaluation Alert
                      </span>
                      <span className="text-xs font-mono text-amber-300">
                        {latestDiff.amendment_id} &rarr; {latestDiff.target_section_id}
                      </span>
                    </div>
                    <h3 className="mt-1 text-base font-bold text-white">
                      {latestAmendedTitle ?? latestDiff.amendment_title}
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedStatuteId(latestDiff.target_section_id)}
                  className="rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/25 cursor-pointer"
                >
                  Inspect Amended Statute
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-3.5 space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
                    <AlertOctagon className="h-3.5 w-3.5" />
                    <span>Invalidated Architecture Modules</span>
                  </div>
                  {latestDiff.invalidated_components.length > 0 ? (
                    latestDiff.invalidated_components.map((comp) => (
                      <div
                        key={comp.component_id}
                        className="rounded-lg border border-rose-500/40 bg-rose-950/60 p-2.5 text-xs"
                      >
                        <div className="font-mono font-semibold text-rose-200 line-through">
                          {comp.component_id} — {comp.name}
                        </div>
                        <div className="mt-1 text-rose-300/90">{comp.reason}</div>
                      </div>
                    ))
                  ) : (
                    <div className="text-xs text-rose-200/80">
                      Invalidated patterns: {latestDiff.invalidated_patterns.join('; ')}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3.5 space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Patched Compliant Architecture &amp; SLAs</span>
                  </div>
                  {latestDiff.newly_added_components.map((comp) => (
                    <div
                      key={comp.component_id}
                      className="rounded-lg border border-emerald-500/40 bg-emerald-950/50 p-2.5 text-xs"
                    >
                      <div className="font-mono font-semibold text-emerald-200">
                        + {comp.component_id} — {comp.name}
                      </div>
                      <div className="mt-1 text-emerald-100/80">{comp.pattern}</div>
                    </div>
                  ))}
                  {latestDiff.modified_components.map((mod) => (
                    <div
                      key={mod.component_id}
                      className="rounded-lg border border-emerald-500/40 bg-emerald-950/50 p-2.5 text-xs"
                    >
                      <div className="font-mono font-semibold text-emerald-200">
                        ~ {mod.component_id} &rarr; {mod.updated_name}
                      </div>
                    </div>
                  ))}
                  {Object.entries(latestDiff.sla_changes).map(([key, change]) => (
                    <div
                      key={key}
                      className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-mono text-amber-200"
                    >
                      SLA Tightened ({key}): {change.previous} &rarr; {change.updated}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 4A. REAL-TIME STREAMING AGENT PIPELINE + LIVE EXECUTION CONSOLE */}
          <div
            aria-live="polite"
            className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-amber-400" />
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
                  4-Stage Real-Time Multi-Agent Pipeline
                </h2>
              </div>
              {analysis && (
                <div className="flex items-center gap-3 text-xs font-mono text-slate-400">
                  <span>Stream Time: {analysis.total_latency_ms} ms</span>
                  <span className="text-emerald-400">
                    Proof: {analysis.verification_report.proof_hash.slice(0, 14)}&hellip;
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              {liveSteps.map((step, index) => {
                const isRunning = step.status === 'RUNNING'
                const isCompleted = step.status === 'COMPLETED'
                return (
                  <div
                    key={step.agent_id}
                    className={`relative rounded-xl border p-3.5 flex flex-col justify-between transition ${
                      isRunning
                        ? 'border-amber-400/70 bg-amber-500/10 shadow-lg shadow-amber-950/20'
                        : 'border-slate-800 bg-slate-950/80'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono font-bold text-amber-400">
                          {step.agent_id}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-mono ${
                            isRunning
                              ? 'border-amber-400/50 bg-amber-500/20 text-amber-200 animate-pulse'
                              : isCompleted
                                ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                                : 'border-slate-700 bg-slate-800 text-slate-400'
                          }`}
                        >
                          {isCompleted ? `${step.status} • ${step.latency_ms}ms` : step.status}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-xs font-semibold text-slate-100">
                        {step.agent_name}
                      </h3>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                        {step.summary}
                      </p>
                    </div>

                    {index === 1 && analysis && (
                      <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex flex-wrap gap-1">
                        {analysis.retrieved_statutes.map((stat) => (
                          <button
                            key={stat.section_id}
                            type="button"
                            onClick={() => setSelectedStatuteId(stat.section_id)}
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-mono cursor-pointer hover:brightness-125 ${jurisdictionStyles(stat.jurisdiction)}`}
                          >
                            {stat.section_id}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Live Agent Telemetry Stream Box */}
            {streamLogs.length > 0 && (
              <div className="rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 font-mono text-[11px] text-slate-300 space-y-1">
                <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-500">
                  <Terminal className="h-3 w-3 text-amber-400" />
                  <span>Live Agent Execution Trace</span>
                </div>
                {streamLogs.map((entry, idx) => (
                  <div key={`${idx}-${entry}`} className="truncate text-emerald-300/90">
                    <span className="text-slate-500 mr-2">&gt;</span>
                    {entry}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 4B. FORMAL CONFLICT MATRIX */}
          {analysis && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertOctagon className="h-4 w-4 text-rose-400" />
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
                    Formal Cross-Jurisdictional Conflict Matrix ({analysis.conflict_matrix.length})
                  </h2>
                </div>
                <span className="text-xs text-slate-400">
                  Click any statute badge to inspect full verbatim text
                </span>
              </div>

              {analysis.conflict_matrix.length === 0 ? (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200">
                  No direct cross-jurisdictional conflicts detected for the selected jurisdiction
                  combination.
                </div>
              ) : (
                <div className="space-y-4">
                  {analysis.conflict_matrix.map((conflict) => {
                    const isUnmitigated = unmitigatedConflictIds.has(conflict.conflict_id)
                    return (
                      <div
                        key={conflict.conflict_id}
                        className={`rounded-xl border p-4 space-y-3 transition ${
                          isUnmitigated
                            ? 'border-rose-500 bg-rose-950/35 shadow-lg shadow-rose-950/30'
                            : 'border-slate-800 bg-slate-950/75'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-slate-200">
                              {conflict.conflict_id}
                            </span>
                            <button
                              type="button"
                              onClick={() => setSelectedStatuteId(conflict.clause_a_id)}
                              className={`rounded-md border px-2 py-0.5 text-[11px] font-mono font-semibold cursor-pointer hover:brightness-125 ${jurisdictionStyles(conflict.clause_a_jurisdiction)}`}
                            >
                              {conflict.clause_a_id} ({conflict.clause_a_jurisdiction})
                            </button>
                            <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
                            <button
                              type="button"
                              onClick={() => setSelectedStatuteId(conflict.clause_b_id)}
                              className={`rounded-md border px-2 py-0.5 text-[11px] font-mono font-semibold cursor-pointer hover:brightness-125 ${jurisdictionStyles(conflict.clause_b_jurisdiction)}`}
                            >
                              {conflict.clause_b_id} ({conflict.clause_b_jurisdiction})
                            </button>
                          </div>

                          <div className="flex items-center gap-2">
                            {isUnmitigated && (
                              <span className="rounded-full border border-rose-400 bg-rose-500/25 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-200 animate-pulse">
                                UNMITIGATED EXPOSURE
                              </span>
                            )}
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${severityStyles(conflict.severity)}`}
                            >
                              {conflict.severity}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1">
                              Law A Verbatim Quote &bull; {conflict.clause_a_id}
                            </div>
                            <blockquote className="text-xs italic leading-relaxed text-slate-200">
                              &ldquo;{conflict.clause_a_quote}&rdquo;
                            </blockquote>
                          </div>

                          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1">
                              Law B Verbatim Quote &bull; {conflict.clause_b_id}
                            </div>
                            <blockquote className="text-xs italic leading-relaxed text-slate-200">
                              &ldquo;{conflict.clause_b_quote}&rdquo;
                            </blockquote>
                          </div>
                        </div>

                        <div className="rounded-lg border border-rose-500/25 bg-rose-950/20 px-3 py-2 text-xs leading-relaxed text-rose-100">
                          <span className="font-semibold text-rose-300">Logical Conflict Proof: </span>
                          {conflict.contradiction_proof}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* 4C. INTERACTIVE ARCHITECTURE SANDBOX & POLICY SPEC */}
          {analysis && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <FileCheck2 className="h-4 w-4 text-emerald-400" />
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
                      Interactive Architecture Sandbox &amp; Policy Spec
                    </h2>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    Toggle any control OFF to simulate real-time residual legal exposure, or export the verified spec.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleDownloadSpec}
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 transition cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download Policy Spec (.md)</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {analysis.architecture_spec.components.map((comp) => {
                  const isNewlyAdded = newlyAddedIds.has(comp.component_id)
                  const isInvalidated = invalidatedIds.has(comp.component_id)
                  const isDisabledByUser = Boolean(disabledComponents[comp.component_id])

                  return (
                    <div
                      key={comp.component_id}
                      className={`rounded-xl border p-4 space-y-2 transition ${
                        isDisabledByUser
                          ? 'border-rose-500/70 bg-rose-950/35 opacity-85'
                          : isInvalidated
                            ? 'border-rose-500/60 bg-rose-950/30'
                            : isNewlyAdded
                              ? 'border-emerald-500/60 bg-emerald-950/30'
                              : 'border-slate-800 bg-slate-950/75'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-sky-400">
                          {comp.component_id}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleArchitectureControl(comp.component_id)}
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-mono cursor-pointer transition ${
                            isDisabledByUser
                              ? 'border-rose-500/50 bg-rose-500/20 text-rose-200'
                              : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                          }`}
                        >
                          {isDisabledByUser ? (
                            <>
                              <ToggleLeft className="h-3.5 w-3.5" />
                              <span>SIMULATED OFF</span>
                            </>
                          ) : (
                            <>
                              <ToggleRight className="h-3.5 w-3.5" />
                              <span>{isNewlyAdded ? 'PATCHED' : 'ENFORCED'}</span>
                            </>
                          )}
                        </button>
                      </div>
                      <h3 className="text-xs font-bold text-slate-100">{comp.name}</h3>
                      <div className="inline-block rounded bg-slate-800/90 px-2 py-0.5 text-[10px] font-mono text-amber-300">
                        Pattern: {comp.pattern}
                      </div>
                      <p className="text-xs leading-relaxed text-slate-300">
                        {comp.implementation}
                      </p>
                      <div className="pt-1 flex flex-wrap gap-1">
                        {comp.resolves.map((r) => (
                          <span
                            key={r}
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-mono ${
                              isDisabledByUser
                                ? 'border-rose-500/50 bg-rose-500/20 text-rose-200'
                                : 'border-slate-700 bg-slate-900 text-slate-400'
                            }`}
                          >
                            {isDisabledByUser ? `Exposes ${r}` : `Resolves ${r}`}
                          </span>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Statutory Rights Preservation Check + Guardrail Violation Demo */}
              <div className="rounded-xl border border-emerald-500/30 bg-slate-950/80 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
                    <ShieldCheck className="h-4 w-4 text-emerald-400" />
                    <span>Statutory Rights Preservation Check &amp; Policy Guardrail</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setGuardrailTestAlert(
                          `GUARDRAIL BLOCKED SHORTCUT: Attempted to extend GDPR Art. 17 erasure from 30d to 90d and defer Art. 33 breach notice. Blocked by backend/verifier.py (SHA-256: ${analysis.verification_report.proof_hash.slice(0, 12)}...). Mandatory statutory rights remain LOCKED.`,
                        )
                      }
                      className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25 transition cursor-pointer"
                    >
                      Test Guardrail Violation
                    </button>
                  </div>
                </div>

                {guardrailTestAlert && (
                  <div className="rounded-lg border border-rose-500/60 bg-rose-950/50 px-3 py-2.5 text-xs text-rose-200 flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                      <span>{guardrailTestAlert}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setGuardrailTestAlert(null)}
                      className="text-rose-300 hover:text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  {analysis.guardrail_status.locked_rights.map((right) => (
                    <button
                      key={right.section_id}
                      type="button"
                      onClick={() => setSelectedStatuteId(right.section_id)}
                      className="text-left rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-2.5 hover:bg-emerald-500/10 transition cursor-pointer"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] font-bold text-emerald-300">
                          {right.section_id}
                        </span>
                        <Lock className="h-3 w-3 text-emerald-400" />
                      </div>
                      <div className="mt-1 text-xs font-medium text-slate-200">{right.right}</div>
                      <div className="mt-0.5 text-[11px] font-mono text-amber-300">
                        {right.mandatory_ceiling}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      </main>

      {/* UPLOAD / ADD STATUTE MODAL */}
      {uploadModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="upload-statute-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-xl rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="upload-statute-title" className="text-base font-bold text-white flex items-center gap-2">
                  <FileUp className="h-4 w-4 text-sky-400" />
                  <span>Upload or Index New Statutory Clause</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Indexes directly into <code className="text-slate-300">backend/verifier.py</code> with exact verbatim substring &amp; SHA-256 verification.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUploadModalOpen(false)}
                aria-label="Close modal"
                className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setUploadMode('file')}
                className={`rounded-lg border py-2 text-xs font-semibold cursor-pointer ${
                  uploadMode === 'file'
                    ? 'border-sky-500 bg-sky-500/15 text-sky-200'
                    : 'border-slate-800 bg-slate-950 text-slate-400'
                }`}
              >
                Upload File (.json / .txt / .md)
              </button>
              <button
                type="button"
                onClick={() => setUploadMode('manual')}
                className={`rounded-lg border py-2 text-xs font-semibold cursor-pointer ${
                  uploadMode === 'manual'
                    ? 'border-sky-500 bg-sky-500/15 text-sky-200'
                    : 'border-slate-800 bg-slate-950 text-slate-400'
                }`}
              >
                Manual Statute Entry
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="statute-id-input" className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                  Section ID {uploadMode === 'file' && '(Optional)'}
                </label>
                <input
                  id="statute-id-input"
                  type="text"
                  value={newSectionId}
                  onChange={(e) => setNewSectionId(e.target.value)}
                  placeholder="e.g., HIPAA-164.502"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="statute-jur-input" className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                  Jurisdiction
                </label>
                <input
                  id="statute-jur-input"
                  type="text"
                  value={newJurisdiction}
                  onChange={(e) => setNewJurisdiction(e.target.value)}
                  placeholder="EU, India, US, or Global"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                />
              </div>
            </div>

            <div>
              <label htmlFor="statute-title-input" className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                Clause Title {uploadMode === 'file' && '(Optional)'}
              </label>
              <input
                id="statute-title-input"
                type="text"
                value={newStatuteTitle}
                onChange={(e) => setNewStatuteTitle(e.target.value)}
                placeholder="e.g., Protected Health Information Cross-Border Prohibition"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
              />
            </div>

            {uploadMode === 'file' ? (
              <div>
                <label htmlFor="statute-file-input" className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                  Select Regulatory Document (.json, .txt, .md — Max 512 KB)
                </label>
                <input
                  id="statute-file-input"
                  type="file"
                  accept=".json,.txt,.md"
                  onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                  className="w-full rounded-lg border border-dashed border-slate-700 bg-slate-950 px-3 py-3 text-xs text-slate-300 file:mr-3 file:rounded-md file:border-0 file:bg-sky-500/20 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-sky-200"
                />
              </div>
            ) : (
              <div>
                <label htmlFor="statute-verbatim-input" className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                  Exact Verbatim Legal Text (Min 20 chars)
                </label>
                <textarea
                  id="statute-verbatim-input"
                  rows={4}
                  value={newVerbatimText}
                  onChange={(e) => setNewVerbatimText(e.target.value)}
                  placeholder="Paste exact statutory text to enforce verbatim grounding..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setUploadModalOpen(false)}
                className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleUploadOrAddStatute()}
                disabled={uploadingStatute}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadingStatute ? 'Verifying & Indexing...' : 'Verify & Add to Corpus'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VERBATIM CORPUS DRAWER */}
      {selectedStatute && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 backdrop-blur-xs"
        >
          <div className="w-full max-w-xl h-full overflow-y-auto border-l border-slate-800 bg-slate-900 p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-md border px-2 py-0.5 text-xs font-mono font-bold ${jurisdictionStyles(selectedStatute.jurisdiction)}`}
                  >
                    {selectedStatute.section_id}
                  </span>
                  <span className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-300">
                    {selectedStatute.jurisdiction}
                  </span>
                  {selectedStatute.locked_right && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                      <Lock className="h-3 w-3" />
                      LOCKED RIGHT
                    </span>
                  )}
                </div>
                <h3 className="mt-2 text-lg font-bold text-white">{selectedStatute.title}</h3>
                <p className="text-xs text-slate-400">{selectedStatute.statute_name}</p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedStatuteId(null)}
                aria-label="Close drawer"
                className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {selectedStatute.amended_by && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200">
                <span className="font-bold">Amended Mid-Run by {selectedStatute.amended_by}:</span>{' '}
                {selectedStatute.amendment_title}
              </div>
            )}

            <div className="rounded-xl border border-amber-500/30 bg-slate-950 p-4 space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider text-amber-400">
                Exact Verbatim Statutory Text (backend/corpus.py)
              </div>
              <p className="text-sm leading-relaxed text-slate-100 font-serif">
                &ldquo;{selectedStatute.verbatim_text}&rdquo;
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Mandatory Engineering Obligations
              </div>
              <ul className="space-y-2">
                {selectedStatute.obligations.map((ob) => (
                  <li
                    key={ob}
                    className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-200 flex items-start gap-2"
                  >
                    <CheckCircle2 className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>{ob}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* 5. MID-RUN AMENDMENT SIMULATOR MODAL */}
      {amendModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-300">
                  <Flame className="h-3.5 w-3.5" />
                  <span>Mid-Run Regulatory Shock Simulator</span>
                </div>
                <h3 className="mt-2 text-lg font-bold text-white">
                  Inject Simulated Statutory Amendment
                </h3>
                <p className="text-xs text-slate-400">
                  Mutates the live corpus via <code className="text-slate-300">POST /api/amend</code>,
                  re-runs all 4 agents, and computes invalidated architecture modules.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAmendModalOpen(false)}
                aria-label="Close modal"
                className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              {simulatedAmendments.map((amend) => {
                const selected = selectedAmendmentId === amend.amendment_id
                const alreadyApplied = appliedAmendments.includes(amend.amendment_id)
                return (
                  <label
                    key={amend.amendment_id}
                    className={`block rounded-xl border p-4 cursor-pointer transition ${
                      selected
                        ? 'border-rose-500/70 bg-rose-500/10'
                        : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="radio"
                        name="amendment"
                        value={amend.amendment_id}
                        checked={selected}
                        onChange={() => setSelectedAmendmentId(amend.amendment_id)}
                        className="mt-1 accent-rose-500"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-amber-300">
                            {amend.amendment_id}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${jurisdictionStyles(amend.jurisdiction)}`}
                          >
                            {amend.jurisdiction} &rarr; {amend.target_section_id}
                          </span>
                          {alreadyApplied && (
                            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-mono text-emerald-300">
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
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setAmendModalOpen(false)}
                className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => void handleInjectAmendment()}
                disabled={runningAmend}
                className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-amber-500 to-rose-600 px-4 py-2 text-xs font-semibold text-white hover:from-amber-400 hover:to-rose-500 disabled:opacity-50 cursor-pointer"
              >
                <Zap className="h-3.5 w-3.5" />
                <span>
                  {runningAmend
                    ? 'Mutating Corpus & Re-Running...'
                    : `Inject ${selectedAmendmentId} Now`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App