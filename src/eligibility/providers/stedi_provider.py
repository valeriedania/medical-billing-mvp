import os
from src.eligibility.models import EligibilityRequest, RawEligibilityResult
from src.eligibility.providers.base import EligibilityProvider


class StediProvider(EligibilityProvider):
    """Stedi Healthcare API provider for X12 270/271 eligibility checks.

    Reference: https://www.stedi.com/docs/api/healthcare/check-eligibility

    This provider is stubbed for future integration. To enable:
      1. Set STEDI_API_KEY in environment
      2. Set ELIGIBILITY_PROVIDER=stedi
      3. Implement the verify() method below
    """

    def __init__(self):
        self.api_key = os.getenv("STEDI_API_KEY", "")
        self.base_url = "https://healthcare.us.stedi.com/2024-04-01"

    async def verify(self, request: EligibilityRequest) -> RawEligibilityResult:
        # TODO: Implement actual HTTP call to Stedi API
        #
        # 1. Build X12 270 request via _build_270_request()
        # 2. POST to {self.base_url}/eligibility with API key header
        # 3. Parse X12 271 response into RawEligibilityResult
        #
        # Example using httpx:
        #   async with httpx.AsyncClient() as client:
        #       resp = await client.post(
        #           f"{self.base_url}/eligibility",
        #           headers={"Authorization": f"Key {self.api_key}"},
        #           json=payload,
        #       )
        #       resp.raise_for_status()
        #       return self._parse_271_response(resp.json())

        raise NotImplementedError(
            "Stedi provider not yet implemented. "
            "Set ELIGIBILITY_PROVIDER=mock to use the mock provider."
        )

    def _build_270_request(self, request: EligibilityRequest) -> dict:
        """Format an ANSI X12 270 eligibility inquiry for the Stedi API."""
        return {
            "controlNumber": "123456789",
            "tradingPartnerServiceId": request.payer_name,
            "provider": {
                "npi": request.provider_npi or "",
                "organizationName": "",
            },
            "subscriber": {
                "memberId": request.subscriber_id,
                "firstName": request.patient_first_name,
                "lastName": request.patient_last_name,
                "dateOfBirth": request.patient_dob.isoformat(),
                "groupNumber": request.group_number or "",
            },
            "encounter": {
                "serviceTypeCodes": ["30"],  # Health Benefit Plan Coverage
                "dateOfService": request.service_date.isoformat()
                if request.service_date
                else "",
            },
        }

    def _parse_271_response(self, data: dict) -> RawEligibilityResult:
        """Parse Stedi 271 response into our RawEligibilityResult model.

        TODO: Map Stedi response fields to our model. Key fields:
          - data["subscriber"]["firstName/lastName"]
          - data["planStatus"][*]["statusCode"] (1=active, 6=inactive)
          - data["planStatus"][*]["serviceTypeCodes"]
          - data["benefitsInformation"][*] for copay/deductible/coinsurance
        """
        raise NotImplementedError("271 response parsing not yet implemented.")
