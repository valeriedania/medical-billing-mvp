"""Tests for the v1 eligibility verification feature."""
import pytest
from fastapi.testclient import TestClient
from src.main import app

client = TestClient(app)

ENDPOINT = "/api/v1/eligibility/verify"
HISTORY_ENDPOINT = "/api/v1/eligibility/history"


def _base_request(**overrides):
    """Build a minimal valid EligibilityRequest dict."""
    req = {
        "subscriber_id": "MOCK_ACTIVE_001",
        "patient_first_name": "Jane",
        "patient_last_name": "Doe",
        "patient_dob": "1985-04-22",
        "payer_name": "Blue Cross",
    }
    req.update(overrides)
    return req


# ------------------------------------------------------------------
# Mock scenario tests
# ------------------------------------------------------------------

class TestMockScenarios:
    def test_active_coverage_eligible(self):
        resp = client.post(ENDPOINT, json=_base_request())
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "eligible"
        error_flags = [f for f in data["flags"] if f["severity"] == "error"]
        assert len(error_flags) == 0

    def test_inactive_coverage_flags(self):
        resp = client.post(ENDPOINT, json=_base_request(subscriber_id="MOCK_INACTIVE_001"))
        data = resp.json()
        assert data["status"] == "not_eligible"
        flag_types = [f["flag_type"] for f in data["flags"]]
        assert "INACTIVE_COVERAGE" in flag_types

    def test_expired_coverage_flags(self):
        resp = client.post(ENDPOINT, json=_base_request(subscriber_id="MOCK_EXPIRED_001"))
        data = resp.json()
        assert data["status"] == "not_eligible"
        flag_types = [f["flag_type"] for f in data["flags"]]
        assert "COVERAGE_EXPIRED" in flag_types

    def test_subscriber_mismatch_flags(self):
        resp = client.post(ENDPOINT, json=_base_request(subscriber_id="MOCK_MISMATCH_001"))
        data = resp.json()
        assert data["status"] == "needs_review"
        flag_types = [f["flag_type"] for f in data["flags"]]
        assert "SUBSCRIBER_MISMATCH" in flag_types

    def test_high_deductible_flags(self):
        resp = client.post(ENDPOINT, json=_base_request(subscriber_id="MOCK_HIGH_DEDUCTIBLE_001"))
        data = resp.json()
        flag_types = [f["flag_type"] for f in data["flags"]]
        assert "HIGH_DEDUCTIBLE" in flag_types
        # Info-only flags should not change status to not_eligible
        assert data["status"] in ("eligible", "needs_review")

    def test_multi_coverage_flags(self):
        resp = client.post(ENDPOINT, json=_base_request(subscriber_id="MOCK_MULTI_001"))
        data = resp.json()
        flag_types = [f["flag_type"] for f in data["flags"]]
        assert "COORDINATION_BENEFITS" in flag_types


# ------------------------------------------------------------------
# Flag engine tests
# ------------------------------------------------------------------

class TestFlagEngine:
    def test_prior_auth_cpt_27447(self):
        resp = client.post(ENDPOINT, json=_base_request(cpt_codes=["27447"]))
        data = resp.json()
        flag_types = [f["flag_type"] for f in data["flags"]]
        assert "PRIOR_AUTH_REQUIRED" in flag_types

    def test_prior_auth_cpt_29881(self):
        resp = client.post(ENDPOINT, json=_base_request(cpt_codes=["29881"]))
        data = resp.json()
        flag_types = [f["flag_type"] for f in data["flags"]]
        assert "PRIOR_AUTH_REQUIRED" in flag_types

    def test_prior_auth_cpt_43239(self):
        resp = client.post(ENDPOINT, json=_base_request(cpt_codes=["43239"]))
        data = resp.json()
        flag_types = [f["flag_type"] for f in data["flags"]]
        assert "PRIOR_AUTH_REQUIRED" in flag_types

    def test_no_prior_auth_without_trigger_cpts(self):
        resp = client.post(ENDPOINT, json=_base_request(cpt_codes=["99213", "85025"]))
        data = resp.json()
        flag_types = [f["flag_type"] for f in data["flags"]]
        assert "PRIOR_AUTH_REQUIRED" not in flag_types

    def test_multiple_flags_coexist(self):
        """High deductible with prior auth CPT should produce both flags."""
        resp = client.post(
            ENDPOINT,
            json=_base_request(subscriber_id="MOCK_HIGH_DEDUCTIBLE_001", cpt_codes=["27447"]),
        )
        data = resp.json()
        flag_types = [f["flag_type"] for f in data["flags"]]
        assert "HIGH_DEDUCTIBLE" in flag_types
        assert "PRIOR_AUTH_REQUIRED" in flag_types

    def test_out_of_network_flag(self):
        """Inactive mock returns in_network=False, triggering OUT_OF_NETWORK."""
        resp = client.post(ENDPOINT, json=_base_request(subscriber_id="MOCK_INACTIVE_001"))
        data = resp.json()
        flag_types = [f["flag_type"] for f in data["flags"]]
        assert "OUT_OF_NETWORK" in flag_types


# ------------------------------------------------------------------
# Response shape tests
# ------------------------------------------------------------------

class TestResponseShape:
    def test_response_contains_verification_id(self):
        resp = client.post(ENDPOINT, json=_base_request())
        data = resp.json()
        assert "verification_id" in data
        assert len(data["verification_id"]) > 0

    def test_response_contains_timestamp(self):
        resp = client.post(ENDPOINT, json=_base_request())
        data = resp.json()
        assert "checked_at" in data
        assert data["checked_at"] is not None

    def test_response_contains_raw_result(self):
        resp = client.post(ENDPOINT, json=_base_request())
        data = resp.json()
        raw = data["raw_result"]
        assert "subscriber_id" in raw
        assert "is_active" in raw
        assert "coverages" in raw
        assert "payer_name" in raw

    def test_flag_shape(self):
        resp = client.post(ENDPOINT, json=_base_request(subscriber_id="MOCK_INACTIVE_001"))
        data = resp.json()
        assert len(data["flags"]) > 0
        flag = data["flags"][0]
        assert "flag_type" in flag
        assert "severity" in flag
        assert "message" in flag
        assert "recommendation" in flag

    def test_patient_id_hash_present(self):
        resp = client.post(ENDPOINT, json=_base_request())
        data = resp.json()
        assert "patient_id_hash" in data
        assert len(data["patient_id_hash"]) == 16


# ------------------------------------------------------------------
# History endpoint tests
# ------------------------------------------------------------------

class TestHistory:
    def test_history_after_verification(self):
        resp = client.post(
            ENDPOINT,
            json=_base_request(subscriber_id="HIST_TEST_001"),
        )
        patient_hash = resp.json()["patient_id_hash"]

        hist_resp = client.get(f"{HISTORY_ENDPOINT}/{patient_hash}")
        assert hist_resp.status_code == 200
        history = hist_resp.json()
        assert len(history) >= 1
        assert history[-1]["verification_id"] == resp.json()["verification_id"]

    def test_history_404_for_unknown(self):
        resp = client.get(f"{HISTORY_ENDPOINT}/nonexistent_hash")
        assert resp.status_code == 404


# ------------------------------------------------------------------
# Edge case tests
# ------------------------------------------------------------------

class TestEdgeCases:
    def test_missing_required_fields_422(self):
        resp = client.post(ENDPOINT, json={"subscriber_id": "TEST"})
        assert resp.status_code == 422

    def test_future_service_date_no_false_expired(self):
        resp = client.post(
            ENDPOINT,
            json=_base_request(service_date="2026-12-15"),
        )
        data = resp.json()
        flag_types = [f["flag_type"] for f in data["flags"]]
        assert "COVERAGE_EXPIRED" not in flag_types

    def test_multiple_cpt_one_trigger(self):
        resp = client.post(
            ENDPOINT,
            json=_base_request(cpt_codes=["99213", "27447", "85025"]),
        )
        data = resp.json()
        flag_types = [f["flag_type"] for f in data["flags"]]
        assert "PRIOR_AUTH_REQUIRED" in flag_types
        # Should mention 27447 specifically
        auth_flag = next(f for f in data["flags"] if f["flag_type"] == "PRIOR_AUTH_REQUIRED")
        assert "27447" in auth_flag["message"]

    def test_default_subscriber_id_active(self):
        """Non-MOCK prefixed subscriber ID should use active scenario."""
        resp = client.post(ENDPOINT, json=_base_request(subscriber_id="BCB123456789"))
        data = resp.json()
        assert data["status"] == "eligible"
