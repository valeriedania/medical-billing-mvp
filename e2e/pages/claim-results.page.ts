import { type Locator, type Page, expect } from "@playwright/test";
import { BasePage } from "./base.page";

/**
 * Page object for the ClaimReady validation results display.
 *
 * After a claim is submitted for readiness checking, this page
 * object interacts with the results UI: the readiness summary
 * pill, denial risk score, the errors & fix guidance section,
 * and the detailed checklist accordion.
 */
export class ClaimResultsPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  // ---------------------------------------------------------------------------
  // Readiness summary section
  // ---------------------------------------------------------------------------

  /** The verdict pill showing "Ready", "Ready with Warnings", or "Not Ready". */
  get verdictPill(): Locator {
    return this.page.locator(".summary-pill");
  }

  /** The readiness score percentage display. */
  get readinessScore(): Locator {
    return this.page.locator(".summary-item", { hasText: "Readiness Score" }).locator(".summary-value");
  }

  /** The high-priority issues count. */
  get highPriorityCount(): Locator {
    return this.page.locator(".summary-item", { hasText: "High Priority" }).locator(".summary-value");
  }

  /** The warnings count display. */
  get warningsCount(): Locator {
    return this.page.locator(".summary-item", { hasText: "Warnings" }).locator(".summary-value");
  }

  /** The "Re-check readiness" button in the summary section. */
  get recheckButton(): Locator {
    return this.page.locator(".readiness-summary .primary-button", {
      hasText: /Re-check/i,
    });
  }

  /** The timestamp showing when readiness was last checked. */
  get checkedAtTimestamp(): Locator {
    return this.page.locator(".readiness-summary").locator("text=/\\d{1,2}\\/\\d{1,2}\\/\\d{4}/");
  }

  // ---------------------------------------------------------------------------
  // Errors & fix guidance section
  // ---------------------------------------------------------------------------

  /** All error blocks in the "Errors & How to Fix" section. */
  get errorBlocks(): Locator {
    return this.page.locator(".error-block");
  }

  /** The error count pill (e.g., "3 issues"). */
  get errorCountPill(): Locator {
    return this.page.locator(".issue-pill");
  }

  /**
   * Get all "Fix Now" buttons in the errors section.
   * Each button scrolls to / focuses the offending form field.
   */
  get fixNowButtons(): Locator {
    return this.page.locator(".fix-now");
  }

  /** The "Show more issues" / "Show fewer issues" accordion toggle. */
  get showMoreIssuesButton(): Locator {
    return this.page.locator(".accordion-button");
  }

  // ---------------------------------------------------------------------------
  // Checklist section
  // ---------------------------------------------------------------------------

  /** The checklist accordion header (click to expand/collapse). */
  get checklistHeader(): Locator {
    return this.page.locator(".accordion-header");
  }

  /** The checklist stats text (e.g., "42 checks · 38 passed · 4 failed"). */
  get checklistStats(): Locator {
    return this.page.locator(".accordion-subtext");
  }

  /** All individual checklist items. */
  get checklistItems(): Locator {
    return this.page.locator(".checklist-item");
  }

  /** Checklist items that passed validation. */
  get passedItems(): Locator {
    return this.page.locator(".checklist-item:has(.status-icon.pass)");
  }

  /** Checklist items that failed as blockers. */
  get blockerItems(): Locator {
    return this.page.locator(".checklist-item:has(.status-icon.blocker)");
  }

  /** Checklist items that are warnings. */
  get warningItems(): Locator {
    return this.page.locator(".checklist-item:has(.status-icon.warn)");
  }

  // ---------------------------------------------------------------------------
  // Claim follow-up status
  // ---------------------------------------------------------------------------

  /** The follow-up status dropdown. */
  get followUpSelect(): Locator {
    return this.page.locator("select").filter({ hasText: /submitted/i });
  }

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------

  /** Expand the checklist accordion to see all rule results. */
  async expandChecklist(): Promise<void> {
    const toggle = this.page.locator(".accordion-toggle");
    const isCollapsed = await toggle.textContent();
    if (isCollapsed?.includes("▼")) {
      await this.safeClick(this.checklistHeader);
    }
  }

  /** Click "Re-check readiness" and wait for the API response. */
  async recheckReadiness(): Promise<void> {
    await this.safeClick(this.recheckButton);
    await this.waitForPageLoad();
  }

  /**
   * Update the claim follow-up status.
   * @param status - "not_submitted", "submitted", "accepted", or "rejected"
   */
  async setFollowUpStatus(status: string): Promise<void> {
    await this.followUpSelect.selectOption(status);
  }

  // ---------------------------------------------------------------------------
  // Assertions
  // ---------------------------------------------------------------------------

  /**
   * Assert the verdict pill shows the expected readiness status.
   * @param status - "Ready", "Ready with Warnings", or "Not Ready"
   */
  async expectVerdict(status: "Ready" | "Ready with Warnings" | "Not Ready"): Promise<void> {
    await expect(this.verdictPill).toContainText(status);
  }

  /**
   * Assert the verdict pill has the correct color-coded CSS class.
   *
   * Risk level color coding:
   * - Ready → green (pill-ready)
   * - Warnings → amber (pill-warning)
   * - Not Ready → red (pill-not-ready)
   */
  async expectVerdictColor(risk: "ready" | "warning" | "not-ready"): Promise<void> {
    await expect(this.verdictPill).toHaveClass(new RegExp(`pill-${risk}`));
  }

  /**
   * Assert a specific rule appears in the checklist with expected status.
   * @param ruleName - The rule_name identifier (e.g., "patient_exists")
   * @param status - Expected status: "pass", "blocker", or "warn"
   */
  async expectChecklistRule(ruleName: string, status: "pass" | "blocker" | "warn"): Promise<void> {
    await this.expandChecklist();
    const item = this.page.locator(".checklist-item", {
      hasText: new RegExp(ruleName.replace(/_/g, " "), "i"),
    });
    await expect(item).toBeVisible();
    await expect(item.locator(`.status-icon.${status}`)).toBeVisible();
  }

  /** Assert the errors section contains at least one error block. */
  async expectHasErrors(): Promise<void> {
    await expect(this.errorBlocks.first()).toBeVisible();
  }

  /** Assert the errors section is not visible (all rules passed). */
  async expectNoErrors(): Promise<void> {
    await expect(this.errorBlocks).toHaveCount(0);
  }

  /**
   * Assert the error section contains a specific error message.
   * @param message - Partial text to match within an error block.
   */
  async expectErrorMessage(message: string | RegExp): Promise<void> {
    await expect(
      this.page.locator(".error-block", { hasText: message }),
    ).toBeVisible();
  }

  /** Assert that the checklist has a specific number of total items. */
  async expectChecklistCount(total: number): Promise<void> {
    await this.expandChecklist();
    await expect(this.checklistItems).toHaveCount(total);
  }
}
