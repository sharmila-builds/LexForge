import type { AnalysisResponse, ConflictSeverity } from './types'

export const API_BASE = 'http://localhost:8000'
export const MANDATORY_DISCLAIMER =
  'COMPLIANCE-ENGINEERING DRAFT ONLY — NOT FORMAL LEGAL COUNSEL'

export const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950'

export function severityStyles(severity: ConflictSeverity | string): string {
  switch (severity.toUpperCase()) {
    case 'CRITICAL':
      return 'bg-rose-500/20 text-rose-200 border-rose-400/50'
    case 'HIGH':
      return 'bg-amber-500/20 text-amber-200 border-amber-400/50'
    default:
      return 'bg-sky-500/20 text-sky-200 border-sky-400/50'
  }
}

export function jurisdictionStyles(jurisdiction: string): string {
  switch (jurisdiction) {
    case 'EU':
      return 'bg-indigo-500/20 text-indigo-200 border-indigo-400/45'
    case 'India':
      return 'bg-orange-500/20 text-orange-200 border-orange-400/45'
    case 'US':
      return 'bg-cyan-500/20 text-cyan-200 border-cyan-400/45'
    default:
      return 'bg-violet-500/20 text-violet-200 border-violet-400/45'
  }
}

export function buildPolicyMarkdown(analysis: AnalysisResponse): string {
  const { feature, verification_report, guardrail_status, conflict_matrix, architecture_spec } =
    analysis
  const slas = architecture_spec.policy_spec.statutory_slas

  return [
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
  ].join('\n')
}
