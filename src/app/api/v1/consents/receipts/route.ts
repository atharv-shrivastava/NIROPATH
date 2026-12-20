import { envelopeOk, makeRequestId } from "@/lib/backend/envelope";
import { getStore } from "@/lib/store";

export async function GET() {
  const store = getStore();
  return envelopeOk(
    {
      data_principal: store.session.actingOnBehalfOf?.patientName ?? store.session.userName,
      acting_user: store.session.userName,
      consents: store.session.consents.map((c) => ({
        consent_id: c.consentId,
        purpose: c.purpose,
        data_categories: c.dataCategories,
        recipient: c.recipient,
        granted_at: c.grantedAt,
        expires_at: c.expiresAt,
        revoked_at: c.revokedAt ?? null,
        notice_version: c.version,
        status: c.revokedAt ? "withdrawn" : "active",
      })),
    },
    { requestId: makeRequestId() }
  );
}
