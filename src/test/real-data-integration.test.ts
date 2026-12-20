import { describe, expect, it } from "vitest";
import { deduplicateFacilities } from "@/lib/real-data/osm-overpass";
import {
  getApprovedPartnerFacilitiesNear,
  getRealDataRegistry,
  getRealDataSources,
} from "@/lib/real-data/registry";
import type { RealFacilityRecord } from "@/lib/real-data/types";

describe("NIROPATH Real Location-Based Healthcare Data Layer", () => {
  it("starts with zero fabricated partner facilities or prices", () => {
    const reg = getRealDataRegistry();
    // Clean baseline has no hardcoded fake hospitals or prices
    expect(reg.partnerFacilities.every((f) => !f.sourceName.includes("Synthetic"))).toBe(true);
    expect(reg.partnerPrices.every((p) => p.sourceLabel === "provider_submitted")).toBe(true);
  });

  it("reports honest data source configuration including API-key & no-public-API gaps", () => {
    const sources = getRealDataSources();
    const osm = sources.find((s) => s.sourceId === "src-osm-overpass");
    const dataGov = sources.find((s) => s.sourceId === "src-datagov-nhp");
    const pmjay = sources.find((s) => s.sourceId === "src-pmjay-hem");

    expect(osm?.apiAvailable).toBe(true);
    expect(osm?.licenceAndAttribution).toContain("© OpenStreetMap contributors");
    expect(dataGov?.envKeyName).toBe("DATA_GOV_IN_API_KEY");
    expect(pmjay?.apiAvailable).toBe(false);
    expect(pmjay?.status).toBe("no_public_api_link_workflow");
  });

  it("deduplicates facilities using multi-attribute name + coordinate proximity without merging distinct branches", () => {
    const base: RealFacilityRecord = {
      facilityId: "f1",
      externalRef: "node/1",
      name: "City Care Hospital",
      facilityType: "hospital",
      lat: 23.2599,
      lng: 77.4126,
      distanceKm: 0,
      address: null,
      city: "Bhopal",
      state: "Madhya Pradesh",
      phone: null,
      website: null,
      operatingHoursRaw: null,
      specialties: [],
      services: [],
      emergencyTagged: false,
      emergencySourceNote: null,
      publishedPriceSummary: null,
      pmjayStatus: "not_verified",
      pmjayVerificationSource: null,
      pmjayVerifiedAt: null,
      sourceId: "src-osm-overpass",
      sourceName: "OpenStreetMap Overpass API",
      sourceAttribution: "© OpenStreetMap contributors (ODbL)",
      provenanceLabel: "community_mapped",
      retrievedAt: "2026-12-20T00:00:00Z",
      lastUpdatedAt: "2026-12-20T00:00:00Z",
      isStale: false,
      isSponsored: false,
    };

    const dup = { ...base, facilityId: "f2", lat: 23.25991, lng: 77.41261 };
    const distinctBranch = { ...base, facilityId: "f3", lat: 23.29, lng: 77.45 };

    const out = deduplicateFacilities([base, dup, distinctBranch]);
    expect(out).toHaveLength(2);
    expect(out.map((x) => x.facilityId)).toEqual(["f1", "f3"]);
  });

  it("exposes Partner Hub submitted facilities & prices on HealthMap ONLY after Admin verification", () => {
    const reg = getRealDataRegistry();
    const pendingId = "prt-test-pending";
    const approvedId = "prt-test-approved";

    reg.partnerFacilities.push(
      {
        facilityId: pendingId,
        externalRef: "test:1",
        name: "Unverified Clinic Test",
        facilityType: "clinic",
        lat: 23.26,
        lng: 77.41,
        distanceKm: null,
        address: "Bhopal",
        city: "Bhopal",
        state: "MP",
        phone: null,
        website: null,
        operatingHoursRaw: null,
        specialties: [],
        services: [],
        emergencyTagged: false,
        emergencySourceNote: null,
        publishedPriceSummary: null,
        pmjayStatus: "not_verified",
        pmjayVerificationSource: null,
        pmjayVerifiedAt: null,
        sourceId: "src-partner-submissions",
        sourceName: "Partner Submission",
        sourceAttribution: "Provider submitted",
        provenanceLabel: "unverified",
        retrievedAt: "2026-12-20T00:00:00Z",
        lastUpdatedAt: "2026-12-20T00:00:00Z",
        isStale: false,
        isSponsored: false,
        approvalStatus: "pending_review",
      },
      {
        facilityId: approvedId,
        externalRef: "test:2",
        name: "Verified Partner Hospital Test",
        facilityType: "hospital",
        lat: 23.261,
        lng: 77.413,
        distanceKm: null,
        address: "MP Nagar, Bhopal",
        city: "Bhopal",
        state: "MP",
        phone: "+91-755-000000",
        website: null,
        operatingHoursRaw: "24/7",
        specialties: ["Cardiology"],
        services: ["OPD Consultation"],
        emergencyTagged: true,
        emergencySourceNote: "Verified by Admin",
        publishedPriceSummary: null,
        pmjayStatus: "not_verified",
        pmjayVerificationSource: null,
        pmjayVerifiedAt: null,
        sourceId: "src-partner-submissions",
        sourceName: "Partner Submission",
        sourceAttribution: "Verified by NIROPATH",
        provenanceLabel: "verified_by_niropath",
        retrievedAt: "2026-12-20T00:00:00Z",
        lastUpdatedAt: "2026-12-20T00:00:00Z",
        isStale: false,
        isSponsored: false,
        approvalStatus: "approved",
      }
    );

    reg.partnerPrices.push({
      priceId: "prc-test-1",
      facilityId: approvedId,
      orgId: "org-test",
      providerName: "Verified Partner Hospital Test",
      serviceOrProduct: "Cardiology OPD Consultation",
      category: "consultation",
      priceInr: 700,
      currency: "INR",
      location: "Bhopal",
      conditions: "Standard OPD",
      effectiveDate: "2026-12-20",
      lastUpdatedAt: "2026-12-20T00:00:00Z",
      verificationStatus: "verified",
      sourceLabel: "provider_submitted",
    });

    const visible = getApprovedPartnerFacilitiesNear({ lat: 23.2599, lng: 77.4126, radiusKm: 10 });
    expect(visible.some((f) => f.facilityId === pendingId)).toBe(false);
    const found = visible.find((f) => f.facilityId === approvedId);
    expect(found).toBeDefined();
    expect(found?.publishedPriceSummary?.lowestInr).toBe(700);

    // Clean up shared store after test
    reg.partnerFacilities = reg.partnerFacilities.filter(
      (f) => f.facilityId !== pendingId && f.facilityId !== approvedId
    );
    reg.partnerPrices = reg.partnerPrices.filter((p) => p.priceId !== "prc-test-1");
  });
});
