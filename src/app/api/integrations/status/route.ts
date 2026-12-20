import { NextResponse } from "next/server";
import { getDataSources, getSyncLog } from "@/lib/intelligence/public-integrations";

export async function GET() {
  const sources = getDataSources();
  return NextResponse.json({
    liveCount: sources.filter((s) => s.integrationStatus === "live_open_tiles").length,
    snapshotCount: sources.filter((s) => s.integrationStatus === "reference_snapshot").length,
    authRequiredAdapters: sources.filter((s) => s.integrationStatus === "adapter_ready_auth_required").length,
    staleCount: sources.filter((s) => s.freshness === "stale").length,
    syncLog: getSyncLog().slice(0, 15),
  });
}
