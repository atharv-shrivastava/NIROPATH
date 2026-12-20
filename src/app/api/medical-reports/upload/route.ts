import { NextResponse } from "next/server";
import { ingestUploadedReport } from "@/lib/intelligence/medical-reports";
import { validateUploadFile } from "@/lib/intelligence/ocr-engine";
import { logPrivacyEvent } from "@/lib/intelligence/privacy";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    fileName?: string;
    fileSizeBytes?: number;
    mimeType?: string;
    rawText?: string;
    title?: string;
  };

  const check = validateUploadFile({
    fileName: body.fileName ?? "",
    fileSizeBytes: body.fileSizeBytes,
    mimeType: body.mimeType,
  });
  if (!check.valid) {
    return NextResponse.json({ code: "INVALID_UPLOAD", message: check.error }, { status: 400 });
  }

  const report = ingestUploadedReport({
    ownerUserId: "patient",
    fileName: body.fileName!,
    rawText: body.rawText,
    title: body.title,
  });
  logPrivacyEvent({
    actorId: "patient",
    actorRole: "patient",
    resource: report.reportId,
    action: "write",
    outcome: "allowed",
    note: "Uploaded medical report processed via shared OCR engine.",
  });

  return NextResponse.json({ report }, { status: 201 });
}
