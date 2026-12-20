import { NextResponse } from "next/server";
import { getRealDataSources } from "@/lib/real-data/registry";

export async function GET() {
  const sources = getRealDataSources();
  return NextResponse.json({
    sources,
    total: sources.length,
    attributionRequired: "© OpenStreetMap contributors (ODbL)",
  });
}
