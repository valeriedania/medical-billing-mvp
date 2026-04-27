import { test as base } from "@playwright/test";
import { DashboardPage } from "../pages/dashboard.page";
import { ClaimSubmissionPage } from "../pages/claim-submission.page";
import { ClaimResultsPage } from "../pages/claim-results.page";
import { LoginPage } from "../pages/login.page";
import { ApiHelper } from "../helpers/api.helper";

/**
 * Extended base test with ClaimReady-specific fixtures.
 *
 * Each fixture is lazily instantiated — a test only pays the setup
 * cost for the fixtures it actually uses. Page objects receive the
 * current `page` instance and API helpers receive a fresh request
 * context.
 *
 * @example
 * ```ts
 * import { test, expect } from "../fixtures/base.fixture";
 *
 * test("submit a claim", async ({ claimPage, resultsPage }) => {
 *   await claimPage.fillClaimForm(validClaim);
 *   await claimPage.submitClaim();
 *   await resultsPage.expectVerdict("Ready");
 * });
 * ```
 */
export const test = base.extend<{
  dashboardPage: DashboardPage;
  claimPage: ClaimSubmissionPage;
  resultsPage: ClaimResultsPage;
  loginPage: LoginPage;
  apiHelper: ApiHelper;
}>({
  dashboardPage: async ({ page }, use) => {
    await use(new DashboardPage(page));
  },

  claimPage: async ({ page }, use) => {
    await use(new ClaimSubmissionPage(page));
  },

  resultsPage: async ({ page }, use) => {
    await use(new ClaimResultsPage(page));
  },

  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },

  apiHelper: async ({ request }, use) => {
    await use(new ApiHelper(request));
  },
});

export { expect } from "@playwright/test";
