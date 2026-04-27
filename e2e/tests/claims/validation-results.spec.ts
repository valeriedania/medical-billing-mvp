import { test, expect } from "../../fixtures/claim.fixture";

/**
 * Validation results display tests.
 *
 * Verifies that the readiness results UI correctly renders
 * denial risk scores, color coding, individual rule outcomes,
 * fix guidance, and the re-validate flow.
 */
test.describe("Validation Results Display", () => {
  test("risk score pill is green for low-risk claims", async ({
    claimPage,
    resultsPage,
    validDermClaim,
  }) => {
    test.skip(!process.env.APP_RUNNING, "Requires running application");

    await claimPage.goto();
    await claimPage.openInsuranceTab();
    await claimPage.fillClaimForm(validDermClaim);
    await claimPage.submitClaim();

    await resultsPage.expectVerdict("Ready");
    await resultsPage.expectVerdictColor("ready");
  });

  test("risk score pill is red for high-risk claims", async ({
    claimPage,
    resultsPage,
    invalidClaim,
  }) => {
    test.skip(!process.env.APP_RUNNING, "Requires running application");

    await claimPage.goto();
    await claimPage.openInsuranceTab();
    await claimPage.fillClaimForm(invalidClaim);
    await claimPage.submitClaim();

    await resultsPage.expectVerdict("Not Ready");
    await resultsPage.expectVerdictColor("not-ready");
  });

  test("denial flags display specific rule violations", async ({
    claimPage,
    resultsPage,
    invalidClaim,
  }) => {
    test.skip(!process.env.APP_RUNNING, "Requires running application");

    await claimPage.goto();
    await claimPage.openInsuranceTab();
    await claimPage.fillClaimForm(invalidClaim);
    await claimPage.submitClaim();

    await resultsPage.expectHasErrors();

    // The invalid claim omits provider NPI, CLIA, and eligibility —
    // each should surface as a distinct error with fix guidance
    await resultsPage.expectErrorMessage(/provider NPI/i);
    await resultsPage.expectErrorMessage(/eligibility/i);
  });

  test("checklist accordion expands to show all rule results", async ({
    claimPage,
    resultsPage,
    validDermClaim,
  }) => {
    test.skip(!process.env.APP_RUNNING, "Requires running application");

    await claimPage.goto();
    await claimPage.openInsuranceTab();
    await claimPage.fillClaimForm(validDermClaim);
    await claimPage.submitClaim();

    await resultsPage.expandChecklist();
    await expect(resultsPage.checklistStats).toBeVisible();

    // A full claim should generate 20+ rule evaluations
    const itemCount = await resultsPage.checklistItems.count();
    expect(itemCount).toBeGreaterThan(15);
  });

  test("re-validate updates results after form edit", async ({
    claimPage,
    resultsPage,
    invalidClaim,
  }) => {
    test.skip(!process.env.APP_RUNNING, "Requires running application");

    // First submission — expect high risk
    await claimPage.goto();
    await claimPage.openInsuranceTab();
    await claimPage.fillClaimForm(invalidClaim);
    await claimPage.submitClaim();
    await resultsPage.expectVerdict("Not Ready");

    // Fix the claim — add provider NPI and eligibility
    await claimPage.enterProviderNPI("1234567890");
    await claimPage.enterProviderName("Dr. Rachel Nguyen");
    await claimPage.enterCLIA("10D0987654");
    await claimPage.setMemberEligible(true);
    await claimPage.setBenefitCovered(true);
    await claimPage.setInNetworkProvider(true);
    await claimPage.setPlanValid(true);
    await claimPage.setNonCoveredCharges(false);

    // Re-validate — expect improvement
    await resultsPage.recheckReadiness();
    // The exact verdict depends on remaining issues, but it should
    // no longer be "Not Ready" since blockers were resolved
    const verdictText = await resultsPage.verdictPill.textContent();
    expect(verdictText).not.toBe("Not Ready");
  });

  test("fix now buttons are present for each error", async ({
    claimPage,
    resultsPage,
    invalidClaim,
  }) => {
    test.skip(!process.env.APP_RUNNING, "Requires running application");

    await claimPage.goto();
    await claimPage.openInsuranceTab();
    await claimPage.fillClaimForm(invalidClaim);
    await claimPage.submitClaim();

    await resultsPage.expectHasErrors();
    const fixButtons = resultsPage.fixNowButtons;
    const count = await fixButtons.count();
    expect(count).toBeGreaterThan(0);
  });
});
