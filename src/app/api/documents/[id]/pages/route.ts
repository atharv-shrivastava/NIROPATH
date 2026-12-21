import { NextResponse } from "next/server";
import { getDocumentOwnerContext } from "@/lib/documents/document-access";
import { getDocument } from "@/lib/documents/document-service";
import { getExtraction } from "@/lib/medical-ocr/ocr-persistence";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await getDocumentOwnerContext();
  if (!auth) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Authentication required." }, { status: 401 });
  const { id } = await context.params;
  const document = await getDocument(auth.ownerUserId, id);
  if (!document) return NextResponse.json({ code: "NOT_FOUND", message: "Document not found." }, { status: 404 });
  const extraction = await getExtraction(auth.ownerUserId, id);
  if (extraction) {
    return NextResponse.json({ pages: extraction.pages, count: extraction.pages.length });
  }
  return NextResponse.json({
    pages: [],
    count: 0,
    note: "OCR page analysis is not implemented. The original document is available through the file endpoint.",
  });
}
