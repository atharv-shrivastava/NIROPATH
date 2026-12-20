import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { DEMO_AUTH_COOKIE, getDemoAccountById } from "@/lib/auth/demo-auth";
import { getRealDataRegistry, getRealDataSources } from "@/lib/real-data/registry";

async function isAdmin() {
  const cookieStore = await cookies();
  const id = cookieStore.get(DEMO_AUTH_COOKIE)?.value;
  const acc = id ? getDemoAccountById(id) : null;
  return acc?.primaryDashboard === "admin" ? acc : null;
}

export async function GET() {
  const admin = await isAdmin();
  if (!admin) {
    return NextResponse.json({ message: "Administrator authentication required." }, { status: 403 });
  }
  const reg = getRealDataRegistry();
  return NextResponse.json({
    sources: getRealDataSources(),
    syncJobs: reg.syncJobs.slice(0, 25),
    partnerFacilities: reg.partnerFacilities,
    partnerPrices: reg.partnerPrices,
    pmjayReferences: reg.pmjayReferences,
    auditEvents: reg.realAuditEvents.slice(0, 30),
  });
}

export async function POST(request: Request) {
  const admin = await isAdmin();
  if (!admin) {
    return NextResponse.json({ message: "Administrator authentication required." }, { status: 403 });
  }
  const body = (await request.json()) as Record<string, unknown>;
  const action = String(body.action ?? "");
  const reg = getRealDataRegistry();
  const now = new Date().toISOString();

  if (action === "review_facility") {
    const facilityId = String(body.facilityId ?? "");
    const decision = String(body.decision ?? "") as "approved" | "rejected" | "stale";
    const fac = reg.partnerFacilities.find((f) => f.facilityId === facilityId);
    if (!fac) return NextResponse.json({ message: "Facility not found." }, { status: 404 });
    if (decision === "stale") {
      fac.isStale = true;
      fac.provenanceLabel = "information_outdated";
    } else {
      fac.approvalStatus = decision;
      fac.isStale = false;
      fac.provenanceLabel = decision === "approved" ? "verified_by_niropath" : "unverified";
    }
    fac.lastUpdatedAt = now;
    reg.realAuditEvents.unshift({
      id: `raud-${Date.now().toString(36)}`,
      timestamp: now,
      actor: admin.displayName,
      action: `FACILITY_${decision.toUpperCase()}`,
      detail: `Marked ${fac.name} as ${decision}.`,
    });
    return NextResponse.json({ ok: true, facility: fac });
  }

  if (action === "review_price") {
    const priceId = String(body.priceId ?? "");
    const decision = String(body.decision ?? "") as "verified" | "rejected" | "expired";
    const prc = reg.partnerPrices.find((p) => p.priceId === priceId);
    if (!prc) return NextResponse.json({ message: "Price record not found." }, { status: 404 });
    prc.verificationStatus = decision;
    prc.lastUpdatedAt = now;
    reg.realAuditEvents.unshift({
      id: `raud-${Date.now().toString(36)}`,
      timestamp: now,
      actor: admin.displayName,
      action: `PRICE_${decision.toUpperCase()}`,
      detail: `Marked "${prc.serviceOrProduct}" (₹${prc.priceInr}) at ${prc.providerName} as ${decision}.`,
    });
    return NextResponse.json({ ok: true, price: prc });
  }

  if (action === "verify_pmjay") {
    const hospitalName = String(body.hospitalName ?? "").trim();
    const state = String(body.state ?? "").trim();
    const district = String(body.district ?? "").trim();
    const hospitalId = String(body.hospitalId ?? "").trim() || null;
    if (!hospitalName || !state) {
      return NextResponse.json({ message: "hospitalName and state required." }, { status: 400 });
    }
    const entry = {
      facilityName: hospitalName,
      officialSearchUrl: "https://hem.nha.gov.in/search",
      hospitalId,
      state,
      district: district || "Not specified",
      status: hospitalId ? ("verified_by_admin" as const) : ("pending_official_check" as const),
      verifiedAt: hospitalId ? now : null,
      note: hospitalId
        ? `Matched against official NHA HEM ID ${hospitalId}.`
        : "Pending verification against https://hem.nha.gov.in/search.",
    };
    reg.pmjayReferences.unshift(entry);
    // Attach PM-JAY verification to matching approved partner facility if exact name matches
    const matchFac = reg.partnerFacilities.find(
      (f) => f.name.toLowerCase() === hospitalName.toLowerCase()
    );
    if (matchFac && hospitalId) {
      matchFac.pmjayStatus = "verified_empanelled";
      matchFac.pmjayVerificationSource = `https://hem.nha.gov.in/search (ID: ${hospitalId})`;
      matchFac.pmjayVerifiedAt = now;
    }
    return NextResponse.json({ ok: true, record: entry });
  }

  return NextResponse.json({ message: "Unsupported admin data action." }, { status: 400 });
}
