import { describe, expect, it } from "vitest";
import { computeDeterministicReconciliation } from "@/lib/reconcile";
import { SEED_INVOICE_ITEMS, SEED_QUOTE_ITEMS } from "@/lib/seed-data";

describe("CareCost Guardian deterministic reconciliation", () => {
  it("reconciles quoted and invoice totals and classifies differences neutrally", () => {
    const report = computeDeterministicReconciliation({
      reportId: "rec-test",
      quoteId: "Q1",
      quoteVersion: "v1",
      quoteDate: "2026-12-16",
      providerName: "NetraJyoti Eye & Cataract Institute",
      episodeTitle: "Test Episode",
      invoiceId: "INV1",
      invoiceFileName: "inv1.pdf",
      invoiceDate: "2026-12-19",
      quoteItems: SEED_QUOTE_ITEMS,
      invoiceItems: SEED_INVOICE_ITEMS,
    });

    expect(report.quotedTotal).toBe(28500);
    expect(report.invoiceTotal).toBe(31365);
    expect(report.variance).toBe(2865);
    expect(report.classifications["Matched"]).toBeGreaterThanOrEqual(2);
    expect(report.classifications["Changed amount/quantity"]).toBeGreaterThanOrEqual(1);
    expect(report.classifications["Additional item"]).toBeGreaterThanOrEqual(1);
    expect(report.classifications["Missing expected item"]).toBeGreaterThanOrEqual(1);
    expect(report.classifications["Arithmetic issue"]).toBeGreaterThanOrEqual(1);

    const serialized = JSON.stringify(report).toLowerCase();
    expect(serialized).not.toContain("fraud");
    expect(serialized).not.toContain("scam");
  });
});
