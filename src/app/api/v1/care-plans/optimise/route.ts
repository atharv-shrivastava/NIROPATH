import { envelopeOk, makeRequestId } from "@/lib/backend/envelope";
import { optimiseCarePathway } from "@/lib/backend/pathway-optimiser";
import { getStore } from "@/lib/store";

export async function POST(request: Request) {
  const requestId = makeRequestId();
  const store = getStore();
  let refDate = "2026-12-20";
  try {
    const body = (await request.json()) as { reference_date?: string };
    if (body.reference_date) refDate = body.reference_date;
  } catch {
    // allow empty body to optimise current active care plan
  }

  const result = optimiseCarePathway(store.carePlan.milestones, refDate);
  return envelopeOk(
    {
      plan_id: store.carePlan.planId,
      ...result,
    },
    { requestId }
  );
}
