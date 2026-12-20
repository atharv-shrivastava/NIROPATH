import { envelopeOk, makeRequestId } from "@/lib/backend/envelope";
import { ANOMALY_SIGNALS, TRUST_SOURCES } from "@/lib/backend/trust-registry";

export async function GET() {
  return envelopeOk(
    {
      sources: TRUST_SOURCES,
      anomaly_signals: ANOMALY_SIGNALS,
      policy_note:
        "Unknown, outdated, or conflicting information is flagged for human review — never auto-accused of fraud.",
    },
    { requestId: makeRequestId() }
  );
}
