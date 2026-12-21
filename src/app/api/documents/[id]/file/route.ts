import { NextResponse } from "next/server";
import { getDocumentOwnerContext } from "@/lib/documents/document-access";
import { getDocument, getDocumentFile } from "@/lib/documents/document-service";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await getDocumentOwnerContext();
  if (!auth) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Authentication required." }, { status: 401 });
  const { id } = await context.params;
  const document = await getDocument(auth.ownerUserId, id);
  if (!document) return NextResponse.json({ code: "NOT_FOUND", message: "Document not found." }, { status: 404 });
  const bytes = await getDocumentFile(document);
  if (!bytes) return NextResponse.json({ code: "STORAGE_MISSING", message: "The original file is unavailable." }, { status: 404 });
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": document.mimeType,
      "Content-Length": String(bytes.length),
      "Content-Disposition": `inline; filename="${document.originalFileName.replace(/["\r\n]/g, "_")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
