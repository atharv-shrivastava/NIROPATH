import { runAssistantQuery } from "@/lib/assistant-engine";
import { envelopeError, envelopeOk, makeRequestId } from "@/lib/backend/envelope";
import {
  appendAuditEvent,
  emitOutboxEvent,
  issueConfirmationToken,
} from "@/lib/backend/events";
import { getStore } from "@/lib/store";
import type { AppLanguage } from "@/lib/types";

export async function POST(request: Request) {
  const requestId = makeRequestId();
  try {
    const body = (await request.json()) as {
      query?: string;
      preferred_language?: AppLanguage;
      attached_document_id?: string;
    };

    if (!body.query || !body.query.trim()) {
      return envelopeError(400, "VALIDATION_ERROR", "Field 'query' is required.", {
        field: "query",
        requestId,
      });
    }

    const store = getStore();
    const res = runAssistantQuery({
      query: body.query,
      preferredLanguage: body.preferred_language ?? store.session.language,
      attachedDocumentId: body.attached_document_id,
    });

    // Issue single-use confirmation token for R2/R3 actions requiring confirmation
    let confirmationToken: string | undefined;
    if (res.action.confirmationRequired) {
      confirmationToken = issueConfirmationToken({
        toolName: res.action.toolName,
        actingUserId: store.session.userId,
        payload:
          res.data?.bookingDraft ??
          res.data?.planPreview ??
          res.data?.reminderDraft ??
          {},
      });
    }

    emitOutboxEvent({
      type: "assistant.tool.completed",
      correlationId: requestId,
      payload: {
        tool_name: res.action.toolName,
        status: res.action.status,
        risk_level: res.action.riskLevel,
      },
    });
    appendAuditEvent({
      actorId: store.session.userId,
      actorRole: store.session.role,
      action: res.action.toolName,
      resource: res.action.resultRef ?? "assistant_turn",
      outcome: res.action.status === "blocked" ? "blocked" : "executed",
      reason: res.action.summary,
      requestId,
    });

    return envelopeOk(
      {
        ...res,
        confirmation_token: confirmationToken ?? null,
        avatar_events: [
          "listening",
          "thinking",
          res.emergencyDetected
            ? "emergency"
            : res.action.confirmationRequired
            ? "confirmation"
            : "speaking",
        ],
      },
      { requestId, locale: res.language }
    );
  } catch {
    return envelopeError(400, "VALIDATION_ERROR", "Malformed assistant turn request.", {
      requestId,
    });
  }
}
