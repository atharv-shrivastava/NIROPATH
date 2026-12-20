import { envelopeOk, makeRequestId } from "@/lib/backend/envelope";
import { evaluateProviderReliability } from "@/lib/backend/reliability";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const providerId = searchParams.get("providerId") ?? "prov-netra-vision";
  const sampleSizeRaw = Number(searchParams.get("sampleSize") ?? (providerId === "prov-netra-vision" ? 18 : 4));
  const sampleSize = Number.isFinite(sampleSizeRaw) && sampleSizeRaw >= 0 ? Math.floor(sampleSizeRaw) : 4;

  const report = evaluateProviderReliability({
    providerId,
    sampleSize,
    medianAbsVariancePercent: 6.2,
    itemizedMatchRate: 0.9,
    newChargeFrequency: 0.12,
    explicitInclusionRate: 0.93,
    avgResponseHours: 9.4,
  });

  return envelopeOk(report, { requestId: makeRequestId() });
}
