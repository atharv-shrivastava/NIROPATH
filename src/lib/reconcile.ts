import type {
  LineItemRecord,
  ReconciliationClassification,
  ReconciliationLineMatch,
  ReconciliationReport,
} from "./types";

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenSimilarity(a: string, b: string): number {
  const wordsA = new Set(normalizeText(a).split(" ").filter(Boolean));
  const wordsB = new Set(normalizeText(b).split(" ").filter(Boolean));
  if (wordsA.size === 0 || wordsB.size === 0) return 0;
  let overlap = 0;
  for (const w of wordsA) {
    if (wordsB.has(w)) overlap += 1;
  }
  return overlap / Math.max(wordsA.size, wordsB.size);
}

/**
 * Deterministic backend reconciliation logic (PRD Section 10.3 - 10.5).
 * Ensures every variance reconciles cleanly to displayed totals and never
 * labels any hospital fraudulent or any charge unnecessary solely for differing.
 */
export function computeDeterministicReconciliation(params: {
  reportId: string;
  quoteId: string;
  quoteVersion: string;
  quoteDate: string;
  providerName: string;
  episodeTitle: string;
  invoiceId: string;
  invoiceFileName: string;
  invoiceDate: string;
  quoteItems: LineItemRecord[];
  invoiceItems: LineItemRecord[];
  existingExplanations?: Record<string, ReconciliationLineMatch["providerExplanation"]>;
  existingClarifications?: ReconciliationReport["clarifications"];
  existingTimeline?: ReconciliationReport["timeline"];
  existingReviewState?: ReconciliationReport["reviewState"];
}): ReconciliationReport {
  const { quoteItems, invoiceItems } = params;
  const usedInvoiceIds = new Set<string>();
  const lineMatches: ReconciliationLineMatch[] = [];

  // Pass 1: match quote items to closest invoice line item
  for (const qItem of quoteItems) {
    let bestInv: LineItemRecord | undefined;
    let bestScore = 0;

    for (const invItem of invoiceItems) {
      if (usedInvoiceIds.has(invItem.id)) continue;
      const score = tokenSimilarity(qItem.description, invItem.description);
      if (score > bestScore) {
        bestScore = score;
        bestInv = invItem;
      }
    }

    if (bestInv && bestScore >= 0.35) {
      usedInvoiceIds.add(bestInv.id);
      const expectedMath = Math.round(
        bestInv.quantity * bestInv.rate + bestInv.tax - bestInv.discount
      );
      const arithmeticMismatch = Math.abs(expectedMath - bestInv.amount) > 2;
      const varianceAmount = Math.round(bestInv.amount - qItem.amount);

      let classification: ReconciliationClassification = "Matched";
      let note = "Matches quotation within configured tolerance.";

      const existingExp = params.existingExplanations?.[qItem.id];
      if (arithmeticMismatch) {
        classification = "Arithmetic issue";
        note = `Line calculation (${bestInv.quantity} × ${bestInv.rate} + tax ${bestInv.tax} - discount ${bestInv.discount} = ₹${expectedMath}) differs from billed ₹${bestInv.amount}.`;
      } else if (existingExp) {
        classification = "Explained difference";
        note = "Provider explanation received; review response.";
      } else if (bestScore < 0.55 && Math.abs(varianceAmount) > 100) {
        classification = "Unclear mapping";
        note = "Terms partially match; manual review recommended.";
      } else if (
        Math.abs(varianceAmount) > 100 ||
        bestInv.quantity !== qItem.quantity ||
        Math.abs(bestInv.rate - qItem.rate) > 10
      ) {
        classification = "Changed amount/quantity";
        note = "Amount or quantity changed compared to quote; neutral clarification may be requested.";
      }

      lineMatches.push({
        matchId: `match_${qItem.id}_${bestInv.id}`,
        quoteItem: qItem,
        invoiceItem: bestInv,
        classification,
        varianceAmount,
        note,
        providerExplanation: existingExp,
      });
    } else {
      lineMatches.push({
        matchId: `match_${qItem.id}_missing`,
        quoteItem: qItem,
        classification: "Missing expected item",
        varianceAmount: -Math.round(qItem.amount),
        note: "Quoted item not found on final bill.",
      });
    }
  }

  // Pass 2: unmatched invoice items (additional items or arithmetic issues)
  const unmatchedItems: LineItemRecord[] = [];
  for (const invItem of invoiceItems) {
    if (usedInvoiceIds.has(invItem.id)) continue;
    unmatchedItems.push(invItem);

    const expectedMath = Math.round(
      invItem.quantity * invItem.rate + invItem.tax - invItem.discount
    );
    const arithmeticMismatch = Math.abs(expectedMath - invItem.amount) > 2;
    const existingExp = params.existingExplanations?.[invItem.id];

    let classification: ReconciliationClassification = "Additional item";
    let note = "New line item on invoice not listed in earlier quote; review inclusion and supporting detail.";

    if (arithmeticMismatch) {
      classification = "Arithmetic issue";
      note = `Line calculation (₹${expectedMath}) does not match printed line total (₹${invItem.amount}).`;
    } else if (existingExp) {
      classification = "Explained difference";
      note = "Provider explanation received; review response.";
    }

    lineMatches.push({
      matchId: `match_add_${invItem.id}`,
      invoiceItem: invItem,
      classification,
      varianceAmount: Math.round(invItem.amount),
      note,
      providerExplanation: existingExp,
    });
  }

  const quotedTotal = quoteItems.reduce((sum, i) => sum + Math.round(i.amount), 0);
  const invoiceTotal = invoiceItems.reduce((sum, i) => sum + Math.round(i.amount), 0);
  const variance = invoiceTotal - quotedTotal;
  const variancePercentage =
    quotedTotal > 0 ? Number(((variance / quotedTotal) * 100).toFixed(1)) : 0;

  let matchedAmount = 0;
  let additionsAmount = 0;
  let removedAmount = 0;
  let changedQuantitiesAmount = 0;
  let unresolvedAmount = 0;

  const classifications: Record<ReconciliationClassification, number> = {
    Matched: 0,
    "Changed amount/quantity": 0,
    "Additional item": 0,
    "Missing expected item": 0,
    "Arithmetic issue": 0,
    "Unclear mapping": 0,
    "Explained difference": 0,
    Unresolved: 0,
  };

  for (const m of lineMatches) {
    classifications[m.classification] += 1;
    if (m.classification === "Matched" && m.invoiceItem) {
      matchedAmount += Math.round(m.invoiceItem.amount);
    } else if (m.classification === "Additional item" && m.invoiceItem) {
      additionsAmount += Math.round(m.invoiceItem.amount);
      unresolvedAmount += Math.round(m.invoiceItem.amount);
    } else if (m.classification === "Missing expected item" && m.quoteItem) {
      removedAmount += Math.round(m.quoteItem.amount);
    } else if (m.classification === "Changed amount/quantity") {
      changedQuantitiesAmount += m.varianceAmount;
      unresolvedAmount += Math.max(0, m.varianceAmount);
    } else if (
      m.classification === "Arithmetic issue" ||
      m.classification === "Unclear mapping" ||
      m.classification === "Unresolved"
    ) {
      unresolvedAmount += Math.abs(m.varianceAmount);
    }
  }

  return {
    reportId: params.reportId,
    quoteId: params.quoteId,
    quoteVersion: params.quoteVersion,
    quoteDate: params.quoteDate,
    providerName: params.providerName,
    episodeTitle: params.episodeTitle,
    invoiceId: params.invoiceId,
    invoiceFileName: params.invoiceFileName,
    invoiceDate: params.invoiceDate,
    quotedTotal,
    invoiceTotal,
    variance,
    variancePercentage,
    matchedAmount,
    additionsAmount,
    removedAmount,
    changedQuantitiesAmount,
    unresolvedAmount,
    lineMatches,
    unmatchedItems,
    classifications,
    reviewState: params.existingReviewState ?? "in_review",
    clarifications: params.existingClarifications ?? [],
    timeline: params.existingTimeline ?? [
      {
        timestamp: new Date().toISOString(),
        actor: "CareCost Guardian Engine",
        event: "Deterministic quote-to-bill reconciliation generated.",
      },
    ],
    isSynthetic: true,
  };
}
