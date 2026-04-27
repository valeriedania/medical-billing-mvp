/**
 * Test data factories for ClaimReady E2E tests.
 *
 * Uses real dermatology CPT and ICD-10 codes to ensure test claims
 * are clinically accurate. Payers, NPIs, and CLIA numbers use
 * realistic formats with obviously-test values.
 */

// ---------------------------------------------------------------------------
// Domain reference data
// ---------------------------------------------------------------------------

/** Common dermatology CPT codes with descriptions. */
export const CPT_CODES = {
  TANGENTIAL_BIOPSY: { code: "11102", description: "Tangential biopsy of skin, single lesion" },
  SHAVE_LESION: { code: "11300", description: "Shaving of epidermal/dermal lesion, trunk/arms/legs, ≤0.5cm" },
  DESTRUCTION_PREMALIGNANT: { code: "17000", description: "Destruction of premalignant lesion, first lesion" },
  DESTRUCTION_ADDITIONAL: { code: "17003", description: "Destruction of premalignant lesions, 2–14 each additional" },
  LASER_TREATMENT: { code: "96920", description: "Laser treatment for inflammatory skin disease, <250 sq cm" },
  OFFICE_VISIT_EST: { code: "99213", description: "Office visit, established patient, low complexity" },
  OFFICE_VISIT_NEW: { code: "99203", description: "Office visit, new patient, low complexity" },
} as const;

/** Common dermatology ICD-10 codes with descriptions. */
export const ICD_CODES = {
  SEBORRHEIC_KERATOSIS: { code: "L82.1", description: "Other seborrheic keratosis" },
  ACTINIC_KERATOSIS: { code: "L57.0", description: "Actinic keratosis" },
  MELANOCYTIC_NEVI: { code: "D22.9", description: "Melanocytic nevi, unspecified" },
  VITILIGO: { code: "L80", description: "Vitiligo" },
  ACNE_VULGARIS: { code: "L70.0", description: "Acne vulgaris" },
  PSORIASIS_VULGARIS: { code: "L40.0", description: "Psoriasis vulgaris" },
  BASAL_CELL_CARCINOMA: { code: "C44.91", description: "Basal cell carcinoma of skin, unspecified" },
} as const;

/** Test payer configurations. */
export const PAYERS = {
  AETNA: { name: "Aetna", planType: "PPO", payerId: "60054" },
  CIGNA: { name: "Cigna", planType: "HMO", payerId: "62308" },
  UNITED: { name: "UnitedHealthcare", planType: "PPO", payerId: "87726" },
  BCBS: { name: "Blue Cross Blue Shield", planType: "EPO", payerId: "00532" },
  MEDICARE: { name: "Medicare Part B", planType: "Medicare", payerId: "00882" },
} as const;

// ---------------------------------------------------------------------------
// Type definitions
// ---------------------------------------------------------------------------

export interface ClaimLineItem {
  cptCode: string;
  icdCode: string;
  modifier?: string;
  diagnosisPointer?: string;
}

export interface PatientData {
  name: string;
  dateOfBirth: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
}

export interface InsuranceData {
  payer: string;
  memberId: string;
  planType: string;
  groupNumber?: string;
}

export interface ProviderData {
  orderingProviderName: string;
  orderingProviderNpi: string;
  cliaNumber: string;
}

export interface ClaimData {
  patient: PatientData;
  insurance: InsuranceData;
  provider: ProviderData;
  dateOfService: string;
  lineItems: ClaimLineItem[];
  eligibility: {
    memberEligible: boolean;
    benefitCovered: boolean;
    nonCoveredCharges: boolean;
    inNetworkProvider: boolean;
  };
  subscriber?: {
    name: string;
    memberId: string;
    otherMemberId?: string;
  };
  ndcNumber?: string;
  planValid: boolean;
  duplicateClaim: boolean;
}

// ---------------------------------------------------------------------------
// Factory functions
// ---------------------------------------------------------------------------

/**
 * Creates a complete, valid dermatology claim that should pass all
 * readiness checks and receive a Low denial risk score.
 *
 * Default: tangential biopsy for seborrheic keratosis, Aetna PPO.
 */
export function createValidClaim(overrides?: Partial<ClaimData>): ClaimData {
  return {
    patient: {
      name: "Maria Santos",
      dateOfBirth: "1978-03-15",
      address: "4521 Palm Grove Lane",
      city: "Tampa",
      state: "FL",
      zip: "33611",
      phone: "8135550142",
    },
    insurance: {
      payer: PAYERS.AETNA.name,
      memberId: "AET-881234567",
      planType: PAYERS.AETNA.planType,
      groupNumber: "GRP-20241",
    },
    provider: {
      orderingProviderName: "Dr. Rachel Nguyen",
      orderingProviderNpi: "1234567890",
      cliaNumber: "10D0987654",
    },
    dateOfService: formatDateForInput(daysAgo(3)),
    lineItems: [
      {
        cptCode: CPT_CODES.TANGENTIAL_BIOPSY.code,
        icdCode: ICD_CODES.SEBORRHEIC_KERATOSIS.code,
        modifier: "59",
        diagnosisPointer: "1",
      },
    ],
    eligibility: {
      memberEligible: true,
      benefitCovered: true,
      nonCoveredCharges: false,
      inNetworkProvider: true,
    },
    ndcNumber: "00591-0385-01",
    planValid: true,
    duplicateClaim: false,
    ...overrides,
  };
}

/**
 * Creates a claim designed to trigger a High denial risk score.
 *
 * Uses a CPT-ICD mismatch: billing a laser treatment (96920) for
 * melanocytic nevi (D22.9), which is not a standard covered pairing.
 * Also omits provider NPI and CLIA to trigger BLOCKER rules.
 */
export function createDenialRiskClaim(): ClaimData {
  return createValidClaim({
    lineItems: [
      {
        cptCode: CPT_CODES.LASER_TREATMENT.code,
        icdCode: ICD_CODES.MELANOCYTIC_NEVI.code,
      },
    ],
    provider: {
      orderingProviderName: "",
      orderingProviderNpi: "",
      cliaNumber: "",
    },
    eligibility: {
      memberEligible: false,
      benefitCovered: false,
      nonCoveredCharges: true,
      inNetworkProvider: false,
    },
    planValid: false,
  });
}

/**
 * Creates a multi-line claim with the specified number of line items.
 *
 * Simulates a typical dermatology encounter: office visit + biopsy +
 * destruction of premalignant lesions. Each line uses a clinically
 * accurate CPT-ICD pairing.
 */
export function createMultiLineClaim(lineCount: number = 3): ClaimData {
  const linePool: ClaimLineItem[] = [
    {
      cptCode: CPT_CODES.OFFICE_VISIT_EST.code,
      icdCode: ICD_CODES.ACTINIC_KERATOSIS.code,
      modifier: "25",
      diagnosisPointer: "1",
    },
    {
      cptCode: CPT_CODES.TANGENTIAL_BIOPSY.code,
      icdCode: ICD_CODES.MELANOCYTIC_NEVI.code,
      modifier: "59",
      diagnosisPointer: "2",
    },
    {
      cptCode: CPT_CODES.DESTRUCTION_PREMALIGNANT.code,
      icdCode: ICD_CODES.ACTINIC_KERATOSIS.code,
      diagnosisPointer: "1",
    },
    {
      cptCode: CPT_CODES.DESTRUCTION_ADDITIONAL.code,
      icdCode: ICD_CODES.ACTINIC_KERATOSIS.code,
      diagnosisPointer: "1",
    },
    {
      cptCode: CPT_CODES.SHAVE_LESION.code,
      icdCode: ICD_CODES.SEBORRHEIC_KERATOSIS.code,
      modifier: "59",
      diagnosisPointer: "3",
    },
  ];

  return createValidClaim({
    insurance: {
      payer: PAYERS.BCBS.name,
      memberId: "BCB-773456789",
      planType: PAYERS.BCBS.planType,
      groupNumber: "GRP-30482",
    },
    lineItems: linePool.slice(0, Math.min(lineCount, linePool.length)),
  });
}

// ---------------------------------------------------------------------------
// Utilities
// ---------------------------------------------------------------------------

function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

function formatDateForInput(date: Date): string {
  return date.toISOString().split("T")[0];
}
