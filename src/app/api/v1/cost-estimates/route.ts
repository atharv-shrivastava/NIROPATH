import { computeCostEstimateV1 } from "@/lib/backend/cost-model";
import { envelopeError, envelopeOk, makeRequestId } from "@/lib/backend/envelope";
import { appendAuditEvent, emitOutboxEvent } from "@/lib/backend/events";
import { getStore } from "@/lib/store";

export async function POST(request: Request) {
  const requestId = makeRequestId();
  try {
    const body = (await request.json()) as {
      procedure?: string;
      room_category?: string;
      city?: string;
      locale?: string;
    };

    if (!body.procedure || body.procedure.trim().length < 2) {
      return envelopeError(
        400,
        "VALIDATION_ERROR",
        "Field 'procedure' is required (minimum 2 characters).",
        { field: "procedure", requestId }
      );
    }

    const estimate = computeCostEstimateV1({
      procedureQuery: body.procedure,
      roomCategory: body.room_category,
      city: body.city,
    });

    const store = getStore();
    emitOutboxEvent({
      type: "cost.model.prediction.completed",
      correlationId: requestId,
      payload: {
        estimate_id: estimate.estimate_id,
        status: estimate.status,
        model_version: estimate.model_version,
      },
    });
    appendAuditEvent({
      actorId: store.session.userId,
      actorRole: store.session.role,
      action: "cost.estimate",
      resource: estimate.estimate_id,
      outcome: "executed",
      reason: `Computed indicative estimate (${estimate.status})`,
      requestId,
    });

    if (estimate.status === "insufficient_data" && estimate.line_items.length === 0) {
      return envelopeError(
        422,
        "INSUFFICIENT_DATA",
        estimate.warnings[0] ?? "Insufficient reference data to generate an estimate.",
        { warnings: estimate.warnings, requestId, locale: body.locale }
      );
    }

    return envelopeOk(estimate, {
      requestId,
      locale: body.locale ?? "en-IN",
      warnings: estimate.warnings,
    });
  } catch {
    return envelopeError(400, "VALIDATION_ERROR", "Malformed JSON request body.", { requestId });
  }
}
