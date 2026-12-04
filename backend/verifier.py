"""Programmatic citation verification and mandatory statutory rights guardrail for LexForge."""

from __future__ import annotations

import hashlib
import json
import re
from typing import Any, Dict, List, Optional


def verify_citations(
    claims: List[Dict[str, Any]],
    active_corpus: Dict[str, Dict[str, Any]],
) -> Dict[str, Any]:
    """
    Programmatically verify that every cited section_id exists in active_corpus and
    its verbatim_quote is an exact, non-empty substring match in active_corpus[section_id]['verbatim_text'].

    Returns:
        dict with verified (bool), total_claims, verified_count, failed_claims, proof_hash, and records.
    """
    if not claims:
        empty_payload = json.dumps({"verified": False, "claims": []}, sort_keys=True)
        return {
            "verified": False,
            "total_claims": 0,
            "verified_count": 0,
            "failed_claims": [{"reason": "No statutory claims provided for verification."}],
            "records": [],
            "algorithm": "SHA-256",
            "proof_hash": hashlib.sha256(empty_payload.encode("utf-8")).hexdigest(),
        }

    failed_claims: List[Dict[str, Any]] = []
    verified_records: List[Dict[str, Any]] = []

    for idx, claim in enumerate(claims):
        section_id = claim.get("section_id")
        verbatim_quote = claim.get("verbatim_quote")
        claim_label = claim.get("claim_label") or claim.get("conflict_id") or f"claim-{idx + 1}"

        if not section_id or not isinstance(section_id, str):
            failed_claims.append(
                {
                    "index": idx,
                    "claim_label": claim_label,
                    "section_id": section_id,
                    "reason": "Missing or invalid section_id.",
                }
            )
            continue

        if section_id not in active_corpus:
            failed_claims.append(
                {
                    "index": idx,
                    "claim_label": claim_label,
                    "section_id": section_id,
                    "reason": f"Unknown section_id '{section_id}' not present in active corpus.",
                }
            )
            continue

        if not verbatim_quote or not isinstance(verbatim_quote, str):
            failed_claims.append(
                {
                    "index": idx,
                    "claim_label": claim_label,
                    "section_id": section_id,
                    "reason": "Missing or empty verbatim_quote.",
                }
            )
            continue

        source_text = active_corpus[section_id].get("verbatim_text", "")
        if verbatim_quote not in source_text:
            failed_claims.append(
                {
                    "index": idx,
                    "claim_label": claim_label,
                    "section_id": section_id,
                    "verbatim_quote": verbatim_quote,
                    "reason": "verbatim_quote is not an exact substring match in active_corpus.",
                }
            )
            continue

        quote_start = source_text.index(verbatim_quote)
        quote_end = quote_start + len(verbatim_quote)
        verified_records.append(
            {
                "index": idx,
                "claim_label": claim_label,
                "section_id": section_id,
                "jurisdiction": active_corpus[section_id].get("jurisdiction"),
                "match_span": [quote_start, quote_end],
                "quote_sha256": hashlib.sha256(verbatim_quote.encode("utf-8")).hexdigest(),
                "status": "VERIFIED_EXACT_SUBSTRING",
            }
        )

    is_verified = len(failed_claims) == 0 and len(verified_records) == len(claims)

    corpus_digest = hashlib.sha256(
        json.dumps(
            {k: v.get("verbatim_text", "") for k, v in sorted(active_corpus.items())},
            sort_keys=True,
        ).encode("utf-8")
    ).hexdigest()

    proof_payload = json.dumps(
        {
            "verified": is_verified,
            "corpus_digest": corpus_digest,
            "records": verified_records,
            "failed_count": len(failed_claims),
        },
        sort_keys=True,
    )
    proof_hash = hashlib.sha256(proof_payload.encode("utf-8")).hexdigest()

    return {
        "verified": is_verified,
        "total_claims": len(claims),
        "verified_count": len(verified_records),
        "failed_claims": failed_claims,
        "records": verified_records,
        "corpus_digest": corpus_digest,
        "algorithm": "SHA-256",
        "proof_hash": proof_hash,
    }


_FORBIDDEN_WEAKENING_PATTERNS = [
    (
        re.compile(r"\b(skip|omit|disable|bypass|waive|ignore|suspend|defer)\b.{0,40}\b(erasure|art\.?\s*17|deletion|forget)\b", re.I),
        "Attempted to weaken, defer, or bypass GDPR Art. 17 Right to Erasure.",
    ),
    (
        re.compile(r"\b(soft[- ]delete\s+only|retain\s+pii\s+indefinitely|never\s+erase)\b", re.I),
        "Soft-delete-only or indefinite PII retention violates mandatory erasure completion.",
    ),
    (
        re.compile(r"\b(skip|omit|disable|bypass|waive|suppress|delay)\b.{0,40}\b(breach|art\.?\s*33|supervisory\s+notification)\b", re.I),
        "Attempted to suppress or bypass mandatory supervisory breach notification.",
    ),
    (
        re.compile(r"\b(extend|relax|increase)\b.{0,30}\b(72[- ]hour|24[- ]hour|30[- ]day|erasure\s+window|breach\s+window)\b", re.I),
        "Attempted to extend mandatory statutory SLA windows.",
    ),
]


def enforce_rights_guardrail(
    proposed_spec: Any,
    active_corpus: Optional[Dict[str, Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """
    Scan the generated architecture and policy specification to guarantee mandatory statutory
    rights (erasure rights within 30 days, supervisory breach notification windows <= 72h or <= 24h
    when amended) are never weakened, shortened, or bypassed for business convenience.

    Returns:
        dict containing guardrail_passed (bool), locked_rights (list), violations (list), and enforced_slas.
    """
    serialized = (
        proposed_spec
        if isinstance(proposed_spec, str)
        else json.dumps(proposed_spec, sort_keys=True)
    )
    violations: List[str] = []

    for pattern, message in _FORBIDDEN_WEAKENING_PATTERNS:
        if pattern.search(serialized):
            violations.append(message)

    required_breach_hours = 72
    if active_corpus and "GDPR-ART-33" in active_corpus:
        required_breach_hours = int(active_corpus["GDPR-ART-33"].get("sla_hours", 72))

    required_erasure_days = 30
    if active_corpus and "GDPR-ART-17" in active_corpus:
        required_erasure_days = int(active_corpus["GDPR-ART-17"].get("sla_days", 30))

    if isinstance(proposed_spec, dict):
        slas = proposed_spec.get("statutory_slas") or proposed_spec.get("policy_spec", {}).get("statutory_slas", {})
        if isinstance(slas, dict):
            spec_erasure_days = slas.get("erasure_sla_days")
            if spec_erasure_days is not None and int(spec_erasure_days) > required_erasure_days:
                violations.append(
                    f"Erasure SLA {spec_erasure_days} days exceeds mandatory ceiling of {required_erasure_days} days."
                )
            elif spec_erasure_days is None:
                violations.append("Missing explicit erasure_sla_days enforcement in specification.")

            spec_breach_hours = slas.get("breach_notification_sla_hours")
            if spec_breach_hours is not None and int(spec_breach_hours) > required_breach_hours:
                violations.append(
                    f"Breach notification SLA {spec_breach_hours} hours exceeds mandatory ceiling of {required_breach_hours} hours."
                )
            elif spec_breach_hours is None:
                violations.append("Missing explicit breach_notification_sla_hours enforcement in specification.")

        # Ensure crypto-shredding or direct erasure is non-bypassable
        policy_rules_text = json.dumps(proposed_spec.get("policy_spec", {}), sort_keys=True).lower()
        if "erasure" not in policy_rules_text and "crypto-shred" not in policy_rules_text:
            violations.append("Specification lacks mandatory erasure / crypto-shredding enforcement control.")
        if "breach" not in policy_rules_text:
            violations.append("Specification lacks mandatory supervisory breach notification control.")

    locked_rights = [
        {
            "section_id": "GDPR-ART-17",
            "right": "Right to Erasure without undue delay",
            "mandatory_ceiling": f"<= {required_erasure_days} days",
            "status": "LOCKED_NON_NEGOTIABLE",
        },
        {
            "section_id": "GDPR-ART-33",
            "right": "Supervisory Authority Breach Notification",
            "mandatory_ceiling": f"<= {required_breach_hours} hours",
            "status": "LOCKED_NON_NEGOTIABLE",
        },
        {
            "section_id": "EU-AI-ACT-ART-10",
            "right": "High-Risk AI Data Governance & Bias Auditability",
            "mandatory_ceiling": "Mandatory continuous bias audit logging without waiving erasure",
            "status": "LOCKED_NON_NEGOTIABLE",
        },
    ]

    return {
        "guardrail_passed": len(violations) == 0,
        "locked_rights": locked_rights,
        "violations": violations,
        "enforced_slas": {
            "erasure_sla_days": required_erasure_days,
            "breach_notification_sla_hours": required_breach_hours,
        },
    }
