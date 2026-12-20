import { NextResponse } from "next/server";
import { getRealDataRegistry, getRealDataSources } from "@/lib/real-data/registry";

export async function GET() {
  const sources = getRealDataSources();
  const reg = getRealDataRegistry();
  return NextResponse.json({
    sourcesSummary: {
      total: sources.length,
      connected: sources.filter((s) => s.status === "connected" || s.status === "local_database").length,
      apiKeyRequired: sources.filter((s) => s.status === "api_key_required").length,
      noPublicApiLinkWorkflow: sources.filter((s) => s.status === "no_public_api_link_workflow").length,
      degraded: sources.filter((s) => s.status === "degraded").length,
    },
    syncJobs: reg.syncJobs.slice(0, 20),
    partnerCounts: {
      totalFacilities: reg.partnerFacilities.length,
      approvedFacilities: reg.partnerFacilities.filter((f) => f.approvalStatus === "approved").length,
      pendingFacilities: reg.partnerFacilities.filter((f) => f.approvalStatus === "pending_review").length,
      totalPrices: reg.partnerPrices.length,
      verifiedPrices: reg.partnerPrices.filter((p) => p.verificationStatus === "verified").length,
      pendingPrices: reg.partnerPrices.filter((p) => p.verificationStatus === "pending_review").length,
    },
  });
}
