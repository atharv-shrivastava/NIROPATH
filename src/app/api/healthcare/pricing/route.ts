import { NextResponse } from "next/server";
import { getRealDataRegistry } from "@/lib/real-data/registry";

export async function GET() {
  const reg = getRealDataRegistry();
  const verifiedPrices = reg.partnerPrices.filter((p) => p.verificationStatus === "verified");
  return NextResponse.json({
    pricing: verifiedPrices,
    total: verifiedPrices.length,
    emptyStateMessage:
      verifiedPrices.length === 0
        ? "Price not published by provider. Submit verified prices via Partner Hub (/partner/dashboard) and approve via Admin Control Centre."
        : null,
  });
}
