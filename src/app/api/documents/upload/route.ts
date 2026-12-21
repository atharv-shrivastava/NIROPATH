import { NextResponse } from "next/server";
import { getDocumentOwnerContext } from "@/lib/documents/document-access";
import { uploadDocument } from "@/lib/documents/document-service";

export async function POST(request: Request) {
  const context = await getDocumentOwnerContext();
  if (!context) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Authentication required." }, { status: 401 });

  const form = await request.formData();
  const files = form.getAll("files").filter((value): value is File => value instanceof File);
  if (files.length === 0) {
    const single = form.get("file");
    if (single instanceof File) files.push(single);
  }
  if (files.length === 0) return NextResponse.json({ code: "NO_FILES", message: "No document files were provided." }, { status: 400 });

  const allowDuplicate = form.get("allowDuplicate") === "true";
  const uploaded: unknown[] = [];
  const duplicates: unknown[] = [];
  const failures: unknown[] = [];

  for (const file of files) {
    try {
      const result = await uploadDocument({
        ownerUserId: context.ownerUserId,
        file,
        documentName: String(form.get("documentName") ?? "").trim() || file.name,
        category: String(form.get("category") ?? "").trim() || undefined,
        reportDate: String(form.get("reportDate") ?? "").trim() || undefined,
        healthcareProvider: String(form.get("healthcareProvider") ?? "").trim() || undefined,
        doctorName: String(form.get("doctorName") ?? "").trim() || undefined,
        notes: String(form.get("notes") ?? "").trim() || undefined,
        allowDuplicate,
      });
      if (result.document) uploaded.push(result.document);
      else duplicates.push({ fileName: file.name, duplicateId: result.duplicateId });
    } catch (error) {
      failures.push({
        fileName: file.name,
        message: error instanceof Error ? error.message : "Upload could not be completed.",
      });
    }
  }

  return NextResponse.json({
    uploaded,
    duplicates,
    failures,
    count: uploaded.length,
  }, { status: failures.length > 0 && uploaded.length === 0 ? 400 : 201 });
}
