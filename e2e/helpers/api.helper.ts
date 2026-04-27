import { APIRequestContext } from "@playwright/test";
import type { ClaimData } from "./test-data";

/**
 * Direct API helper for test setup and teardown.
 *
 * Bypasses the UI to create prerequisite records (patients, insurance)
 * or to seed state before a UI-driven test. This keeps E2E tests
 * focused on the flows they're actually validating.
 */
export class ApiHelper {
  private readonly baseUrl: string;

  constructor(
    private readonly request: APIRequestContext,
    baseUrl?: string,
  ) {
    this.baseUrl = baseUrl ?? process.env.API_BASE_URL ?? "http://localhost:8000";
  }

  /** Verify the backend is reachable. */
  async healthCheck(): Promise<{ status: string }> {
    const response = await this.request.get(`${this.baseUrl}/health`);
    return response.json();
  }

  /**
   * Create a patient record via the API.
   * @returns The created patient object with its generated `id`.
   */
  async createPatient(name: string, dateOfBirth: string): Promise<{ id: string }> {
    const response = await this.request.post(`${this.baseUrl}/api/patients`, {
      data: { name, date_of_birth: dateOfBirth },
    });
    return response.json();
  }

  /**
   * Create an insurance record via the API.
   * @returns The created insurance object with its generated `id`.
   */
  async createInsurance(
    payer: string,
    memberId: string,
    planType: string,
    groupNumber?: string,
  ): Promise<{ id: string }> {
    const response = await this.request.post(`${this.baseUrl}/api/insurance`, {
      data: { payer, member_id: memberId, plan_type: planType, group_number: groupNumber },
    });
    return response.json();
  }

  /**
   * Run a full claim readiness check via the API.
   *
   * Creates the patient and insurance records, then submits the
   * readiness payload. Returns the readiness response with
   * denial_risk and rules array.
   */
  async runReadinessCheck(claim: ClaimData): Promise<ReadinessResponse> {
    const patient = await this.createPatient(claim.patient.name, claim.patient.dateOfBirth);
    const insurance = await this.createInsurance(
      claim.insurance.payer,
      claim.insurance.memberId,
      claim.insurance.planType,
      claim.insurance.groupNumber,
    );

    const lineItem = claim.lineItems[0];

    const response = await this.request.post(`${this.baseUrl}/api/claim-readiness`, {
      data: {
        patient_id: patient.id,
        insurance_id: insurance.id,
        date_of_service: claim.dateOfService,
        cpt_code: lineItem?.cptCode,
        icd_code: lineItem?.icdCode,
        modifier: lineItem?.modifier,
        diagnosis_pointer: lineItem?.diagnosisPointer,
        patient_dob: claim.patient.dateOfBirth,
        patient_address: claim.patient.address,
        patient_city: claim.patient.city,
        patient_state: claim.patient.state,
        patient_zip: claim.patient.zip,
        patient_phone: claim.patient.phone,
        member_eligible_at_service: claim.eligibility.memberEligible,
        benefit_covered: claim.eligibility.benefitCovered,
        non_covered_charges: claim.eligibility.nonCoveredCharges,
        in_network_provider: claim.eligibility.inNetworkProvider,
        ordering_provider_name: claim.provider.orderingProviderName,
        ordering_provider_npi: claim.provider.orderingProviderNpi,
        clia_number: claim.provider.cliaNumber,
        ndc_number: claim.ndcNumber,
        subscriber_name: claim.subscriber?.name,
        subscriber_member_id: claim.subscriber?.memberId,
        other_subscriber_member_id: claim.subscriber?.otherMemberId,
        plan_valid: claim.planValid,
        duplicate_claim: claim.duplicateClaim,
      },
    });

    return response.json();
  }
}

// ---------------------------------------------------------------------------
// Response types
// ---------------------------------------------------------------------------

export interface RuleResult {
  code: string;
  rule_name: string;
  status: "pass" | "fail";
  severity: "blocker" | "warning";
  message: string;
  fix_guidance: string;
  help_link: string | null;
}

export interface ReadinessResponse {
  readiness_status: string;
  denial_risk: "Low" | "Medium" | "High";
  rules: RuleResult[];
}
