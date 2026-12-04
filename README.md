# LexForge — Cross-Jurisdictional Regulatory Conflict Resolver

## Mandatory Engineering & Compliance Rules

1. **Verbatim Statutory Grounding (Zero Hallucination Policy)**
   - Every legal claim, regulatory obligation, and cross-jurisdictional conflict MUST map verbatim to an exact `section_id` and an exact substring (`verbatim_quote`) present in `backend/corpus.py` (`STATUTE_CORPUS` or active amended corpus).
   - Any unverified citation, fabricated clause, paraphrased statutory quote, or missing `section_id` MUST fail programmatic verification in `backend/verifier.py`.

2. **Mandatory Non-Counsel Disclaimer**
   - Every API response, generated architecture specification, policy draft, and UI/CLI output MUST be explicitly marked with:
     `"COMPLIANCE-ENGINEERING DRAFT ONLY — NOT FORMAL LEGAL COUNSEL"`

3. **Hard Statutory Rights Guardrail**
   - The system is strictly prohibited from modifying, shortening, weakening, deferring, or omitting mandatory statutory rights (such as EU GDPR Art. 17 Right to Erasure within 30 days, EU GDPR Art. 33 72-hour breach notification windows, or stricter amended statutory windows) for business convenience, cost savings, or engineering simplicity.
   - `enforce_rights_guardrail` in `backend/verifier.py` must inspect every generated technical and policy specification and fail/reject any spec that weakens locked statutory rights.

4. **Deterministic, Zero-Placeholder, Offline-Capable Execution**
   - No placeholders, no `TODO`s, no stubbed responses, and no external LLM or third-party API keys are permitted.
   - All 4-stage multi-agent reasoning, formal conflict proofs, cryptographic verification hashes, amendment diffs, and compliant architecture generation MUST execute deterministically and instantaneously via FastAPI endpoints.
