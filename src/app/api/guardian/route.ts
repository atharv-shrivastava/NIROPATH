import { NextResponse } from "next/server";
import { getStore, recomputeStoreReconciliation } from "@/lib/store";
import type { ClarificationRequest } from "@/lib/types";

export async function GET() {
  const store = getStore();
  return NextResponse.json({
    reconciliation: store.reconciliation,
    quoteItems: store.quoteItems,
    invoiceItems: store.invoiceItems,
  });
}

export async function POST(request: Request) {
  const store = getStore();
  const actor = store.session.actingOnBehalfOf
    ? `${store.session.userName} (Caregiver)`
    : store.session.userName;

  const body = (await request.json()) as {
    action:
      | "update_invoice_item"
      | "add_invoice_item"
      | "send_clarification"
      | "provider_respond"
      | "close_case"
      | "recompute";
    itemId?: string;
    patch?: {
      description?: string;
      quantity?: number;
      rate?: number;
      tax?: number;
      discount?: number;
      amount?: number;
    };
    clarification?: {
      itemIds: string[];
      messageText: string;
    };
    providerResponse?: {
      targetItemId: string;
      explanation: string;
      attachmentName?: string;
    };
    resolution?: "resolved" | "escalated";
  };

  if (body.action === "update_invoice_item" && body.itemId && body.patch) {
    const item = store.invoiceItems.find((i) => i.id === body.itemId);
    if (!item) {
      return NextResponse.json(
        { code: "ITEM_NOT_FOUND", message: "Invoice line item not found.", retriable: false, traceId: `tr_${Date.now()}` },
        { status: 404 }
      );
    }
    if (typeof body.patch.description === "string") item.description = body.patch.description;
    if (typeof body.patch.quantity === "number") item.quantity = body.patch.quantity;
    if (typeof body.patch.rate === "number") item.rate = body.patch.rate;
    if (typeof body.patch.tax === "number") item.tax = body.patch.tax;
    if (typeof body.patch.discount === "number") item.discount = body.patch.discount;
    if (typeof body.patch.amount === "number") item.amount = body.patch.amount;
    item.confidence = 1.0;

    store.reconciliation.timeline.unshift({
      timestamp: new Date().toISOString(),
      actor,
      event: `Corrected OCR invoice field "${item.description}" (₹${item.amount.toLocaleString("en-IN")}).`,
    });
    const report = recomputeStoreReconciliation();
    return NextResponse.json({
      reconciliation: report,
      quoteItems: store.quoteItems,
      invoiceItems: store.invoiceItems,
    });
  }

  if (body.action === "add_invoice_item" && body.patch) {
    store.invoiceItems.push({
      id: `inv-${Date.now().toString(36)}`,
      description: body.patch.description ?? "Additional Billed Item",
      quantity: body.patch.quantity ?? 1,
      rate: body.patch.rate ?? 500,
      tax: body.patch.tax ?? 0,
      discount: body.patch.discount ?? 0,
      amount: body.patch.amount ?? 500,
      confidence: 1.0,
      sourcePage: 1,
    });
    const report = recomputeStoreReconciliation();
    return NextResponse.json({
      reconciliation: report,
      quoteItems: store.quoteItems,
      invoiceItems: store.invoiceItems,
    });
  }

  if (body.action === "send_clarification" && body.clarification) {
    const req: ClarificationRequest = {
      clarificationId: `CLR-${Math.floor(1000 + Math.random() * 9000)}`,
      reportId: store.reconciliation.reportId,
      createdAt: new Date().toISOString(),
      createdBy: actor,
      status: "sent",
      recipientProvider: store.reconciliation.providerName,
      itemIds: body.clarification.itemIds,
      messageText: body.clarification.messageText,
      receiptId: `RCPT-${Date.now().toString(36).toUpperCase()}`,
    };
    store.reconciliation.clarifications.unshift(req);
    store.reconciliation.reviewState = "clarification_sent";
    store.reconciliation.timeline.unshift({
      timestamp: new Date().toISOString(),
      actor,
      event: `Sent neutral clarification request ${req.clarificationId} (${req.receiptId}).`,
    });
    return NextResponse.json({ reconciliation: store.reconciliation, clarification: req });
  }

  if (body.action === "provider_respond" && body.providerResponse) {
    const match = store.reconciliation.lineMatches.find(
      (m) =>
        m.quoteItem?.id === body.providerResponse?.targetItemId ||
        m.invoiceItem?.id === body.providerResponse?.targetItemId
    );
    if (match) {
      match.providerExplanation = {
        actor: "NetraJyoti Billing Desk (Meera Deshmukh)",
        timestamp: new Date().toISOString(),
        explanation: body.providerResponse.explanation,
        attachmentName: body.providerResponse.attachmentName,
      };
      match.classification = "Explained difference";
      match.note = "Provider explanation received; review response.";
    }
    if (store.reconciliation.clarifications[0]) {
      store.reconciliation.clarifications[0].status = "provider_replied";
    }
    store.reconciliation.reviewState = "provider_responded";
    store.reconciliation.timeline.unshift({
      timestamp: new Date().toISOString(),
      actor: "NetraJyoti Billing Desk",
      event: `Submitted explanation for item ${body.providerResponse.targetItemId}.`,
    });
    const report = recomputeStoreReconciliation();
    return NextResponse.json({ reconciliation: report });
  }

  if (body.action === "close_case" && body.resolution) {
    store.reconciliation.reviewState = body.resolution;
    if (store.reconciliation.clarifications[0]) {
      store.reconciliation.clarifications[0].status = body.resolution;
    }
    store.reconciliation.timeline.unshift({
      timestamp: new Date().toISOString(),
      actor,
      event:
        body.resolution === "resolved"
          ? "Patient marked reconciliation case as resolved."
          : "Patient escalated case to human support review.",
    });
    return NextResponse.json({ reconciliation: store.reconciliation });
  }

  const report = recomputeStoreReconciliation();
  return NextResponse.json({ reconciliation: report });
}
