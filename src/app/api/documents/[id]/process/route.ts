import { NextResponse } from "next/server";
import { getDocumentOwnerContext } from "@/lib/documents/document-access";
import { processMedicalDocument } from "@/lib/medical-ocr/ocr-service";
import { saveExtraction } from "@/lib/medical-ocr/ocr-persistence";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await getDocumentOwnerContext();
  if (!auth) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Authentication required." }, { status: 401 });
  const { id } = await context.params;
  let allowExternalAi = false;
  if (request.headers.get("content-type")?.includes("multipart/form-data")) {
    const form = await request.formData();
    allowExternalAi = form.get("allowExternalAi") === "true";
  } else if (request.headers.get("content-type")?.includes("application/json")) {
    const body = await request.json().catch(() => ({})) as { allowExternalAi?: boolean };
    allowExternalAi = body.allowExternalAi === true;
  }

  try {
    const result = await processMedicalDocument({
      ownerUserId: auth.ownerUserId,
      documentId: id,
      allowExternalAi,
    });
    if (!result) return NextResponse.json({ code: "NOT_FOUND", message: "Document not found." }, { status: 404 });
    await saveExtraction(auth.ownerUserId, result);
    return NextResponse.json({
      extraction: result,
      disclosure: allowExternalAi
        ? "External AI processing was authorized for this request."
        : "Local OCR processing only. No medical document content was sent to an external AI provider.",
    });
  } catch {
    return NextResponse.json({ code: "PROCESSING_FAILED", message: "Document processing could not be completed. The original document remains available." }, { status: 422 });
  }
}
