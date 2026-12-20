import { NextResponse } from "next/server";
import {
  INDIA_COMPLIANCE_CHECKLIST,
  getPrivacyLogs,
  logPrivacyEvent,
  redactSensitiveText,
} from "@/lib/intelligence/privacy";
import { getStore } from "@/lib/store";

export async function GET() {
  const store = getStore();
  return NextResponse.json({
    consents: store.session.consents,
    accessLogs: getPrivacyLogs().slice(0, 20),
    complianceChecklist: INDIA_COMPLIANCE_CHECKLIST,
    prohibitions: [
      "No selling identifiable patient health records",
      "No using medical records for advertising targeting",
      "No pharmaceutical access to identifiable patient documents",
      "No cross-organisation private data access",
    ],
  });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    action?: "redact_preview" | "export_request" | "delete_request";
    text?: string;
  };

  if (body.action === "redact_preview") {
    return NextResponse.json(redactSensitiveText(body.text ?? ""));
  }

  if (body.action === "export_request" || body.action === "delete_request") {
    logPrivacyEvent({
      actorId: "patient",
      actorRole: "patient",
      resource: "patient_personal_data",
      action: body.action === "export_request" ? "export" : "delete",
      outcome: "allowed",
      note:
        body.action === "export_request"
          ? "Patient requested DPDP-aligned personal data export (demo receipt)."
          : "Patient requested deletion review for eligible stored records (demo receipt).",
    });
    return NextResponse.json({
      ok: true,
      requestId: `priv-${Date.now().toString(36)}`,
      status: "received",
      message:
        body.action === "export_request"
          ? "Data export request recorded in privacy audit log."
          : "Deletion request recorded in privacy audit log.",
    });
  }

  return NextResponse.json({ message: "Unsupported privacy action." }, { status: 400 });
}
