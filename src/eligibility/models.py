from pydantic import BaseModel
from typing import Optional, List
from enum import Enum
from datetime import date, datetime


class FlagSeverity(str, Enum):
    ERROR = "error"
    WARNING = "warning"
    INFO = "info"


class FlagType(str, Enum):
    INACTIVE_COVERAGE = "INACTIVE_COVERAGE"
    COVERAGE_EXPIRED = "COVERAGE_EXPIRED"
    PRIOR_AUTH_REQUIRED = "PRIOR_AUTH_REQUIRED"
    SUBSCRIBER_MISMATCH = "SUBSCRIBER_MISMATCH"
    HIGH_DEDUCTIBLE = "HIGH_DEDUCTIBLE"
    OUT_OF_NETWORK = "OUT_OF_NETWORK"
    COORDINATION_BENEFITS = "COORDINATION_BENEFITS"


class EligibilityRequest(BaseModel):
    subscriber_id: str
    patient_first_name: str
    patient_last_name: str
    patient_dob: date
    payer_name: str
    provider_npi: Optional[str] = None
    group_number: Optional[str] = None
    service_date: Optional[date] = None
    cpt_codes: List[str] = []
    icd_codes: List[str] = []


class CoverageInfo(BaseModel):
    plan_name: str
    plan_type: str
    coverage_start: Optional[date] = None
    coverage_end: Optional[date] = None
    is_active: bool = True


class RawEligibilityResult(BaseModel):
    subscriber_id: str
    subscriber_name: str
    is_active: bool
    coverages: List[CoverageInfo] = []
    copay: Optional[float] = None
    coinsurance_pct: Optional[float] = None
    deductible_total: Optional[float] = None
    deductible_remaining: Optional[float] = None
    out_of_pocket_max: Optional[float] = None
    out_of_pocket_remaining: Optional[float] = None
    in_network: bool = True
    requires_prior_auth: bool = False
    payer_name: str = ""


class EligibilityFlag(BaseModel):
    flag_type: FlagType
    severity: FlagSeverity
    message: str
    recommendation: str


class EligibilityResponse(BaseModel):
    verification_id: str
    status: str  # "eligible", "not_eligible", "needs_review"
    flags: List[EligibilityFlag] = []
    raw_result: RawEligibilityResult
    checked_at: datetime
    patient_id_hash: Optional[str] = None
