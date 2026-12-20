import { NextResponse } from "next/server";
import { getMedicalReportsStore, summariseMedicalReport } from "@/lib/intelligence/medical-reports";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const report = getMedicalReportsStore().find((r) => r.reportId === id);
  if (!report) {
    return NextResponse.json({ message: "Report not found." }, { status: 404 });
  }
  return NextResponse.json({ summary: summariseMedicalReport(report) });
}
