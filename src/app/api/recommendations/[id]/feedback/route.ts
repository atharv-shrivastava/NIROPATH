import { NextResponse } from "next/server";
import { recordRecommendationFeedback } from "@/lib/intelligence/recommendations";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = (await request.json()) as { providerId?: string; helpful?: boolean; note?: string };
  const res = recordRecommendationFeedback({
    recommendationId: id,
    providerId: body.providerId ?? "unknown",
    helpful: Boolean(body.helpful),
    note: body.note,
  });
  return NextResponse.json(res);
}
