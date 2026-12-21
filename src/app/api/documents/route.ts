import { NextResponse } from "next/server";
import { getDocumentOwnerContext } from "@/lib/documents/document-access";
import { listDocuments } from "@/lib/documents/document-service";

export async function GET(request: Request) {
  const context = await getDocumentOwnerContext();
  if (!context) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Authentication required." }, { status: 401 });

  const documents = await listDocuments(context.ownerUserId);
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim().toLowerCase();
  const category = searchParams.get("category");
  const status = searchParams.get("status");
  const format = searchParams.get("format");
  const reportDateFrom = searchParams.get("reportDateFrom");
  const reportDateTo = searchParams.get("reportDateTo");
  const uploadDateFrom = searchParams.get("uploadDateFrom");
  const uploadDateTo = searchParams.get("uploadDateTo");
  let filtered = documents;
  if (search) {
    filtered = filtered.filter((document) =>
      [document.documentName, document.category, document.healthcareProvider, document.doctorName, document.reportDate]
        .some((value) => value?.toLowerCase().includes(search))
    );
  }
  if (category) filtered = filtered.filter((document) => document.category === category);
  if (status) filtered = filtered.filter((document) => document.status === status);
  if (format) filtered = filtered.filter((document) => document.format === format.toUpperCase());
  if (reportDateFrom) filtered = filtered.filter((document) => Boolean(document.reportDate && document.reportDate >= reportDateFrom));
  if (reportDateTo) filtered = filtered.filter((document) => Boolean(document.reportDate && document.reportDate <= reportDateTo));
  if (uploadDateFrom) filtered = filtered.filter((document) => document.uploadedAt.slice(0, 10) >= uploadDateFrom);
  if (uploadDateTo) filtered = filtered.filter((document) => document.uploadedAt.slice(0, 10) <= uploadDateTo);
  const sort = searchParams.get("sort") ?? "uploaded-desc";
  filtered.sort((a, b) => {
    if (sort === "uploaded-asc") return a.uploadedAt.localeCompare(b.uploadedAt);
    if (sort === "report-desc") return (b.reportDate ?? "").localeCompare(a.reportDate ?? "");
    if (sort === "report-asc") return (a.reportDate ?? "").localeCompare(b.reportDate ?? "");
    if (sort === "name-asc") return a.documentName.localeCompare(b.documentName);
    return b.uploadedAt.localeCompare(a.uploadedAt);
  });
  return NextResponse.json({ documents: filtered, count: filtered.length });
}
