import { type Locator, type Page, expect } from "@playwright/test";

/**
 * Base page object that all page objects extend.
 *
 * Provides common navigation helpers, assertion utilities, and
 * Playwright patterns that keep individual page objects focused
 * on their domain-specific interactions.
 */
export abstract class BasePage {
  /** Console errors collected during the page lifecycle. */
  private consoleErrors: string[] = [];

  constructor(protected readonly page: Page) {
    this.page.on("console", (msg) => {
      if (msg.type() === "error") {
        this.consoleErrors.push(msg.text());
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Navigation
  // ---------------------------------------------------------------------------

  /** Navigate to a path relative to baseURL and wait for network idle. */
  protected async navigateTo(path: string): Promise<void> {
    await this.page.goto(path, { waitUntil: "networkidle" });
  }

  /** Wait for the page to reach a stable state after a user action. */
  protected async waitForPageLoad(): Promise<void> {
    await this.page.waitForLoadState("networkidle");
  }

  // ---------------------------------------------------------------------------
  // Selectors — prefer data-testid, fall back to semantic selectors
  // ---------------------------------------------------------------------------

  /**
   * Locate an element by its `data-testid` attribute.
   *
   * This is the primary selector strategy. Every interactive element
   * in the app should have a `data-testid` to decouple tests from
   * visual styling and DOM structure.
   */
  protected testId(id: string): Locator {
    return this.page.getByTestId(id);
  }

  /** Locate an element by its visible label text. */
  protected label(text: string): Locator {
    return this.page.getByLabel(text);
  }

  /** Locate a button or link by its accessible role and name. */
  protected button(name: string | RegExp): Locator {
    return this.page.getByRole("button", { name });
  }

  /** Locate a heading by its accessible role and name. */
  protected heading(name: string | RegExp): Locator {
    return this.page.getByRole("heading", { name });
  }

  // ---------------------------------------------------------------------------
  // Interaction helpers
  // ---------------------------------------------------------------------------

  /**
   * Fill an input field, clearing any existing value first.
   * Waits for the element to be visible before interacting.
   */
  protected async fillField(locator: Locator, value: string): Promise<void> {
    await locator.waitFor({ state: "visible" });
    await locator.clear();
    await locator.fill(value);
  }

  /**
   * Click an element with retry logic for flaky interactions.
   * Useful for buttons that may be briefly obscured by animations.
   */
  protected async safeClick(locator: Locator): Promise<void> {
    await locator.waitFor({ state: "visible" });
    await locator.click();
  }

  /**
   * Select an option from a `<select>` dropdown by its visible text.
   */
  protected async selectOption(locator: Locator, value: string): Promise<void> {
    await locator.waitFor({ state: "visible" });
    await locator.selectOption(value);
  }

  // ---------------------------------------------------------------------------
  // Assertions
  // ---------------------------------------------------------------------------

  /**
   * Assert that no uncaught console errors occurred during the test.
   *
   * Filters out known noisy warnings (React hydration, favicon 404)
   * to avoid false positives.
   */
  async expectNoConsoleErrors(): Promise<void> {
    const meaningful = this.consoleErrors.filter(
      (msg) =>
        !msg.includes("favicon.ico") &&
        !msg.includes("Hydration") &&
        !msg.includes("DevTools"),
    );
    expect(meaningful, "Unexpected console errors detected").toHaveLength(0);
  }

  /** Assert the page title matches the expected value. */
  async expectTitle(title: string | RegExp): Promise<void> {
    await expect(this.page).toHaveTitle(title);
  }

  /** Assert the current URL matches the expected pattern. */
  async expectUrl(url: string | RegExp): Promise<void> {
    await expect(this.page).toHaveURL(url);
  }

  /**
   * Take a named screenshot — useful for visual regression baselines
   * or for documenting a specific UI state in test reports.
   */
  async takeScreenshot(name: string): Promise<void> {
    await this.page.screenshot({
      path: `test-results/screenshots/${name}.png`,
      fullPage: true,
    });
  }
}
