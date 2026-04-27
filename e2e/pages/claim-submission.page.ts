import { type Locator, type Page, expect } from "@playwright/test";
import { BasePage } from "./base.page";
import type { ClaimData, ClaimLineItem } from "../helpers/test-data";

/**
 * Page object for the ClaimReady claim submission form.
 *
 * Encapsulates the Insurance Information tab where billers enter
 * claim details (CPT codes, ICD codes, payer info, eligibility
 * flags) and submit for readiness validation.
 *
 * Selector strategy: `data-testid` attributes are the primary
 * locator. Where test IDs haven't been added to the frontend yet,
 * we fall back to label text or semantic CSS classes — these are
 * marked with TODO comments for future migration.
 */
export class ClaimSubmissionPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  // ---------------------------------------------------------------------------
  // Navigation
  // ---------------------------------------------------------------------------

  /** Navigate to the app and switch to the Insurance Information tab. */
  async goto(): Promise<void> {
    await this.navigateTo("/");
    await this.waitForPageLoad();
  }

  /**
   * Switch to the Insurance Information tab where the claim form lives.
   * Only enabled after a CSV has been uploaded or patient data exists.
   */
  async openInsuranceTab(): Promise<void> {
    await this.page.locator(".tab", { hasText: "Insurance Information" }).click();
  }

  // ---------------------------------------------------------------------------
  // Patient information fields
  // ---------------------------------------------------------------------------

  /**
   * Enter the patient's full name.
   * Maps to CMS-1500 Box 2 — Patient Name.
   */
  async enterPatientName(name: string): Promise<void> {
    await this.fillField(this.label("Patient Name"), name);
  }

  /**
   * Enter the patient's date of birth.
   * Maps to CMS-1500 Box 3 — Patient Birth Date.
   */
  async enterPatientDOB(dob: string): Promise<void> {
    await this.fillField(this.label("Date of Birth"), dob);
  }

  // ---------------------------------------------------------------------------
  // Insurance / payer fields
  // ---------------------------------------------------------------------------

  /**
   * Enter the insurance payer (company) name.
   * Maps to CMS-1500 Box 11c — Insurance Plan Name.
   */
  async enterPayer(payer: string): Promise<void> {
    await this.fillField(this.label("Payer"), payer);
  }

  /**
   * Enter the patient's insurance member ID.
   * Maps to CMS-1500 Box 1a — Insured's ID Number.
   */
  async enterMemberId(memberId: string): Promise<void> {
    await this.fillField(this.label("Member ID"), memberId);
  }

  /**
   * Select the insurance plan type from the dropdown.
   * Options: PPO, HMO, EPO, Medicare, Medicaid.
   */
  async selectPlanType(planType: string): Promise<void> {
    await this.selectOption(this.label("Plan Type"), planType);
  }

  // ---------------------------------------------------------------------------
  // Claim detail fields
  // ---------------------------------------------------------------------------

  /**
   * Enter the date of service for the claim line.
   * Maps to CMS-1500 Box 24A — Date of Service.
   */
  async enterDateOfService(date: string): Promise<void> {
    await this.fillField(this.label("Date of Service"), date);
  }

  /**
   * Enter a CPT code — the 5-digit procedure code identifying
   * the medical service performed (e.g., 11102 = tangential biopsy).
   * Maps to CMS-1500 Box 24D — Procedures/Services.
   */
  async enterCPTCode(code: string): Promise<void> {
    await this.fillField(this.label("CPT Code"), code);
  }

  /**
   * Enter an ICD-10 diagnosis code — the alphanumeric code
   * identifying the patient's condition (e.g., L82.1 = seborrheic keratosis).
   * Maps to CMS-1500 Box 21 — Diagnosis Codes.
   */
  async enterICDCode(code: string): Promise<void> {
    await this.fillField(this.label("ICD Code"), code);
  }

  /**
   * Enter a CPT modifier — a 2-character code that provides additional
   * context to the procedure (e.g., "59" = distinct procedural service).
   * Maps to CMS-1500 Box 24D modifier columns.
   */
  async enterModifier(modifier: string): Promise<void> {
    await this.fillField(this.label("Modifier"), modifier);
  }

  /**
   * Enter the diagnosis pointer — links this line item's CPT code
   * to one or more ICD-10 codes from Box 21.
   * Maps to CMS-1500 Box 24E — Diagnosis Pointer.
   */
  async enterDiagnosisPointer(pointer: string): Promise<void> {
    await this.fillField(this.label("Diagnosis Pointer"), pointer);
  }

  /**
   * Enter the National Drug Code — required when billing for
   * drugs or supplies administered during the visit.
   */
  async enterNDCNumber(ndc: string): Promise<void> {
    await this.fillField(this.label("NDC Number"), ndc);
  }

  // ---------------------------------------------------------------------------
  // Provider fields
  // ---------------------------------------------------------------------------

  /**
   * Enter the ordering/referring provider's name.
   * Maps to CMS-1500 Box 17 — Name of Referring Provider.
   */
  async enterProviderName(name: string): Promise<void> {
    await this.fillField(this.label("Ordering Provider Name"), name);
  }

  /**
   * Enter the provider's NPI — the 10-digit National Provider
   * Identifier assigned by CMS.
   * Maps to CMS-1500 Box 17b — NPI of Referring Provider.
   */
  async enterProviderNPI(npi: string): Promise<void> {
    await this.fillField(this.label("Ordering Provider NPI"), npi);
  }

  /**
   * Enter the CLIA number — required for laboratory services.
   * Maps to CMS-1500 Box 23 — Prior Authorization / CLIA.
   */
  async enterCLIA(clia: string): Promise<void> {
    await this.fillField(this.label("CLIA Number"), clia);
  }

  // ---------------------------------------------------------------------------
  // Eligibility checkboxes
  // ---------------------------------------------------------------------------

  /**
   * Set the "Member eligible at time of service" checkbox.
   * When unchecked, triggers a BLOCKER-severity rule.
   */
  async setMemberEligible(checked: boolean): Promise<void> {
    await this.setCheckbox(this.label(/Member eligible/i), checked);
  }

  /** Set the "Benefit is covered under plan" checkbox. */
  async setBenefitCovered(checked: boolean): Promise<void> {
    await this.setCheckbox(this.label(/Benefit covered/i), checked);
  }

  /** Set the "Non-covered charges present" checkbox. */
  async setNonCoveredCharges(checked: boolean): Promise<void> {
    await this.setCheckbox(this.label(/Non-covered charges/i), checked);
  }

  /** Set the "In-network provider" checkbox. */
  async setInNetworkProvider(checked: boolean): Promise<void> {
    await this.setCheckbox(this.label(/In-network provider/i), checked);
  }

  /** Set the "Plan is valid" checkbox. */
  async setPlanValid(checked: boolean): Promise<void> {
    await this.setCheckbox(this.label(/Plan valid/i), checked);
  }

  /** Set the "Duplicate claim" checkbox. */
  async setDuplicateClaim(checked: boolean): Promise<void> {
    await this.setCheckbox(this.label(/Duplicate claim/i), checked);
  }

  // ---------------------------------------------------------------------------
  // Subscriber fields
  // ---------------------------------------------------------------------------

  /** Enter the subscriber's name (Box 4 — Insured's Name). */
  async enterSubscriberName(name: string): Promise<void> {
    await this.fillField(this.label("Subscriber Name"), name);
  }

  /** Enter the subscriber's member ID. */
  async enterSubscriberMemberId(id: string): Promise<void> {
    await this.fillField(this.label("Subscriber Member ID"), id);
  }

  // ---------------------------------------------------------------------------
  // Composite actions — builder pattern for filling entire claims
  // ---------------------------------------------------------------------------

  /**
   * Fill all claim form fields from a ClaimData object.
   *
   * This is the primary method for populating the form in tests.
   * Uses the first line item from the claim data for the single-line
   * form fields (CPT, ICD, modifier, diagnosis pointer).
   *
   * @example
   * ```ts
   * const claim = createValidClaim();
   * await claimPage.fillClaimForm(claim);
   * await claimPage.submitClaim();
   * ```
   */
  async fillClaimForm(claim: ClaimData): Promise<void> {
    // Patient basics
    await this.enterPatientName(claim.patient.name);
    await this.enterPatientDOB(claim.patient.dateOfBirth);

    // Insurance
    await this.enterPayer(claim.insurance.payer);
    await this.enterMemberId(claim.insurance.memberId);
    await this.selectPlanType(claim.insurance.planType);

    // Claim details
    await this.enterDateOfService(claim.dateOfService);

    const line = claim.lineItems[0];
    if (line) {
      await this.enterCPTCode(line.cptCode);
      await this.enterICDCode(line.icdCode);
      if (line.modifier) await this.enterModifier(line.modifier);
      if (line.diagnosisPointer) await this.enterDiagnosisPointer(line.diagnosisPointer);
    }

    if (claim.ndcNumber) await this.enterNDCNumber(claim.ndcNumber);

    // Eligibility toggles
    await this.setMemberEligible(claim.eligibility.memberEligible);
    await this.setBenefitCovered(claim.eligibility.benefitCovered);
    await this.setNonCoveredCharges(claim.eligibility.nonCoveredCharges);
    await this.setInNetworkProvider(claim.eligibility.inNetworkProvider);
    await this.setPlanValid(claim.planValid);
    await this.setDuplicateClaim(claim.duplicateClaim);

    // Provider
    await this.enterProviderName(claim.provider.orderingProviderName);
    await this.enterProviderNPI(claim.provider.orderingProviderNpi);
    await this.enterCLIA(claim.provider.cliaNumber);

    // Subscriber
    if (claim.subscriber) {
      await this.enterSubscriberName(claim.subscriber.name);
      await this.enterSubscriberMemberId(claim.subscriber.memberId);
    }
  }

  /**
   * Click the "Verify Insurance" button to submit the claim for
   * readiness validation. Waits for the API response to complete.
   */
  async submitClaim(): Promise<void> {
    const submitButton = this.page
      .locator(".insurance-actions .primary-button, .primary-button", {
        hasText: /Verify Insurance/i,
      });
    await this.safeClick(submitButton);
    await this.waitForPageLoad();
  }

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  private async setCheckbox(locator: Locator, checked: boolean): Promise<void> {
    if (checked) {
      await locator.check();
    } else {
      await locator.uncheck();
    }
  }
}
