import { NextResponse } from "next/server";
import { triggerSourceSync } from "@/lib/intelligence/public-integrations";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { sourceId?: string };
  const result = triggerSourceSync(body.sourceId);
  return NextResponse.json(result, { status: result.ok ? 200 : 404 });
}
