import { envelopeOk, makeRequestId } from "@/lib/backend/envelope";
import { getLedger, verifyAuditChainIntegrity } from "@/lib/backend/events";

export async function GET() {
  const ledger = getLedger();
  const integrity = verifyAuditChainIntegrity();
  return envelopeOk(
    {
      integrity,
      audit_events: ledger.auditChain.slice(-50).reverse(),
      outbox_events: ledger.outbox.slice(0, 50),
    },
    { requestId: makeRequestId() }
  );
}
