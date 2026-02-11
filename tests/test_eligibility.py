import pytest
from fastapi.testclient import TestClient
from src.main import app

client = TestClient(app)

def test_health_check():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "healthy"}

def test_verify_eligibility_success():
    payload = {
        "member_id": "TEST123",
        "insurance_name": "Blue Cross",
        "group_number": "GRP456"
    }
    response = client.post("/api/verify-eligibility", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert "status" in data
    assert "copay" in data

@pytest.mark.parametrize("missing_field", ["member_id", "insurance_name"])
def test_verify_eligibility_missing_fields(missing_field):
    payload = {
        "member_id": "TEST123",
        "insurance_name": "Blue Cross"
    }
    del payload[missing_field]
    response = client.post("/api/verify-eligibility", json=payload)
    assert response.status_code == 422  # Validation error
