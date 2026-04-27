import { test, expect } from "../../fixtures/claim.fixture";
import { createValidClaim, CPT_CODES, ICD_CODES, PAYERS } from "../../helpers/test-data";

/**
 * Claim submission E2E tests.
 *
 * Tests the core flow: fill claim form → submit → view results.
 * Validates that the readiness engine returns the correct denial
 * risk scores and flags for various claim configurations.
 *
 * These tests require both the frontend (localhost:3000) and
 * backend (localhost:8000) to be running.
 */
test.describe("Claim Submission", () => {
  test.beforeEach(async ({ claimPage }) => {
    await claimPage.goto();
  });

  test("valid dermatology claim receives low denial risk", async ({
    claimPage,
    resultsPage,
    validDermClaim,
  }) => {
    test.skip(!process.env.APP_RUNNING, "Requires running application");

    await claimPage.openInsuranceTab();
    await claimPage.fillClaimForm(validDermClaim);
    await claimPage.submitClaim();

    await resultsPage.expectVerdict("Ready");
    await resultsPage.expectVerdictColor("ready");
  });

  test("claim with mismatched CPT-ICD triggers high denial risk", async ({
    claimPage,
    resultsPage,
    invalidClaim,
  }) => {
    test.skip(!process.env.APP_RUNNING, "Requires running application");

    await claimPage.openInsuranceTab();
    await claimPage.fillClaimForm(invalidClaim);
    await claimPage.submitClaim();

    await resultsPage.expectVerdict("Not Ready");
    await resultsPage.expectVerdictColor("not-ready");
    await resultsPage.expectHasErrors();
  });

  test("missing provider NPI triggers blocker rule", async ({
    claimPage,
    resultsPage,
  }) => {
    test.skip(!process.env.APP_RUNNING, "Requires running application");

    const claim = createValidClaim({
      provider: {
        orderingProviderName: "Dr. Rachel Nguyen",
        orderingProviderNpi: "",
        cliaNumber: "10D0987654",
      },
    });

    await claimPage.openInsuranceTab();
    await claimPage.fillClaimForm(claim);
    await claimPage.submitClaim();

    await resultsPage.expectVerdict("Not Ready");
    await resultsPage.expectHasErrors();
    await resultsPage.expectErrorMessage(/provider NPI/i);
  });

  test("actinic keratosis destruction uses correct CPT pairing", async ({
    claimPage,
    resultsPage,
  }) => {
    test.skip(!process.env.APP_RUNNING, "Requires running application");

    const claim = createValidClaim({
      lineItems: [
        {
          cptCode: CPT_CODES.DESTRUCTION_PREMALIGNANT.code,
          icdCode: ICD_CODES.ACTINIC_KERATOSIS.code,
          diagnosisPointer: "1",
        },
      ],
    });

    await claimPage.openInsuranceTab();
    await claimPage.fillClaimForm(claim);
    await claimPage.submitClaim();

    // Destruction of premalignant lesion + actinic keratosis is
    // a standard covered pairing — should pass readiness
    await resultsPage.expectVerdict("Ready");
  });

  test("Medicare claim with office visit validates correctly", async ({
    claimPage,
    resultsPage,
  }) => {
    test.skip(!process.env.APP_RUNNING, "Requires running application");

    const claim = createValidClaim({
      insurance: {
        payer: PAYERS.MEDICARE.name,
        memberId: "1EG4-TE5-MK72",
        planType: PAYERS.MEDICARE.planType,
      },
      lineItems: [
        {
          cptCode: CPT_CODES.OFFICE_VISIT_EST.code,
          icdCode: ICD_CODES.PSORIASIS_VULGARIS.code,
          modifier: "25",
          diagnosisPointer: "1",
        },
      ],
    });

    await claimPage.openInsuranceTab();
    await claimPage.fillClaimForm(claim);
    await claimPage.submitClaim();

    await resultsPage.expectVerdict("Ready");
  });

  test("validation results display readiness score and stats", async ({
    claimPage,
    resultsPage,
    validDermClaim,
  }) => {
    test.skip(!process.env.APP_RUNNING, "Requires running application");

    await claimPage.openInsuranceTab();
    await claimPage.fillClaimForm(validDermClaim);
    await claimPage.submitClaim();

    await expect(resultsPage.readinessScore).toBeVisible();
    await expect(resultsPage.highPriorityCount).toBeVisible();
    await expect(resultsPage.warningsCount).toBeVisible();
    await expect(resultsPage.checkedAtTimestamp).toBeVisible();
  });
});
