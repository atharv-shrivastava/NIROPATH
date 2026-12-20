import { NextResponse } from "next/server";
import { getCostPredictionById } from "@/lib/intelligence/cost-ml";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const pred = getCostPredictionById(id);
  if (!pred) return NextResponse.json({ message: "Prediction not found." }, { status: 404 });
  return NextResponse.json({
    predictionId: pred.predictionId,
    modelId: pred.modelId,
    attributions: pred.attributions,
    demonstrationWarning: pred.demonstrationWarning,
  });
}
