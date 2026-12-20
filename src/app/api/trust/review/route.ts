import { NextResponse } from "next/server";
import { recordHumanTrustReview } from "@/lib/intelligence/trust-credibility";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    reportId?: string;
    decision?: "confirmed" | "overridden";
    note?: string;
  };
  if (!body.reportId || !body.decision) {
    return NextResponse.json({ message: "reportId and decision are required." }, { status: 400 });
  }
  const updated = recordHumanTrustReview({
    reportId: body.reportId,
    decision: body.decision,
    note: body.note ?? "Reviewed by human moderator.",
  });
  if (!updated) return NextResponse.json({ message: "Report not found." }, { status: 404 });
  return NextResponse.json({ report: updated });
}
