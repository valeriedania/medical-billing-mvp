from abc import ABC, abstractmethod
from src.eligibility.models import EligibilityRequest, RawEligibilityResult


class EligibilityProvider(ABC):
    """Abstract base for eligibility verification providers."""

    @abstractmethod
    async def verify(self, request: EligibilityRequest) -> RawEligibilityResult:
        """Given a request, return raw eligibility data from the payer."""
        ...
