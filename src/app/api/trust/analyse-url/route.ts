import { NextResponse } from "next/server";
import { assessHealthcareClaim } from "@/lib/intelligence/trust-credibility";

export async function POST(request: Request) {
  const body = (await request.json()) as { url?: string; excerpt?: string };
  if (!body.url?.trim()) {
    return NextResponse.json({ message: "URL is required." }, { status: 400 });
  }
  const report = assessHealthcareClaim({
    text: `${body.url} ${body.excerpt ?? ""}`.trim(),
    inputType: "url",
  });
  return NextResponse.json({
    report,
    fetchNotice: "Live outbound URL fetching is disabled in this sandboxed build; paste the claim excerpt for full offline corpus review.",
  });
}
