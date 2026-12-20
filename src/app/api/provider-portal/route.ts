import { NextResponse } from "next/server";
import { getStore, recomputeStoreReconciliation } from "@/lib/store";

export async function GET() {
  const store = getStore();
  return NextResponse.json({
    facility: store.providers[1],
    quotes: store.providerQuotes,
    bookings: store.bookings,
    reconciliation: store.reconciliation,
  });
}

export async function POST(request: Request) {
  const store = getStore();
  const body = (await request.json()) as {
    action: "revise_quote" | "answer_clarification";
    procedure?: string;
    roomCategory?: string;
    assumptions?: string[];
    targetItemId?: string;
    explanation?: string;
  };

  if (body.action === "revise_quote") {
    const prev = store.providerQuotes[0];
    if (prev) prev.status = "superseded";
    const nextVersion = (prev?.version ?? 1) + 1;
    const revised = {
      quoteId: prev?.quoteId ?? "QT-NJ-2026-419",
      version: nextVersion,
      patientLabel: prev?.patientLabel ?? "Ramesh Sharma (ID Masked: PAT-***01)",
      procedure: body.procedure ?? prev?.procedure ?? "Cataract Phacoemulsification",
      roomCategory: body.roomCategory ?? prev?.roomCategory ?? "Daycare Single Suite",
      validityDate: "2027-01-15",
      assumptions: body.assumptions ?? prev?.assumptions ?? [],
      exclusions: prev?.exclusions ?? [],
      approver: store.session.userName,
      status: "draft" as const,
      items: structuredClone(prev?.items ?? []),
      updatedAt: new Date().toISOString(),
    };
    store.providerQuotes.unshift(revised);
    store.auditLog.unshift({
      auditId: `aud-${Date.now().toString(36)}`,
      timestamp: new Date().toISOString(),
      actor: store.session.userName,
      action: `QUOTE_VERSION_CREATED_V${nextVersion}`,
      target: revised.quoteId,
      reason: "Created new quote version rather than silently editing accepted quote.",
    });
    return NextResponse.json({ quotes: store.providerQuotes });
  }

  if (body.action === "answer_clarification" && body.targetItemId && body.explanation) {
    const match = store.reconciliation.lineMatches.find(
      (m) => m.quoteItem?.id === body.targetItemId || m.invoiceItem?.id === body.targetItemId
    );
    if (match) {
      match.providerExplanation = {
        actor: store.session.userName,
        timestamp: new Date().toISOString(),
        explanation: body.explanation,
        attachmentName: "implant_sticker_lot_demo.pdf",
      };
      match.classification = "Explained difference";
      match.note = "Provider explanation received; review response.";
    }
    store.reconciliation.reviewState = "provider_responded";
    store.reconciliation.timeline.unshift({
      timestamp: new Date().toISOString(),
      actor: store.session.userName,
      event: `Provider answered clarification for ${body.targetItemId}.`,
    });
    const report = recomputeStoreReconciliation();
    return NextResponse.json({ reconciliation: report });
  }

  return NextResponse.json({ quotes: store.providerQuotes });
}
