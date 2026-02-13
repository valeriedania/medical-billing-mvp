from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from enum import Enum
from uuid import uuid4
from datetime import date, datetime
import csv
import io
import os
import json

app = FastAPI(title="Medical Billing Automation MVP")
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
LOGS_DIR = os.path.join(BASE_DIR, "logs")
os.makedirs(LOGS_DIR, exist_ok=True)

# CORS setup
cors_env = os.getenv("CORS_ORIGINS")
if cors_env == "*":
    allow_origins = ["*"]
    allow_credentials = False
elif cors_env:
    allow_origins = [origin.strip() for origin in cors_env.split(",") if origin]
    allow_credentials = True
else:
    allow_origins = ["http://localhost:3000", "http://localhost:3001"]
    allow_credentials = True

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=allow_credentials,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Models ---
class CoverageStatus(str, Enum):
    ACTIVE = "active"
    INACTIVE = "inactive"
    PENDING = "pending"

class InsuranceInfo(BaseModel):
    member_id: str
    insurance_name: str
    group_number: Optional[str] = None

class EligibilityResponse(BaseModel):
    status: CoverageStatus
    copay: Optional[float] = None
    deductible_remaining: Optional[float] = None
    coverage_type: str
    warnings: List[str] = []

# --- ClaimReady MVP models ---
class PatientCreate(BaseModel):
    name: str
    date_of_birth: date


class Patient(PatientCreate):
    id: str


class InsuranceCreate(BaseModel):
    payer: str
    member_id: str
    plan_type: str
    group_number: Optional[str] = None


class Insurance(InsuranceCreate):
    id: str


class RuleStatus(str, Enum):
    PASS = "pass"
    FAIL = "fail"


class RuleSeverity(str, Enum):
    WARNING = "warning"
    BLOCKER = "blocker"


class RuleResult(BaseModel):
    code: str
    message: str
    fix_guidance: str
    help_link: Optional[str] = None
    rule_name: str
    status: RuleStatus
    severity: RuleSeverity


class ReadinessRequest(BaseModel):
    patient_id: str
    insurance_id: str
    patient_dob: Optional[date] = None
    date_of_service: Optional[date] = None
    cpt_code: Optional[str] = None
    icd_code: Optional[str] = None
    modifier: Optional[str] = None
    diagnosis_pointer: Optional[str] = None
    patient_address: Optional[str] = None
    patient_city: Optional[str] = None
    patient_state: Optional[str] = None
    patient_zip: Optional[str] = None
    patient_phone: Optional[str] = None
    member_eligible_at_service: Optional[bool] = None
    benefit_covered: Optional[bool] = None
    non_covered_charges: Optional[bool] = None
    in_network_provider: Optional[bool] = None
    ordering_provider_name: Optional[str] = None
    ordering_provider_npi: Optional[str] = None
    clia_number: Optional[str] = None
    fee_schedule_ok: Optional[bool] = None
    diagnosis_procedure_match: Optional[bool] = None
    cpt_supported_by_diagnosis: Optional[bool] = None
    ndc_number: Optional[str] = None
    subscriber_name: Optional[str] = None
    subscriber_member_id: Optional[str] = None
    other_subscriber_member_id: Optional[str] = None
    payer_id: Optional[str] = None
    plan_valid: Optional[bool] = None
    duplicate_claim: Optional[bool] = None


class ReadinessResponse(BaseModel):
    readiness_status: str
    denial_risk: str
    rules: List[RuleResult]


class ClaimUploadResponse(BaseModel):
    patient: Patient
    insurance: Insurance
    readiness: ReadinessResponse
    readiness_input: ReadinessRequest


class TelemetryEvent(BaseModel):
    event_name: str
    session_id: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None


class FeedbackRequest(BaseModel):
    message: str
    session_id: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None


def rule_help_link(rule_name: str) -> Optional[str]:
    help_links = {
        "cpt_supported_by_diagnosis": "https://www.cms.gov/medicare-coverage-database/",
        "diagnosis_procedure_match": "https://www.cms.gov/medicare-coverage-database/",
    }
    return help_links.get(rule_name)


def rule_fix_guidance(rule_name: str, status: RuleStatus) -> str:
    if status == RuleStatus.PASS:
        return "No action needed."
    guidance = {
        "member_eligible_at_service": "Verify eligibility for the date of service and update the claim if coverage is inactive.",
        "benefit_covered": "Confirm the service is covered under the patient's plan or obtain prior authorization.",
        "non_covered_charges": "Remove non-covered charges or split them into a patient-responsible bill.",
        "in_network_provider": "Confirm the provider is in-network or update the billing provider information.",
        "ordering_provider_name_present": "Add the ordering/referring provider name before submission.",
        "ordering_provider_npi_present": "Add the ordering/referring provider NPI.",
        "clia_number_present": "Add a valid CLIA number for lab services.",
        "fee_schedule_ok": "Review charge amounts against the fee schedule or contract rates.",
        "diagnosis_procedure_match": "Ensure diagnosis supports the procedure per LCD/NCD guidance.",
        "cpt_supported_by_diagnosis": "Update diagnosis or CPT to match medical necessity requirements.",
        "ndc_number_present": "Add a valid NDC number for the drug or supply.",
        "subscriber_name_present": "Confirm subscriber name matches the insurance record.",
        "subscriber_member_id_present": "Add the subscriber member ID from the insurance card.",
        "other_subscriber_member_id_present": "Add the secondary subscriber ID if applicable.",
        "duplicate_claim": "Confirm this is not a duplicate submission before re-sending.",
        "payer_routing_valid": "Verify the claim is routed to the correct payer ID.",
        "plan_valid": "Update plan information so it matches the payer record.",
        "date_of_service_present": "Enter the date of service.",
        "cpt_code_present": "Enter the CPT code for the billed service.",
        "icd_code_present": "Enter the ICD-10 diagnosis code.",
        "member_id_present": "Enter the insurance member ID.",
        "plan_type_present": "Select the plan type.",
        "patient_exists": "Create or link the patient record before submission.",
        "insurance_exists": "Create or link the insurance record before submission.",
        "patient_dob_present": "Add the patient's date of birth.",
        "patient_address_present": "Add the patient's street address.",
        "patient_city_present": "Add the patient's city.",
        "patient_state_present": "Select the patient's state.",
        "patient_zip_present": "Enter a 5-digit ZIP code.",
        "patient_phone_present": "Add the patient's phone number if available.",
    }
    return guidance.get(rule_name, "Review the claim details and update the missing information.")


def build_rule(
    rule_name: str,
    status: RuleStatus,
    severity: RuleSeverity,
    message: str,
) -> RuleResult:
    return RuleResult(
        code=rule_name.upper(),
        message=message,
        fix_guidance=rule_fix_guidance(rule_name, status),
        help_link=rule_help_link(rule_name),
        rule_name=rule_name,
        status=status,
        severity=severity,
    )


# In-memory storage for MVP
patients_store: Dict[str, Patient] = {}
insurance_store: Dict[str, Insurance] = {}
def append_log(filename: str, payload: Dict) -> None:
    path = os.path.join(LOGS_DIR, filename)
    with open(path, "a", encoding="utf-8") as handle:
        handle.write(json.dumps(payload) + "\n")


HEADER_ALIASES = {
    "patient_first_name": [
        "patient_first_name",
        "first_name",
        "patient_fname",
        "patient_first",
        "pt_first_name",
    ],
    "patient_last_name": [
        "patient_last_name",
        "last_name",
        "patient_lname",
        "patient_last",
        "pt_last_name",
    ],
    "date_of_birth": [
        "patient_dob",
        "dob",
        "date_of_birth",
        "date_of_births",
        "birth_date",
    ],
    "member_id": ["insured_id", "member_id", "subscriber_id", "primary_insured_id"],
    "payer": ["insurance_name", "payer", "payer_name", "primary_insurance"],
    "patient_name": [
        "patient_name",
        "patient_full_name",
        "full_name",
        "patientname",
        "pt_name",
    ],
    "icd_code": ["icd_code", "diagnosis_code", "icd_10_code", "icd10_code"],
}


def normalize_header(value: str) -> str:
    cleaned = value.replace("\ufeff", "").strip()
    normalized = "".join(
        char.lower() if char.isalnum() else "_" for char in cleaned
    )
    return "_".join(part for part in normalized.split("_") if part)


def resolve_row(row: Dict[str, str]) -> Dict[str, str]:
    normalized_row = {
        normalize_header(key): value for key, value in row.items() if key
    }
    resolved: Dict[str, str] = dict(normalized_row)

    for canonical, aliases in HEADER_ALIASES.items():
        for alias in aliases:
            value = normalized_row.get(normalize_header(alias))
            if value and value.strip():
                resolved[canonical] = value
                break

    if not resolved.get("patient_name"):
        first_name = resolved.get("patient_first_name", "").strip()
        last_name = resolved.get("patient_last_name", "").strip()
        if first_name or last_name:
            resolved["patient_name"] = " ".join(
                part for part in [first_name, last_name] if part
            )

    return resolved


def parse_bool(value: Optional[str]) -> Optional[bool]:
    if value is None:
        return None
    normalized = value.strip().lower()
    if normalized in {"true", "yes", "1"}:
        return True
    if normalized in {"false", "no", "0"}:
        return False
    return None


def parse_date(value: Optional[str]) -> Optional[date]:
    if not value:
        return None
    try:
        return date.fromisoformat(value)
    except ValueError:
        for fmt in ("%m/%d/%Y", "%m/%d/%y"):
            try:
                return datetime.strptime(value, fmt).date()
            except ValueError:
                continue
    raise HTTPException(
        status_code=400,
        detail={
            "code": "INVALID_DATE",
            "message": "Date fields must be YYYY-MM-DD or MM/DD/YYYY.",
        },
    )


def get_required(row: Dict[str, str], key: str) -> str:
    value = row.get(key, "").strip()
    if not value and key == "patient_name":
        first_name = row.get("patient_first_name", "").strip()
        last_name = row.get("patient_last_name", "").strip()
        if first_name or last_name:
            value = " ".join(part for part in [first_name, last_name] if part)
    if not value:
        raise HTTPException(status_code=400, detail=f"Missing required field: {key}")
    return value

# --- Feature 1: Eligibility Check ---
@app.post("/api/verify-eligibility")
async def verify_eligibility(insurance: InsuranceInfo) -> EligibilityResponse:
    """
    MVP: Insurance eligibility verification
    TODO: Connect to real insurance API
    """
    # Placeholder logic - you'll integrate real API
    return EligibilityResponse(
        status=CoverageStatus.ACTIVE,
        copay=25.00,
        deductible_remaining=500.00,
        coverage_type="PPO"
    )


# --- Feature 2: Create Patient ---
@app.post("/api/patients", response_model=Patient)
async def create_patient(payload: PatientCreate) -> Patient:
    patient_id = str(uuid4())
    patient = Patient(id=patient_id, **payload.dict())
    patients_store[patient_id] = patient
    return patient


# --- Feature 3: Create Insurance Info ---
@app.post("/api/insurance", response_model=Insurance)
async def create_insurance(payload: InsuranceCreate) -> Insurance:
    insurance_id = str(uuid4())
    insurance = Insurance(id=insurance_id, **payload.dict())
    insurance_store[insurance_id] = insurance
    return insurance


# --- Feature 4: Claim Readiness Check ---
@app.post("/api/claim-readiness", response_model=ReadinessResponse)
async def claim_readiness_check(payload: ReadinessRequest) -> ReadinessResponse:
    rules: List[RuleResult] = []

    patient = patients_store.get(payload.patient_id)
    if patient:
        rules.append(
            build_rule(
                rule_name="patient_exists",
                status=RuleStatus.PASS,
                severity=RuleSeverity.BLOCKER,
                message="Patient record found.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="patient_exists",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.BLOCKER,
                message="Patient record is missing.",
            )
        )

    insurance = insurance_store.get(payload.insurance_id)
    if insurance:
        rules.append(
            build_rule(
                rule_name="insurance_exists",
                status=RuleStatus.PASS,
                severity=RuleSeverity.BLOCKER,
                message="Insurance record found.",
            )
        )
        if insurance.member_id.strip():
            rules.append(
                build_rule(
                    rule_name="member_id_present",
                    status=RuleStatus.PASS,
                    severity=RuleSeverity.BLOCKER,
                    message="Member ID is present.",
                )
            )
        else:
            rules.append(
                build_rule(
                    rule_name="member_id_present",
                    status=RuleStatus.FAIL,
                    severity=RuleSeverity.BLOCKER,
                    message="Member ID is missing.",
                )
            )
        if insurance.plan_type.strip():
            rules.append(
                build_rule(
                    rule_name="plan_type_present",
                    status=RuleStatus.PASS,
                    severity=RuleSeverity.WARNING,
                    message="Plan type is present.",
                )
            )
        else:
            rules.append(
                build_rule(
                    rule_name="plan_type_present",
                    status=RuleStatus.FAIL,
                    severity=RuleSeverity.WARNING,
                    message="Plan type is missing.",
                )
            )
    else:
        rules.append(
            build_rule(
                rule_name="insurance_exists",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.BLOCKER,
                message="Insurance record is missing.",
            )
        )

    if payload.cpt_code:
        rules.append(
            build_rule(
                rule_name="cpt_code_present",
                status=RuleStatus.PASS,
                severity=RuleSeverity.WARNING,
                message="CPT code captured.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="cpt_code_present",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.WARNING,
                message="CPT code is missing.",
            )
        )

    if payload.modifier:
        rules.append(
            build_rule(
                rule_name="modifier_present",
                status=RuleStatus.PASS,
                severity=RuleSeverity.WARNING,
                message="Modifier captured.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="modifier_present",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.WARNING,
                message="Modifier is missing.",
            )
        )

    if payload.diagnosis_pointer:
        rules.append(
            build_rule(
                rule_name="diagnosis_pointer_present",
                status=RuleStatus.PASS,
                severity=RuleSeverity.WARNING,
                message="Diagnosis pointer captured.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="diagnosis_pointer_present",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.WARNING,
                message="Diagnosis pointer is missing.",
            )
        )

    if payload.icd_code:
        rules.append(
            build_rule(
                rule_name="icd_code_present",
                status=RuleStatus.PASS,
                severity=RuleSeverity.WARNING,
                message="ICD-10 code captured.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="icd_code_present",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.WARNING,
                message="ICD-10 code is missing.",
            )
        )

    if payload.patient_dob:
        rules.append(
            build_rule(
                rule_name="patient_dob_present",
                status=RuleStatus.PASS,
                severity=RuleSeverity.BLOCKER,
                message="Date of birth captured.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="patient_dob_present",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.BLOCKER,
                message="Date of birth is required",
            )
        )

    if payload.date_of_service:
        rules.append(
            build_rule(
                rule_name="date_of_service_present",
                status=RuleStatus.PASS,
                severity=RuleSeverity.BLOCKER,
                message="Date of service captured.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="date_of_service_present",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.BLOCKER,
                message="Date of service is missing.",
            )
        )

    # Eligibility & coverage checks (blockers)
    if payload.member_eligible_at_service is True:
        rules.append(
            build_rule(
                rule_name="member_eligible_at_service",
                status=RuleStatus.PASS,
                severity=RuleSeverity.BLOCKER,
                message="Member is eligible at time of service.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="member_eligible_at_service",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.BLOCKER,
                message="Member eligibility at time of service is missing or failed.",
            )
        )

    if payload.benefit_covered is True:
        rules.append(
            build_rule(
                rule_name="benefit_covered",
                status=RuleStatus.PASS,
                severity=RuleSeverity.BLOCKER,
                message="Service is covered under the benefit plan.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="benefit_covered",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.BLOCKER,
                message="Service coverage under the benefit plan is missing or failed.",
            )
        )

    if payload.non_covered_charges is False:
        rules.append(
            build_rule(
                rule_name="non_covered_charges",
                status=RuleStatus.PASS,
                severity=RuleSeverity.BLOCKER,
                message="No non-covered charges detected.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="non_covered_charges",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.BLOCKER,
                message="Non-covered charges are present or not verified.",
            )
        )

    if payload.in_network_provider is True:
        rules.append(
            build_rule(
                rule_name="in_network_provider",
                status=RuleStatus.PASS,
                severity=RuleSeverity.BLOCKER,
                message="Services provided by network/primary care providers.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="in_network_provider",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.BLOCKER,
                message="Network/primary care provider requirement not verified.",
            )
        )

    # Provider information (blockers)
    if payload.ordering_provider_name:
        rules.append(
            build_rule(
                rule_name="ordering_provider_name_present",
                status=RuleStatus.PASS,
                severity=RuleSeverity.BLOCKER,
                message="Ordering/referring provider name captured.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="ordering_provider_name_present",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.BLOCKER,
                message="Ordering/referring provider name is missing.",
            )
        )

    if payload.ordering_provider_npi:
        rules.append(
            build_rule(
                rule_name="ordering_provider_npi_present",
                status=RuleStatus.PASS,
                severity=RuleSeverity.BLOCKER,
                message="Ordering/referring provider NPI captured.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="ordering_provider_npi_present",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.BLOCKER,
                message="Ordering/referring provider NPI is missing.",
            )
        )

    if payload.clia_number:
        rules.append(
            build_rule(
                rule_name="clia_number_present",
                status=RuleStatus.PASS,
                severity=RuleSeverity.BLOCKER,
                message="CLIA number captured.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="clia_number_present",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.BLOCKER,
                message="CLIA number is missing or invalid.",
            )
        )

    # Coding & medical necessity (warnings)
    if payload.fee_schedule_ok is True:
        rules.append(
            build_rule(
                rule_name="fee_schedule_ok",
                status=RuleStatus.PASS,
                severity=RuleSeverity.WARNING,
                message="Charge is within the fee schedule/allowable amount.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="fee_schedule_ok",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.WARNING,
                message="Charge exceeds fee schedule or is not verified.",
            )
        )

    if payload.diagnosis_procedure_match is True:
        rules.append(
            build_rule(
                rule_name="diagnosis_procedure_match",
                status=RuleStatus.PASS,
                severity=RuleSeverity.WARNING,
                message="Diagnosis–procedure relationship validated.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="diagnosis_procedure_match",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.WARNING,
                message="Diagnosis–procedure relationship is missing or failed.",
            )
        )

    if payload.cpt_supported_by_diagnosis is True:
        rules.append(
            build_rule(
                rule_name="cpt_supported_by_diagnosis",
                status=RuleStatus.PASS,
                severity=RuleSeverity.WARNING,
                message="CPT code is supported by the diagnosis.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="cpt_supported_by_diagnosis",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.WARNING,
                message="CPT code support by diagnosis is missing or failed.",
            )
        )

    # Drug & supply coding (blockers)
    if payload.ndc_number:
        rules.append(
            build_rule(
                rule_name="ndc_number_present",
                status=RuleStatus.PASS,
                severity=RuleSeverity.BLOCKER,
                message="NDC number captured.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="ndc_number_present",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.BLOCKER,
                message="NDC number is missing or invalid.",
            )
        )

    # Subscriber / patient data (warnings)
    if payload.subscriber_name:
        rules.append(
            build_rule(
                rule_name="subscriber_name_present",
                status=RuleStatus.PASS,
                severity=RuleSeverity.WARNING,
                message="Subscriber name captured.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="subscriber_name_present",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.WARNING,
                message="Subscriber name is missing or invalid.",
            )
        )

    if payload.subscriber_member_id:
        rules.append(
            build_rule(
                rule_name="subscriber_member_id_present",
                status=RuleStatus.PASS,
                severity=RuleSeverity.WARNING,
                message="Subscriber member ID captured.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="subscriber_member_id_present",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.WARNING,
                message="Subscriber member ID is missing or invalid.",
            )
        )

    if payload.other_subscriber_member_id:
        rules.append(
            build_rule(
                rule_name="other_subscriber_member_id_present",
                status=RuleStatus.PASS,
                severity=RuleSeverity.WARNING,
                message="Other subscriber member ID captured.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="other_subscriber_member_id_present",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.WARNING,
                message="Other subscriber member ID is missing or invalid.",
            )
        )

    # Duplicate & payer routing (blockers)
    if payload.duplicate_claim is False:
        rules.append(
            build_rule(
                rule_name="duplicate_claim",
                status=RuleStatus.PASS,
                severity=RuleSeverity.BLOCKER,
                message="No duplicate claim detected.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="duplicate_claim",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.BLOCKER,
                message="Exact duplicate claim detected or not verified.",
            )
        )

    if payload.payer_id:
        rules.append(
            build_rule(
                rule_name="payer_routing_valid",
                status=RuleStatus.PASS,
                severity=RuleSeverity.WARNING,
                message="Payer routing information captured.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="payer_routing_valid",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.WARNING,
                message="Claim payer is missing or invalid.",
            )
        )

    if payload.patient_address:
        rules.append(
            build_rule(
                rule_name="patient_address_present",
                status=RuleStatus.PASS,
                severity=RuleSeverity.BLOCKER,
                message="Patient address captured.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="patient_address_present",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.BLOCKER,
                message="Address line 1 is required",
            )
        )

    if payload.patient_city:
        rules.append(
            build_rule(
                rule_name="patient_city_present",
                status=RuleStatus.PASS,
                severity=RuleSeverity.BLOCKER,
                message="Patient city captured.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="patient_city_present",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.BLOCKER,
                message="City is required",
            )
        )

    if payload.patient_state:
        rules.append(
            build_rule(
                rule_name="patient_state_present",
                status=RuleStatus.PASS,
                severity=RuleSeverity.BLOCKER,
                message="Patient state captured.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="patient_state_present",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.BLOCKER,
                message="State is required",
            )
        )

    if payload.patient_zip:
        zip_value = payload.patient_zip.strip()
        zip_valid = zip_value.isdigit() and len(zip_value) == 5
    else:
        zip_valid = False

    if zip_valid:
        rules.append(
            build_rule(
                rule_name="patient_zip_present",
                status=RuleStatus.PASS,
                severity=RuleSeverity.BLOCKER,
                message="Patient ZIP captured.",
            )
        )
    else:
        message = (
            "ZIP code is required"
            if not payload.patient_zip
            else "ZIP code must be 5 digits"
        )
        rules.append(
            build_rule(
                rule_name="patient_zip_present",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.BLOCKER,
                message=message,
            )
        )

    if payload.patient_phone:
        rules.append(
            build_rule(
                rule_name="patient_phone_present",
                status=RuleStatus.PASS,
                severity=RuleSeverity.WARNING,
                message="Patient phone captured.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="patient_phone_present",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.WARNING,
                message="Missing phone number may delay processing",
            )
        )

    if payload.plan_valid is True:
        rules.append(
            build_rule(
                rule_name="plan_valid",
                status=RuleStatus.PASS,
                severity=RuleSeverity.BLOCKER,
                message="Plan information is valid.",
            )
        )
    else:
        rules.append(
            build_rule(
                rule_name="plan_valid",
                status=RuleStatus.FAIL,
                severity=RuleSeverity.BLOCKER,
                message="Plan information is missing or invalid.",
            )
        )

    has_blocker_fail = any(
        rule.status == RuleStatus.FAIL and rule.severity == RuleSeverity.BLOCKER
        for rule in rules
    )
    has_warning_fail = any(
        rule.status == RuleStatus.FAIL and rule.severity == RuleSeverity.WARNING
        for rule in rules
    )

    if has_blocker_fail:
        denial_risk = "High"
        readiness_status = "Not Ready"
    elif has_warning_fail:
        denial_risk = "Medium"
        readiness_status = "Ready with Warnings"
    else:
        denial_risk = "Low"
        readiness_status = "Ready"

    return ReadinessResponse(
        readiness_status=readiness_status,
        denial_risk=denial_risk,
        rules=rules,
    )


@app.post("/api/claim-readiness/upload", response_model=ClaimUploadResponse)
async def claim_readiness_upload(file: UploadFile = File(...)) -> ClaimUploadResponse:
    if file.content_type not in {"text/csv", "application/vnd.ms-excel"}:
        raise HTTPException(status_code=400, detail="Upload a CSV file.")

    content = await file.read()
    decoded = content.decode("utf-8")
    reader = csv.DictReader(io.StringIO(decoded))
    if reader.fieldnames and len(reader.fieldnames) == 1 and "," in reader.fieldnames[0]:
        print(f"INVALID_CSV_FORMAT headers: {reader.fieldnames}")
        raise HTTPException(
            status_code=400,
            detail={
                "code": "INVALID_CSV_FORMAT",
                "message": (
                    "File appears to be a non-comma-separated CSV. "
                    "Please re-export as CSV (comma-separated) and try again."
                ),
            },
        )
    rows = list(reader)
    if not rows:
        raise HTTPException(status_code=400, detail="CSV file is empty.")

    row = resolve_row(rows[0])
    patient = Patient(
        id=str(uuid4()),
        name=get_required(row, "patient_name"),
        date_of_birth=parse_date(get_required(row, "date_of_birth")),
    )
    patients_store[patient.id] = patient

    insurance = Insurance(
        id=str(uuid4()),
        payer=get_required(row, "payer"),
        member_id=get_required(row, "member_id"),
        plan_type=(row.get("plan_type") or "").strip(),
        group_number=row.get("group_number") or None,
    )
    insurance_store[insurance.id] = insurance

    readiness_request = ReadinessRequest(
        patient_id=patient.id,
        insurance_id=insurance.id,
        patient_dob=patient.date_of_birth,
        date_of_service=parse_date(row.get("date_of_service")),
        cpt_code=row.get("cpt_code") or None,
        icd_code=row.get("icd_code") or None,
        modifier=row.get("modifier") or None,
        diagnosis_pointer=row.get("diagnosis_pointer") or None,
        patient_address=row.get("patient_address") or None,
        patient_city=row.get("patient_city") or None,
        patient_state=row.get("patient_state") or None,
        patient_zip=row.get("patient_zip") or None,
        patient_phone=row.get("patient_phone") or None,
        member_eligible_at_service=parse_bool(row.get("member_eligible_at_service")),
        benefit_covered=parse_bool(row.get("benefit_covered")),
        non_covered_charges=parse_bool(row.get("non_covered_charges")),
        in_network_provider=parse_bool(row.get("in_network_provider")),
        ordering_provider_name=row.get("ordering_provider_name") or None,
        ordering_provider_npi=row.get("ordering_provider_npi") or None,
        clia_number=row.get("clia_number") or None,
        fee_schedule_ok=parse_bool(row.get("fee_schedule_ok")),
        diagnosis_procedure_match=parse_bool(row.get("diagnosis_procedure_match")),
        cpt_supported_by_diagnosis=parse_bool(row.get("cpt_supported_by_diagnosis")),
        ndc_number=row.get("ndc_number") or None,
        subscriber_name=row.get("subscriber_name") or None,
        subscriber_member_id=row.get("subscriber_member_id") or None,
        other_subscriber_member_id=row.get("other_subscriber_member_id") or None,
        payer_id=row.get("payer_id") or None,
        plan_valid=parse_bool(row.get("plan_valid")),
        duplicate_claim=parse_bool(row.get("duplicate_claim")),
    )

    readiness = await claim_readiness_check(readiness_request)
    return ClaimUploadResponse(
        patient=patient,
        insurance=insurance,
        readiness=readiness,
        readiness_input=readiness_request,
    )


@app.post("/api/telemetry/log")
async def log_telemetry(payload: TelemetryEvent):
    event = {
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "event_name": payload.event_name,
        "session_id": payload.session_id,
        "metadata": payload.metadata or {},
    }
    try:
        append_log("usage.log", event)
    except OSError:
        return {"status": "error"}
    return {"status": "ok"}


@app.post("/api/feedback")
async def submit_feedback(payload: FeedbackRequest):
    feedback = {
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "session_id": payload.session_id,
        "message": payload.message.strip(),
        "metadata": payload.metadata or {},
    }
    if not feedback["message"]:
        raise HTTPException(status_code=400, detail="Feedback message is required.")
    try:
        append_log("feedback.log", feedback)
    except OSError:
        return {"status": "error"}
    return {"status": "ok"}



@app.get("/health")
async def health_check():
    return {"status": "healthy"}
