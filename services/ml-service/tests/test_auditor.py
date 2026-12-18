from __future__ import annotations

import os
from fastapi.testclient import TestClient

os.environ["ML_SKIP_STARTUP_LOAD"] = "1"

from app import main  # noqa: E402
from app.auditor import audit_trial_eligibility, parse_numeric_constraints  # noqa: E402
from app.models import PatientProfile  # noqa: E402


def test_parse_numeric_lab_and_clinical_thresholds():
    assert parse_numeric_constraints("ECOG performance status of 0 or 1")[0].max_val == 1.0
    assert parse_numeric_constraints("eGFR >= 45 mL/min")[0].min_val == 45.0
    assert parse_numeric_constraints("HbA1c 7.0% to 10.5%")[0].max_val == 10.5
    assert parse_numeric_constraints("ANC >= 1500 /uL")[0].min_val == 1.5
    assert parse_numeric_constraints("Platelets >= 100 x 10^9/L")[0].min_val == 100000.0
    assert parse_numeric_constraints("Hemoglobin >= 9.0 g/dL")[0].min_val == 9.0
    assert parse_numeric_constraints("LVEF >= 50%")[0].min_val == 50.0


def test_three_state_auditor_pass_fail_unknown():
    profile = PatientProfile(
        age=58,
        sex="FEMALE",
        ecog=1,
        egfr=42.0,
        biomarkers=["EGFR"],
        priorTherapies=["platinum chemotherapy"],
    )
    res = audit_trial_eligibility(
        profile=profile,
        inclusion_lines=[
            "ECOG performance status 0-1",
            "eGFR >= 60 mL/min",
            "Confirmed EGFR exon 19 deletion",
            "Hemoglobin >= 9.0 g/dL",
        ],
        exclusion_lines=[
            "Prior platinum chemotherapy within 28 days",
            "HbA1c > 9.0%",
        ],
        trial_min_age=18,
        trial_max_age=75,
        trial_sex="ALL",
    )

    inc_by_rule = {v.parsed_rule: v.verdict for v in res.inclusion_verdicts}
    assert inc_by_rule["Age 18–75 yrs"] == "PASS"
    assert inc_by_rule["ECOG 0–1"] == "PASS"
    assert inc_by_rule["eGFR/CrCl >= 60 mL/min"] == "FAIL"
    assert inc_by_rule["Biomarker: EGFR"] == "PASS"
    assert inc_by_rule["Hemoglobin >= 9 g/dL"] == "UNKNOWN"

    exc_by_rule = {v.parsed_rule: v.verdict for v in res.exclusion_verdicts}
    assert exc_by_rule["Therapy: platinum chemotherapy"] == "FAIL"
    assert exc_by_rule["HbA1c > 9 %"] == "UNKNOWN"

    assert res.summary.overall_status == "LIKELY_INELIGIBLE"
    assert res.summary.fail_count == 2
    assert res.summary.pass_count == 3
    assert res.summary.unknown_count == 2


def test_eligibility_audit_http_endpoint():
    with TestClient(main.app) as client:
        resp = client.post(
            "/eligibility/audit",
            json={
                "patientProfile": {"age": 62, "ecog": 1, "egfr": 72},
                "inclusionLines": ["ECOG <= 1", "eGFR >= 45 mL/min", "LVEF >= 50%"],
                "exclusionLines": ["eGFR < 30 mL/min"],
                "trialMinAge": 18,
            },
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["summary"]["overallStatus"] == "ELIGIBLE_CANDIDATE"
        assert body["summary"]["failCount"] == 0
        assert body["summary"]["passCount"] == 4
        assert body["summary"]["unknownCount"] == 1

def test_negated_inclusion_prior_therapy_triggers_fail():
    profile = PatientProfile(
        age=58,
        sex="FEMALE",
        priorTherapies=["platinum chemotherapy", "EGFR-TKI"],
    )
    res = audit_trial_eligibility(
        profile=profile,
        inclusion_lines=[
            "Participants must not have previously received osimertinib",
            "No prior platinum chemotherapy is permitted",
            "Cannot have received prior EGFR-TKI therapy",
        ],
        exclusion_lines=[],
        trial_min_age=18,
    )
    tx_verdicts = [v for v in res.inclusion_verdicts if v.parsed_rule.startswith("Therapy:")]
    assert len(tx_verdicts) == 3
    assert all(v.verdict == "FAIL" for v in tx_verdicts)
    assert res.summary.fail_count == 3
    assert res.summary.overall_status == "LIKELY_INELIGIBLE"
