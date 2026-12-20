import { envelopeError, envelopeOk, makeRequestId } from "@/lib/backend/envelope";
import { appendAuditEvent, consumeConfirmationToken } from "@/lib/backend/events";
import { getStore } from "@/lib/store";
import type { BookingRecord, CarePlanMilestone } from "@/lib/types";

export async function POST(request: Request) {
  const requestId = makeRequestId();
  try {
    const body = (await request.json()) as { confirmation_token?: string };
    if (!body.confirmation_token) {
      return envelopeError(
        400,
        "VALIDATION_ERROR",
        "Field 'confirmation_token' is required.",
        { field: "confirmation_token", requestId }
      );
    }

    const store = getStore();
    const check = consumeConfirmationToken({
      token: body.confirmation_token,
      actingUserId: store.session.userId,
    });

    if (!check.ok) {
      return envelopeError(409, "STATE_CONFLICT", check.reason, { requestId });
    }

    const actor = store.session.actingOnBehalfOf
      ? `${store.session.userName} (Caregiver)`
      : store.session.userName;

    let result: Record<string, unknown> = { tool_name: check.toolName, confirmed: true };

    if (check.toolName === "create_care_plan") {
      const preview = check.payload as {
        treatmentService: string;
        totalIndicativeBudget: number;
        milestones: { title: string; type: CarePlanMilestone["type"]; targetDate: string }[];
      };
      store.carePlan.treatmentService = preview.treatmentService;
      store.carePlan.totalIndicativeBudget = preview.totalIndicativeBudget;
      store.carePlan.milestones = preview.milestones.map((m, idx) => ({
        id: `ms-v1-${Date.now().toString(36)}-${idx}`,
        title: m.title,
        type: m.type,
        targetDate: m.targetDate,
        status: "scheduled",
        owner: actor,
      }));
      result = { object_id: store.carePlan.planId, status: "saved" };
    } else if (check.toolName === "book_appointment") {
      const draft = check.payload as {
        providerId: string;
        providerName: string;
        service: string;
        slot: string;
        feeEstimate: number;
        cancellationTerms: string;
      };
      const booking: BookingRecord = {
        bookingReference: `BK-${Math.floor(100000 + Math.random() * 900000)}`,
        providerId: draft.providerId,
        providerName: draft.providerName,
        service: draft.service,
        slot: draft.slot,
        feeEstimate: draft.feeEstimate,
        cancellationTerms: draft.cancellationTerms,
        status: "confirmed",
        createdAt: new Date().toISOString(),
        bookedBy: actor,
        forPatient: store.session.actingOnBehalfOf?.patientName ?? store.session.userName,
      };
      store.bookings.unshift(booking);
      result = { object_id: booking.bookingReference, status: "confirmed", booking };
    }

    appendAuditEvent({
      actorId: store.session.userId,
      actorRole: store.session.role,
      action: `${check.toolName}.confirmed`,
      resource: String(result.object_id ?? "action"),
      outcome: "executed",
      reason: "Single-use confirmation token verified and consumed.",
      requestId,
    });

    return envelopeOk(result, { requestId });
  } catch {
    return envelopeError(400, "VALIDATION_ERROR", "Invalid confirmation request.", { requestId });
  }
}
