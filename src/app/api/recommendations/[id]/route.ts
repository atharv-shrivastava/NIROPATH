import { NextResponse } from "next/server";
import { getRecommendationById } from "@/lib/intelligence/recommendations";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const rec = getRecommendationById(id);
  if (!rec) return NextResponse.json({ message: "Recommendation not found." }, { status: 404 });
  return NextResponse.json({ result: rec });
}
