import { envelopeError, envelopeOk, makeRequestId } from "@/lib/backend/envelope";
import { appendAuditEvent, hashPayload } from "@/lib/backend/events";
import { getStore } from "@/lib/store";

export async function POST(request: Request) {
  const requestId = makeRequestId();
  try {
    const body = (await request.json()) as {
      provider_ids?: string[];
      weights?: { affordability?: number; distance?: number; freshness?: number };
      require_empanelled?: boolean;
    };

    const store = getStore();
    const candidates = body.provider_ids?.length
      ? store.providers.filter((p) => body.provider_ids?.includes(p.providerId))
      : store.providers;

    if (candidates.length < 2) {
      return envelopeError(
        422,
        "INSUFFICIENT_DATA",
        "At least two providers are required for comparison.",
        { requestId }
      );
    }

    const wCost = body.weights?.affordability ?? 40;
    const wDist = body.weights?.distance ?? 30;
    const wFresh = body.weights?.freshness ?? 30;
    const denom = Math.max(1, wCost + wDist + wFresh);

    // PRD 11.2 & 14.2: ZERO commercial/commission/sponsored input enters organic rank_score
    const ranked = candidates
      .filter((p) =>
        body.require_empanelled ? p.schemeEmpanelment.status === "empanelled_verified" : true
      )
      .map((p) => {
        const affordabilityFit = Math.max(0, 100 - (p.priceRange.low / 45000) * 100);
        const distanceFit = Math.max(0, 100 - p.distance * 10);
        const freshnessFit =
          p.verificationStatus === "verified" ? 100 : p.verificationStatus === "provisional" ? 55 : 20;
        const rankScore = Number(
          ((affordabilityFit * wCost + distanceFit * wDist + freshnessFit * wFresh) / denom).toFixed(2)
        );
        return {
          provider_id: p.providerId,
          name: p.name,
          rank_score: rankScore,
          factors: {
            user_affordability_fit: Number(affordabilityFit.toFixed(1)),
            distance_fit: Number(distanceFit.toFixed(1)),
            data_freshness: freshnessFit,
            commercial_or_sponsored_input: 0,
          },
          sponsored_placement_separate: Boolean(p.isSponsored),
          scheme_empanelment_status: p.schemeEmpanelment.status,
          abdm_connected: p.abdmConnected,
          missing_data_warnings:
            p.availabilityStatus === "not_live"
              ? ["Live appointment availability unknown — not treated as negative clinical attribute."]
              : [],
        };
      })
      .sort((a, b) => b.rank_score - a.rank_score);

    const snapshotHash = hashPayload({ ranked, wCost, wDist, wFresh });
    appendAuditEvent({
      actorId: store.session.userId,
      actorRole: store.session.role,
      action: "provider.compare",
      resource: `cmp_${snapshotHash.slice(0, 10)}`,
      outcome: "executed",
      reason: "Generated neutral explainable comparison snapshot.",
      requestId,
    });

    return envelopeOk(
      {
        comparison_id: `cmp_${snapshotHash.slice(0, 10)}`,
        policy_version: "ranking-neutrality-v2.0",
        weights_used: { affordability: wCost, distance: wDist, freshness: wFresh },
        neutrality_disclosure:
          "Paid placement and commercial commissions are strictly excluded from rank_score.",
        snapshot_hash: snapshotHash,
        results: ranked,
      },
      { requestId }
    );
  } catch {
    return envelopeError(400, "VALIDATION_ERROR", "Malformed comparison request.", { requestId });
  }
}
