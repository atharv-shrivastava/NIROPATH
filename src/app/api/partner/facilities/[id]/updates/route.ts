import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { DEMO_AUTH_COOKIE, getDemoAccountById } from "@/lib/auth/demo-auth";
import { getRealDataRegistry } from "@/lib/real-data/registry";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const cookieStore = await cookies();
  const accountId = cookieStore.get(DEMO_AUTH_COOKIE)?.value;
  const acc = accountId ? getDemoAccountById(accountId) : null;
  if (!acc || acc.primaryDashboard !== "partner") {
    return NextResponse.json({ message: "Partner authentication required." }, { status: 403 });
  }

  const { id } = await context.params;
  const reg = getRealDataRegistry();
  const orgId = acc.orgId ?? acc.id;
  const fac = reg.partnerFacilities.find((f) => f.facilityId === id && f.ownerOrgId === orgId);
  if (!fac) {
    return NextResponse.json(
      { message: "Facility not found under your organisation." },
      { status: 404 }
    );
  }

  const body = (await request.json()) as {
    phone?: string;
    operatingHoursRaw?: string;
    services?: string[];
    specialties?: string[];
  };

  if (typeof body.phone === "string") fac.phone = body.phone.trim() || null;
  if (typeof body.operatingHoursRaw === "string")
    fac.operatingHoursRaw = body.operatingHoursRaw.trim() || null;
  if (Array.isArray(body.services)) fac.services = body.services.filter(Boolean);
  if (Array.isArray(body.specialties)) fac.specialties = body.specialties.filter(Boolean);

  fac.lastUpdatedAt = new Date().toISOString();
  fac.approvalStatus = "pending_review";
  fac.provenanceLabel = "unverified";

  return NextResponse.json({ facility: fac });
}
