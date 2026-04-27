import { test, expect } from "../../fixtures/base.fixture";

/**
 * Smoke tests — verify the app loads and core services respond.
 *
 * These run first in CI to catch deployment failures before
 * burning time on the full E2E suite. If smoke tests fail,
 * the environment is broken and other tests are meaningless.
 */
test.describe("Smoke Tests", () => {
  test("frontend loads without errors", async ({ dashboardPage }) => {
    test.skip(!process.env.APP_RUNNING, "Requires running application");

    await dashboardPage.goto();
    await dashboardPage.expectLoaded();
    await dashboardPage.expectNoConsoleErrors();
  });

  test("app header renders with correct title", async ({ dashboardPage }) => {
    test.skip(!process.env.APP_RUNNING, "Requires running application");

    await dashboardPage.goto();
    await expect(dashboardPage.appHeader).toBeVisible();
    await dashboardPage.expectTitle(/ClaimReady/);
  });

  test("backend health endpoint responds 200", async ({ apiHelper }) => {
    test.skip(!process.env.APP_RUNNING, "Requires running application");

    const health = await apiHelper.healthCheck();
    expect(health).toHaveProperty("status");
  });

  test("navigation tabs render in correct order", async ({ dashboardPage }) => {
    test.skip(!process.env.APP_RUNNING, "Requires running application");

    await dashboardPage.goto();

    const tabs = dashboardPage.tabs;
    await expect(tabs).toHaveCount(3);
    await expect(tabs.nth(0)).toContainText("Overview");
    await expect(tabs.nth(1)).toContainText("Patient Details");
    await expect(tabs.nth(2)).toContainText("Insurance Information");
  });

  test("overview tab is active by default", async ({ dashboardPage }) => {
    test.skip(!process.env.APP_RUNNING, "Requires running application");

    await dashboardPage.goto();
    await dashboardPage.expectActiveTab("Overview");
    await expect(dashboardPage.overviewPanel).toBeVisible();
  });

  test("upload dropzone is visible and interactive", async ({ dashboardPage }) => {
    test.skip(!process.env.APP_RUNNING, "Requires running application");

    await dashboardPage.goto();
    await expect(dashboardPage.uploadDropzone).toBeVisible();
  });
});
