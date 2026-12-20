import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import type { CarePlanMilestone } from "@/lib/types";

export async function GET() {
  const store = getStore();
  return NextResponse.json({ carePlan: store.carePlan });
}

export async function POST(request: Request) {
  const store = getStore();
  const actor = store.session.actingOnBehalfOf
    ? `${store.session.userName} (Caregiver)`
    : store.session.userName;

  const body = (await request.json()) as {
    action:
      | "toggle_milestone"
      | "add_milestone"
      | "add_reminder"
      | "add_delegate"
      | "revoke_delegate"
      | "save_plan_preview";
    milestoneId?: string;
    milestone?: { title: string; type: CarePlanMilestone["type"]; targetDate: string };
    reminder?: { title: string; datetime: string; channel: "in-app" | "email" | "sms" };
    delegate?: { name: string; relationship: string; scope: string[] };
    delegateName?: string;
    planPreview?: {
      treatmentService: string;
      totalIndicativeBudget: number;
      milestones: { title: string; type: CarePlanMilestone["type"]; targetDate: string }[];
    };
  };

  if (body.action === "toggle_milestone" && body.milestoneId) {
    const ms = store.carePlan.milestones.find((m) => m.id === body.milestoneId);
    if (ms) {
      ms.status = ms.status === "completed" ? "scheduled" : "completed";
      store.carePlan.history.unshift({
        timestamp: new Date().toISOString(),
        actor,
        change: `Marked "${ms.title}" as ${ms.status}.`,
      });
    }
  } else if (body.action === "add_milestone" && body.milestone) {
    const ms: CarePlanMilestone = {
      id: `ms-${Date.now().toString(36)}`,
      title: body.milestone.title,
      type: body.milestone.type,
      targetDate: body.milestone.targetDate,
      status: "scheduled",
      owner: actor,
    };
    store.carePlan.milestones.push(ms);
    store.carePlan.history.unshift({
      timestamp: new Date().toISOString(),
      actor,
      change: `Added milestone "${ms.title}".`,
    });
  } else if (body.action === "add_reminder" && body.reminder) {
    store.carePlan.reminders.unshift({
      id: `rem-${Date.now().toString(36)}`,
      title: body.reminder.title,
      datetime: body.reminder.datetime,
      channel: body.reminder.channel,
      timezone: "Asia/Kolkata",
      permissionGranted: true,
    });
    store.carePlan.history.unshift({
      timestamp: new Date().toISOString(),
      actor,
      change: `Added reminder "${body.reminder.title}".`,
    });
  } else if (body.action === "add_delegate" && body.delegate) {
    store.carePlan.delegates.push({ ...body.delegate, active: true });
    store.carePlan.history.unshift({
      timestamp: new Date().toISOString(),
      actor,
      change: `Granted delegated scope to ${body.delegate.name}.`,
    });
  } else if (body.action === "revoke_delegate" && body.delegateName) {
    const del = store.carePlan.delegates.find((d) => d.name === body.delegateName);
    if (del) {
      del.active = false;
      store.carePlan.history.unshift({
        timestamp: new Date().toISOString(),
        actor,
        change: `Revoked caregiver delegation for ${del.name}.`,
      });
    }
  } else if (body.action === "save_plan_preview" && body.planPreview) {
    store.carePlan.treatmentService = body.planPreview.treatmentService;
    store.carePlan.totalIndicativeBudget = body.planPreview.totalIndicativeBudget;
    store.carePlan.milestones = body.planPreview.milestones.map((m, idx) => ({
      id: `ms-ai-${idx + 1}`,
      title: m.title,
      type: m.type,
      targetDate: m.targetDate,
      status: "scheduled",
      owner: actor,
    }));
    store.carePlan.history.unshift({
      timestamp: new Date().toISOString(),
      actor,
      change: `Saved AI-drafted care plan "${body.planPreview.treatmentService}".`,
    });
  }

  return NextResponse.json({ carePlan: store.carePlan });
}
