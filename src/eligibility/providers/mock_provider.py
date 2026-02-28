from datetime import date, timedelta
from src.eligibility.models import (
    EligibilityRequest,
    RawEligibilityResult,
    CoverageInfo,
)
from src.eligibility.providers.base import EligibilityProvider


class MockProvider(EligibilityProvider):
    """Returns realistic mock data for development/testing.

    Use the subscriber_id prefix to select a scenario:
      MOCK_ACTIVE_*   -> happy path (default for any unrecognized prefix)
      MOCK_INACTIVE_* -> inactive coverage
      MOCK_EXPIRED_*  -> coverage expired before service date
      MOCK_MISMATCH_* -> subscriber name does not match request
      MOCK_HIGH_DEDUCTIBLE_* -> high remaining deductible
      MOCK_MULTI_*    -> multiple active coverages
    """

    async def verify(self, request: EligibilityRequest) -> RawEligibilityResult:
        sid = request.subscriber_id.upper()
        service_date = request.service_date or date.today()

        if sid.startswith("MOCK_INACTIVE"):
            return self._inactive(request)
        elif sid.startswith("MOCK_EXPIRED"):
            return self._expired(request, service_date)
        elif sid.startswith("MOCK_MISMATCH"):
            return self._mismatch(request, service_date)
        elif sid.startswith("MOCK_HIGH_DEDUCTIBLE"):
            return self._high_deductible(request, service_date)
        elif sid.startswith("MOCK_MULTI"):
            return self._multi_coverage(request, service_date)
        else:
            return self._active(request, service_date)

    # ------------------------------------------------------------------
    # Scenarios
    # ------------------------------------------------------------------

    def _active(self, req: EligibilityRequest, service_date: date) -> RawEligibilityResult:
        year = service_date.year
        return RawEligibilityResult(
            subscriber_id=req.subscriber_id,
            subscriber_name=f"{req.patient_first_name} {req.patient_last_name}",
            is_active=True,
            coverages=[
                CoverageInfo(
                    plan_name="Gold PPO",
                    plan_type="PPO",
                    coverage_start=date(year, 1, 1),
                    coverage_end=date(year, 12, 31),
                )
            ],
            copay=25.0,
            coinsurance_pct=20.0,
            deductible_total=1500.0,
            deductible_remaining=500.0,
            out_of_pocket_max=6000.0,
            out_of_pocket_remaining=4200.0,
            in_network=True,
            requires_prior_auth=False,
            payer_name=req.payer_name,
        )

    def _inactive(self, req: EligibilityRequest) -> RawEligibilityResult:
        return RawEligibilityResult(
            subscriber_id=req.subscriber_id,
            subscriber_name=f"{req.patient_first_name} {req.patient_last_name}",
            is_active=False,
            coverages=[],
            copay=None,
            deductible_remaining=None,
            in_network=False,
            payer_name=req.payer_name,
        )

    def _expired(self, req: EligibilityRequest, service_date: date) -> RawEligibilityResult:
        end = service_date - timedelta(days=30)
        return RawEligibilityResult(
            subscriber_id=req.subscriber_id,
            subscriber_name=f"{req.patient_first_name} {req.patient_last_name}",
            is_active=False,
            coverages=[
                CoverageInfo(
                    plan_name="Silver HMO",
                    plan_type="HMO",
                    coverage_start=date(2023, 1, 1),
                    coverage_end=end,
                )
            ],
            copay=30.0,
            deductible_remaining=0.0,
            in_network=True,
            payer_name=req.payer_name,
        )

    def _mismatch(self, req: EligibilityRequest, service_date: date) -> RawEligibilityResult:
        year = service_date.year
        return RawEligibilityResult(
            subscriber_id=req.subscriber_id,
            subscriber_name="Robert J. Wrongname",
            is_active=True,
            coverages=[
                CoverageInfo(
                    plan_name="Gold PPO",
                    plan_type="PPO",
                    coverage_start=date(year, 1, 1),
                    coverage_end=date(year, 12, 31),
                )
            ],
            copay=25.0,
            deductible_remaining=500.0,
            in_network=True,
            payer_name=req.payer_name,
        )

    def _high_deductible(self, req: EligibilityRequest, service_date: date) -> RawEligibilityResult:
        year = service_date.year
        return RawEligibilityResult(
            subscriber_id=req.subscriber_id,
            subscriber_name=f"{req.patient_first_name} {req.patient_last_name}",
            is_active=True,
            coverages=[
                CoverageInfo(
                    plan_name="Bronze HDHP",
                    plan_type="HDHP",
                    coverage_start=date(year, 1, 1),
                    coverage_end=date(year, 12, 31),
                )
            ],
            copay=0.0,
            deductible_total=7000.0,
            deductible_remaining=6500.0,
            out_of_pocket_max=14000.0,
            out_of_pocket_remaining=13500.0,
            in_network=True,
            payer_name=req.payer_name,
        )

    def _multi_coverage(self, req: EligibilityRequest, service_date: date) -> RawEligibilityResult:
        year = service_date.year
        return RawEligibilityResult(
            subscriber_id=req.subscriber_id,
            subscriber_name=f"{req.patient_first_name} {req.patient_last_name}",
            is_active=True,
            coverages=[
                CoverageInfo(
                    plan_name="Primary - Blue Cross PPO",
                    plan_type="PPO",
                    coverage_start=date(year, 1, 1),
                    coverage_end=date(year, 12, 31),
                ),
                CoverageInfo(
                    plan_name="Secondary - Medicare Part B",
                    plan_type="Medicare",
                    coverage_start=date(year, 1, 1),
                    coverage_end=None,
                ),
            ],
            copay=20.0,
            deductible_remaining=300.0,
            in_network=True,
            payer_name=req.payer_name,
        )
