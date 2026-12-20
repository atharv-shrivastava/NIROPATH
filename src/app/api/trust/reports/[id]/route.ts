import { NextResponse } from "next/server";
import { getTrustReportById } from "@/lib/intelligence/trust-credibility";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const report = getTrustReportById(id);
  if (!report) return NextResponse.json({ message: "Trust report not found." }, { status: 404 });
  return NextResponse.json({ report });
}
