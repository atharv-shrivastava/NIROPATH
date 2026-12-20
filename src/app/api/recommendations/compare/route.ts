import { NextResponse } from "next/server";
import { generateHealthcareRecommendations, type RecommendationRequest } from "@/lib/intelligence/recommendations";

export async function POST(request: Request) {
  const body = (await request.json()) as RecommendationRequest & { providerIds?: string[] };
  const result = await generateHealthcareRecommendations(body);
  const filtered = body.providerIds?.length
    ? result.recommendations.filter((r) => body.providerIds!.includes(r.facility.facilityId))
    : result.recommendations;
  return NextResponse.json({ ...result, recommendations: filtered });
}
