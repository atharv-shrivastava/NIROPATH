import { NextResponse } from "next/server";
import { getDocumentOwnerContext } from "@/lib/documents/document-access";
import { retryDocument } from "@/lib/documents/document-service";
import { processMedicalDocument } from "@/lib/medical-ocr/ocr-service";
import { saveExtraction } from "@/lib/medical-ocr/ocr-persistence";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await getDocumentOwnerContext();
  if (!auth) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Authentication required." }, { status: 401 });
  const { id } = await context.params;
  const document = await retryDocument(auth.ownerUserId, id);
  if (!document) return NextResponse.json({ code: "NOT_FOUND", message: "Document not found." }, { status: 404 });
  try {
    const extraction = await processMedicalDocument({ ownerUserId: auth.ownerUserId, documentId: id, allowExternalAi: false });
    if (extraction) await saveExtraction(auth.ownerUserId, extraction);
    return NextResponse.json({ document, extraction });
  } catch {
    return NextResponse.json({ code: "RETRY_FAILED", message: "Processing could not be retried.", retriable: true }, { status: 422 });
  }
}
