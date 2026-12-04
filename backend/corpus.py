"""Deterministic statutory corpus, preset engineering features, and simulated regulatory amendments for LexForge."""

from __future__ import annotations

import copy
import re
from typing import Any, Dict, List, Optional, Tuple

DISCLAIMER_TEXT = "COMPLIANCE-ENGINEERING DRAFT ONLY — NOT FORMAL LEGAL COUNSEL"
MAX_UPLOAD_BYTES = 512 * 1024  # 512 KB strict upload ceiling
ALLOWED_UPLOAD_EXTENSIONS = {".json", ".txt", ".md"}
_CONTROL_CHAR_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_SECTION_ID_RE = re.compile(r"^[A-Za-z0-9._-]{2,64}$")

STATUTE_CORPUS: Dict[str, Dict[str, Any]] = {
    "GDPR-ART-17": {
        "section_id": "GDPR-ART-17",
        "jurisdiction": "EU",
        "statute_name": "Regulation (EU) 2016/679 (General Data Protection Regulation)",
        "title": "Right to Erasure ('Right to be Forgotten') within 30 Days",
        "category": "erasure",
        "locked_right": True,
        "sla_days": 30,
        "verbatim_text": (
            "The data subject shall have the right to obtain from the controller the erasure of "
            "personal data concerning him or her without undue delay and the controller shall have "
            "the obligation to erase personal data without undue delay, and in any event within 30 days "
            "(one month) of receipt of the request, where the personal data are no longer necessary in "
            "relation to the purposes for which they were collected or the data subject withdraws consent "
            "and there is no overriding legal ground for the processing."
        ),
        "obligations": [
            "Erase personal data without undue delay and within 30 days of verified data subject request.",
            "Propagate erasure across downstream replicas, analytics stores, and derived identity profiles.",
        ],
    },
    "GDPR-ART-33": {
        "section_id": "GDPR-ART-33",
        "jurisdiction": "EU",
        "statute_name": "Regulation (EU) 2016/679 (General Data Protection Regulation)",
        "title": "72-Hour Supervisory Breach Notification",
        "category": "breach_notification",
        "locked_right": True,
        "sla_hours": 72,
        "verbatim_text": (
            "In the case of a personal data breach, the controller shall without undue delay and, "
            "where feasible, not later than 72 hours after having become aware of it, notify the "
            "personal data breach to the supervisory authority competent in accordance with Article 55, "
            "unless the personal data breach is unlikely to result in a risk to the rights and freedoms "
            "of natural persons."
        ),
        "obligations": [
            "Notify competent EU supervisory authority within 72 hours of becoming aware of a personal data breach.",
            "Maintain automated detection and incident telemetry sufficient to meet the 72-hour statutory clock.",
        ],
    },
    "DPDP-SEC-16": {
        "section_id": "DPDP-SEC-16",
        "jurisdiction": "India",
        "statute_name": "India Digital Personal Data Protection Act, 2023",
        "title": "Cross-Border Transfer Restriction & Data Localization",
        "category": "localization",
        "locked_right": False,
        "verbatim_text": (
            "The Central Government may, by notification, restrict the transfer of personal data by a "
            "Data Fiduciary for processing to such country or territory outside India as may be so "
            "notified, and sectoral regulators may mandate strict domestic data localization requiring "
            "critical personal data and payment or identity telemetry to be stored and processed "
            "exclusively on servers located within India."
        ),
        "obligations": [
            "Enforce strict territorial boundaries on personal data and localized identity/payment records within India.",
            "Block unauthorized cross-border replication to restricted jurisdictions or foreign centralized data lakes.",
        ],
    },
    "CLOUD-ACT-2713": {
        "section_id": "CLOUD-ACT-2713",
        "jurisdiction": "US",
        "statute_name": "US Clarifying Lawful Overseas Use of Data (CLOUD) Act, 18 U.S.C. § 2713",
        "title": "Mandatory Extra-Territorial Subpoena Disclosure",
        "category": "disclosure",
        "locked_right": False,
        "verbatim_text": (
            "A provider of electronic communication service or remote computing service shall comply "
            "with the obligations of this chapter to preserve, backup, or disclose the contents of a "
            "wire or electronic communication and any record or other information pertaining to a "
            "customer or subscriber within such provider's possession, custody, or control, regardless "
            "of whether such communication, record, or other information is located within or outside "
            "of the United States."
        ),
        "obligations": [
            "US-parented or US-controlled service providers must disclose records within their possession, custody, or control under valid US warrant or subpoena regardless of storage location.",
            "Eliminate single-entity US administrative key custody over foreign localized data shards to avoid conflicting sovereign compulsion.",
        ],
    },
    "FINRA-RULE-4511": {
        "section_id": "FINRA-RULE-4511",
        "jurisdiction": "US",
        "statute_name": "US Financial Industry Regulatory Authority (FINRA) Rule 4511 & SEC Rule 17a-4",
        "title": "Immutable 6-Year Financial Record Retention",
        "category": "retention",
        "locked_right": False,
        "retention_years": 6,
        "verbatim_text": (
            "Each member shall make and preserve books and records as required under the FINRA rules, "
            "the Exchange Act and the applicable Exchange Act rules, and shall preserve for a period "
            "of not less than 6 years in an immutable, non-rewriteable, non-erasable format all "
            "financial transaction records, customer account communications, and order audit trails."
        ),
        "obligations": [
            "Retain financial transaction records, account ledgers, and order audit trails in immutable WORM storage for at least 6 years.",
            "Prevent silent alteration or destructive deletion of regulated financial ledger entries.",
        ],
    },
    "EU-AI-ACT-ART-10": {
        "section_id": "EU-AI-ACT-ART-10",
        "jurisdiction": "EU",
        "statute_name": "Regulation (EU) 2024/1689 (EU Artificial Intelligence Act)",
        "title": "Strict Data Governance & Bias Audit Logging",
        "category": "ai_governance",
        "locked_right": True,
        "verbatim_text": (
            "High-risk AI systems which make use of techniques involving the training of AI models "
            "with data shall be developed on the basis of training, validation and testing data sets "
            "that meet quality criteria including examination in view of possible biases that are "
            "likely to affect the health and safety of persons, have a negative impact on fundamental "
            "rights or lead to discrimination prohibited under Union law, supported by strict data "
            "governance and auditable bias monitoring logs."
        ),
        "obligations": [
            "Maintain verifiable data lineage, representative dataset governance, and bias audit logs for high-risk AI scoring models.",
            "Ensure auditability of AI decision inputs and bias mitigation without exporting restricted foreign raw PII.",
        ],
    },
}

PRESET_FEATURES: List[Dict[str, Any]] = [
    {
        "preset_id": "global-ai-fraud-engine",
        "name": "Global AI Fraud & Identity Engine [EU + India + US]",
        "short_label": "Global AI Fraud & Identity Engine",
        "jurisdictions": ["EU", "India", "US"],
        "risk_tier": "Critical — High-Risk AI + Financial + Cross-Border PII",
        "description": (
            "Real-time global fraud scoring and identity verification platform ingesting EU, Indian, "
            "and US customer PII, payment telemetry, device fingerprints, and AI training datasets into "
            "a unified US-managed cloud data lake with 6-year financial audit logs."
        ),
        "data_flows": [
            "EU customer identity PII & behavioral fraud signals replicated to central US analytics cluster",
            "India payment & identity telemetry streamed to US-hosted ML training pipeline",
            "US FINRA-regulated transaction fraud decisions written to immutable 6-year ledger",
            "High-risk AI fraud model continuously retrained on raw cross-border PII & bias audit logs",
        ],
        "ai_enabled": True,
        "financial_records_involved": True,
        "biometric_data_involved": False,
    },
    {
        "preset_id": "cross-border-wealth-robo-advisor",
        "name": "Cross-Border Wealth Robo-Advisor [EU + US]",
        "short_label": "Cross-Border Wealth Robo-Advisor",
        "jurisdictions": ["EU", "US"],
        "risk_tier": "High — Fiduciary Financial AI + Dual-Sovereign Custody",
        "description": (
            "Automated portfolio management and suitability advisory platform serving EU retail "
            "investors through a US SEC/FINRA-registered parent broker-dealer, storing suitability "
            "AI logs, KYC profiles, and trade execution trails in shared US-EU databases."
        ),
        "data_flows": [
            "EU investor KYC records and wealth profiles backed up to US broker-dealer cloud",
            "AI portfolio suitability recommendations logged alongside investor identifiers for bias audits",
            "Trade orders, advisory disclosures, and suitability logs locked in 6-year WORM retention",
            "Automated incident alerting routed via regional SOC queues",
        ],
        "ai_enabled": True,
        "financial_records_involved": True,
        "biometric_data_involved": False,
    },
    {
        "preset_id": "biometric-instant-kyc",
        "name": "Biometric Instant KYC Onboarding [EU + India]",
        "short_label": "Biometric Instant KYC Onboarding",
        "jurisdictions": ["EU", "India"],
        "risk_tier": "High — Special Category Biometric Data + Localization",
        "description": (
            "Instant cross-border onboarding service capturing facial liveness vectors, government ID "
            "scans, and AI anti-spoofing scores for EU and Indian residents, sharing telemetry across "
            "regional verification clusters for global model tuning."
        ),
        "data_flows": [
            "Indian resident facial biometrics and Aadhaar/ID verification telemetry exported to EU AI cluster",
            "EU resident biometric templates retained in shared identity deduplication store",
            "High-risk AI liveness & anti-spoofing classifier logs demographic error rates for bias audits",
            "Security incident triage synchronized across regional engineering teams",
        ],
        "ai_enabled": True,
        "financial_records_involved": False,
        "biometric_data_involved": True,
    },
]

SIMULATED_AMENDMENTS: List[Dict[str, Any]] = [
    {
        "amendment_id": "AMEND-IN-01",
        "title": "India Strict Zero-Export Telemetry Mandate",
        "jurisdiction": "India",
        "target_section_id": "DPDP-SEC-16",
        "effective_status": "Immediate Emergency Rulemaking",
        "summary": (
            "Expands DPDP Sec. 16 localization to prohibit exporting even pseudonymized payment "
            "telemetry, device fingerprints, biometric embeddings, or raw model gradients outside India."
        ),
        "amended_verbatim_text": (
            "The Central Government may, by notification, restrict the transfer of personal data by a "
            "Data Fiduciary for processing to such country or territory outside India as may be so "
            "notified, and sectoral regulators mandate strict zero-export domestic data localization "
            "requiring all personal data, derived behavioral or payment telemetry, biometric embeddings, "
            "and unaggregated model training gradients to be stored and processed exclusively on servers "
            "located within India with zero cross-border telemetry egress."
        ),
        "invalidated_patterns": [
            "Cross-border telemetry replication",
            "Centralized global AI model training on exported India feature vectors",
            "Pseudonymized India-to-US/EU telemetry streaming",
        ],
    },
    {
        "amendment_id": "AMEND-EU-02",
        "title": "24-Hour Critical Financial Breach Window",
        "jurisdiction": "EU",
        "target_section_id": "GDPR-ART-33",
        "effective_status": "Critical Infrastructure Directive Override",
        "summary": (
            "Tightens EU GDPR Art. 33 breach notification deadline from 72 hours to 24 hours for "
            "AI-enabled financial, identity, and payment controllers."
        ),
        "amended_verbatim_text": (
            "In the case of a personal data breach affecting financial, payment, or high-risk identity "
            "systems, the controller shall without undue delay and, where feasible, not later than "
            "24 hours after having become aware of it, notify the personal data breach to the supervisory "
            "authority competent in accordance with Article 55, unless the personal data breach is "
            "unlikely to result in a risk to the rights and freedoms of natural persons."
        ),
        "new_sla_hours": 24,
        "invalidated_patterns": [
            "72-hour manual incident triage & batch supervisory reporting",
            "Multi-day cross-region SOC escalation queue",
        ],
    },
    {
        "amendment_id": "AMEND-US-03",
        "title": "Mandatory Raw Audit Log Escrow",
        "jurisdiction": "US",
        "target_section_id": "FINRA-RULE-4511",
        "effective_status": "SEC/FINRA Examination Mandate",
        "summary": (
            "Amends FINRA Rule 4511 obligations to require 6-year US-accessible immutable escrow of "
            "unredacted raw AI scoring inputs and financial decision audit logs."
        ),
        "amended_verbatim_text": (
            "Each member shall make and preserve books and records as required under the FINRA rules, "
            "the Exchange Act and the applicable Exchange Act rules, and shall preserve for a period "
            "of not less than 6 years in an immutable, non-rewriteable, non-erasable US-accessible "
            "regulatory escrow all financial transaction records, unredacted raw AI scoring audit logs, "
            "customer account communications, and order audit trails."
        ),
        "invalidated_patterns": [
            "Tokenized-only US AI audit summaries without raw US escrow",
            "Single-key unpartitioned global audit log storage",
        ],
    },
]


def get_baseline_corpus() -> Dict[str, Dict[str, Any]]:
    """Return a deep copy of the baseline STATUTE_CORPUS."""
    return copy.deepcopy(STATUTE_CORPUS)


def get_amendment_by_id(amendment_id: str) -> Dict[str, Any] | None:
    """Look up a simulated amendment definition by ID."""
    for item in SIMULATED_AMENDMENTS:
        if item["amendment_id"] == amendment_id:
            return copy.deepcopy(item)
    return None


def apply_amendment_to_corpus(
    active_corpus: Dict[str, Dict[str, Any]], amendment_id: str
) -> Dict[str, Any]:
    """Mutate a copy of active_corpus with the given simulated amendment and return (new_corpus, amendment)."""
    amendment = get_amendment_by_id(amendment_id)
    if amendment is None:
        raise ValueError(f"Unknown amendment_id: {amendment_id}")

    updated = copy.deepcopy(active_corpus)
    target_id = amendment["target_section_id"]
    if target_id not in updated:
        raise ValueError(f"Target section_id {target_id} missing from active corpus")

    updated[target_id]["verbatim_text"] = amendment["amended_verbatim_text"]
    updated[target_id]["amended_by"] = amendment_id
    updated[target_id]["amendment_title"] = amendment["title"]

    if "new_sla_hours" in amendment:
        updated[target_id]["sla_hours"] = amendment["new_sla_hours"]
        updated[target_id]["title"] = "24-Hour Critical Financial Supervisory Breach Notification"

    if amendment_id == "AMEND-IN-01":
        updated[target_id]["title"] = "Strict Zero-Export Telemetry & Data Localization Mandate"
        updated[target_id]["obligations"].append(
            "Prohibit egress of derived telemetry, biometric embeddings, and raw model gradients outside India."
        )
    elif amendment_id == "AMEND-US-03":
        updated[target_id]["title"] = "Immutable 6-Year Financial & Raw AI Audit Log Escrow"
        updated[target_id]["obligations"].append(
            "Escrow unredacted raw AI decision audit logs for US-jurisdiction transactions in US-accessible 6-year WORM vaults."
        )

    return {"corpus": updated, "amendment": amendment}


def sanitize_text(value: str, max_len: int = 16000) -> str:
    """Strip ASCII control characters while preserving printable text and newlines."""
    cleaned = _CONTROL_CHAR_RE.sub("", value)
    return cleaned.strip()[:max_len]


def infer_statute_category(text: str) -> str:
    """Deterministically infer regulatory category from statutory clause wording."""
    lower = text.lower()
    if any(kw in lower for kw in ("erase", "erasure", "right to be forgotten", "delete personal data")):
        return "erasure"
    if any(kw in lower for kw in ("breach", "supervisory authority", "notify", "notification")):
        return "breach_notification"
    if any(kw in lower for kw in ("localiz", "zero-export", "servers located within", "cross-border transfer", "residency")):
        return "localization"
    if any(kw in lower for kw in ("subpoena", "warrant", "possession, custody, or control", "disclose")):
        return "disclosure"
    if any(kw in lower for kw in ("immutable", "non-erasable", "worm", "retain", "retention", "escrow", "preserve")):
        return "retention"
    if any(kw in lower for kw in ("high-risk ai", "bias", "training data", "algorithm", "model governance")):
        return "ai_governance"
    return "custom_regulatory"


def add_statute_to_corpus(
    active_corpus: Dict[str, Dict[str, Any]],
    *,
    section_id: str,
    jurisdiction: str,
    title: str,
    verbatim_text: str,
    statute_name: Optional[str] = None,
    obligations: Optional[List[str]] = None,
) -> Tuple[Dict[str, Dict[str, Any]], Dict[str, Any]]:
    """Validate, sanitize, and index a user-supplied statute into a copy of active_corpus."""
    clean_id = sanitize_text(section_id, 64).upper()
    if not _SECTION_ID_RE.match(clean_id):
        raise ValueError(
            "Invalid section_id: use 2-64 alphanumeric, dot, underscore, or hyphen characters (e.g. MAS-TRM-9.1)."
        )

    clean_jurisdiction = sanitize_text(jurisdiction, 32) or "Global"
    clean_title = sanitize_text(title, 200)
    clean_verbatim = sanitize_text(verbatim_text, 20000)
    clean_statute_name = sanitize_text(statute_name or f"{clean_jurisdiction} Custom Regulatory Clause", 200)

    if len(clean_title) < 3:
        raise ValueError("Statute title must be at least 3 characters.")
    if len(clean_verbatim) < 20:
        raise ValueError("Verbatim legal text must be at least 20 characters.")

    category = infer_statute_category(f"{clean_title} {clean_verbatim}")
    clean_obligations = [
        sanitize_text(item, 400) for item in (obligations or []) if sanitize_text(item, 400)
    ]
    if not clean_obligations:
        clean_obligations = [
            f"Comply strictly with {clean_id} ({clean_jurisdiction}) without weakening locked statutory rights.",
            f"Enforce verifiable technical controls mapped verbatim to {clean_id}.",
        ]

    updated = copy.deepcopy(active_corpus)
    entry: Dict[str, Any] = {
        "section_id": clean_id,
        "jurisdiction": clean_jurisdiction,
        "statute_name": clean_statute_name,
        "title": clean_title,
        "category": category,
        "locked_right": category in {"erasure", "breach_notification"},
        "custom_uploaded": True,
        "verbatim_text": clean_verbatim,
        "obligations": clean_obligations,
    }
    updated[clean_id] = entry
    return updated, copy.deepcopy(entry)
