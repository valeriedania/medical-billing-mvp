import io
from fastapi.testclient import TestClient
from src.main import app, submitted_claims
from src.config import MAX_LINE_ITEMS_PER_CLAIM


client = TestClient(app)


def _create_patient_and_insurance(
    name="Jane Smith",
    dob="1985-04-22",
    payer="Blue Cross",
    member_id="ABC123",
    plan_type="PPO",
):
    """Helper: create patient + insurance records, return (patient_id, insurance_id)."""
    patient = client.post("/api/patients", json={"name": name, "date_of_birth": dob})
    assert patient.status_code == 200
    insurance = client.post(
        "/api/insurance",
        json={"payer": payer, "member_id": member_id, "plan_type": plan_type},
    )
    assert insurance.status_code == 200
    return patient.json()["id"], insurance.json()["id"]


def _full_line_item(line_number, cpt_code="99213", icd_code="J06.9", **overrides):
    """Helper: build a fully-passing line item dict."""
    item = {
        "line_number": line_number,
        "cpt_code": cpt_code,
        "modifier": "25",
        "icd_code": icd_code,
        "diagnosis_pointer": "A",
        "service_covered": True,
        "non_covered_charges": False,
        "in_network": True,
    }
    item.update(overrides)
    return item


# ---------- 1. test_single_line_claim_backward_compat ----------

def test_single_line_claim_backward_compat():
    """Old flat fields (cpt_code, benefit_covered, etc.) get wrapped into line_items."""
    pid, iid = _create_patient_and_insurance(name="Compat One", payer="Cigna", member_id="BC001")
    resp = client.post(
        "/api/claim-readiness",
        json={
            "patient_id": pid,
            "insurance_id": iid,
            "date_of_service": "2025-03-01",
            "cpt_code": "99214",
            "modifier": "59",
            "icd_code": "M54.5",
            "diagnosis_pointer": "A",
            "member_eligible_at_service": True,
            "benefit_covered": True,
            "non_covered_charges": False,
            "in_network_provider": True,
        },
    )
    assert resp.status_code == 200
    data = resp.json()

    # Response uses 'checks', not 'rules'
    assert "checks" in data
    assert isinstance(data["checks"], list)
    for check in data["checks"]:
        assert set(check.keys()) == {
            "check_name",
            "description",
            "passed",
            "priority",
            "line_number",
            "fix_suggestion",
        }

    # Should have exactly 1 line summary from the wrapped flat fields
    assert len(data["line_summaries"]) == 1
    assert data["line_summaries"][0]["cpt_code"] == "99214"
    assert data["line_summaries"][0]["status"] == "pass"

    # Verify check_name values exist for line-level checks
    check_names = {c["check_name"] for c in data["checks"]}
    assert "cpt_code_present" in check_names
    assert "icd_code_present" in check_names
    assert "service_covered" in check_names
    assert "in_network_provider" in check_names


# ---------- 2. test_multi_line_scoring ----------

def test_multi_line_scoring():
    """Multi-line claim: line-level checks run per item; score reflects all lines."""
    pid, iid = _create_patient_and_insurance(name="Multi Score", dob="1990-01-01", payer="Aetna", member_id="MS001")
    resp = client.post(
        "/api/claim-readiness",
        json={
            "patient_id": pid,
            "insurance_id": iid,
            "date_of_service": "2025-06-01",
            "member_eligible_at_service": True,
            "line_items": [
                _full_line_item(1, cpt_code="99213", icd_code="J06.9"),
                _full_line_item(2, cpt_code="36415", icd_code="R50.9", service_covered=False),
                _full_line_item(3, cpt_code="85025", icd_code="D64.9"),
            ],
        },
    )
    assert resp.status_code == 200
    data = resp.json()

    # 3 line summaries
    assert len(data["line_summaries"]) == 3

    # Line 2 has service_covered=False → high priority failure → status "error"
    assert data["line_summaries"][1]["status"] == "error"

    # Line-level checks: each line gets checks
    line_checks = [c for c in data["checks"] if c["line_number"] is not None]
    line_1_checks = [c for c in line_checks if c["line_number"] == 1]
    line_2_checks = [c for c in line_checks if c["line_number"] == 2]
    line_3_checks = [c for c in line_checks if c["line_number"] == 3]
    assert len(line_1_checks) > 0
    assert len(line_2_checks) > 0
    assert len(line_3_checks) > 0

    # Line 2 should have at least one high-priority failure
    line_2_failures = [c for c in line_2_checks if not c["passed"] and c["priority"] == "high"]
    assert len(line_2_failures) >= 1

    # Overall verdict should be Not Ready due to line 2 failure
    assert data["readiness_status"] == "Not Ready"

    # Total checks = claim-level + (line-level * 3)
    claim_checks = [c for c in data["checks"] if c["line_number"] is None]
    assert len(claim_checks) > 0
    total_expected = len(claim_checks) + len(line_checks)
    assert total_expected == len(data["checks"])


# ---------- 3. test_csv_grouping_two_lines ----------

def test_csv_grouping_two_lines():
    """CSV with 2 rows for same patient/DOS/payer → grouped into 1 claim with 2 line items."""
    csv_content = (
        "patient_first_name,patient_last_name,date_of_birth,date_of_service,"
        "payer,member_id,plan_type,cpt_code,modifier,icd_code,diagnosis_pointer,"
        "benefit_covered,non_covered_charges,in_network_provider\n"
        "Alice,Johnson,1990-01-15,2025-07-01,Aetna,AJ100,PPO,99213,25,J06.9,A,true,false,true\n"
        "Alice,Johnson,1990-01-15,2025-07-01,Aetna,AJ100,PPO,36415,,R50.9,B,true,false,true\n"
    )
    file = io.BytesIO(csv_content.encode("utf-8"))
    resp = client.post(
        "/api/claim-readiness/upload",
        files={"file": ("claim.csv", file, "text/csv")},
    )
    assert resp.status_code == 200
    data = resp.json()

    # Should have 2 line summaries (rows grouped into one claim)
    assert len(data["readiness"]["line_summaries"]) == 2
    assert data["readiness"]["line_summaries"][0]["cpt_code"] == "99213"
    assert data["readiness"]["line_summaries"][1]["cpt_code"] == "36415"

    # readiness_input should contain 2 line items
    assert len(data["readiness_input"]["line_items"]) == 2
    assert data["readiness_input"]["line_items"][0]["line_number"] == 1
    assert data["readiness_input"]["line_items"][1]["line_number"] == 2


# ---------- 4. test_csv_grouping_different_claims ----------

def test_csv_grouping_different_claims():
    """CSV with rows for different patients → treated as separate groups.
    The upload endpoint processes only the first group."""
    csv_content = (
        "patient_first_name,patient_last_name,date_of_birth,date_of_service,"
        "payer,member_id,plan_type,cpt_code,icd_code\n"
        "Bob,Williams,1980-05-10,2025-08-01,Cigna,BW200,HMO,99213,J06.9\n"
        "Carol,Davis,1975-11-20,2025-08-01,Cigna,CD300,HMO,99214,M54.5\n"
    )
    file = io.BytesIO(csv_content.encode("utf-8"))
    resp = client.post(
        "/api/claim-readiness/upload",
        files={"file": ("claims.csv", file, "text/csv")},
    )
    assert resp.status_code == 200
    data = resp.json()

    # Only the first group should be processed (single-claim upload)
    assert len(data["readiness"]["line_summaries"]) == 1
    # Patient should be from the first row
    assert "Bob" in data["patient"]["name"] or "Williams" in data["patient"]["name"]


# ---------- 5. test_csv_max_lines ----------

def test_csv_max_lines():
    """CSV with more rows than MAX_LINE_ITEMS_PER_CLAIM → 400 error."""
    header = (
        "patient_first_name,patient_last_name,date_of_birth,date_of_service,"
        "payer,member_id,plan_type,cpt_code,icd_code\n"
    )
    row_template = "Eve,Foster,1992-03-10,2025-09-01,UHC,EF400,PPO,{cpt},J06.9\n"
    overflow_count = MAX_LINE_ITEMS_PER_CLAIM + 1
    cpt_codes = [f"{99200 + i}" for i in range(overflow_count)]
    rows = "".join(row_template.format(cpt=c) for c in cpt_codes)
    csv_content = header + rows

    file = io.BytesIO(csv_content.encode("utf-8"))
    resp = client.post(
        "/api/claim-readiness/upload",
        files={"file": ("big_claim.csv", file, "text/csv")},
    )
    assert resp.status_code == 400
    detail = resp.json()["detail"]
    assert f"{overflow_count} service lines" in detail
    assert f"maximum of {MAX_LINE_ITEMS_PER_CLAIM}" in detail


# ---------- 6. test_line_summary_statuses ----------

def test_line_summary_statuses():
    """Verify line_summaries show correct statuses: pass, error, warning, incomplete."""
    pid, iid = _create_patient_and_insurance(
        name="Status Test", dob="1988-06-15", payer="United", member_id="ST500"
    )
    resp = client.post(
        "/api/claim-readiness",
        json={
            "patient_id": pid,
            "insurance_id": iid,
            "date_of_service": "2025-10-01",
            "member_eligible_at_service": True,
            "line_items": [
                # Line 1: fully passing
                _full_line_item(1, cpt_code="99213", icd_code="J06.9"),
                # Line 2: high-priority failure (service_covered=False) → "error"
                _full_line_item(2, cpt_code="36415", icd_code="R50.9", service_covered=False),
                # Line 3: no CPT → "incomplete"
                {
                    "line_number": 3,
                    "cpt_code": "",
                    "icd_code": "D64.9",
                    "service_covered": True,
                    "non_covered_charges": False,
                    "in_network": True,
                },
                # Line 4: warning-level issue (invalid modifier with special char) but no high failure
                _full_line_item(4, cpt_code="85025", icd_code="D64.9", modifier="2!"),
            ],
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    summaries = data["line_summaries"]
    assert len(summaries) == 4

    assert summaries[0]["status"] == "pass"
    assert summaries[1]["status"] == "error"
    assert summaries[2]["status"] == "incomplete"
    # Line 4: invalid modifier is a warning, but missing CPT-format issues might exist;
    # if all high-priority checks pass and there's a warning failure → "warning"
    assert summaries[3]["status"] == "warning"


# ---------- 7. test_error_sort_order ----------

def test_error_sort_order():
    """Checks are sorted: high priority first, then by line_number (None first, ascending)."""
    pid, iid = _create_patient_and_insurance(
        name="Sort Test", dob="1995-02-28", payer="Humana", member_id="SO600"
    )
    resp = client.post(
        "/api/claim-readiness",
        json={
            "patient_id": pid,
            "insurance_id": iid,
            "date_of_service": "2025-11-01",
            "member_eligible_at_service": False,
            "line_items": [
                _full_line_item(1, cpt_code="99213", icd_code="J06.9"),
                _full_line_item(2, cpt_code="36415", icd_code="R50.9", service_covered=False),
            ],
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    checks = data["checks"]

    # All high-priority checks should come before all warning checks
    seen_warning = False
    for c in checks:
        if c["priority"] == "warning":
            seen_warning = True
        elif c["priority"] == "high" and seen_warning:
            # Found a high after a warning — ordering violated
            assert False, f"High-priority check '{c['check_name']}' found after warning checks"

    # Within the same priority, claim-level (line_number=None) should come before line-level
    high_checks = [c for c in checks if c["priority"] == "high"]
    seen_line_level = False
    for c in high_checks:
        if c["line_number"] is not None:
            seen_line_level = True
        elif c["line_number"] is None and seen_line_level:
            assert False, f"Claim-level check '{c['check_name']}' found after line-level checks in high priority"

    # Within same priority and line-level, line numbers should be ascending
    high_line_checks = [c for c in high_checks if c["line_number"] is not None]
    line_numbers = [c["line_number"] for c in high_line_checks]
    assert line_numbers == sorted(line_numbers), "Line numbers not in ascending order within high-priority checks"


# ---------- 8. test_remove_line_recalculates ----------

def test_remove_line_recalculates():
    """Sending fewer lines changes the verdict: 2 lines (one failing) → Not Ready,
    then 1 line (passing) → Ready (or better score)."""
    pid, iid = _create_patient_and_insurance(
        name="Recalc Test", dob="1993-07-04", payer="Kaiser", member_id="RC700"
    )
    # First request: 2 lines, line 2 has service_covered=False
    resp1 = client.post(
        "/api/claim-readiness",
        json={
            "patient_id": pid,
            "insurance_id": iid,
            "patient_dob": "1993-07-04",
            "date_of_service": "2025-12-01",
            "member_eligible_at_service": True,
            "line_items": [
                _full_line_item(1, cpt_code="99213", icd_code="J06.9"),
                _full_line_item(2, cpt_code="36415", icd_code="R50.9", service_covered=False),
            ],
        },
    )
    data1 = resp1.json()
    assert data1["readiness_status"] == "Not Ready"
    total_checks_1 = len(data1["checks"])
    passed_1 = sum(1 for c in data1["checks"] if c["passed"])

    high_failures_1 = sum(1 for c in data1["checks"] if not c["passed"] and c["priority"] == "high")
    assert high_failures_1 >= 1  # At least service_covered on line 2

    # Second request: only the passing line
    # Use a different date to avoid duplicate detection
    resp2 = client.post(
        "/api/claim-readiness",
        json={
            "patient_id": pid,
            "insurance_id": iid,
            "patient_dob": "1993-07-04",
            "date_of_service": "2025-12-02",
            "member_eligible_at_service": True,
            "line_items": [
                _full_line_item(1, cpt_code="99213", icd_code="J06.9"),
            ],
        },
    )
    data2 = resp2.json()
    total_checks_2 = len(data2["checks"])
    high_failures_2 = sum(1 for c in data2["checks"] if not c["passed"] and c["priority"] == "high")

    # Fewer total checks with 1 line vs 2 lines
    assert total_checks_2 < total_checks_1

    # Fewer high-priority failures with the failing line removed
    assert high_failures_2 < high_failures_1

    # Verdict should improve: Not Ready → Ready
    assert data2["readiness_status"] == "Ready"

    # 1 line summary instead of 2
    assert len(data2["line_summaries"]) == 1


# ---------- 9. test_eight_line_claim ----------

def test_eight_line_claim():
    """A claim with 8 lines should parse, validate, and score correctly."""
    pid, iid = _create_patient_and_insurance(
        name="Eight Lines", dob="1987-09-12", payer="Anthem", member_id="EL800"
    )
    items = [
        _full_line_item(i + 1, cpt_code=f"{99210 + i}", icd_code="J06.9")
        for i in range(8)
    ]
    resp = client.post(
        "/api/claim-readiness",
        json={
            "patient_id": pid,
            "insurance_id": iid,
            "patient_dob": "1987-09-12",
            "date_of_service": "2025-05-15",
            "member_eligible_at_service": True,
            "line_items": items,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["line_summaries"]) == 8
    # Each line should have checks
    for ln in range(1, 9):
        line_checks = [c for c in data["checks"] if c["line_number"] == ln]
        assert len(line_checks) > 0


# ---------- 10. test_twelve_line_claim ----------

def test_twelve_line_claim():
    """Verify scoring formula works at higher counts."""
    pid, iid = _create_patient_and_insurance(
        name="Twelve Lines", dob="1982-11-30", payer="Molina", member_id="TL120"
    )
    items = [
        _full_line_item(i + 1, cpt_code=f"{99210 + i}", icd_code="J06.9")
        for i in range(12)
    ]
    resp = client.post(
        "/api/claim-readiness",
        json={
            "patient_id": pid,
            "insurance_id": iid,
            "patient_dob": "1982-11-30",
            "date_of_service": "2025-06-20",
            "member_eligible_at_service": True,
            "line_items": items,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["line_summaries"]) == 12
    # Total checks = claim-level + line-level * 12
    claim_checks = [c for c in data["checks"] if c["line_number"] is None]
    line_checks = [c for c in data["checks"] if c["line_number"] is not None]
    assert len(claim_checks) + len(line_checks) == len(data["checks"])
    assert len(line_checks) > len(claim_checks)  # many more line checks at 12 lines


# ---------- 11. test_line_item_limit_configurable ----------

def test_line_item_limit_configurable():
    """MAX_LINE_ITEMS_PER_CLAIM propagates to validation without code changes."""
    import src.config as config
    import src.main as main_module

    original = config.MAX_LINE_ITEMS_PER_CLAIM
    try:
        # Temporarily lower the limit to 3
        config.MAX_LINE_ITEMS_PER_CLAIM = 3
        # Reload the reference in main (it imports at module level)
        main_module.MAX_LINE_ITEMS_PER_CLAIM = 3

        header = (
            "patient_first_name,patient_last_name,date_of_birth,date_of_service,"
            "payer,member_id,plan_type,cpt_code,icd_code\n"
        )
        row_template = "Config,Test,1990-01-01,2025-01-01,TestPayer,CT999,PPO,{cpt},J06.9\n"
        # 4 rows should exceed the limit of 3
        rows = "".join(row_template.format(cpt=f"9921{i}") for i in range(4))
        csv_content = header + rows

        file = io.BytesIO(csv_content.encode("utf-8"))
        resp = client.post(
            "/api/claim-readiness/upload",
            files={"file": ("config_test.csv", file, "text/csv")},
        )
        assert resp.status_code == 400
        detail = resp.json()["detail"]
        assert "4 service lines" in detail
        assert "maximum of 3" in detail
    finally:
        # Restore original limit
        config.MAX_LINE_ITEMS_PER_CLAIM = original
        main_module.MAX_LINE_ITEMS_PER_CLAIM = original


# ---------- 12. test_pointer_present_with_value ----------

def test_pointer_present_with_value():
    """Line item with diagnosis_pointer='AB' should NOT trigger 'missing' error."""
    pid, iid = _create_patient_and_insurance(
        name="Pointer Test", dob="1991-03-15", payer="Aetna", member_id="PT100"
    )
    resp = client.post(
        "/api/claim-readiness",
        json={
            "patient_id": pid,
            "insurance_id": iid,
            "date_of_service": "2025-04-01",
            "line_items": [
                _full_line_item(1, diagnosis_pointer="AB"),
            ],
        },
    )
    data = resp.json()
    pointer_checks = [c for c in data["checks"] if c["check_name"] == "diagnosis_pointer_present"]
    assert len(pointer_checks) == 1
    assert pointer_checks[0]["passed"] is True


# ---------- 13. test_pointer_present_with_numbers ----------

def test_pointer_present_with_numbers():
    """Line item with diagnosis_pointer='123' should NOT trigger 'missing' error
    (it should trigger a format/reference error instead)."""
    pid, iid = _create_patient_and_insurance(
        name="Pointer Num", dob="1991-03-16", payer="Aetna", member_id="PN200"
    )
    resp = client.post(
        "/api/claim-readiness",
        json={
            "patient_id": pid,
            "insurance_id": iid,
            "date_of_service": "2025-04-02",
            "line_items": [
                _full_line_item(1, diagnosis_pointer="123"),
            ],
        },
    )
    data = resp.json()
    present_checks = [c for c in data["checks"] if c["check_name"] == "diagnosis_pointer_present"]
    assert len(present_checks) == 1
    assert present_checks[0]["passed"] is True  # value IS present

    # Should fail the reference/valid check instead (123 is not a valid A-L pointer)
    valid_checks = [c for c in data["checks"] if c["check_name"] == "diagnosis_pointer_valid"]
    assert len(valid_checks) == 1
    assert valid_checks[0]["passed"] is False


# ---------- 14. test_pointer_missing_when_empty ----------

def test_pointer_missing_when_empty():
    """Line item with diagnosis_pointer='' or None should trigger 'missing' error."""
    pid, iid = _create_patient_and_insurance(
        name="Pointer Empty", dob="1991-03-17", payer="Aetna", member_id="PE300"
    )
    # Test with empty string
    resp = client.post(
        "/api/claim-readiness",
        json={
            "patient_id": pid,
            "insurance_id": iid,
            "date_of_service": "2025-04-03",
            "line_items": [
                _full_line_item(1, diagnosis_pointer=""),
            ],
        },
    )
    data = resp.json()
    present_checks = [c for c in data["checks"] if c["check_name"] == "diagnosis_pointer_present"]
    assert len(present_checks) == 1
    assert present_checks[0]["passed"] is False

    # Test with None
    resp2 = client.post(
        "/api/claim-readiness",
        json={
            "patient_id": pid,
            "insurance_id": iid,
            "date_of_service": "2025-04-04",
            "line_items": [
                _full_line_item(1, diagnosis_pointer=None),
            ],
        },
    )
    data2 = resp2.json()
    present_checks2 = [c for c in data2["checks"] if c["check_name"] == "diagnosis_pointer_present"]
    assert len(present_checks2) == 1
    assert present_checks2[0]["passed"] is False


# ---------- 15. test_pointer_field_name_consistency ----------

def test_pointer_field_name_consistency():
    """Verify the API accepts and returns diagnosis_pointer on line items."""
    pid, iid = _create_patient_and_insurance(
        name="Pointer Key", dob="1991-03-18", payer="Aetna", member_id="PK400"
    )
    resp = client.post(
        "/api/claim-readiness",
        json={
            "patient_id": pid,
            "insurance_id": iid,
            "date_of_service": "2025-04-05",
            "line_items": [
                {
                    "line_number": 1,
                    "cpt_code": "99213",
                    "icd_code": "J06.9",
                    "diagnosis_pointer": "A",
                    "service_covered": True,
                    "non_covered_charges": False,
                    "in_network": True,
                },
            ],
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    # The check should see the pointer value
    present_checks = [c for c in data["checks"] if c["check_name"] == "diagnosis_pointer_present"]
    assert len(present_checks) == 1
    assert present_checks[0]["passed"] is True
    # Valid pointer referencing first ICD code
    valid_checks = [c for c in data["checks"] if c["check_name"] == "diagnosis_pointer_valid"]
    assert len(valid_checks) == 1
    assert valid_checks[0]["passed"] is True
