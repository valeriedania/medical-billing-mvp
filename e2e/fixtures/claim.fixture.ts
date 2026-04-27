import { test as baseTest, expect } from "./base.fixture";
import {
  createValidClaim,
  createDenialRiskClaim,
  createMultiLineClaim,
  type ClaimData,
} from "../helpers/test-data";

/**
 * Claim-specific test fixtures providing pre-built claim data.
 *
 * Each fixture returns a realistic dermatology claim with
 * clinically accurate CPT-ICD pairings. Tests can use these
 * as-is or spread overrides onto them.
 *
 * @example
 * ```ts
 * import { test, expect } from "../fixtures/claim.fixture";
 *
 * test("valid claim scores low risk", async ({ claimPage, resultsPage, validDermClaim }) => {
 *   await claimPage.fillClaimForm(validDermClaim);
 *   await claimPage.submitClaim();
 *   await resultsPage.expectVerdict("Ready");
 * });
 * ```
 */
export const test = baseTest.extend<{
  /**
   * A complete, valid dermatology claim.
   *
   * CPT 11102 (tangential biopsy) + ICD L82.1 (seborrheic keratosis),
   * Aetna PPO, all eligibility flags passing. Should receive a
   * "Low" denial risk score and "Ready" status.
   */
  validDermClaim: ClaimData;

  /**
   * A claim designed to fail readiness validation.
   *
   * Uses a CPT-ICD mismatch (laser treatment for melanocytic nevi)
   * and omits provider NPI, CLIA, and eligibility flags. Should
   * receive a "High" denial risk score with multiple BLOCKER rules.
   */
  invalidClaim: ClaimData;

  /**
   * A multi-line claim with 3 line items.
   *
   * Simulates a typical dermatology encounter:
   * 1. Office visit (99213) for actinic keratosis
   * 2. Tangential biopsy (11102) for melanocytic nevi
   * 3. Destruction of premalignant lesion (17000) for actinic keratosis
   *
   * Uses BCBS EPO. All eligibility flags passing.
   */
  multiLineClaim: ClaimData;
}>({
  validDermClaim: async ({}, use) => {
    await use(createValidClaim());
  },

  invalidClaim: async ({}, use) => {
    await use(createDenialRiskClaim());
  },

  multiLineClaim: async ({}, use) => {
    await use(createMultiLineClaim(3));
  },
});

export { expect };
