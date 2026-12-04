# LexForge — Cross-Jurisdictional Regulatory Conflict Resolver

> **COMPLIANCE-ENGINEERING DRAFT ONLY — NOT FORMAL LEGAL COUNSEL**

LexForge is a deterministic, zero-hallucination compliance-engineering platform that detects formal logical contradictions across **EU, India, and US** regulatory regimes, proves each conflict with verbatim statutory citations, and synthesizes non-weakening technical architectures and downloadable policy specifications.

---

## Core Architecture

### 1. 4-Stage Deterministic Multi-Agent Pipeline (`backend/main.py`)
1. **Agent 1 — Feature & Data-Flow Parser**: Classifies regulated data categories (`PII`, financial ledgers, biometrics, AI telemetry) and maps cross-border transfer vectors.
2. **Agent 2 — Verbatim Statute Retriever**: Retrieves applicable statutory clauses from the active corpus (`backend/corpus.py`) and extracts exact `verbatim_quote` substrings.
3. **Agent 3 — Cross-Jurisdictional Conflict Prover**: Constructs pairwise formal logical contradiction proofs (e.g., *GDPR Art. 17 30-day erasure* vs. *FINRA Rule 4511 6-year immutable WORM retention*, *India DPDP Sec. 16 localization* vs. *US CLOUD Act § 2713 extra-territorial subpoena disclosure*).
4. **Agent 4 — Compliant Architecture & Policy Drafter**: Generates sovereign engineering controls (Regional Data Sharding + Split-Custody HSM, Per-Subject Crypto-Shredding, Zero-Knowledge Fairness Proofs, Air-Gapped India ML / Federated Learning, and Automated Supervisory Breach Orchestrators) alongside a structured Policy Spec.

### 2. Verbatim Corpus Grounding & Cryptographic Verification (`backend/corpus.py` & `backend/verifier.py`)
- **`STATUTE_CORPUS` (`backend/corpus.py`)**: Stores canonical statutory text for `GDPR-ART-17`, `GDPR-ART-33`, `DPDP-SEC-16`, `CLOUD-ACT-2713`, `FINRA-RULE-4511`, and `EU-AI-ACT-ART-10`, plus 3 preset workloads (`global-ai-fraud-engine`, `cross-border-wealth-robo-advisor`, `biometric-instant-kyc`).
- **`verify_citations(claims, active_corpus)` (`backend/verifier.py`)**: Programmatically verifies that every cited `section_id` exists in `active_corpus` and every `verbatim_quote` is an exact substring match in `active_corpus[section_id]["verbatim_text"]`, returning `verified: True/False` and a deterministic **SHA-256 `proof_hash`**. Any unverified claim fails validation.

### 3. Hard Statutory Rights Guardrail (`enforce_rights_guardrail`)
- Scans every generated architecture and policy specification to ensure mandatory statutory rights are never weakened, deferred, or omitted for business convenience:
  - **GDPR Art. 17 Right to Erasure**: Locked at `<= 30 days` (enforced via irreversible per-subject crypto-shredding, never soft-delete-only).
  - **GDPR Art. 33 Breach Notification**: Locked at `<= 72 hours` baseline (automatically tightened to `<= 24 hours` when `AMEND-EU-02` is active).
  - **EU AI Act Art. 10 Bias Auditability**: Locked with unlinkable zero-knowledge fairness attestations.

### 4. Mid-Run Regulatory Amendment Simulator (`POST /api/amend`)
Injects live regulatory shocks into the active corpus mid-run, re-executes the 4-agent pipeline, and computes an architectural and SLA diff highlighting invalidated components and newly patched controls:
- **`AMEND-IN-01`**: *India Strict Zero-Export Telemetry Mandate* (mutates `DPDP-SEC-16`; invalidates cross-border federated telemetry and replaces with `COMP-IN-AIRGAPPED-ML`).
- **`AMEND-EU-02`**: *24-Hour Critical Financial Breach Window* (mutates `GDPR-ART-33`; tightens breach notification SLA from `72h` to `24h`).
- **`AMEND-US-03`**: *Mandatory Raw Audit Log Escrow* (mutates `FINRA-RULE-4511`; adds US-nexus isolated `COMP-US-AUDIT-ESCROW`).

---

## API Endpoints (`http://localhost:8000`)
- `GET /api/presets` — Returns preset features, active statutory corpus, applied amendments, and simulated amendments.
- `POST /api/analyze` — Runs the 4-stage deterministic pipeline and returns trace metrics, conflict matrix, architecture blueprint, SHA-256 verification report, and guardrail status.
- `POST /api/amend` — Applies a simulated regulatory amendment mid-run, re-runs analysis, and returns the architectural/SLA diff.
- `POST /api/reset` — Resets the active corpus and applied amendments back to baseline.

---

## Local Setup & Run Instructions

### Backend (FastAPI on port `8000`)
```powershell
cd C:\Users\twins\.gemini\antigravity\scratch\lexforge
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
.\.venv\Scripts\uvicorn.exe backend.main:app --reload --port 8000
```

### Frontend (React + Vite + Tailwind CSS v4 on port `5173`)
```powershell
cd C:\Users\twins\.gemini\antigravity\scratch\lexforge\frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser. Use **Download Policy Spec (.md)** to export any verified compliance-engineering specification.
