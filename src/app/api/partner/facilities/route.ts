import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { DEMO_AUTH_COOKIE, getDemoAccountById } from "@/lib/auth/demo-auth";
import { getRealDataRegistry } from "@/lib/real-data/registry";
import type { RealFacilityRecord, RealFacilityType } from "@/lib/real-data/types";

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
  const reg = getRealDataRegistry();
  const orgId = acc.orgId ?? acc.id;
  return NextResponse.json({
    orgId,
    facilities: reg.partnerFacilities.filter((f) => f.ownerOrgId === orgId),
  });
}

export async function POST(request: Request) {
  const acc = await getPartnerAccount();
  if (!acc) {
    return NextResponse.json({ message: "Partner authentication required." }, { status: 403 });
  }

  const body = (await request.json()) as {
    name?: string;
    facilityType?: RealFacilityType;
    lat?: number;
    lng?: number;
    address?: string;
    city?: string;
    state?: string;
    phone?: string;
    website?: string;
    operatingHoursRaw?: string;
    specialties?: string[];
    services?: string[];
    emergencyTagged?: boolean;
  };

  const name = body.name?.trim();
  const lat = Number(body.lat);
  const lng = Number(body.lng);
  if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json(
      { message: "Facility name and valid lat/lng coordinates are required." },
      { status: 400 }
    );
  }

  const orgId = acc.orgId ?? acc.id;
  const now = new Date().toISOString();
  const record: RealFacilityRecord = {
    facilityId: `prt-${Date.now().toString(36)}`,
    externalRef: `${orgId}:${Date.now().toString(36)}`,
    name,
    facilityType:
      body.facilityType ??
      (acc.orgSubtype === "diagnostics"
        ? "diagnostics"
        : acc.orgSubtype === "pharmacy"
        ? "pharmacy"
        : acc.orgSubtype === "clinic"
        ? "clinic"
        : "hospital"),
    lat,
    lng,
    distanceKm: null,
    address: body.address?.trim() || null,
    city: body.city?.trim() || null,
    state: body.state?.trim() || null,
    phone: body.phone?.trim() || null,
    website: body.website?.trim() || null,
    operatingHoursRaw: body.operatingHoursRaw?.trim() || null,
    specialties: Array.isArray(body.specialties) ? body.specialties.filter(Boolean) : [],
    services: Array.isArray(body.services) ? body.services.filter(Boolean) : [],
    emergencyTagged: Boolean(body.emergencyTagged),
    emergencySourceNote: body.emergencyTagged
      ? "Submitted by partner organisation — pending Admin verification."
      : null,
    publishedPriceSummary: null,
    pmjayStatus: "not_verified",
    pmjayVerificationSource: null,
    pmjayVerifiedAt: null,
    sourceId: "src-partner-submissions",
    sourceName: `Partner Submission (${acc.orgName ?? acc.displayName})`,
    sourceAttribution: "Provider submitted (pending Admin verification)",
    provenanceLabel: "unverified",
    retrievedAt: now,
    lastUpdatedAt: now,
    isStale: false,
    isSponsored: false,
    ownerOrgId: orgId,
    approvalStatus: "pending_review",
  };

  const reg = getRealDataRegistry();
  reg.partnerFacilities.unshift(record);
  reg.realAuditEvents.unshift({
    id: `raud-${Date.now().toString(36)}`,
    timestamp: now,
    actor: acc.displayName,
    action: "PARTNER_FACILITY_SUBMITTED",
    detail: `Submitted facility "${record.name}" (${record.city ?? "city unspecified"}) for Admin verification.`,
  });

  return NextResponse.json({ facility: record }, { status: 201 });
}
