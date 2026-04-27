import { test, expect } from "../../fixtures/auth.fixture";

/**
 * Authentication flow tests.
 *
 * ClaimReady MVP does not currently have authentication.
 * These tests are scaffolded and will skip until the login
 * UI is implemented. The page objects and test structure are
 * production-ready — only the skip guard needs to be removed.
 */
test.describe("Authentication", () => {
  const AUTH_IMPLEMENTED = false;

  test("successful login with valid credentials", async ({ loginPage, dashboardPage }) => {
    test.skip(!AUTH_IMPLEMENTED, "Auth not yet implemented in MVP");

    await loginPage.goto();
    await loginPage.login("biller@dermaclaim.com", "test-password-123");
    await dashboardPage.expectLoaded();
  });

  test("failed login shows error message", async ({ loginPage }) => {
    test.skip(!AUTH_IMPLEMENTED, "Auth not yet implemented in MVP");

    await loginPage.goto();
    await loginPage.login("wrong@email.com", "bad-password");
    await loginPage.expectError(/invalid credentials/i);
  });

  test("session persists across page refresh", async ({ loginPage, dashboardPage, page }) => {
    test.skip(!AUTH_IMPLEMENTED, "Auth not yet implemented in MVP");

    await loginPage.goto();
    await loginPage.login("biller@dermaclaim.com", "test-password-123");
    await dashboardPage.expectLoaded();

    await page.reload();
    await dashboardPage.expectLoaded();
  });

  test("logout clears session and redirects to login", async ({ loginPage, page }) => {
    test.skip(!AUTH_IMPLEMENTED, "Auth not yet implemented in MVP");

    await loginPage.goto();
    await loginPage.login("biller@dermaclaim.com", "test-password-123");

    // TODO: Update selector when logout UI ships
    await page.getByTestId("logout-button").click();
    await loginPage.expectLoaded();
  });
});
