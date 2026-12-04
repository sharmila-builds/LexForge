"""FastAPI backend for LexForge — Cross-Jurisdictional Regulatory Conflict Resolver."""

from __future__ import annotations

import copy
import time
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from backend.corpus import (
    DISCLAIMER_TEXT,
    PRESET_FEATURES,
    SIMULATED_AMENDMENTS,
    apply_amendment_to_corpus,
    get_baseline_corpus,
)
from backend.verifier import enforce_rights_guardrail, verify_citations


class AnalyzeRequest(BaseModel):
    preset_id: Optional[str] = Field(
        default=None,
        description="ID of a preset feature from PRESET_FEATURES. Optional if custom fields are provided.",
    )
    feature_name: Optional[str] = Field(default=None, description="Custom feature name.")
    description: Optional[str] = Field(default=None, description="Custom feature description.")
    jurisdictions: Optional[List[str]] = Field(
        default=None, description="Target jurisdictions, e.g. ['EU', 'India', 'US']."
    )
    data_flows: Optional[List[str]] = Field(
        default=None, description="List of data-flow descriptions."
    )
    ai_enabled: Optional[bool] = Field(default=True, description="Whether high-risk AI is used.")
    financial_records_involved: Optional[bool] = Field(
        default=True, description="Whether regulated financial records are processed."
    )
    biometric_data_involved: Optional[bool] = Field(
        default=False, description="Whether biometric data is processed."
    )


class AmendRequest(BaseModel):
    amendment_id: str = Field(..., description="Simulated amendment ID, e.g. AMEND-IN-01.")


class AppState:
    """Thread-safe-by-design single-process deterministic state for LexForge."""

    def __init__(self) -> None:
        self.active_corpus: Dict[str, Dict[str, Any]] = get_baseline_corpus()
        self.applied_amendments: List[str] = []
        self.last_feature_payload: Dict[str, Any] = copy.deepcopy(PRESET_FEATURES[0])
        self.last_analysis: Optional[Dict[str, Any]] = None


STATE = AppState()

app = FastAPI(
    title="LexForge — Cross-Jurisdictional Regulatory Conflict Resolver",
    version="1.0.0",
    description="Deterministic compliance-engineering conflict prover & architecture synthesizer.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _resolve_feature_spec(request: AnalyzeRequest) -> Dict[str, Any]:
    """Resolve either a preset feature or a custom feature request into a normalized spec."""
    if request.preset_id:
        for preset in PRESET_FEATURES:
            if preset["preset_id"] == request.preset_id:
                resolved = copy.deepcopy(preset)
                if request.jurisdictions:
                    resolved["jurisdictions"] = request.jurisdictions
                if request.data_flows:
                    resolved["data_flows"] = request.data_flows
                if request.description:
                    resolved["description"] = request.description
                return resolved
        raise HTTPException(status_code=404, detail=f"Unknown preset_id: {request.preset_id}")

    if request.feature_name or request.jurisdictions or request.data_flows:
        return {
            "preset_id": "custom-feature",
            "name": request.feature_name or "Custom Cross-Jurisdictional Feature",
            "short_label": request.feature_name or "Custom Feature",
            "jurisdictions": request.jurisdictions or ["EU", "India", "US"],
            "risk_tier": "Custom Assessment",
            "description": request.description
            or "Custom cross-border product feature evaluated for statutory conflicts.",
            "data_flows": request.data_flows
            or [
                "Cross-border customer identity PII replication",
                "Centralized AI model training and bias logging",
                "Immutable financial audit trail storage",
            ],
            "ai_enabled": True if request.ai_enabled is None else request.ai_enabled,
            "financial_records_involved": (
                True
                if request.financial_records_involved is None
                else request.financial_records_involved
            ),
            "biometric_data_involved": bool(request.biometric_data_involved),
        }

    return copy.deepcopy(PRESET_FEATURES[0])


def _extract_verbatim_quote(
    active_corpus: Dict[str, Dict[str, Any]], section_id: str, candidates: List[str]
) -> str:
    """Return the first exact substring candidate present in active_corpus[section_id]['verbatim_text']."""
    text = active_corpus[section_id]["verbatim_text"]
    for candidate in candidates:
        if candidate in text:
            return candidate
    return text


def _agent_1_parse_feature(feature: Dict[str, Any]) -> Dict[str, Any]:
    """Agent 1: Parse product feature into structured data categories, transfer vectors, and triggers."""
    t0 = time.perf_counter()
    jurisdictions = list(dict.fromkeys(feature.get("jurisdictions", [])))
    flows_text = " ".join(feature.get("data_flows", [])).lower() + " " + feature.get("description", "").lower()

    data_categories: List[str] = ["Personal Identity Data (PII)"]
    if feature.get("financial_records_involved") or any(
        kw in flows_text for kw in ("financial", "payment", "trade", "wealth", "finra", "ledger", "fraud")
    ):
        data_categories.append("Regulated Financial & Transaction Records")
    if feature.get("biometric_data_involved") or any(
        kw in flows_text for kw in ("biometric", "facial", "liveness", "aadhaar")
    ):
        data_categories.append("Special-Category Biometric Vectors")
    if feature.get("ai_enabled") or any(kw in flows_text for kw in ("ai", "ml", "model", "scoring", "bias")):
        data_categories.append("High-Risk AI Training & Inference Telemetry")

    cross_border_transfers: List[Dict[str, str]] = []
    if "India" in jurisdictions and ("US" in jurisdictions or "EU" in jurisdictions):
        cross_border_transfers.append(
            {
                "source": "India",
                "destination": "US / EU Central Lake" if "US" in jurisdictions else "EU AI Cluster",
                "payload": "Payment/Identity Telemetry & Model Gradients",
                "risk": "Direct localization & zero-export exposure under DPDP Sec. 16",
            }
        )
    if "EU" in jurisdictions and "US" in jurisdictions:
        cross_border_transfers.append(
            {
                "source": "EU",
                "destination": "US Parent Cloud",
                "payload": "EU Customer KYC, Financial Audit & AI Logs",
                "risk": "Extra-territorial US CLOUD Act compulsion vs. GDPR erasure & sovereignty",
            }
        )
    if "EU" in jurisdictions and "India" in jurisdictions and "US" not in jurisdictions:
        cross_border_transfers.append(
            {
                "source": "India <-> EU",
                "destination": "Shared Biometric Verification Cluster",
                "payload": "Biometric Templates & Liveness Telemetry",
                "risk": "Biometric localization vs. cross-border AI deduplication & erasure",
            }
        )

    elapsed_ms = round((time.perf_counter() - t0) * 1000, 3)
    return {
        "parsed": {
            "feature_id": feature.get("preset_id", "custom-feature"),
            "feature_name": feature["name"],
            "jurisdictions": jurisdictions,
            "data_categories": data_categories,
            "cross_border_transfers": cross_border_transfers,
            "ai_enabled": bool(feature.get("ai_enabled", False)),
            "financial_records_involved": bool(feature.get("financial_records_involved", False)),
            "biometric_data_involved": bool(feature.get("biometric_data_involved", False)),
        },
        "trace": {
            "agent_id": "Agent-1",
            "agent_name": "Feature & Data-Flow Parser",
            "status": "COMPLETED",
            "latency_ms": elapsed_ms,
            "summary": (
                f"Parsed {len(jurisdictions)} jurisdictions ({', '.join(jurisdictions)}), "
                f"{len(data_categories)} regulated data categories, and {len(cross_border_transfers)} cross-border vectors."
            ),
        },
    }


def _agent_2_retrieve_statutes(
    parsed: Dict[str, Any], active_corpus: Dict[str, Dict[str, Any]]
) -> Dict[str, Any]:
    """Agent 2: Retrieve applicable statutes and exact verbatim quotes from active_corpus."""
    t0 = time.perf_counter()
    jurisdictions = set(parsed["jurisdictions"])
    retrieved: List[Dict[str, Any]] = []

    quote_candidates: Dict[str, List[str]] = {
        "GDPR-ART-17": [
            "the controller shall have the obligation to erase personal data without undue delay, and in any event within 30 days (one month) of receipt of the request"
        ],
        "GDPR-ART-33": [
            "not later than 24 hours after having become aware of it, notify the personal data breach to the supervisory authority competent in accordance with Article 55",
            "not later than 72 hours after having become aware of it, notify the personal data breach to the supervisory authority competent in accordance with Article 55",
        ],
        "DPDP-SEC-16": [
            "sectoral regulators mandate strict zero-export domestic data localization requiring all personal data, derived behavioral or payment telemetry, biometric embeddings, and unaggregated model training gradients to be stored and processed exclusively on servers located within India with zero cross-border telemetry egress.",
            "sectoral regulators may mandate strict domestic data localization requiring critical personal data and payment or identity telemetry to be stored and processed exclusively on servers located within India.",
        ],
        "CLOUD-ACT-2713": [
            "disclose the contents of a wire or electronic communication and any record or other information pertaining to a customer or subscriber within such provider's possession, custody, or control, regardless of whether such communication, record, or other information is located within or outside of the United States."
        ],
        "FINRA-RULE-4511": [
            "preserve for a period of not less than 6 years in an immutable, non-rewriteable, non-erasable US-accessible regulatory escrow all financial transaction records, unredacted raw AI scoring audit logs, customer account communications, and order audit trails.",
            "preserve for a period of not less than 6 years in an immutable, non-rewriteable, non-erasable format all financial transaction records, customer account communications, and order audit trails.",
        ],
        "EU-AI-ACT-ART-10": [
            "examination in view of possible biases that are likely to affect the health and safety of persons, have a negative impact on fundamental rights or lead to discrimination prohibited under Union law, supported by strict data governance and auditable bias monitoring logs."
        ],
    }

    for section_id, clause in active_corpus.items():
        if clause["jurisdiction"] not in jurisdictions:
            continue
        if section_id == "FINRA-RULE-4511" and not parsed["financial_records_involved"]:
            continue
        if section_id == "EU-AI-ACT-ART-10" and not parsed["ai_enabled"]:
            continue

        verbatim_quote = _extract_verbatim_quote(
            active_corpus, section_id, quote_candidates.get(section_id, [])
        )
        retrieved.append(
            {
                "section_id": section_id,
                "jurisdiction": clause["jurisdiction"],
                "statute_name": clause["statute_name"],
                "title": clause["title"],
                "category": clause["category"],
                "locked_right": bool(clause.get("locked_right", False)),
                "amended_by": clause.get("amended_by"),
                "verbatim_quote": verbatim_quote,
                "sla_hours": clause.get("sla_hours"),
                "sla_days": clause.get("sla_days"),
            }
        )

    elapsed_ms = round((time.perf_counter() - t0) * 1000, 3)
    return {
        "retrieved_statutes": retrieved,
        "trace": {
            "agent_id": "Agent-2",
            "agent_name": "Verbatim Statute Retriever",
            "status": "COMPLETED",
            "latency_ms": elapsed_ms,
            "summary": f"Retrieved {len(retrieved)} applicable statutory clauses with exact verbatim substrings.",
        },
    }


def _agent_3_prove_conflicts(
    parsed: Dict[str, Any],
    retrieved_statutes: List[Dict[str, Any]],
    active_corpus: Dict[str, Dict[str, Any]],
) -> Dict[str, Any]:
    """Agent 3: Deterministically prove cross-jurisdictional logical contradictions."""
    t0 = time.perf_counter()
    by_id = {item["section_id"]: item for item in retrieved_statutes}
    conflicts: List[Dict[str, Any]] = []

    in_zero_export = bool(active_corpus["DPDP-SEC-16"].get("amended_by") == "AMEND-IN-01")
    eu_24h_breach = bool(active_corpus["GDPR-ART-33"].get("amended_by") == "AMEND-EU-02")
    us_raw_escrow = bool(active_corpus["FINRA-RULE-4511"].get("amended_by") == "AMEND-US-03")

    if "GDPR-ART-17" in by_id and "FINRA-RULE-4511" in by_id:
        proof_detail = (
            "Logical Contradiction (Deontic Conflict: Obligatory Erase(PII, t<=30d) ∧ Obligatory Retain_Immutable(Record, t>=6y)): "
            "GDPR-ART-17 mandates irreversible erasure of personal data within 30 days of request, whereas FINRA-RULE-4511 "
            "mandates non-erasable WORM retention of transaction and customer records for 6 years."
        )
        if us_raw_escrow:
            proof_detail += (
                " [AMEND-US-03 ESCALATION]: Unredacted raw AI scoring audit log escrow prevents simple schema-level PII exclusion "
                "unless cryptographic key-shredding decouples subject identity keys from immutable ledger commitments."
            )
        conflicts.append(
            {
                "conflict_id": "CONF-EU-US-01",
                "clause_a_id": "GDPR-ART-17",
                "clause_a_jurisdiction": "EU",
                "clause_a_quote": by_id["GDPR-ART-17"]["verbatim_quote"],
                "clause_b_id": "FINRA-RULE-4511",
                "clause_b_jurisdiction": "US",
                "clause_b_quote": by_id["FINRA-RULE-4511"]["verbatim_quote"],
                "severity": "CRITICAL",
                "contradiction_proof": proof_detail,
                "affected_component_ids": ["COMP-CRYPTO-SHRED", "COMP-US-AUDIT-ESCROW"],
            }
        )

    if "DPDP-SEC-16" in by_id and "CLOUD-ACT-2713" in by_id:
        proof_detail = (
            "Logical Contradiction (Sovereign Compulsion Conflict: Forbidden Egress(India_Data) ∧ Obligatory Disclose_Extraterritorial(Data)): "
            "DPDP-SEC-16 requires India personal data and payment/identity telemetry to remain stored and processed exclusively "
            "within India, while CLOUD-ACT-2713 compels a US-controlled provider to disclose records within its custody or control "
            "regardless of physical location."
        )
        if in_zero_export:
            proof_detail += (
                " [AMEND-IN-01 ESCALATION]: Strict Zero-Export Telemetry Mandate extends prohibition to derived telemetry, "
                "biometric embeddings, and unaggregated model gradients—eliminating US control-plane visibility."
            )
        conflicts.append(
            {
                "conflict_id": "CONF-IN-US-02",
                "clause_a_id": "DPDP-SEC-16",
                "clause_a_jurisdiction": "India",
                "clause_a_quote": by_id["DPDP-SEC-16"]["verbatim_quote"],
                "clause_b_id": "CLOUD-ACT-2713",
                "clause_b_jurisdiction": "US",
                "clause_b_quote": by_id["CLOUD-ACT-2713"]["verbatim_quote"],
                "severity": "CRITICAL",
                "contradiction_proof": proof_detail,
                "affected_component_ids": ["COMP-REGIONAL-SHARD", "COMP-FEDERATED-AI"],
            }
        )

    if "DPDP-SEC-16" in by_id and "EU-AI-ACT-ART-10" in by_id:
        severity = "CRITICAL" if in_zero_export else "HIGH"
        proof_detail = (
            "Logical Contradiction (Localization vs. Centralized AI Bias Governance: Exclusive_Local(India_Telemetry) ∧ "
            "Auditable_Dataset_Governance(HighRisk_AI)): EU-AI-ACT-ART-10 mandates representative dataset examination and "
            "auditable bias monitoring across AI training/validation pipelines, while DPDP-SEC-16 blocks exporting Indian "
            "identity/biometric/payment telemetry to foreign EU or US training lakes."
        )
        if in_zero_export:
            proof_detail += (
                " [AMEND-IN-01 ACTIVE]: Zero-export telemetry ban prohibits even pseudonymized vector or raw gradient export; "
                "only zero-knowledge attestations and differentially private federated summaries may cross borders."
            )
        conflicts.append(
            {
                "conflict_id": "CONF-IN-EU-03",
                "clause_a_id": "DPDP-SEC-16",
                "clause_a_jurisdiction": "India",
                "clause_a_quote": by_id["DPDP-SEC-16"]["verbatim_quote"],
                "clause_b_id": "EU-AI-ACT-ART-10",
                "clause_b_jurisdiction": "EU",
                "clause_b_quote": by_id["EU-AI-ACT-ART-10"]["verbatim_quote"],
                "severity": severity,
                "contradiction_proof": proof_detail,
                "affected_component_ids": ["COMP-FEDERATED-AI", "COMP-ZKP-ATTEST"],
            }
        )

    if "GDPR-ART-17" in by_id and "EU-AI-ACT-ART-10" in by_id:
        conflicts.append(
            {
                "conflict_id": "CONF-EU-EU-04",
                "clause_a_id": "GDPR-ART-17",
                "clause_a_jurisdiction": "EU",
                "clause_a_quote": by_id["GDPR-ART-17"]["verbatim_quote"],
                "clause_b_id": "EU-AI-ACT-ART-10",
                "clause_b_jurisdiction": "EU",
                "clause_b_quote": by_id["EU-AI-ACT-ART-10"]["verbatim_quote"],
                "severity": "HIGH",
                "contradiction_proof": (
                    "Intra-EU Tension (Erasure <=30d ∧ Continuous Bias Audit Lineage): GDPR-ART-17 requires erasing "
                    "subject PII within 30 days, whereas EU-AI-ACT-ART-10 requires auditable bias monitoring logs over "
                    "training/validation datasets—requiring unlinkable cryptographic demographic cohorts rather than retained PII."
                ),
                "affected_component_ids": ["COMP-CRYPTO-SHRED", "COMP-ZKP-ATTEST"],
            }
        )

    if "GDPR-ART-33" in by_id and ("CLOUD-ACT-2713" in by_id or "DPDP-SEC-16" in by_id):
        sla_hours = int(active_corpus["GDPR-ART-33"].get("sla_hours", 72))
        partner_id = "CLOUD-ACT-2713" if "CLOUD-ACT-2713" in by_id else "DPDP-SEC-16"
        partner_jur = by_id[partner_id]["jurisdiction"]
        severity = "CRITICAL" if eu_24h_breach else "MEDIUM"
        conflicts.append(
            {
                "conflict_id": "CONF-EU-SLA-05",
                "clause_a_id": "GDPR-ART-33",
                "clause_a_jurisdiction": "EU",
                "clause_a_quote": by_id["GDPR-ART-33"]["verbatim_quote"],
                "clause_b_id": partner_id,
                "clause_b_jurisdiction": partner_jur,
                "clause_b_quote": by_id[partner_id]["verbatim_quote"],
                "severity": severity,
                "contradiction_proof": (
                    f"Operational & Sovereign Conflict (Notify_EU <= {sla_hours}h ∧ Cross-Border Telemetry/Subpoena Hold): "
                    f"GDPR-ART-33 enforces a strict {sla_hours}-hour supervisory breach notification clock, which conflicts "
                    f"with cross-border forensic log freezes or localization boundaries preventing raw incident telemetry export."
                ),
                "affected_component_ids": ["COMP-BREACH-ORCHESTRATOR"],
            }
        )

    if us_raw_escrow and "FINRA-RULE-4511" in by_id and "EU-AI-ACT-ART-10" in by_id:
        conflicts.append(
            {
                "conflict_id": "CONF-US-EU-06",
                "clause_a_id": "FINRA-RULE-4511",
                "clause_a_jurisdiction": "US",
                "clause_a_quote": by_id["FINRA-RULE-4511"]["verbatim_quote"],
                "clause_b_id": "EU-AI-ACT-ART-10",
                "clause_b_jurisdiction": "EU",
                "clause_b_quote": by_id["EU-AI-ACT-ART-10"]["verbatim_quote"],
                "severity": "HIGH",
                "contradiction_proof": (
                    "Amendment Conflict ([AMEND-US-03] Raw US Escrow ∧ EU AI Governance Separation): Mandatory US-accessible "
                    "raw AI scoring log escrow under amended FINRA-RULE-4511 must be strictly scoped to US-nexus accounts "
                    "so EU subject PII is never co-mingled into US raw escrow."
                ),
                "affected_component_ids": ["COMP-US-AUDIT-ESCROW", "COMP-REGIONAL-SHARD"],
            }
        )

    elapsed_ms = round((time.perf_counter() - t0) * 1000, 3)
    return {
        "conflict_matrix": conflicts,
        "trace": {
            "agent_id": "Agent-3",
            "agent_name": "Cross-Jurisdictional Conflict Prover",
            "status": "COMPLETED",
            "latency_ms": elapsed_ms,
            "summary": f"Proved {len(conflicts)} formal cross-jurisdictional conflicts across retrieved statutes.",
        },
    }


def _agent_4_draft_architecture(
    parsed: Dict[str, Any],
    conflicts: List[Dict[str, Any]],
    active_corpus: Dict[str, Dict[str, Any]],
) -> Dict[str, Any]:
    """Agent 4: Synthesize legally defensible technical architecture + non-weakening policy spec."""
    t0 = time.perf_counter()
    jurisdictions = set(parsed["jurisdictions"])
    in_zero_export = bool(active_corpus["DPDP-SEC-16"].get("amended_by") == "AMEND-IN-01")
    eu_24h_breach = bool(active_corpus["GDPR-ART-33"].get("amended_by") == "AMEND-EU-02")
    us_raw_escrow = bool(active_corpus["FINRA-RULE-4511"].get("amended_by") == "AMEND-US-03")

    breach_sla_hours = int(active_corpus["GDPR-ART-33"].get("sla_hours", 72))
    erasure_sla_days = int(active_corpus["GDPR-ART-17"].get("sla_days", 30))

    components: List[Dict[str, Any]] = [
        {
            "component_id": "COMP-REGIONAL-SHARD",
            "name": "Sovereign Regional Data Sharding & Independent Trustee Key Custody",
            "pattern": "Regional Data Sharding + Split-Custody HSM",
            "resolves": ["CONF-IN-US-02", "CONF-US-EU-06"],
            "implementation": (
                "Partition storage and compute into physically isolated EU (Frankfurt), India (Mumbai), "
                "and US (us-east) sovereign shards. India and EU shards operate under local legal entities "
                "with independent HSM root keys outside US parent 'possession, custody, or control' under "
                "18 U.S.C. § 2713."
            ),
            "status": "ACTIVE",
        },
    ]

    if "EU" in jurisdictions or parsed["financial_records_involved"]:
        components.append(
            {
                "component_id": "COMP-CRYPTO-SHRED",
                "name": "Per-Subject Ephemeral Crypto-Shredding over Immutable Ledger Commitments",
                "pattern": "Crypto-Shredding + Blinded WORM Commitments",
                "resolves": ["CONF-EU-US-01", "CONF-EU-EU-04"],
                "implementation": (
                    "Encrypt all PII attributes stored inside 6-year FINRA Rule 4511 WORM financial ledgers "
                    "using per-data-subject DEKs stored in a regional EU Key Vault. Executing GDPR Art. 17 "
                    f"erasure (<= {erasure_sla_days} days) destroys the subject DEK, rendering ledger PII "
                    "cryptographically irrecoverable while preserving immutable accounting hashes and audit integrity."
                ),
                "status": "ACTIVE",
            }
        )

    if parsed["ai_enabled"]:
        if in_zero_export and "India" in jurisdictions:
            components.append(
                {
                    "component_id": "COMP-IN-AIRGAPPED-ML",
                    "name": "India Air-Gapped In-Country Model Execution & Zero-Egress Boundary",
                    "pattern": "Air-Gapped Regional Inference + Zero-Export Egress Proxy",
                    "resolves": ["CONF-IN-US-02", "CONF-IN-EU-03"],
                    "implementation": (
                        "Under AMEND-IN-01, abolish all cross-border telemetry replication, pseudonymized feature "
                        "streaming, and raw gradient export from India. Train and serve the India fraud/KYC model "
                        "entirely on Mumbai sovereign GPUs; only signed binary compliance attestations cross out."
                    ),
                    "status": "ACTIVE",
                }
            )
        else:
            components.append(
                {
                    "component_id": "COMP-FEDERATED-AI",
                    "name": "Federated Learning & Differentially Private Telemetry Aggregation",
                    "pattern": "Federated Learning + Differential Privacy",
                    "resolves": ["CONF-IN-US-02", "CONF-IN-EU-03"],
                    "implementation": (
                        "Execute AI model training locally inside each regional shard. Exchange only clipped, "
                        "differentially private weight updates (epsilon <= 1.0) rather than raw PII or device telemetry."
                    ),
                    "status": "ACTIVE",
                }
            )

        components.append(
            {
                "component_id": "COMP-ZKP-ATTEST",
                "name": "Zero-Knowledge Bias & Compliance Proof Verifier",
                "pattern": "Zero-Knowledge Proofs (zk-SNARK Fairness Attestations)",
                "resolves": ["CONF-IN-EU-03", "CONF-EU-EU-04"],
                "implementation": (
                    "Generate verifiable zero-knowledge proofs attesting that regional models satisfy EU AI Act "
                    "Art. 10 demographic parity and bias thresholds without exporting protected raw cohorts or "
                    "retaining erasable PII in bias audit logs."
                ),
                "status": "ACTIVE",
            }
        )

    if us_raw_escrow and "US" in jurisdictions and parsed["financial_records_involved"]:
        components.append(
            {
                "component_id": "COMP-US-AUDIT-ESCROW",
                "name": "US-Nexus Isolated 6-Year Raw AI Audit Log Escrow",
                "pattern": "Jurisdiction-Scoped WORM Regulatory Escrow",
                "resolves": ["CONF-EU-US-01", "CONF-US-EU-06"],
                "implementation": (
                    "Under AMEND-US-03, route unredacted raw AI scoring inputs and financial decision logs "
                    "for US-nexus accounts exclusively into a US-domiciled SEC 17a-4 / FINRA 4511 WORM escrow "
                    "vault, strictly blocking EU/India subject records from entering the raw US escrow."
                ),
                "status": "ACTIVE",
            }
        )

    if "EU" in jurisdictions:
        breach_pattern = (
            "Real-Time 24h Automated Supervisory Incident Orchestrator"
            if eu_24h_breach
            else "Automated 72h Regional Breach Telemetry Orchestrator"
        )
        breach_impl = (
            f"Deploy regional SIEM anomaly detectors emitting zero-PII breach manifests to the EU DPO "
            f"console within 4 hours, triggering automated Article 33 supervisory filing within the "
            f"mandatory <= {breach_sla_hours}-hour ceiling without exporting foreign raw logs."
        )
        components.append(
            {
                "component_id": "COMP-BREACH-ORCHESTRATOR",
                "name": breach_pattern,
                "pattern": f"Automated <= {breach_sla_hours}h Breach Clock SLA Engine",
                "resolves": ["CONF-EU-SLA-05"],
                "implementation": breach_impl,
                "status": "ACTIVE",
            }
        )

    policy_spec = {
        "draft_notice": DISCLAIMER_TEXT,
        "statutory_slas": {
            "erasure_sla_days": erasure_sla_days,
            "breach_notification_sla_hours": breach_sla_hours,
            "financial_worm_retention_years": 6 if parsed["financial_records_involved"] else 0,
        },
        "mandatory_controls": [
            f"Enforce GDPR Art. 17 erasure & per-subject crypto-shredding completion within <= {erasure_sla_days} days without exception.",
            f"Enforce GDPR Art. 33 supervisory authority breach notification within <= {breach_sla_hours} hours of awareness.",
            "Enforce India DPDP Sec. 16 regional residency"
            + (" with zero telemetry/gradient egress (AMEND-IN-01)." if in_zero_export else " for localized personal/payment data."),
            "Prevent US parent administrative key custody over non-US shards to mitigate CLOUD Act § 2713 compulsion conflicts.",
            "Maintain EU AI Act Art. 10 bias audit proofs via unlinkable zk-SNARK attestations"
            + (" and US-only raw AI escrow (AMEND-US-03)." if us_raw_escrow else "."),
        ],
        "prohibited_shortcuts": [
            "No soft-delete-only substitutes for GDPR Art. 17 erasure.",
            "No deferral or extension of statutory breach notification clocks.",
            "No cross-border raw PII pooling into single global US data lakes.",
        ],
    }

    elapsed_ms = round((time.perf_counter() - t0) * 1000, 3)
    return {
        "architecture_spec": {
            "summary": (
                f"Synthesized {len(components)} sovereign engineering controls resolving "
                f"{len(conflicts)} cross-jurisdictional conflicts under {len(jurisdictions)} regulatory regimes."
            ),
            "components": components,
            "policy_spec": policy_spec,
        },
        "trace": {
            "agent_id": "Agent-4",
            "agent_name": "Compliant Architecture & Policy Drafter",
            "status": "COMPLETED",
            "latency_ms": elapsed_ms,
            "summary": f"Generated {len(components)} architectural controls and validated non-weakening policy spec.",
        },
    }


def _run_pipeline(
    feature: Dict[str, Any], active_corpus: Dict[str, Dict[str, Any]], applied_amendments: List[str]
) -> Dict[str, Any]:
    """Execute the full 4-stage multi-agent pipeline plus deterministic verification and guardrail checks."""
    pipeline_t0 = time.perf_counter()

    stage_1 = _agent_1_parse_feature(feature)
    stage_2 = _agent_2_retrieve_statutes(stage_1["parsed"], active_corpus)
    stage_3 = _agent_3_prove_conflicts(stage_1["parsed"], stage_2["retrieved_statutes"], active_corpus)
    stage_4 = _agent_4_draft_architecture(stage_1["parsed"], stage_3["conflict_matrix"], active_corpus)

    # Collect every cited statutory claim from Agent 2 and Agent 3 for programmatic substring verification
    claims_to_verify: List[Dict[str, Any]] = []
    for stat in stage_2["retrieved_statutes"]:
        claims_to_verify.append(
            {
                "claim_label": f"Retrieved:{stat['section_id']}",
                "section_id": stat["section_id"],
                "verbatim_quote": stat["verbatim_quote"],
            }
        )
    for conf in stage_3["conflict_matrix"]:
        claims_to_verify.append(
            {
                "claim_label": f"{conf['conflict_id']}:ClauseA",
                "section_id": conf["clause_a_id"],
                "verbatim_quote": conf["clause_a_quote"],
            }
        )
        claims_to_verify.append(
            {
                "claim_label": f"{conf['conflict_id']}:ClauseB",
                "section_id": conf["clause_b_id"],
                "verbatim_quote": conf["clause_b_quote"],
            }
        )

    verification_report = verify_citations(claims_to_verify, active_corpus)
    if not verification_report["verified"]:
        raise HTTPException(
            status_code=500,
            detail={
                "error": "Citation verification failed — unverified statutory claim detected.",
                "verification_report": verification_report,
            },
        )

    guardrail_status = enforce_rights_guardrail(stage_4["architecture_spec"], active_corpus)
    if not guardrail_status["guardrail_passed"]:
        raise HTTPException(
            status_code=500,
            detail={
                "error": "Hard Statutory Rights Guardrail failed.",
                "guardrail_status": guardrail_status,
            },
        )

    total_latency_ms = round((time.perf_counter() - pipeline_t0) * 1000, 3)

    return {
        "disclaimer": DISCLAIMER_TEXT,
        "feature": feature,
        "parsed_feature": stage_1["parsed"],
        "retrieved_statutes": stage_2["retrieved_statutes"],
        "conflict_matrix": stage_3["conflict_matrix"],
        "architecture_spec": stage_4["architecture_spec"],
        "verification_report": verification_report,
        "guardrail_status": guardrail_status,
        "applied_amendments": list(applied_amendments),
        "agent_trace": [
            stage_1["trace"],
            stage_2["trace"],
            stage_3["trace"],
            stage_4["trace"],
        ],
        "total_latency_ms": total_latency_ms,
    }


def _compute_amendment_diff(
    previous: Dict[str, Any],
    updated: Dict[str, Any],
    amendment: Dict[str, Any],
) -> Dict[str, Any]:
    """Compute a detailed diff between pre-amendment and post-amendment architecture & conflicts."""
    prev_comps = {c["component_id"]: c for c in previous["architecture_spec"]["components"]}
    curr_comps = {c["component_id"]: c for c in updated["architecture_spec"]["components"]}

    invalidated_components: List[Dict[str, Any]] = []
    for cid, comp in prev_comps.items():
        if cid not in curr_comps:
            invalidated_components.append(
                {
                    "component_id": cid,
                    "name": comp["name"],
                    "pattern": comp["pattern"],
                    "reason": f"Invalidated by {amendment['amendment_id']} ({amendment['title']}).",
                }
            )
        elif prev_comps[cid]["implementation"] != curr_comps[cid]["implementation"]:
            invalidated_components.append(
                {
                    "component_id": cid,
                    "name": comp["name"],
                    "pattern": comp["pattern"],
                    "reason": f"Baseline SLA/design invalidated and superseded under {amendment['amendment_id']}.",
                }
            )

    newly_added_components = [
        curr_comps[cid] for cid in curr_comps if cid not in prev_comps
    ]
    modified_components = [
        {
            "component_id": cid,
            "previous_name": prev_comps[cid]["name"],
            "updated_name": curr_comps[cid]["name"],
            "updated_implementation": curr_comps[cid]["implementation"],
        }
        for cid in curr_comps
        if cid in prev_comps and prev_comps[cid]["implementation"] != curr_comps[cid]["implementation"]
    ]

    prev_confs = {c["conflict_id"]: c for c in previous["conflict_matrix"]}
    curr_confs = {c["conflict_id"]: c for c in updated["conflict_matrix"]}

    new_conflicts = [curr_confs[cid] for cid in curr_confs if cid not in prev_confs]
    escalated_conflicts = [
        {
            "conflict_id": cid,
            "previous_severity": prev_confs[cid]["severity"],
            "updated_severity": curr_confs[cid]["severity"],
            "updated_proof": curr_confs[cid]["contradiction_proof"],
        }
        for cid in curr_confs
        if cid in prev_confs
        and (
            prev_confs[cid]["severity"] != curr_confs[cid]["severity"]
            or prev_confs[cid]["contradiction_proof"] != curr_confs[cid]["contradiction_proof"]
        )
    ]

    prev_slas = previous["architecture_spec"]["policy_spec"]["statutory_slas"]
    curr_slas = updated["architecture_spec"]["policy_spec"]["statutory_slas"]
    sla_changes = {
        k: {"previous": prev_slas[k], "updated": curr_slas[k]}
        for k in curr_slas
        if prev_slas.get(k) != curr_slas.get(k)
    }

    return {
        "amendment_id": amendment["amendment_id"],
        "amendment_title": amendment["title"],
        "target_section_id": amendment["target_section_id"],
        "invalidated_patterns": amendment.get("invalidated_patterns", []),
        "invalidated_components": invalidated_components,
        "newly_added_components": newly_added_components,
        "modified_components": modified_components,
        "new_conflicts": new_conflicts,
        "escalated_conflicts": escalated_conflicts,
        "sla_changes": sla_changes,
        "previous_proof_hash": previous["verification_report"]["proof_hash"],
        "updated_proof_hash": updated["verification_report"]["proof_hash"],
    }


@app.get("/api/presets")
def get_presets() -> Dict[str, Any]:
    """Return preset features, the active statute corpus, and available simulated amendments."""
    return {
        "disclaimer": DISCLAIMER_TEXT,
        "presets": PRESET_FEATURES,
        "active_corpus": STATE.active_corpus,
        "simulated_amendments": SIMULATED_AMENDMENTS,
        "applied_amendments": STATE.applied_amendments,
    }


@app.post("/api/analyze")
def analyze_feature(request: AnalyzeRequest) -> Dict[str, Any]:
    """Execute the 4-stage multi-agent regulatory conflict & architecture pipeline."""
    feature = _resolve_feature_spec(request)
    STATE.last_feature_payload = copy.deepcopy(feature)
    result = _run_pipeline(feature, STATE.active_corpus, STATE.applied_amendments)
    STATE.last_analysis = copy.deepcopy(result)
    return result


@app.post("/api/amend")
def amend_corpus(request: AmendRequest) -> Dict[str, Any]:
    """Inject a simulated regulatory amendment mid-run, re-run the pipeline, and return an architectural diff."""
    baseline_feature = copy.deepcopy(STATE.last_feature_payload or PRESET_FEATURES[0])
    previous_analysis = (
        copy.deepcopy(STATE.last_analysis)
        if STATE.last_analysis is not None
        else _run_pipeline(baseline_feature, STATE.active_corpus, STATE.applied_amendments)
    )

    try:
        mutation = apply_amendment_to_corpus(STATE.active_corpus, request.amendment_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    STATE.active_corpus = mutation["corpus"]
    if request.amendment_id not in STATE.applied_amendments:
        STATE.applied_amendments.append(request.amendment_id)

    updated_analysis = _run_pipeline(
        baseline_feature, STATE.active_corpus, STATE.applied_amendments
    )
    STATE.last_analysis = copy.deepcopy(updated_analysis)

    diff = _compute_amendment_diff(previous_analysis, updated_analysis, mutation["amendment"])
    return {
        "disclaimer": DISCLAIMER_TEXT,
        "amendment_applied": mutation["amendment"],
        "diff": diff,
        "analysis": updated_analysis,
        "active_corpus": STATE.active_corpus,
    }


@app.post("/api/reset")
def reset_corpus() -> Dict[str, Any]:
    """Reset the active statute corpus and applied amendments back to baseline."""
    STATE.active_corpus = get_baseline_corpus()
    STATE.applied_amendments = []
    STATE.last_analysis = None
    return {
        "disclaimer": DISCLAIMER_TEXT,
        "status": "RESET_TO_BASELINE",
        "applied_amendments": [],
        "active_corpus": STATE.active_corpus,
    }
