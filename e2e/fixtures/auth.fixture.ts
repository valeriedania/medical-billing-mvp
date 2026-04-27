import { test as baseTest, expect } from "./base.fixture";

/**
 * Authentication fixture for login state management.
 *
 * ClaimReady MVP does not currently require authentication.
 * This fixture is scaffolded for the upcoming auth feature
 * and provides a `isAuthenticated` flag that tests can check
 * to skip auth-dependent flows gracefully.
 *
 * When auth ships, this fixture will:
 * 1. Log in via the API (not the UI) for speed
 * 2. Store the session in Playwright's storageState
 * 3. Share the session across tests in the same worker
 *
 * @example
 * ```ts
 * import { test, expect } from "../fixtures/auth.fixture";
 *
 * test("protected route redirects when unauthenticated", async ({ page, isAuthenticated }) => {
 *   test.skip(isAuthenticated, "Test requires unauthenticated state");
 *   await page.goto("/dashboard");
 *   await expect(page).toHaveURL(/\/login/);
 * });
 * ```
 */
export const test = baseTest.extend<{
  /** Whether the current test worker has an authenticated session. */
  isAuthenticated: boolean;
}>({
  isAuthenticated: async ({}, use) => {
    // MVP: no auth required — always treat as authenticated
    await use(false);
  },
});

export { expect };
