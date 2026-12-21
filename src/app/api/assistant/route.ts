import { NextResponse } from "next/server";
import { runUniversalAgentTurn, type ConversationMessageInput } from "@/lib/agent/tool-orchestrator";
import { getCapabilityInventory } from "@/lib/agent/tool-registry";
import { getStore } from "@/lib/store";
import type { AppLanguage, BookingRecord, CarePlanMilestone } from "@/lib/types";

export async function GET() {
  return NextResponse.json(
    {
      capabilities: getCapabilityInventory(),
      count: getCapabilityInventory().length,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      query: string;
      preferredLanguage?: AppLanguage;
      attachedDocumentId?: string;
      conversationHistory?: ConversationMessageInput[];
      mapContext?: {
        lastFilters?: {
          specialty?: string;
          type?: string;
          maxPrice?: number;
          empanelledOnly?: boolean;
          emergencyOnly?: boolean;
        };
        lastProviderIds?: string[];
        userLocation?: { lat: number; lng: number } | null;
      };
    };

    if (!body.query || !body.query.trim()) {
      return NextResponse.json(
        {
          code: "EMPTY_QUERY",
          message: "Please type or speak a question for NIROPATH.",
          retriable: false,
          traceId: `tr_${Date.now()}`,
        },
        { status: 400 }
      );
    }

    const store = getStore();
    const result = await runUniversalAgentTurn({
      query: body.query,
      preferredLanguage: body.preferredLanguage ?? store.session.language,
      conversationHistory: body.conversationHistory,
      attachedDocumentId: body.attachedDocumentId,
      mapContext: body.mapContext,
    });

    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json(
      {
        code: "ASSISTANT_ERROR",
        message: "Unable to process assistant request right now.",
        retriable: true,
        traceId: `tr_${Date.now()}`,
      },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const store = getStore();
  const body = (await request.json()) as {
    toolName: "create_care_plan" | "add_reminder" | "book_appointment";
    payload: unknown;
  };

  const actor = store.session.actingOnBehalfOf
    ? `${store.session.userName} (Caregiver)`
    : store.session.userName;

  if (body.toolName === "create_care_plan") {
    const preview = body.payload as {
      treatmentService: string;
      totalIndicativeBudget: number;
      milestones: { title: string; type: CarePlanMilestone["type"]; targetDate: string }[];
    };
    store.carePlan.treatmentService = preview.treatmentService;
    store.carePlan.totalIndicativeBudget = preview.totalIndicativeBudget;
    store.carePlan.milestones = preview.milestones.map((m, idx) => ({
      id: `ms-ai-${Date.now().toString(36)}-${idx}`,
      title: m.title,
      type: m.type,
      targetDate: m.targetDate,
      status: "scheduled",
      owner: actor,
    }));
    store.carePlan.history.unshift({
      timestamp: new Date().toISOString(),
      actor,
      change: `Confirmed and saved AI care plan "${preview.treatmentService}".`,
    });

    return NextResponse.json({
      status: "success",
      objectId: store.carePlan.planId,
      message: `Care plan saved (${store.carePlan.planId}) with ${store.carePlan.milestones.length} milestones.`,
      deepLink: "/care-plan",
    });
  }

  if (body.toolName === "add_reminder") {
    const rem = body.payload as {
      title: string;
      datetime: string;
      channel: "in-app" | "email" | "sms";
    };
    const remId = `rem-${Date.now().toString(36)}`;
    store.carePlan.reminders.unshift({
      id: remId,
      title: rem.title,
      datetime: rem.datetime,
      channel: rem.channel,
      timezone: "Asia/Kolkata",
      permissionGranted: true,
    });
    return NextResponse.json({
      status: "success",
      objectId: remId,
      message: `Reminder scheduled (${remId}).`,
      deepLink: "/care-plan",
    });
  }

  if (body.toolName === "book_appointment") {
    const draft = body.payload as {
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
    return NextResponse.json({
      status: "success",
      objectId: booking.bookingReference,
      message: `Appointment confirmed at ${booking.providerName} for ${booking.slot}. Reference: ${booking.bookingReference}.`,
      deepLink: "/appointments",
      booking,
    });
  }

  return NextResponse.json(
    {
      code: "UNSUPPORTED_ACTION",
      message: "Unsupported action confirmation.",
      retriable: false,
      traceId: `tr_${Date.now()}`,
    },
    { status: 400 }
  );
}
