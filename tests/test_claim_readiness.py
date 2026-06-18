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
        }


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
        json={"payer": "Blue Cross", "member_id": "ABC123", "plan_type": "PPO"},
    )
    patient_id = patient_response.json()["id"]
    insurance_id = insurance_response.json()["id"]

    readiness_response = client.post(
        "/api/claim-readiness",
        json={
            "patient_id": patient_id,
            "insurance_id": insurance_id,
            "patient_dob": "1985-04-22",
            "date_of_service": "2025-01-19",
            "patient_address": "123 Main St",
            "patient_city": "Springfield",
            "patient_state": "CA",
            "patient_zip": "90210",
            "patient_phone": "",
            "member_eligible_at_service": True,
            "benefit_covered": True,
            "non_covered_charges": False,
            "in_network_provider": True,
            "ordering_provider_name": "Dr. Smith",
            "ordering_provider_npi": "1234567890",
            "clia_number": "01D1234567",
            "ndc_number": "12345-6789-01",
            "duplicate_claim": False,
            "plan_valid": True,
        },
    )
    data = readiness_response.json()
    assert data["readiness_status"] == "Ready with Warnings"
