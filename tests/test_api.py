import json
from fastapi.testclient import TestClient
from backend.main import app

client = TestClient(app)


def test_get_presets_and_corpus():
    res = client.get("/api/presets")
    assert res.status_code == 200
    data = res.json()
    assert len(data["presets"]) >= 1
    assert len(data["active_corpus"]) >= 1
    assert len(data["simulated_amendments"]) >= 1


def test_streaming_analysis_and_verbatim_verification():
    payload = {
        "preset_id": "global-ai-fraud-engine",
        "description": "Cross-border EU, India, and US AI fraud engine processing biometric and financial ledger data.",
        "jurisdictions": ["EU", "India", "US"],
        "ai_enabled": True,
        "financial_records_involved": True,
        "biometric_data_involved": True,
    }
    res = client.post("/api/analyze/stream", json=payload)
    assert res.status_code == 200
    events = [
        json.loads(line.replace("data:", "").strip())
        for line in res.text.splitlines()
        if line.startswith("data:")
    ]
    complete_events = [e for e in events if e.get("type") == "complete"]
    assert len(complete_events) == 1
    analysis = complete_events[0]["analysis"]
    assert analysis["verification_report"]["verified"] is True
    assert len(analysis["verification_report"]["proof_hash"]) == 64
    assert analysis["guardrail_status"]["guardrail_passed"] is True
    assert analysis["guardrail_status"]["enforced_slas"]["erasure_sla_days"] <= 30
    assert analysis["guardrail_status"]["enforced_slas"]["breach_notification_sla_hours"] <= 72


def test_amendment_simulation_and_corpus_reset():
    presets_res = client.get("/api/presets").json()
    amend_id = presets_res["simulated_amendments"][0]["amendment_id"]

    amend_res = client.post("/api/amend", json={"amendment_id": amend_id})
    assert amend_res.status_code == 200
    amend_data = amend_res.json()
    assert amend_id in amend_data["analysis"]["applied_amendments"]
    assert "diff" in amend_data

    reset_res = client.post("/api/reset")
    assert reset_res.status_code == 200
    assert reset_res.json()["applied_amendments"] == []


def test_add_custom_statute_and_validation():
    bad_res = client.post(
        "/api/corpus/add",
        data={
            "section_id": "TEST-SHORT",
            "jurisdiction": "US",
            "title": "Short Clause",
            "verbatim_text": "Too short",
        },
    )
    assert bad_res.status_code in (400, 422)

    good_res = client.post(
        "/api/corpus/add",
        data={
            "section_id": "HIPAA-164.502",
            "jurisdiction": "US",
            "title": "Protected Health Information Restriction",
            "verbatim_text": "A covered entity or business associate may not use or disclose protected health information except as permitted or required.",
        },
    )
    assert good_res.status_code == 200
    assert "HIPAA-164.502" in good_res.json()["active_corpus"]
    client.post("/api/reset")
