import { NextResponse } from "next/server";
import { generateHealthcareRecommendations, type RecommendationRequest } from "@/lib/intelligence/recommendations";

export async function POST(request: Request) {
  const body = (await request.json()) as RecommendationRequest;
  const result = await generateHealthcareRecommendations(body);
  return NextResponse.json({ result });
}
