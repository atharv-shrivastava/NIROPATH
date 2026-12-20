import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { DEMO_AUTH_COOKIE, getDemoAccountById } from "@/lib/auth/demo-auth";
import { getRealDataRegistry } from "@/lib/real-data/registry";
import type { RealPriceRecord } from "@/lib/real-data/types";

async function getPartnerAccount() {
  const cookieStore = await cookies();
  const id = cookieStore.get(DEMO_AUTH_COOKIE)?.value;
  const acc = id ? getDemoAccountById(id) : null;
  if (!acc || acc.primaryDashboard !== "partner") return null;
  return acc;
}

export async function GET() {
  const acc = await getPartnerAccount();
  if (!acc) {
    return NextResponse.json({ message: "Partner authentication required." }, { status: 403 });
  }
  const orgId = acc.orgId ?? acc.id;
  const reg = getRealDataRegistry();
  return NextResponse.json({
    orgId,
    prices: reg.partnerPrices.filter((p) => p.orgId === orgId),
  });
}

export async function POST(request: Request) {
  const acc = await getPartnerAccount();
  if (!acc) {
    return NextResponse.json({ message: "Partner authentication required." }, { status: 403 });
  }

  const body = (await request.json()) as {
    facilityId?: string;
    serviceOrProduct?: string;
    category?: RealPriceRecord["category"];
    priceInr?: number;
    location?: string;
    conditions?: string;
    effectiveDate?: string;
  };

  const serviceOrProduct = body.serviceOrProduct?.trim();
  const priceInr = Number(body.priceInr);
  if (!serviceOrProduct || !Number.isFinite(priceInr) || priceInr <= 0) {
    return NextResponse.json(
      { message: "Service/product name and positive priceInr are required." },
      { status: 400 }
    );
  }

  const orgId = acc.orgId ?? acc.id;
  const reg = getRealDataRegistry();
  const matchingFacility =
    reg.partnerFacilities.find((f) => f.facilityId === body.facilityId && f.ownerOrgId === orgId) ??
    reg.partnerFacilities.find((f) => f.ownerOrgId === orgId);

  const now = new Date().toISOString();
  const record: RealPriceRecord = {
    priceId: `prc-${Date.now().toString(36)}`,
    facilityId: matchingFacility?.facilityId ?? body.facilityId ?? orgId,
    orgId,
    providerName: matchingFacility?.name ?? acc.orgName ?? acc.displayName,
    serviceOrProduct,
    category: body.category ?? "consultation",
    priceInr: Math.round(priceInr),
    currency: "INR",
    location: body.location?.trim() || matchingFacility?.city || "Not specified",
    conditions: body.conditions?.trim() || "Standard OPD / published conditions apply",
    effectiveDate: body.effectiveDate?.trim() || now.slice(0, 10),
    lastUpdatedAt: now,
    verificationStatus: "pending_review",
    sourceLabel: "provider_submitted",
  };

  reg.partnerPrices.unshift(record);
  reg.realAuditEvents.unshift({
    id: `raud-${Date.now().toString(36)}`,
    timestamp: now,
    actor: acc.displayName,
    action: "PARTNER_PRICE_SUBMITTED",
    detail: `Submitted "${record.serviceOrProduct}" at ₹${record.priceInr} for Admin review.`,
  });

  return NextResponse.json({ price: record }, { status: 201 });
}
