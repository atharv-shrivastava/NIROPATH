import { NextResponse } from "next/server";
import {
  predictHealthcareCostML,
  type CityKey,
  type HospitalTier,
  type ProcedureCategory,
  type RoomCategory,
} from "@/lib/intelligence/cost-ml";
import { getRealDataRegistry } from "@/lib/real-data/registry";
import { OFFICIAL_EXTERNAL_URLS } from "@/lib/real-data/types";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    procedureCategory?: ProcedureCategory;
    city?: CityKey;
    hospitalTier?: HospitalTier;
    roomCategory?: RoomCategory;
    lengthOfStayDays?: number;
    complexityScore?: number;
    demonstrationMode?: boolean;
  };

  const verifiedPrices = getRealDataRegistry().partnerPrices.filter(
    (p) => p.verificationStatus === "verified"
  );

  // Per Real-Data Policy (Part 6): do NOT pretend a synthetic-trained model is a real market prediction
  const prediction = body.demonstrationMode
    ? predictHealthcareCostML({
        procedureCategory: body.procedureCategory ?? "cataract_surgery",
        city: body.city ?? "bhopal",
        hospitalTier: body.hospitalTier ?? "mid_tier_private",
        roomCategory: body.roomCategory ?? "twin_sharing",
        lengthOfStayDays: Math.max(0, Math.min(30, Number(body.lengthOfStayDays ?? 1))),
        complexityScore: Math.max(1, Math.min(3, Number(body.complexityScore ?? 1))),
      })
    : null;

  return NextResponse.json({
    predictionStatus:
      verifiedPrices.length >= 10
        ? "verified_data_supported"
        : "insufficient_verified_real_data",
    verifiedMarketRecordsCount: verifiedPrices.length,
    availableProviderPrices: verifiedPrices,
    officialReferenceSchedules: [
      {
        name: "CGHS Approved Rates Schedule (Reference Only)",
        url: OFFICIAL_EXTERNAL_URLS.cghsApprovedRates,
      },
      {
        name: "NHA PM-JAY HEM Portal",
        url: OFFICIAL_EXTERNAL_URLS.pmjayHemSearch,
      },
    ],
    message:
      verifiedPrices.length < 10
        ? "Reliable real-world cost prediction is currently unavailable because insufficient verified local tariff records exist in the database. Available verified provider prices and official reference schedule links are listed separately."
        : "Generated using verified local data.",
    prediction,
  });
}
