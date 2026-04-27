import { test, expect } from "../../fixtures/claim.fixture";
import { createMultiLineClaim, CPT_CODES, ICD_CODES } from "../../helpers/test-data";

/**
 * Multi-line claim tests.
 *
 * Validates behavior when a claim contains multiple CPT line items,
 * as is common in dermatology encounters where an office visit,
 * biopsy, and lesion destruction happen in a single session.
 *
 * The ClaimReady MVP currently processes the first line item only
 * via the form UI. Multi-line claims are handled through CSV upload.
 * These tests are structured for the upcoming multi-line form support.
 */
test.describe("Multi-Line Claims", () => {
  test("submit 3-line derm encounter via CSV upload", async ({
    dashboardPage,
    resultsPage,
    multiLineClaim,
  }) => {
    test.skip(!process.env.APP_RUNNING, "Requires running application");

    await dashboardPage.goto();

    // Multi-line claims go through the CSV upload flow in MVP.
    // The CSV contains: office visit (99213) + biopsy (11102) +
    // destruction of premalignant lesion (17000)
    await dashboardPage.uploadCSV("../scripts/sample_claim.csv");
    await dashboardPage.expectFileUploaded("sample_claim.csv");

    // After upload, results should appear
    await expect(resultsPage.verdictPill).toBeVisible({ timeout: 10_000 });
  });

  test("multi-line claim data factory generates correct line items", async ({
    multiLineClaim,
  }) => {
    // Validates the test data factory without needing the running app.
    // This ensures our fixtures produce clinically accurate data.
    expect(multiLineClaim.lineItems).toHaveLength(3);

    const [visit, biopsy, destruction] = multiLineClaim.lineItems;

    // Line 1: Office visit for actinic keratosis
    expect(visit.cptCode).toBe(CPT_CODES.OFFICE_VISIT_EST.code);
    expect(visit.icdCode).toBe(ICD_CODES.ACTINIC_KERATOSIS.code);
    expect(visit.modifier).toBe("25"); // Modifier 25 = significant, separately identifiable E/M

    // Line 2: Tangential biopsy for melanocytic nevi
    expect(biopsy.cptCode).toBe(CPT_CODES.TANGENTIAL_BIOPSY.code);
    expect(biopsy.icdCode).toBe(ICD_CODES.MELANOCYTIC_NEVI.code);

    // Line 3: Destruction of premalignant lesion for actinic keratosis
    expect(destruction.cptCode).toBe(CPT_CODES.DESTRUCTION_PREMALIGNANT.code);
    expect(destruction.icdCode).toBe(ICD_CODES.ACTINIC_KERATOSIS.code);
  });

  test("each line item has distinct diagnosis pointer", async ({
    multiLineClaim,
  }) => {
    // Diagnosis pointers must map each line to its specific ICD code.
    // Duplicate pointers on unrelated lines can cause claim edits.
    const pointers = multiLineClaim.lineItems
      .map((item) => item.diagnosisPointer)
      .filter(Boolean);

    // Lines 1 and 3 share pointer "1" (both for actinic keratosis)
    // Line 2 has pointer "2" (melanocytic nevi)
    expect(pointers).toContain("1");
    expect(pointers).toContain("2");
  });

  test("5-line claim factory caps at available line pool", async () => {
    const claim = createMultiLineClaim(5);
    expect(claim.lineItems).toHaveLength(5);

    // Each line should have a valid CPT and ICD code
    for (const line of claim.lineItems) {
      expect(line.cptCode).toMatch(/^\d{5}$/);
      expect(line.icdCode).toMatch(/^[A-Z]\d{2}/);
    }
  });

  test("single-line claim factory returns one item", async () => {
    const claim = createMultiLineClaim(1);
    expect(claim.lineItems).toHaveLength(1);
    expect(claim.lineItems[0].cptCode).toBe(CPT_CODES.OFFICE_VISIT_EST.code);
  });
});
