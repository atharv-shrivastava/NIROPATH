import { NextResponse } from "next/server";
import { assessHealthcareClaim } from "@/lib/intelligence/trust-credibility";

export async function POST(request: Request) {
  const body = (await request.json()) as { fileName?: string; extractedText?: string };
  if (!body.extractedText?.trim()) {
    return NextResponse.json({ message: "extractedText is required." }, { status: 400 });
  }
  const report = assessHealthcareClaim({
    text: body.extractedText,
    inputType: "document",
  });
  return NextResponse.json({ fileName: body.fileName ?? "uploaded_document", report });
}
