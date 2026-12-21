import { NextResponse } from "next/server";
import { resolveAuthContextFromSession } from "@/lib/agent/tool-permissions";
import {
  ALL_SHARE_CATEGORIES,
  createMedicalShareSession,
  listPatientShareSessions,
  type ShareAccessDuration,
  type ShareCategory,
  type ShareHistoryRangePreset,
} from "@/lib/sharing/share-store";
import { getStore } from "@/lib/store";

export async function GET() {
  const ctx = resolveAuthContextFromSession(getStore().session);
  const sessions = listPatientShareSessions(ctx.userId);
  return NextResponse.json(
    { sessions },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  try {
    const store = getStore();
    const ctx = resolveAuthContextFromSession(store.session);

    if (ctx.role !== "patient" && ctx.role !== "caregiver") {
      return NextResponse.json(
        { code: "FORBIDDEN", message: "Only patients or authorized caregivers can generate medical history QR shares." },
        { status: 403 }
      );
    }

    const body = (await request.json()) as {
      historyRangePreset?: ShareHistoryRangePreset;
      customFrom?: string;
      customTo?: string;
      categories?: string[];
      accessDuration?: ShareAccessDuration;
      recipientLabel?: string;
      allowDownloadPrint?: boolean;
      sharePatientName?: boolean;
      shareAgeLabel?: string;
    };

    const allowedPresets: ShareHistoryRangePreset[] = ["7d", "30d", "6m", "1y", "3y", "custom", "all"];
    const allowedDurations: ShareAccessDuration[] = ["15m", "30m", "1h", "6h", "24h"];

    const preset: ShareHistoryRangePreset =
      body.historyRangePreset && allowedPresets.includes(body.historyRangePreset)
        ? body.historyRangePreset
        : "1y";
    const duration: ShareAccessDuration =
      body.accessDuration && allowedDurations.includes(body.accessDuration)
        ? body.accessDuration
        : "30m";

    const categories: ShareCategory[] = Array.isArray(body.categories)
      ? body.categories.filter((c): c is ShareCategory =>
          ALL_SHARE_CATEGORIES.includes(c as ShareCategory)
        )
      : ["medical_reports", "blood_tests", "prescriptions", "report_comparisons"];

    const url = new URL(request.url);
    const origin = request.headers.get("origin") || `${url.protocol}//${url.host}`;

    const created = createMedicalShareSession({
      patientUserId: ctx.userId,
      patientDisplayName: ctx.userName,
      sharePatientName: body.sharePatientName,
      shareAgeLabel: body.shareAgeLabel,
      historyRangePreset: preset,
      customFrom: body.customFrom,
      customTo: body.customTo,
      categories,
      accessDuration: duration,
      recipientLabel: body.recipientLabel,
      allowDownloadPrint: body.allowDownloadPrint,
      originUrl: origin,
    });

    return NextResponse.json(created, {
      status: 201,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch {
    return NextResponse.json(
      { code: "SHARE_CREATE_ERROR", message: "Unable to create temporary QR sharing session." },
      { status: 500 }
    );
  }
}
