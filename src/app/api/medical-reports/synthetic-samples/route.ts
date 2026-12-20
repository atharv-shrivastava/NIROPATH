import { NextResponse } from "next/server";
import { getMedicalReportsStore } from "@/lib/intelligence/medical-reports";

export async function GET() {
  const reports = getMedicalReportsStore();
  return NextResponse.json({ samples: reports, count: reports.length });
}
