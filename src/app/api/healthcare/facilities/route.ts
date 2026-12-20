import { NextResponse } from "next/server";
import { getRealDataRegistry } from "@/lib/real-data/registry";

export async function GET() {
  const reg = getRealDataRegistry();
  return NextResponse.json({
    facilities: reg.partnerFacilities.filter((f) => f.approvalStatus === "approved"),
    provenance:
      "Verified Partner Hub records only. Use /api/location/nearby?lat=...&lng=...&radiusKm=... for live OpenStreetMap Overpass facility discovery.",
  });
}
