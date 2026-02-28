import os
import hashlib
from datetime import datetime
from uuid import uuid4
from typing import Dict, List

from fastapi import APIRouter, HTTPException

from src.eligibility.models import EligibilityRequest, EligibilityResponse
from src.eligibility.service import analyze_eligibility, compute_status
from src.eligibility.providers.base import EligibilityProvider
from src.eligibility.providers.mock_provider import MockProvider

router = APIRouter(prefix="/api/v1/eligibility", tags=["eligibility"])

# In-memory history for MVP (keyed by patient_id_hash)
_verification_history: Dict[str, List[EligibilityResponse]] = {}


def _get_provider() -> EligibilityProvider:
    provider_name = os.getenv("ELIGIBILITY_PROVIDER", "mock").lower()
    if provider_name == "mock":
        return MockProvider()
    elif provider_name == "stedi":
        from src.eligibility.providers.stedi_provider import StediProvider

        return StediProvider()
    else:
        raise ValueError(f"Unknown eligibility provider: {provider_name}")


def _hash_patient_id(request: EligibilityRequest) -> str:
    """Create a stable hash for audit without storing PII."""
    raw = f"{request.subscriber_id}:{request.patient_last_name}:{request.patient_dob.isoformat()}"
    return hashlib.sha256(raw.encode()).hexdigest()[:16]


@router.post("/verify", response_model=EligibilityResponse)
async def verify_eligibility(request: EligibilityRequest) -> EligibilityResponse:
    provider = _get_provider()
    raw_result = await provider.verify(request)
    flags = analyze_eligibility(request, raw_result)
    status = compute_status(flags)
    patient_hash = _hash_patient_id(request)

    response = EligibilityResponse(
        verification_id=str(uuid4()),
        status=status,
        flags=flags,
        raw_result=raw_result,
        checked_at=datetime.utcnow(),
        patient_id_hash=patient_hash,
    )

    _verification_history.setdefault(patient_hash, []).append(response)

    return response


@router.get("/history/{patient_id}", response_model=List[EligibilityResponse])
async def get_verification_history(patient_id: str) -> List[EligibilityResponse]:
    history = _verification_history.get(patient_id, [])
    if not history:
        raise HTTPException(status_code=404, detail="No verification history found.")
    return history
