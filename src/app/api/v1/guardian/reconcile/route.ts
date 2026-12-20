import { envelopeError, envelopeOk, makeRequestId } from "@/lib/backend/envelope";
import {
  appendAuditEvent,
  emitOutboxEvent,
  getIdempotent,
  setIdempotent,
} from "@/lib/backend/events";
import { computeVariancePercent, fromPaise, sumPaise, toPaise } from "@/lib/backend/money";
import { evaluatePolicy } from "@/lib/backend/policy";
import { getStore, recomputeStoreReconciliation } from "@/lib/store";

export async function POST(request: Request) {
  const requestId = makeRequestId();
  const idemKey = request.headers.get("Idempotency-Key");
  const cached = getIdempotent<Record<string, unknown>>(idemKey);
  if (cached) {
    return envelopeOk(cached, { requestId, idempotencyReplayed: true });
  }

  const store = getStore();
  const decision = evaluatePolicy({
    session: store.session,
    action: "guardian.reconcile",
    resource: store.reconciliation.reportId,
    riskTier: "R1",
    requiredConsentId: "con-guardian-02",
    requestId,
  });

  if (!decision.allowed) {
    return envelopeError(
      403,
      decision.code === "CONSENT_REQUIRED" ? "CONSENT_REQUIRED" : "FORBIDDEN",
      decision.reason,
      { requestId }
    );
  }

  const report = recomputeStoreReconciliation();
  const quotedTotalPaise = sumPaise(store.quoteItems.map((q) => toPaise(q.amount)));
  const invoiceTotalPaise = sumPaise(store.invoiceItems.map((i) => toPaise(i.amount)));
  const totalVariancePaise = invoiceTotalPaise - quotedTotalPaise;
  const variancePercent = computeVariancePercent(quotedTotalPaise, invoiceTotalPaise);

  const result = {
    report_id: report.reportId,
    currency: "INR",
    arithmetic_precision: "integer_paise",
    quoted_total_paise: quotedTotalPaise,
    invoice_total_paise: invoiceTotalPaise,
    total_variance_paise: totalVariancePaise,
    quoted_total: fromPaise(quotedTotalPaise),
    invoice_total: fromPaise(invoiceTotalPaise),
    total_variance: fromPaise(totalVariancePaise),
    variance_percent: variancePercent,
    classifications: report.classifications,
    line_matches: report.lineMatches,
    neutrality_notice:
      "Discrepancy classifications are neutral review signals, never an automated fraud verdict.",
  };

  setIdempotent(idemKey, result);
  emitOutboxEvent({
    type: "guardian.reconciliation.completed",
    correlationId: requestId,
    payload: {
      report_id: report.reportId,
      variance_paise: totalVariancePaise,
    },
  });
  appendAuditEvent({
    actorId: store.session.userId,
    actorRole: store.session.role,
    action: "guardian.reconcile",
    resource: report.reportId,
    outcome: "executed",
    reason: "Deterministic integer-paise quote-to-bill reconciliation executed.",
    requestId,
  });

  return envelopeOk(result, { requestId });
}
