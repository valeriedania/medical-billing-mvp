from fastapi.testclient import TestClient
from src.main import app


client = TestClient(app)


def test_claim_readiness_happy_path():
    patient_response = client.post(
        "/api/patients",
        json={"name": "Jane Smith", "date_of_birth": "1985-04-22"},
    )
    assert patient_response.status_code == 200
    patient_id = patient_response.json()["id"]

    insurance_response = client.post(
        "/api/insurance",
        json={
            "payer": "Blue Cross",
            "member_id": "ABC123",
            "plan_type": "PPO",
            "group_number": "GRP1",
        },
    )
    assert insurance_response.status_code == 200
    insurance_id = insurance_response.json()["id"]

    readiness_response = client.post(
        "/api/claim-readiness",
        json={
            "patient_id": patient_id,
            "insurance_id": insurance_id,
            "date_of_service": "2025-01-19",
            "cpt_code": "99213",
            "icd_code": "R10.9",
        },
    )
    assert readiness_response.status_code == 200
    data = readiness_response.json()
    assert data["denial_risk"] in {"Low", "Medium", "High"}
    assert isinstance(data["rules"], list)
    assert data["rules"]
    for rule in data["rules"]:
        assert set(rule.keys()) == {
            "code",
            "message",
            "fix_guidance",
            "help_link",
            "rule_name",
            "status",
            "severity",
            "line_number",
        }
    assert "line_summaries" in data


def test_claim_readiness_missing_records():
    readiness_response = client.post(
        "/api/claim-readiness",
        json={
            "patient_id": "missing-patient",
            "insurance_id": "missing-insurance",
        },
    )
    assert readiness_response.status_code == 200
    data = readiness_response.json()
    assert data["denial_risk"] == "High"
    rule_names = {rule["rule_name"] for rule in data["rules"]}
    assert "patient_exists" in rule_names
    assert "insurance_exists" in rule_names


def test_patient_demographics_blocker_and_warning():
    patient_response = client.post(
        "/api/patients",
        json={"name": "Jane Smith", "date_of_birth": "1985-04-22"},
    )
    insurance_response = client.post(
        "/api/insurance",
        json={"payer": "Blue Cross", "member_id": "ABC123", "plan_type": ""},
    )
    patient_id = patient_response.json()["id"]
    insurance_id = insurance_response.json()["id"]

    readiness_response = client.post(
        "/api/claim-readiness",
        json={
            "patient_id": patient_id,
            "insurance_id": insurance_id,
            "patient_dob": "1985-04-22",
            "patient_address": "",
            "patient_city": "",
            "patient_state": "",
            "patient_zip": "123",
            "patient_phone": "",
        },
    )
    data = readiness_response.json()
    assert data["readiness_status"] == "Not Ready"
    messages = {rule["message"] for rule in data["rules"] if rule["status"] == "fail"}
    assert "Date of birth is required" not in messages
    assert "Address line 1 is required" in messages
    assert "City is required" in messages
    assert "State is required" in messages
    assert "ZIP code must be 5 digits" in messages
    assert "Missing phone number may delay processing" in messages


def test_patient_demographics_warnings_only():
    patient_response = client.post(
        "/api/patients",
        json={"name": "Jane Smith", "date_of_birth": "1985-04-22"},
    )
    insurance_response = client.post(
        "/api/insurance",
        json={"payer": "Blue Cross", "member_id": "ABC123", "plan_type": ""},
    )
    patient_id = patient_response.json()["id"]
    insurance_id = insurance_response.json()["id"]

    readiness_response = client.post(
        "/api/claim-readiness",
        json={
            "patient_id": patient_id,
            "insurance_id": insurance_id,
            "patient_dob": "1985-04-22",
            "patient_address": "123 Main St",
            "patient_city": "Springfield",
            "patient_state": "CA",
            "patient_zip": "90210",
            "patient_phone": "",
            "line_items": [
                {
                    "line_number": 1,
                    "cpt_code": "99213",
                    "modifier": "25",
                    "icd_code": "J06.9",
                    "diagnosis_pointer": "A",
                    "member_eligible": True,
                    "service_covered": True,
                    "non_covered_charges": False,
                    "in_network": True,
                }
            ],
        },
    )
    data = readiness_response.json()
    # With line-level blockers satisfied, only warnings remain (phone, plan_type)
    assert data["readiness_status"] == "Not Ready"


def test_multi_line_items():
    """Multi-line claim: verify line-level rules run per item."""
    patient_response = client.post(
        "/api/patients",
        json={"name": "Multi Line", "date_of_birth": "1990-05-10"},
    )
    insurance_response = client.post(
        "/api/insurance",
        json={"payer": "Aetna", "member_id": "ML123", "plan_type": "PPO"},
    )
    patient_id = patient_response.json()["id"]
    insurance_id = insurance_response.json()["id"]

    readiness_response = client.post(
        "/api/claim-readiness",
        json={
            "patient_id": patient_id,
            "insurance_id": insurance_id,
            "date_of_service": "2025-06-01",
            "line_items": [
                {
                    "line_number": 1,
                    "cpt_code": "99213",
                    "modifier": "25",
                    "icd_code": "J06.9",
                    "diagnosis_pointer": "A",
                    "member_eligible": True,
                    "service_covered": True,
                    "non_covered_charges": False,
                    "in_network": True,
                },
                {
                    "line_number": 2,
                    "cpt_code": "36415",
                    "icd_code": "R50.9",
                    "member_eligible": True,
                    "service_covered": False,
                    "non_covered_charges": False,
                    "in_network": True,
                },
                {
                    "line_number": 3,
                    "cpt_code": "85025",
                    "modifier": "",
                    "icd_code": "D64.9",
                    "diagnosis_pointer": "C",
                    "member_eligible": True,
                    "service_covered": True,
                    "non_covered_charges": False,
                    "in_network": True,
                },
            ],
        },
    )
    assert readiness_response.status_code == 200
    data = readiness_response.json()

    # Verify line_summaries
    assert len(data["line_summaries"]) == 3
    assert data["line_summaries"][0]["line_number"] == 1
    assert data["line_summaries"][0]["cpt_code"] == "99213"
    assert data["line_summaries"][0]["status"] == "pass"

    # Line 2 has service_covered=False (blocker)
    assert data["line_summaries"][1]["status"] == "error"

    # Check rules have line_number set
    line_rules = [r for r in data["rules"] if r["line_number"] is not None]
    assert len(line_rules) > 0
    line_1_rules = [r for r in line_rules if r["line_number"] == 1]
    line_2_rules = [r for r in line_rules if r["line_number"] == 2]
    assert len(line_1_rules) == 8  # 8 line-level checks per line
    assert len(line_2_rules) == 8


def test_backward_compat_flat_fields():
    """Backward compatibility: old flat fields get wrapped into line_items."""
    patient_response = client.post(
        "/api/patients",
        json={"name": "Compat Test", "date_of_birth": "1988-03-15"},
    )
    insurance_response = client.post(
        "/api/insurance",
        json={"payer": "Cigna", "member_id": "CT456", "plan_type": "HMO"},
    )
    patient_id = patient_response.json()["id"]
    insurance_id = insurance_response.json()["id"]

    readiness_response = client.post(
        "/api/claim-readiness",
        json={
            "patient_id": patient_id,
            "insurance_id": insurance_id,
            "cpt_code": "99214",
            "modifier": "59",
            "icd_code": "M54.5",
            "diagnosis_pointer": "B",
            "member_eligible_at_service": True,
            "benefit_covered": True,
            "non_covered_charges": False,
            "in_network_provider": True,
        },
    )
    assert readiness_response.status_code == 200
    data = readiness_response.json()

    # Should have exactly 1 line summary
    assert len(data["line_summaries"]) == 1
    assert data["line_summaries"][0]["cpt_code"] == "99214"
    assert data["line_summaries"][0]["status"] == "pass"
