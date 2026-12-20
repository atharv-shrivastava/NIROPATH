import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import type { AnalyticsEvent, AnalyticsEventName, UserRole } from "@/lib/types";

export async function GET() {
  const store = getStore();
  return NextResponse.json({ events: store.analytics.slice(0, 50) });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      name: AnalyticsEventName;
      route: string;
      role?: UserRole;
      meta?: Record<string, string | number | boolean>;
    };

    const store = getStore();
    const evt: AnalyticsEvent = {
      eventId: `evt-${Date.now().toString(36)}`,
      name: body.name,
      timestamp: new Date().toISOString(),
      route: body.route,
      role: body.role ?? store.session.role,
      // Data minimization: strip any accidental long text values
      meta: Object.fromEntries(
        Object.entries(body.meta ?? {}).map(([k, v]) => [
          k,
          typeof v === "string" ? v.slice(0, 64) : v,
        ])
      ),
    };

    store.analytics.unshift(evt);
    return NextResponse.json({ recorded: true, event: evt }, { status: 201 });
  } catch {
    return NextResponse.json(
      { code: "ANALYTICS_BAD_PAYLOAD", message: "Invalid analytics event.", retriable: false, traceId: `tr_${Date.now()}` },
      { status: 400 }
    );
  }
}
