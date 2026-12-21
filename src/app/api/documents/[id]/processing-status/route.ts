import { NextResponse } from "next/server";
import { getDocumentOwnerContext } from "@/lib/documents/document-access";
import { getProcessingJobs } from "@/lib/documents/document-service";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await getDocumentOwnerContext();
  if (!auth) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Authentication required." }, { status: 401 });
  const { id } = await context.params;
  const jobs = await getProcessingJobs(auth.ownerUserId, id);
  if (jobs === null) return NextResponse.json({ code: "NOT_FOUND", message: "Document not found." }, { status: 404 });
  return NextResponse.json({ jobs });
}
