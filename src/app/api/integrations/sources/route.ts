import { NextResponse } from "next/server";
import { getDataSources } from "@/lib/intelligence/public-integrations";

export async function GET() {
  const sources = getDataSources();
  return NextResponse.json({ sources, total: sources.length });
}
