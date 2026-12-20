import { NextResponse } from "next/server";
import { getRealDataRegistry } from "@/lib/real-data/registry";
import { getStore } from "@/lib/store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const demo = searchParams.get("demo") === "true";
  const reg = getRealDataRegistry();

  if (demo) {
    const store = getStore();
    if (id) {
      const found = store.estimates.find((e) => e.estimateId === id);
      if (!found) {
        return NextResponse.json(
          { code: "ESTIMATE_NOT_FOUND", message: "Estimate not found", retriable: false, traceId: `tr_${Date.now()}` },
          { status: 404 }
        );
      }
      return NextResponse.json({ estimate: found, demonstrationOnly: true });
    }
    return NextResponse.json({ estimates: store.estimates, demonstrationOnly: true });
  }

  return NextResponse.json({
    estimates: [],
    verifiedPrices: reg.partnerPrices.filter((p) => p.verificationStatus === "verified"),
    demonstrationOnly: false,
    message:
      "Synthetic cost estimate cards are disabled by default. Submit verified provider tariffs via Partner Hub or inspect /api/healthcare/pricing/references for official CGHS links.",
  });
}
