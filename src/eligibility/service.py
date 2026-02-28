from datetime import date
from typing import List
from src.eligibility.models import (
    EligibilityRequest,
    RawEligibilityResult,
    EligibilityFlag,
    FlagType,
    FlagSeverity,
)

PRIOR_AUTH_CPT_CODES = {"27447", "29881", "43239"}
HIGH_DEDUCTIBLE_THRESHOLD = 3000.0


def analyze_eligibility(
    request: EligibilityRequest,
    raw: RawEligibilityResult,
) -> List[EligibilityFlag]:
    """Analyze raw eligibility data and produce flags."""
    flags: List[EligibilityFlag] = []

    # 1. INACTIVE_COVERAGE
    if not raw.is_active:
        flags.append(
            EligibilityFlag(
                flag_type=FlagType.INACTIVE_COVERAGE,
                severity=FlagSeverity.ERROR,
                message="Coverage is inactive. The patient's insurance is not currently active.",
                recommendation=(
                    "Verify the member ID and payer. Contact the patient for "
                    "updated insurance information."
                ),
            )
        )

    # 2. COVERAGE_EXPIRED
    service_date = request.service_date or date.today()
    for cov in raw.coverages:
        if cov.coverage_end and cov.coverage_end < service_date:
            flags.append(
                EligibilityFlag(
                    flag_type=FlagType.COVERAGE_EXPIRED,
                    severity=FlagSeverity.ERROR,
                    message=(
                        f"Coverage expired on {cov.coverage_end.isoformat()}. "
                        f"Service date {service_date.isoformat()} is after coverage end."
                    ),
                    recommendation=(
                        "Check if the patient has renewed coverage or has a new "
                        "policy. Update insurance information before submitting."
                    ),
                )
            )
            break

    # 3. PRIOR_AUTH_REQUIRED
    auth_cpts = set(request.cpt_codes) & PRIOR_AUTH_CPT_CODES
    if auth_cpts or raw.requires_prior_auth:
        cpt_str = ", ".join(sorted(auth_cpts)) if auth_cpts else "requested services"
        flags.append(
            EligibilityFlag(
                flag_type=FlagType.PRIOR_AUTH_REQUIRED,
                severity=FlagSeverity.WARNING,
                message=f"Prior authorization may be required for: {cpt_str}.",
                recommendation=(
                    "Obtain prior authorization from the payer before performing "
                    "the procedure. Submitting without authorization may result in denial."
                ),
            )
        )

    # 4. SUBSCRIBER_MISMATCH
    expected = f"{request.patient_first_name} {request.patient_last_name}".strip().lower()
    returned = raw.subscriber_name.strip().lower()
    if expected and returned and expected != returned:
        expected_parts = set(expected.split())
        returned_parts = set(returned.split())
        if not expected_parts & returned_parts:
            flags.append(
                EligibilityFlag(
                    flag_type=FlagType.SUBSCRIBER_MISMATCH,
                    severity=FlagSeverity.WARNING,
                    message=(
                        "Subscriber name on file does not match the patient name submitted."
                    ),
                    recommendation=(
                        "Verify the patient is the subscriber or a dependent. "
                        "Confirm the subscriber name and relationship to the patient."
                    ),
                )
            )

    # 5. HIGH_DEDUCTIBLE
    if (
        raw.deductible_remaining is not None
        and raw.deductible_remaining >= HIGH_DEDUCTIBLE_THRESHOLD
    ):
        flags.append(
            EligibilityFlag(
                flag_type=FlagType.HIGH_DEDUCTIBLE,
                severity=FlagSeverity.INFO,
                message=(
                    f"High deductible remaining: ${raw.deductible_remaining:,.2f}. "
                    "Patient may have significant out-of-pocket costs."
                ),
                recommendation=(
                    "Inform the patient about their remaining deductible before "
                    "the visit. Consider collecting estimated patient responsibility upfront."
                ),
            )
        )

    # 6. OUT_OF_NETWORK
    if not raw.in_network:
        flags.append(
            EligibilityFlag(
                flag_type=FlagType.OUT_OF_NETWORK,
                severity=FlagSeverity.WARNING,
                message=(
                    "The provider appears to be out-of-network for this patient's plan."
                ),
                recommendation=(
                    "Verify network status with the payer. Inform the patient about "
                    "potential higher out-of-pocket costs for out-of-network services."
                ),
            )
        )

    # 7. COORDINATION_BENEFITS
    if len(raw.coverages) > 1:
        flags.append(
            EligibilityFlag(
                flag_type=FlagType.COORDINATION_BENEFITS,
                severity=FlagSeverity.INFO,
                message=(
                    f"Patient has {len(raw.coverages)} active coverage plans. "
                    "Coordination of benefits may apply."
                ),
                recommendation=(
                    "Determine which plan is primary vs. secondary. Submit to the "
                    "primary payer first, then coordinate with secondary coverage."
                ),
            )
        )

    return flags


def compute_status(flags: List[EligibilityFlag]) -> str:
    """Determine overall eligibility status from flags."""
    severities = {f.severity for f in flags}
    if FlagSeverity.ERROR in severities:
        return "not_eligible"
    if FlagSeverity.WARNING in severities:
        return "needs_review"
    return "eligible"
