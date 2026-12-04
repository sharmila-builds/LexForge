export type Jurisdiction = 'EU' | 'India' | 'US'
export type StatuteJurisdiction = Jurisdiction | 'Global'
export type ConflictSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM'
export type AgentStepStatus = 'COMPLETED' | 'RUNNING' | 'FAILED'

export interface StatuteClause {
  section_id: string
  jurisdiction: StatuteJurisdiction | string
  statute_name: string
  title: string
  category: string
  locked_right: boolean
  custom_uploaded?: boolean
  verbatim_text: string
  obligations: string[]
  sla_days?: number
  sla_hours?: number
  retention_years?: number
  amended_by?: string
  amendment_title?: string
}

export interface PresetFeature {
  preset_id: string
  name: string
  short_label: string
  jurisdictions: Jurisdiction[]
  risk_tier: string
  description: string
  data_flows: string[]
  ai_enabled: boolean
  financial_records_involved: boolean
  biometric_data_involved: boolean
}

export interface SimulatedAmendment {
  amendment_id: string
  title: string
  jurisdiction: Jurisdiction | string
  target_section_id: string
  effective_status: string
  summary: string
  amended_verbatim_text: string
  new_sla_hours?: number
  invalidated_patterns: string[]
}

export interface PresetsResponse {
  disclaimer: string
  presets: PresetFeature[]
  active_corpus: Record<string, StatuteClause>
  simulated_amendments: SimulatedAmendment[]
  applied_amendments: string[]
}

export interface AgentTraceStep {
  agent_id: string
  agent_name: string
  status: AgentStepStatus
  latency_ms: number
  summary: string
}

export interface RetrievedStatute {
  section_id: string
  jurisdiction: string
  statute_name: string
  title: string
  category: string
  locked_right: boolean
  custom_uploaded?: boolean
  amended_by?: string | null
  verbatim_quote: string
  sla_hours?: number | null
  sla_days?: number | null
}

export interface ConflictItem {
  conflict_id: string
  clause_a_id: string
  clause_a_jurisdiction: string
  clause_a_quote: string
  clause_b_id: string
  clause_b_jurisdiction: string
  clause_b_quote: string
  severity: ConflictSeverity
  contradiction_proof: string
  affected_component_ids: string[]
}

export interface ArchitectureComponent {
  component_id: string
  name: string
  pattern: string
  resolves: string[]
  implementation: string
  status: string
}

export interface PolicySpec {
  draft_notice: string
  statutory_slas: {
    erasure_sla_days: number
    breach_notification_sla_hours: number
    financial_worm_retention_years: number
  }
  mandatory_controls: string[]
  prohibited_shortcuts: string[]
}

export interface VerificationRecord {
  index: number
  claim_label: string
  section_id: string
  jurisdiction: string
  match_span: [number, number]
  quote_sha256: string
  status: string
}

export interface FailedClaim {
  index?: number
  claim_label?: string
  section_id?: string | null
  verbatim_quote?: string
  reason: string
}

export interface VerificationReport {
  verified: boolean
  total_claims: number
  verified_count: number
  failed_claims: FailedClaim[]
  records: VerificationRecord[]
  corpus_digest: string
  algorithm: string
  proof_hash: string
}

export interface LockedRight {
  section_id: string
  right: string
  mandatory_ceiling: string
  status: string
}

export interface GuardrailStatus {
  guardrail_passed: boolean
  locked_rights: LockedRight[]
  violations: string[]
  enforced_slas: {
    erasure_sla_days: number
    breach_notification_sla_hours: number
  }
}

export interface CrossBorderTransfer {
  source: string
  destination: string
  payload: string
  risk: string
}

export interface ParsedFeature {
  feature_id: string
  feature_name: string
  jurisdictions: string[]
  data_categories: string[]
  cross_border_transfers: CrossBorderTransfer[]
  ai_enabled: boolean
  financial_records_involved: boolean
  biometric_data_involved: boolean
}

export interface AnalyzePayload {
  preset_id?: string | null
  feature_name?: string
  description: string
  jurisdictions: Jurisdiction[]
  ai_enabled: boolean
  financial_records_involved: boolean
  biometric_data_involved: boolean
}

export interface AnalysisResponse {
  disclaimer: string
  feature: PresetFeature
  parsed_feature: ParsedFeature
  retrieved_statutes: RetrievedStatute[]
  conflict_matrix: ConflictItem[]
  architecture_spec: {
    summary: string
    components: ArchitectureComponent[]
    policy_spec: PolicySpec
  }
  verification_report: VerificationReport
  guardrail_status: GuardrailStatus
  applied_amendments: string[]
  agent_trace: AgentTraceStep[]
  total_latency_ms: number
}

export interface InvalidatedComponent {
  component_id: string
  name: string
  pattern: string
  reason: string
}

export interface ModifiedComponent {
  component_id: string
  previous_name: string
  updated_name: string
  updated_implementation: string
}

export interface EscalatedConflict {
  conflict_id: string
  previous_severity: ConflictSeverity
  updated_severity: ConflictSeverity
  updated_proof: string
}

export interface AmendmentDiff {
  amendment_id: string
  amendment_title: string
  target_section_id: string
  invalidated_patterns: string[]
  invalidated_components: InvalidatedComponent[]
  newly_added_components: ArchitectureComponent[]
  modified_components: ModifiedComponent[]
  new_conflicts: ConflictItem[]
  escalated_conflicts: EscalatedConflict[]
  sla_changes: Record<string, { previous: number; updated: number }>
  previous_proof_hash: string
  updated_proof_hash: string
}

export interface AmendResponse {
  disclaimer: string
  amendment_applied: SimulatedAmendment
  diff: AmendmentDiff
  analysis: AnalysisResponse
  active_corpus: Record<string, StatuteClause>
}

export interface AddCorpusResponse {
  disclaimer: string
  added_statutes: StatuteClause[]
  corpus_count: number
  verification_report: VerificationReport
  active_corpus: Record<string, StatuteClause>
  analysis: AnalysisResponse
}

export interface ResetResponse {
  disclaimer: string
  status: string
  applied_amendments: string[]
  active_corpus: Record<string, StatuteClause>
}
