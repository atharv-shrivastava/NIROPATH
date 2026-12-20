import { NextResponse } from "next/server";
import { getCostDatasetCoverage } from "@/lib/intelligence/cost-ml";

export async function GET() {
  return NextResponse.json({ coverage: getCostDatasetCoverage() });
}
