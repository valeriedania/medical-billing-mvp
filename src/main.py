from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, model_validator
from typing import Optional, List, Dict, Any, Set, Tuple
from enum import Enum
import re
from uuid import uuid4
from datetime import date, datetime
import csv
import io
import os
import json
from src.config import MAX_LINE_ITEMS_PER_CLAIM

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

# --- Eligibility module ---
from src.eligibility import eligibility_router
app.include_router(eligibility_router)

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


class CheckResult(BaseModel):
    check_name: str
    description: str
    passed: bool
    priority: str  # "high" or "warning"
    line_number: Optional[int] = None
    fix_suggestion: str
    field_key: str = ""


class LineItem(BaseModel):
    line_number: int
    cpt_code: Optional[str] = None
    modifier: Optional[str] = None
    icd_code: Optional[str] = None
    diagnosis_pointer: Optional[str] = None
    place_of_service: Optional[str] = None
    charges: Optional[float] = None
    service_covered: bool = False
    non_covered_charges: bool = False
    in_network: bool = False


class ReadinessRequest(BaseModel):
    patient_id: str
    insurance_id: str
    patient_dob: Optional[date] = None
    patient_sex: Optional[str] = None
    date_of_service: Optional[date] = None
    line_items: List[LineItem] = []
    patient_address: Optional[str] = None
    patient_address_2: Optional[str] = None
    patient_city: Optional[str] = None
    patient_state: Optional[str] = None
    patient_zip: Optional[str] = None
    patient_phone: Optional[str] = None
    patient_relationship_to_subscriber: Optional[str] = None
    member_eligible_at_service: Optional[bool] = None
    rendering_provider_name: Optional[str] = None
    rendering_provider_npi: Optional[str] = None
    ordering_provider_name: Optional[str] = None
    ordering_provider_npi: Optional[str] = None
    clia_number: Optional[str] = None
    fee_schedule_ok: Optional[bool] = None
    diagnosis_procedure_match: Optional[bool] = None
    cpt_supported_by_diagnosis: Optional[bool] = None
    ndc_number: Optional[str] = None
    subscriber_name: Optional[str] = None
    subscriber_member_id: Optional[str] = None
    subscriber_relationship: Optional[str] = None
    other_subscriber_member_id: Optional[str] = None
    payer_id: Optional[str] = None
    plan_type: Optional[str] = None
    group_number: Optional[str] = None
    plan_valid: Optional[bool] = None
    duplicate_claim: Optional[bool] = None

    @model_validator(mode="before")
    @classmethod
    def wrap_flat_fields(cls, data):
        """Backward compatibility: wrap old flat line-item fields into line_items."""
        if isinstance(data, dict) and "line_items" not in data and "cpt_code" in data:
            item = {
                "line_number": 1,
                "cpt_code": data.pop("cpt_code", None),
                "modifier": data.pop("modifier", None),
                "icd_code": data.pop("icd_code", None),
                "diagnosis_pointer": data.pop("diagnosis_pointer", None),
                "service_covered": data.pop("benefit_covered", None) or False,
                "non_covered_charges": data.pop("non_covered_charges", None) or False,
                "in_network": data.pop("in_network_provider", None) or False,
            }
            # Keep member_eligible_at_service at claim level
            if "member_eligible_at_service" not in data:
                data["member_eligible_at_service"] = None
            data["line_items"] = [item]
        return data


class ReadinessResponse(BaseModel):
    readiness_status: str
    denial_risk: str
    checks: List[CheckResult]
    line_summaries: List[dict] = []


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


FIX_SUGGESTIONS = {
    "patient_first_name_present": "Enter the patient's first name.",
    "patient_last_name_present": "Enter the patient's last name.",
    "patient_dob_present": "Add the patient's date of birth.",
    "patient_address_present": "Add the patient's street address.",
    "date_of_service_present": "Enter a valid date of service (YYYY-MM-DD or MM/DD/YYYY).",
    "payer_present": "Enter the insurance payer name.",
    "member_id_present": "Enter the insurance member ID.",
    "group_number_present": "Add the group number from the insurance card.",
    "rendering_provider_name_present": "Add the rendering provider name.",
    "rendering_provider_npi_present": "Add the rendering provider NPI (10 digits).",
    "rendering_provider_npi_valid": "NPI must be exactly 10 numeric digits.",
    "provider_name_present": "Add the ordering/referring provider name.",
    "provider_npi_present": "Add the ordering/referring provider NPI.",
    "subscriber_name_present": "Confirm subscriber name matches the insurance record.",
    "subscriber_member_id_present": "Add the subscriber member ID from the insurance card.",
    "payer_id_present": "Enter the payer ID for claim routing.",
    "duplicate_claim": "Confirm this is not a duplicate submission before re-sending.",
    "member_eligible_at_service": "Verify eligibility for the date of service.",
    "cpt_code_present": "Enter a valid 5-digit CPT code.",
    "cpt_code_valid_format": "CPT code must be exactly 5 numeric digits (e.g. 99213).",
    "modifier_valid_format": "Modifier must be alphanumeric characters only (e.g. 25, TC).",
    "icd_code_present": "Enter the ICD-10 diagnosis code.",
    "icd_code_valid_format": "ICD-10 must be a letter followed by 2-6 digits/characters (e.g. J06.9).",
    "diagnosis_pointer_present": "Add the diagnosis pointer linking this line to the ICD-10 code.",
    "diagnosis_pointer_valid": "Diagnosis pointer must reference a valid ICD-10 code on this claim.",
    "place_of_service_present": "Enter a 2-digit place of service code (e.g. 11 for Office).",
    "charges_present": "Enter the charge amount for this service line.",
    "service_covered": "Confirm the service is covered under the patient's plan.",
    "non_covered_charges": "Review non-covered charges or split them into a patient-responsible bill.",
    "in_network_provider": "Confirm the provider is in-network or update billing provider information.",
}

# Maps check_name -> field_key for UI field highlighting
FIELD_KEY_MAP = {
    "patient_first_name_present": "patient_first_name",
    "patient_last_name_present": "patient_last_name",
    "patient_dob_present": "patient_dob",
    "patient_address_present": "patient_address",
    "date_of_service_present": "date_of_service",
    "payer_present": "payer",
    "member_id_present": "member_id",
    "group_number_present": "group_number",
    "rendering_provider_name_present": "rendering_provider_name",
    "rendering_provider_npi_present": "rendering_provider_npi",
    "rendering_provider_npi_valid": "rendering_provider_npi",
    "provider_name_present": "ordering_provider_name",
    "provider_npi_present": "ordering_provider_npi",
    "subscriber_name_present": "subscriber_name",
    "subscriber_member_id_present": "subscriber_member_id",
    "payer_id_present": "payer_id",
    "duplicate_claim": "duplicate_claim",
    "member_eligible_at_service": "member_eligible_at_service",
    "cpt_code_present": "cpt_code",
    "cpt_code_valid_format": "cpt_code",
    "modifier_valid_format": "modifier",
    "icd_code_present": "icd_code",
    "icd_code_valid_format": "icd_code",
    "diagnosis_pointer_present": "diagnosis_pointer",
    "diagnosis_pointer_valid": "diagnosis_pointer",
    "place_of_service_present": "place_of_service",
    "charges_present": "charges",
    "service_covered": "service_covered",
    "non_covered_charges": "non_covered_charges",
    "in_network_provider": "in_network",
}

# Format validation patterns
CPT_PATTERN = re.compile(r"^\d{5}$")
ICD10_PATTERN = re.compile(r"^[A-Za-z]\d{2}(\.\d{1,4})?$")
MODIFIER_PATTERN = re.compile(r"^[A-Za-z0-9]+$")
NPI_PATTERN = re.compile(r"^\d{10}$")


def build_check(
    check_name: str,
    passed: bool,
    priority: str,
    description: str,
    line_number: Optional[int] = None,
) -> CheckResult:
    return CheckResult(
        check_name=check_name,
        description=description,
        passed=passed,
        priority=priority,
        line_number=line_number,
        fix_suggestion="No action needed." if passed else FIX_SUGGESTIONS.get(check_name, "Review and update the claim details."),
        field_key=FIELD_KEY_MAP.get(check_name, check_name),
    )


# In-memory storage for MVP
patients_store: Dict[str, Patient] = {}
insurance_store: Dict[str, Insurance] = {}
submitted_claims: Set[Tuple[str, str, str]] = set()  # (patient_name_lower, dos, payer_lower)
def append_log(filename: str, payload: Dict) -> None:
    path = os.path.join(LOGS_DIR, filename)
    with open(path, "a", encoding="utf-8") as handle:
        handle.write(json.dumps(payload) + "\n")


HEADER_ALIASES = {
    "patient_first_name": [
        "patient_first_name", "first_name", "patient_fname",
        "patient_first", "pt_first_name", "pat_first",
    ],
    "patient_last_name": [
        "patient_last_name", "last_name", "patient_lname",
        "patient_last", "pt_last_name", "pat_last",
    ],
    "date_of_birth": [
        "patient_dob", "dob", "date_of_birth", "date_of_births", "birth_date",
    ],
    "patient_sex": ["patient_sex", "sex", "gender", "patient_gender"],
    "patient_address": [
        "patient_address", "address", "address_line_1", "address1",
        "patient_address_1", "street_address",
    ],
    "patient_address_2": [
        "patient_address_2", "address_2", "address_line_2", "address2", "apt", "suite",
    ],
    "patient_city": ["patient_city", "city"],
    "patient_state": ["patient_state", "state"],
    "patient_zip": ["patient_zip", "zip", "zip_code", "zipcode", "postal_code"],
    "patient_phone": ["patient_phone", "phone", "phone_number", "telephone"],
    "member_id": [
        "insured_id", "member_id", "subscriber_id",
        "primary_insured_id", "ins_member_id",
    ],
    "payer": [
        "insurance_name", "payer", "payer_name",
        "primary_insurance", "ins_name", "insurance",
    ],
    "payer_id": ["payer_id", "electronic_payer_id", "payer_identifier"],
    "plan_type": ["plan_type", "insurance_plan_type", "plan"],
    "group_number": ["group_number", "group_no", "group_id", "ins_group"],
    "patient_name": [
        "patient_name", "patient_full_name", "full_name", "patientname", "pt_name",
    ],
    "rendering_provider_name": [
        "rendering_provider_name", "rendering_provider", "provider",
        "doctor", "physician", "provider_name",
    ],
    "rendering_provider_npi": [
        "rendering_provider_npi", "rendering_npi", "npi", "provider_npi",
    ],
    "ordering_provider_name": [
        "ordering_provider_name", "ordering_provider",
        "referring_provider_name", "referring_provider",
    ],
    "ordering_provider_npi": [
        "ordering_provider_npi", "ordering_npi",
        "referring_provider_npi", "referring_npi",
    ],
    "subscriber_name": ["subscriber_name", "insured_name", "policy_holder_name"],
    "subscriber_member_id": ["subscriber_member_id", "subscriber_id_number"],
    "other_subscriber_member_id": [
        "other_subscriber_member_id", "secondary_subscriber_id",
        "other_insured_id",
    ],
    "clia_number": ["clia_number", "clia", "lab_clia"],
    "date_of_service": ["date_of_service", "dos", "service_date"],
    "cpt_code": ["cpt_code", "cpt", "procedure_code", "hcpcs", "hcpcs_code"],
    "modifier": ["modifier", "mod", "modifier_code"],
    "icd_code": [
        "icd_code", "diagnosis_code", "icd_10_code", "icd10_code", "dx",
        "diagnosis", "icd10",
    ],
    "diagnosis_pointer": ["diagnosis_pointer", "dx_pointer", "diag_pointer"],
    "place_of_service": [
        "place_of_service", "pos", "place_of_svc", "service_place",
    ],
    "charges": [
        "charges", "charge_amount", "amount", "fee", "line_charge", "billed_amount",
    ],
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


def check_line_item(item: LineItem, all_icd_codes: List[Optional[str]]) -> List[CheckResult]:
    """Run line-level validation checks for a single line item."""
    ln = item.line_number
    results: List[CheckResult] = []
    prefix = f"Line {ln}: "

    # CPT code present
    has_cpt = bool(item.cpt_code and item.cpt_code.strip())
    results.append(build_check("cpt_code_present", has_cpt, "high",
        f"{prefix}CPT code captured." if has_cpt else f"{prefix}CPT code is missing.", line_number=ln))

    # CPT code valid format (5 digits)
    if has_cpt:
        cpt_valid = bool(CPT_PATTERN.match(item.cpt_code.strip()))
        results.append(build_check("cpt_code_valid_format", cpt_valid, "warning",
            f"{prefix}CPT code format is valid." if cpt_valid else f"{prefix}CPT code must be 5 numeric digits.", line_number=ln))

    # Modifier valid format (alphanumeric chars, only checked if present)
    if item.modifier and item.modifier.strip():
        mod_valid = bool(MODIFIER_PATTERN.match(item.modifier.strip()))
        results.append(build_check("modifier_valid_format", mod_valid, "warning",
            f"{prefix}Modifier format is valid." if mod_valid else f"{prefix}Modifier must be alphanumeric characters only.", line_number=ln))

    # ICD-10 code present
    has_icd = bool(item.icd_code and item.icd_code.strip())
    results.append(build_check("icd_code_present", has_icd, "high",
        f"{prefix}ICD-10 code captured." if has_icd else f"{prefix}ICD-10 code is missing.", line_number=ln))

    # ICD-10 code valid format
    if has_icd:
        icd_valid = bool(ICD10_PATTERN.match(item.icd_code.strip()))
        results.append(build_check("icd_code_valid_format", icd_valid, "warning",
            f"{prefix}ICD-10 code format is valid." if icd_valid else f"{prefix}ICD-10 code format is invalid (expected letter + digits, e.g. J06.9).", line_number=ln))

    # Diagnosis pointer present
    has_pointer = bool(item.diagnosis_pointer and item.diagnosis_pointer.strip())
    results.append(build_check("diagnosis_pointer_present", has_pointer, "warning",
        f"{prefix}Diagnosis pointer captured." if has_pointer else f"{prefix}Diagnosis pointer is missing.", line_number=ln))

    # Diagnosis pointer references a valid ICD-10 on this claim
    if has_pointer:
        pointer_val = item.diagnosis_pointer.strip().upper()
        pointer_idx = ord(pointer_val[0]) - ord("A") if len(pointer_val) == 1 and pointer_val.isalpha() else -1
        valid_icd_codes = [c for c in all_icd_codes if c and c.strip()]
        pointer_valid = 0 <= pointer_idx < len(valid_icd_codes)
        results.append(build_check("diagnosis_pointer_valid", pointer_valid, "warning",
            f"{prefix}Diagnosis pointer references a valid ICD-10." if pointer_valid else f"{prefix}Diagnosis pointer does not reference a valid ICD-10 on this claim.", line_number=ln))

    # Place of service present
    has_pos = bool(item.place_of_service and item.place_of_service.strip())
    results.append(build_check("place_of_service_present", has_pos, "warning",
        f"{prefix}Place of service captured." if has_pos else f"{prefix}Place of service is missing.", line_number=ln))

    # Charges present and > 0
    has_charges = item.charges is not None and item.charges > 0
    results.append(build_check("charges_present", has_charges, "warning",
        f"{prefix}Charges captured." if has_charges else f"{prefix}Charges are missing or zero.", line_number=ln))

    # Service covered by benefit plan
    results.append(build_check("service_covered", item.service_covered, "high",
        f"{prefix}Service is covered under the benefit plan." if item.service_covered else f"{prefix}Service coverage not verified.", line_number=ln))

    # Non-covered charges (warning if checked/present)
    no_non_covered = not item.non_covered_charges
    results.append(build_check("non_covered_charges", no_non_covered, "warning",
        f"{prefix}No non-covered charges." if no_non_covered else f"{prefix}Non-covered charges are present.", line_number=ln))

    # In-network provider
    results.append(build_check("in_network_provider", item.in_network, "high",
        f"{prefix}In-network provider verified." if item.in_network else f"{prefix}In-network provider not verified.", line_number=ln))

    return results


# --- Feature 4: Claim Readiness Check ---
@app.post("/api/claim-readiness", response_model=ReadinessResponse)
async def claim_readiness_check(payload: ReadinessRequest) -> ReadinessResponse:
    checks: List[CheckResult] = []

    # --- Claim-level checks ---
    patient = patients_store.get(payload.patient_id)
    patient_name = patient.name if patient else ""
    name_parts = patient_name.strip().split() if patient_name else []
    first_name = name_parts[0] if name_parts else ""
    last_name = " ".join(name_parts[1:]) if len(name_parts) > 1 else ""

    checks.append(build_check("patient_first_name_present", bool(first_name), "high",
        "Patient first name captured." if first_name else "Patient first name is missing."))

    checks.append(build_check("patient_last_name_present", bool(last_name), "high",
        "Patient last name captured." if last_name else "Patient last name is missing."))

    checks.append(build_check("patient_dob_present", bool(payload.patient_dob), "high",
        "Date of birth captured." if payload.patient_dob else "Date of birth is required."))

    checks.append(build_check("patient_address_present", bool(payload.patient_address and payload.patient_address.strip()), "warning",
        "Patient address captured." if payload.patient_address and payload.patient_address.strip() else "Patient address is missing."))

    checks.append(build_check("date_of_service_present", bool(payload.date_of_service), "high",
        "Date of service captured." if payload.date_of_service else "Date of service is missing."))

    insurance = insurance_store.get(payload.insurance_id)
    payer_name = insurance.payer if insurance else ""
    member_id = insurance.member_id if insurance else ""

    checks.append(build_check("payer_present", bool(payer_name and payer_name.strip()), "high",
        "Payer captured." if payer_name and payer_name.strip() else "Payer is missing."))

    checks.append(build_check("member_id_present", bool(member_id and member_id.strip()), "high",
        "Member ID captured." if member_id and member_id.strip() else "Member ID is missing."))

    checks.append(build_check("group_number_present", bool(payload.group_number and payload.group_number.strip()), "warning",
        "Group number captured." if payload.group_number and payload.group_number.strip() else "Group number is missing."))

    checks.append(build_check("rendering_provider_name_present", bool(payload.rendering_provider_name and payload.rendering_provider_name.strip()), "warning",
        "Rendering provider name captured." if payload.rendering_provider_name and payload.rendering_provider_name.strip() else "Rendering provider name is missing."))

    has_rendering_npi = bool(payload.rendering_provider_npi and payload.rendering_provider_npi.strip())
    checks.append(build_check("rendering_provider_npi_present", has_rendering_npi, "warning",
        "Rendering provider NPI captured." if has_rendering_npi else "Rendering provider NPI is missing."))

    if has_rendering_npi:
        npi_valid = bool(NPI_PATTERN.match(payload.rendering_provider_npi.strip()))
        checks.append(build_check("rendering_provider_npi_valid", npi_valid, "warning",
            "Rendering provider NPI format is valid." if npi_valid else "Rendering provider NPI must be exactly 10 digits."))

    checks.append(build_check("provider_name_present", bool(payload.ordering_provider_name and payload.ordering_provider_name.strip()), "warning",
        "Ordering/referring provider name captured." if payload.ordering_provider_name and payload.ordering_provider_name.strip() else "Ordering/referring provider name is missing."))

    checks.append(build_check("provider_npi_present", bool(payload.ordering_provider_npi and payload.ordering_provider_npi.strip()), "warning",
        "Ordering/referring provider NPI captured." if payload.ordering_provider_npi and payload.ordering_provider_npi.strip() else "Ordering/referring provider NPI is missing."))

    checks.append(build_check("subscriber_name_present", bool(payload.subscriber_name and payload.subscriber_name.strip()), "warning",
        "Subscriber name captured." if payload.subscriber_name and payload.subscriber_name.strip() else "Subscriber name is missing."))

    checks.append(build_check("subscriber_member_id_present", bool(payload.subscriber_member_id and payload.subscriber_member_id.strip()), "warning",
        "Subscriber member ID captured." if payload.subscriber_member_id and payload.subscriber_member_id.strip() else "Subscriber member ID is missing."))

    checks.append(build_check("payer_id_present", bool(payload.payer_id and payload.payer_id.strip()), "warning",
        "Payer ID captured." if payload.payer_id and payload.payer_id.strip() else "Payer ID is missing."))

    # Duplicate claim detection
    dos_str = str(payload.date_of_service) if payload.date_of_service else ""
    claim_key = (patient_name.lower().strip(), dos_str, payer_name.lower().strip())
    is_duplicate = claim_key in submitted_claims and all(claim_key)
    if all(claim_key):
        submitted_claims.add(claim_key)
    checks.append(build_check("duplicate_claim", not is_duplicate, "high",
        "No duplicate claim detected." if not is_duplicate else "Likely duplicate claim detected (same patient, date of service, and payer)."))

    # Member eligibility at time of service (claim-level)
    checks.append(build_check("member_eligible_at_service", payload.member_eligible_at_service is True, "high",
        "Member is eligible at time of service." if payload.member_eligible_at_service is True else "Member eligibility not verified."))

    # --- Line-level checks ---
    items = payload.line_items or [LineItem(line_number=1)]
    all_icd_codes = [item.icd_code for item in items]
    for item in items:
        checks.extend(check_line_item(item, all_icd_codes))

    # --- Sort: high priority first, then by line_number (None first, then ascending) ---
    priority_order = {"high": 0, "warning": 1}
    checks.sort(key=lambda c: (
        priority_order.get(c.priority, 2),
        0 if c.line_number is None else 1,
        c.line_number or 0,
    ))

    # --- Verdict ---
    high_priority_errors = [c for c in checks if not c.passed and c.priority == "high"]
    warning_errors = [c for c in checks if not c.passed and c.priority == "warning"]
    readiness_status = "Not Ready" if high_priority_errors else "Ready"
    denial_risk = "High" if high_priority_errors else ("Medium" if warning_errors else "Low")

    # Build line summaries
    line_summaries = []
    for item in items:
        ln = item.line_number
        line_checks = [c for c in checks if c.line_number == ln]
        if not item.cpt_code or not item.cpt_code.strip():
            line_status = "incomplete"
        elif any(not c.passed and c.priority == "high" for c in line_checks):
            line_status = "error"
        elif any(not c.passed for c in line_checks):
            line_status = "warning"
        else:
            line_status = "pass"
        line_summaries.append({
            "line_number": ln,
            "cpt_code": item.cpt_code,
            "icd_code": item.icd_code,
            "modifier": item.modifier,
            "place_of_service": item.place_of_service,
            "charges": item.charges,
            "status": line_status,
        })

    return ReadinessResponse(
        readiness_status=readiness_status,
        denial_risk=denial_risk,
        checks=checks,
        line_summaries=line_summaries,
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

    # Resolve all rows
    resolved_rows = [resolve_row(r) for r in rows]

    # Group rows by (last_name, first_name, date_of_service, payer)
    groups: Dict[str, List[Dict[str, str]]] = {}
    for r in resolved_rows:
        patient_name = (r.get("patient_name") or "").strip()
        parts = patient_name.split() if patient_name else []
        fn = parts[0].lower() if parts else ""
        ln_name = " ".join(parts[1:]).lower() if len(parts) > 1 else ""
        # Also check explicit first/last name columns
        fn = (r.get("patient_first_name") or "").strip().lower() or fn
        ln_name = (r.get("patient_last_name") or "").strip().lower() or ln_name
        dos = (r.get("date_of_service") or "").strip().lower()
        payer_val = (r.get("payer") or "").strip().lower()
        # If grouping key fields are missing, treat as own single-line claim
        if not fn and not ln_name and not dos and not payer_val:
            key = f"__ungrouped_{id(r)}"
        else:
            key = f"{ln_name}|{fn}|{dos}|{payer_val}"
        groups.setdefault(key, []).append(r)

    # Use the first group for this endpoint (single-claim upload)
    first_key = next(iter(groups))
    group_rows = groups[first_key]

    if len(group_rows) > MAX_LINE_ITEMS_PER_CLAIM:
        row0 = group_rows[0]
        fn_display = (row0.get("patient_first_name") or "").strip()
        ln_display = (row0.get("patient_last_name") or "").strip()
        if not fn_display and not ln_display:
            name_parts = (row0.get("patient_name") or "").strip().split()
            fn_display = name_parts[0] if name_parts else ""
            ln_display = " ".join(name_parts[1:]) if len(name_parts) > 1 else ""
        dos_display = (row0.get("date_of_service") or "").strip()
        raise HTTPException(
            status_code=400,
            detail=f"Claim for {fn_display} {ln_display} on {dos_display} has {len(group_rows)} service lines, which exceeds the maximum of {MAX_LINE_ITEMS_PER_CLAIM}.",
        )

    # Build line items from grouped rows
    line_items = []
    for idx, r in enumerate(group_rows):
        charges_str = r.get("charges") or ""
        charges_val = None
        if charges_str.strip():
            try:
                charges_val = float(charges_str.strip().replace("$", "").replace(",", ""))
            except ValueError:
                charges_val = None
        line_items.append(LineItem(
            line_number=idx + 1,
            cpt_code=r.get("cpt_code") or None,
            modifier=r.get("modifier") or None,
            icd_code=r.get("icd_code") or None,
            diagnosis_pointer=r.get("diagnosis_pointer") or None,
            place_of_service=r.get("place_of_service") or None,
            charges=charges_val,
            service_covered=parse_bool(r.get("benefit_covered")) or parse_bool(r.get("service_covered")) or False,
            non_covered_charges=parse_bool(r.get("non_covered_charges")) or False,
            in_network=parse_bool(r.get("in_network_provider")) or parse_bool(r.get("in_network")) or False,
        ))

    # Use first row for claim-level fields
    row = group_rows[0]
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
        patient_sex=row.get("patient_sex") or None,
        date_of_service=parse_date(row.get("date_of_service")),
        line_items=line_items,
        patient_address=row.get("patient_address") or None,
        patient_address_2=row.get("patient_address_2") or None,
        patient_city=row.get("patient_city") or None,
        patient_state=row.get("patient_state") or None,
        patient_zip=row.get("patient_zip") or None,
        patient_phone=row.get("patient_phone") or None,
        patient_relationship_to_subscriber=row.get("patient_relationship_to_subscriber") or None,
        member_eligible_at_service=parse_bool(row.get("member_eligible_at_service")),
        rendering_provider_name=row.get("rendering_provider_name") or None,
        rendering_provider_npi=row.get("rendering_provider_npi") or None,
        ordering_provider_name=row.get("ordering_provider_name") or None,
        ordering_provider_npi=row.get("ordering_provider_npi") or None,
        clia_number=row.get("clia_number") or None,
        subscriber_name=row.get("subscriber_name") or None,
        subscriber_member_id=row.get("subscriber_member_id") or None,
        subscriber_relationship=row.get("subscriber_relationship") or None,
        other_subscriber_member_id=row.get("other_subscriber_member_id") or None,
        payer_id=row.get("payer_id") or None,
        plan_type=insurance.plan_type or None,
        group_number=insurance.group_number or None,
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
