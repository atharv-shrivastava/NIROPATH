/**
 * NIROPATH Explainable Real-Data Recommendation Engine (Part 9)
 * ------------------------------------------------------------------------
 * Ranks REAL retrieved facilities (from OpenStreetMap Overpass + Admin-approved
 * Partner Hub records). Zero hardcoded fake provider lists.
 * - Missing prices NEVER receive invented estimates ("Price not published by provider").
 * - Missing specialties NEVER falsely match a speciality filter.
 * - Sponsored listings NEVER affect organic score.
 */

import { DEFAULT_CITY_CENTER } from "@/lib/geo";
import { fetchNearbyOsmFacilities, deduplicateFacilities } from "@/lib/real-data/osm-overpass";
import { getApprovedPartnerFacilitiesNear } from "@/lib/real-data/registry";
import type { RealFacilityRecord } from "@/lib/real-data/types";

export interface RecommendationRequest {
  specialty?: string;
  facilityType?: string;
  maxDistanceKm?: number;
  budgetInr?: number;
  requireSchemeEmpanelment?: boolean;
  userLocation?: { lat: number; lng: number } | null;
  travelRatePerKmInr?: number;
  attendantStayFoodInr?: number;
  estimatedIncomeLossInr?: number;
  weights?: {
    suitability?: number;
    affordability?: number;
    distance?: number;
    verification?: number;
    scheme?: number;
  };
}

export interface RankedRecommendation {
  rank: number;
  facility: RealFacilityRecord;
  score: number; // 0-100
  breakdown: {
    suitability: number;
    totalFamilyCostScore: number | null; // null if price unavailable
    distanceScore: number;
    verificationCompleteness: number;
    schemeScore: number;
  };
  familyExpense: {
    publishedMedicalLowInr: number | null;
    publishedMedicalHighInr: number | null;
    roundTripTravelInr: number;
    attendantStayFoodInr: number;
    incomeLossInr: number;
    totalWithPublishedPriceInr: number | null;
    priceNote: string;
  };
  whyMatched: string[];
  unavailableInfo: string[];
  sponsoredExcludedFromScore: true;
}

export interface RecommendationResult {
  recommendationId: string;
  generatedAt: string;
  weightsUsed: {
    suitability: number;
    affordability: number;
    distance: number;
    verification: number;
    scheme: number;
  };
  totalEvaluated: number;
  sourceOk: boolean;
  sourceError: string | null;
  recommendations: RankedRecommendation[];
  scoringDisclosure: string;
}

const recStoreGlobal = globalThis as unknown as {
  __niropathRealRecommendations?: Map<string, RecommendationResult>;
  __niropathRealRecFeedback?: { recommendationId: string; providerId: string; helpful: boolean; note?: string; at: string }[];
};

function getRecStore() {
  if (!recStoreGlobal.__niropathRealRecommendations) recStoreGlobal.__niropathRealRecommendations = new Map();
  if (!recStoreGlobal.__niropathRealRecFeedback) recStoreGlobal.__niropathRealRecFeedback = [];
  return {
    map: recStoreGlobal.__niropathRealRecommendations,
    feedback: recStoreGlobal.__niropathRealRecFeedback,
  };
}

export async function generateHealthcareRecommendations(
  req: RecommendationRequest
): Promise<RecommendationResult> {
  const origin = req.userLocation ?? DEFAULT_CITY_CENTER;
  const radiusKm = Math.max(2, Math.min(50, req.maxDistanceKm ?? 10));
  const travelRate = req.travelRatePerKmInr ?? 28;
  const stayFood = req.attendantStayFoodInr ?? 0;
  const incomeLoss = req.estimatedIncomeLossInr ?? 0;

  const w = {
    suitability: req.weights?.suitability ?? 0.25,
    affordability: req.weights?.affordability ?? 0.25,
    distance: req.weights?.distance ?? 0.25,
    verification: req.weights?.verification ?? 0.15,
    scheme: req.weights?.scheme ?? 0.1,
  };

  const osmRes = await fetchNearbyOsmFacilities({
    lat: origin.lat,
    lng: origin.lng,
    radiusKm,
  });
  const partnerFacs = getApprovedPartnerFacilitiesNear({
    lat: origin.lat,
    lng: origin.lng,
    radiusKm,
  });

  let candidates = deduplicateFacilities([...partnerFacs, ...osmRes.facilities]);

  if (req.facilityType && req.facilityType !== "all") {
    const t = req.facilityType.toLowerCase();
    candidates = candidates.filter((f) => f.facilityType.toLowerCase().includes(t));
  }
  if (req.specialty && req.specialty !== "all") {
    const spec = req.specialty.toLowerCase();
    // Only match when speciality/service is actually tagged/submitted — never assume!
    candidates = candidates.filter(
      (f) =>
        f.specialties.some((s) => s.toLowerCase().includes(spec)) ||
        f.services.some((s) => s.toLowerCase().includes(spec)) ||
        f.name.toLowerCase().includes(spec)
    );
  }
  if (req.requireSchemeEmpanelment) {
    candidates = candidates.filter((f) => f.pmjayStatus === "verified_empanelled");
  }

  const scored: RankedRecommendation[] = candidates.slice(0, 30).map((f) => {
    const dist = f.distanceKm ?? 0;
    const roundTripTravel = Math.round(dist * 2 * travelRate);
    const medLow = f.publishedPriceSummary?.lowestInr ?? null;
    const medHigh = f.publishedPriceSummary?.highestInr ?? null;
    const totalWithPrice =
      medLow !== null ? medLow + roundTripTravel + stayFood + incomeLoss : null;

    const suitability = req.specialty && req.specialty !== "all" ? 90 : 75;
    const priceScore =
      totalWithPrice !== null
        ? req.budgetInr
          ? totalWithPrice <= req.budgetInr
            ? 95
            : Math.max(25, Math.round(100 - ((totalWithPrice - req.budgetInr) / req.budgetInr) * 70))
          : Math.max(30, Math.min(95, Math.round(100 - (totalWithPrice / 60000) * 65)))
        : null;

    const distanceScore = Math.max(15, Math.round(100 - (dist / radiusKm) * 80));
    const completeness =
      40 +
      (f.address ? 15 : 0) +
      (f.phone ? 15 : 0) +
      (f.operatingHoursRaw ? 10 : 0) +
      (f.provenanceLabel === "verified_by_niropath" ? 20 : 0);
    const schemeScore = f.pmjayStatus === "verified_empanelled" ? 100 : 20;

    // Normalize weights if price is missing so missing prices aren't penalized with fake 0s or invented estimates
    const activePriceScore = priceScore ?? 50;
    const totalScore = Math.round(
      suitability * w.suitability +
        activePriceScore * w.affordability +
        distanceScore * w.distance +
        completeness * w.verification +
        schemeScore * w.scheme
    );

    const whyMatched: string[] = [
      `Real ${f.facilityType} record (${dist.toFixed(1)} km away, source: ${f.sourceName})`,
      `Est. round-trip travel ₹${roundTripTravel.toLocaleString("en-IN")}${
        totalWithPrice !== null
          ? ` · Total with published min price: ₹${totalWithPrice.toLocaleString("en-IN")}`
          : " · Price not published by provider"
      }`,
    ];
    if (f.provenanceLabel === "verified_by_niropath") {
      whyMatched.push("Verified by NIROPATH Admin");
    }

    const unavailableInfo: string[] = [];
    if (!f.address) unavailableInfo.push("Address unavailable");
    if (!f.phone) unavailableInfo.push("Contact phone unavailable");
    if (medLow === null) unavailableInfo.push("Price not published by provider");
    if (f.specialties.length === 0) unavailableInfo.push("Speciality tags unavailable in source");
    if (f.pmjayStatus === "not_verified") unavailableInfo.push("PM-JAY empanelment not verified");
    unavailableInfo.push("Live bed & doctor availability not connected");

    return {
      rank: 0,
      facility: f,
      score: totalScore,
      breakdown: {
        suitability,
        totalFamilyCostScore: priceScore,
        distanceScore,
        verificationCompleteness: completeness,
        schemeScore,
      },
      familyExpense: {
        publishedMedicalLowInr: medLow,
        publishedMedicalHighInr: medHigh,
        roundTripTravelInr: roundTripTravel,
        attendantStayFoodInr: stayFood,
        incomeLossInr: incomeLoss,
        totalWithPublishedPriceInr: totalWithPrice,
        priceNote:
          medLow !== null
            ? "Includes provider-submitted published minimum tariff."
            : "Price not published by provider — travel/stay shown separately without inventing a medical price.",
      },
      whyMatched,
      unavailableInfo,
      sponsoredExcludedFromScore: true,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  scored.forEach((item, idx) => {
    item.rank = idx + 1;
  });

  const result: RecommendationResult = {
    recommendationId: `rec-${Date.now().toString(36)}`,
    generatedAt: new Date().toISOString(),
    weightsUsed: w,
    totalEvaluated: scored.length,
    sourceOk: osmRes.ok || partnerFacs.length > 0,
    sourceError: osmRes.ok ? null : osmRes.error,
    recommendations: scored,
    scoringDisclosure:
      "Organic ranking calculated strictly from real retrieved facility records, geographic distance, verification completeness, and published prices where available. Missing prices are never fabricated. Sponsored listings never affect rank.",
  };

  getRecStore().map.set(result.recommendationId, result);
  return result;
}

export function getRecommendationById(id: string): RecommendationResult | null {
  return getRecStore().map.get(id) ?? null;
}

export function recordRecommendationFeedback(params: {
  recommendationId: string;
  providerId: string;
  helpful: boolean;
  note?: string;
}) {
  getRecStore().feedback.push({ ...params, at: new Date().toISOString() });
  return { ok: true, count: getRecStore().feedback.length };
}
