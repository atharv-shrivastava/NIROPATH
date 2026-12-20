import { NextResponse } from "next/server";
import { runSharedOcrPipeline, validateUploadFile, type DocCategory } from "@/lib/intelligence/ocr-engine";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    fileName?: string;
    fileSizeBytes?: number;
    mimeType?: string;
    rawText?: string;
    forcedType?: DocCategory;
  };

  const check = validateUploadFile({
    fileName: body.fileName ?? "",
    fileSizeBytes: body.fileSizeBytes,
    mimeType: body.mimeType,
  });
  if (!check.valid) {
    return NextResponse.json({ code: "INVALID_FILE", message: check.error }, { status: 400 });
  }

  const result = runSharedOcrPipeline({
    fileName: body.fileName!,
    fileSizeBytes: body.fileSizeBytes,
    mimeType: body.mimeType,
    rawText: body.rawText,
    forcedType: body.forcedType,
  });
  return NextResponse.json({ result });
}
