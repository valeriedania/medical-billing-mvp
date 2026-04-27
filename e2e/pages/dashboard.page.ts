import { type Page, expect } from "@playwright/test";
import { BasePage } from "./base.page";

/**
 * Page object for the ClaimReady dashboard / home page.
 *
 * This is the landing page users see after opening the app.
 * It contains the CSV upload area, tab navigation, and the
 * initial overview instructions.
 */
export class DashboardPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  // ---------------------------------------------------------------------------
  // Navigation
  // ---------------------------------------------------------------------------

  /** Navigate to the dashboard (app root). */
  async goto(): Promise<void> {
    await this.navigateTo("/");
  }

  // ---------------------------------------------------------------------------
  // Selectors
  // ---------------------------------------------------------------------------

  /** The main app header showing "ClaimReady". */
  get appHeader() {
    return this.heading(/ClaimReady/);
  }

  /** The CSV upload dropzone area. */
  get uploadDropzone() {
    return this.page.locator(".upload-dropzone");
  }

  /** The hidden file input used for CSV upload. */
  get fileInput() {
    return this.page.locator(".upload-hidden-input");
  }

  /** Upload status indicator shown after file selection. */
  get uploadStatus() {
    return this.page.locator(".upload-status, .upload-success");
  }

  /** The remove-file button shown after a file is selected. */
  get removeFileButton() {
    return this.page.locator(".upload-remove");
  }

  /** Tab navigation buttons. */
  get tabs() {
    return this.page.locator(".tab");
  }

  /** The overview tab content panel. */
  get overviewPanel() {
    return this.page.locator(".overview-panel");
  }

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------

  /**
   * Upload a CSV file via the hidden file input.
   *
   * Bypasses the drag-and-drop UI and sets the file directly on the
   * input element — more reliable in headless browsers.
   *
   * @param filePath - Absolute or relative path to a .csv test fixture.
   */
  async uploadCSV(filePath: string): Promise<void> {
    await this.fileInput.setInputFiles(filePath);
    await this.waitForPageLoad();
  }

  /**
   * Click a tab by its visible label text.
   * @param tabName - "Overview", "Patient Details", or "Insurance Information"
   */
  async selectTab(tabName: string): Promise<void> {
    await this.page.locator(".tab", { hasText: tabName }).click();
  }

  // ---------------------------------------------------------------------------
  // Assertions
  // ---------------------------------------------------------------------------

  /** Assert the dashboard loaded with the expected layout. */
  async expectLoaded(): Promise<void> {
    await expect(this.appHeader).toBeVisible();
    await expect(this.uploadDropzone).toBeVisible();
    await expect(this.overviewPanel).toBeVisible();
  }

  /** Assert the upload area shows a specific file as loaded. */
  async expectFileUploaded(fileName: string): Promise<void> {
    await expect(this.page.locator(".upload-file-name")).toContainText(fileName);
    await expect(this.uploadStatus).toBeVisible();
  }

  /** Assert a tab is active (selected). */
  async expectActiveTab(tabName: string): Promise<void> {
    const tab = this.page.locator(".tab", { hasText: tabName });
    await expect(tab).toHaveClass(/active/);
  }
}
