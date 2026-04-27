import { type Page, expect } from "@playwright/test";
import { BasePage } from "./base.page";

/**
 * Page object for the login flow.
 *
 * ClaimReady MVP does not currently have authentication — this
 * page object is scaffolded for the upcoming auth implementation.
 * Tests using this POM will skip gracefully until the login UI
 * exists in the frontend.
 *
 * When auth ships, update the selectors to match the real login
 * form and remove the skip guards from the test files.
 */
export class LoginPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  // ---------------------------------------------------------------------------
  // Navigation
  // ---------------------------------------------------------------------------

  /** Navigate to the login page. */
  async goto(): Promise<void> {
    await this.navigateTo("/login");
  }

  // ---------------------------------------------------------------------------
  // Selectors
  // ---------------------------------------------------------------------------

  get emailInput() {
    return this.testId("login-email");
  }

  get passwordInput() {
    return this.testId("login-password");
  }

  get submitButton() {
    return this.testId("login-submit");
  }

  get errorMessage() {
    return this.testId("login-error");
  }

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------

  /**
   * Log in with the given credentials.
   * @param email - User email address.
   * @param password - User password.
   */
  async login(email: string, password: string): Promise<void> {
    await this.fillField(this.emailInput, email);
    await this.fillField(this.passwordInput, password);
    await this.safeClick(this.submitButton);
    await this.waitForPageLoad();
  }

  // ---------------------------------------------------------------------------
  // Assertions
  // ---------------------------------------------------------------------------

  /** Assert the login page rendered correctly. */
  async expectLoaded(): Promise<void> {
    await expect(this.emailInput).toBeVisible();
    await expect(this.passwordInput).toBeVisible();
    await expect(this.submitButton).toBeVisible();
  }

  /** Assert that a login error message is displayed. */
  async expectError(message: string | RegExp): Promise<void> {
    await expect(this.errorMessage).toContainText(message);
  }
}
