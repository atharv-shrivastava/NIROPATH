import { NextResponse } from "next/server";
import { assessHealthcareClaim, listTrustReports } from "@/lib/intelligence/trust-credibility";

export async function GET() {
  return NextResponse.json({ reports: listTrustReports() });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    text?: string;
    inputType?: "text_claim" | "advertisement" | "url" | "document";
  };
  if (!body.text?.trim()) {
    return NextResponse.json({ message: "Claim text is required." }, { status: 400 });
  }
  const report = assessHealthcareClaim({
    text: body.text,
    inputType: body.inputType ?? "text_claim",
  });
  return NextResponse.json({ report });
}
