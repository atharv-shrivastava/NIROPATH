import { NextResponse } from "next/server";
import { compareMedicalReports, getMedicalReportsStore } from "@/lib/intelligence/medical-reports";

export async function POST(request: Request) {
  const body = (await request.json()) as { baseReportId?: string; newReportId?: string };
  const store = getMedicalReportsStore();
  const base = store.find((r) => r.reportId === body.baseReportId);
  const next = store.find((r) => r.reportId === body.newReportId);
  if (!base || !next) {
    return NextResponse.json(
      { code: "REPORT_NOT_FOUND", message: "Both baseReportId and newReportId must exist." },
      { status: 404 }
    );
  }
  return NextResponse.json({ comparison: compareMedicalReports(base, next) });
}
