/**
 * NIROPATH Real-Data Partner & Admin Registry
 * ------------------------------------------------------------------------
 * Starts with ZERO fabricated hospitals, prices, ratings, bed availability,
 * fake users, fake revenue, or fake campaigns.
 * Stores genuine Partner Hub submissions, Admin approvals, PM-JAY source-linked
 * verifications, real sync job history, and data-source descriptors.
 */

import { haversineKm } from "@/lib/geo";
import {
  OFFICIAL_EXTERNAL_URLS,
  type ExternalDataSourceDescriptor,
  type RealFacilityRecord,
  type RealPriceRecord,
} from "./types";

export interface SyncJobRecord {
  jobId: string;
  sourceId: string;
  status: "succeeded" | "failed" | "api_key_required" | "skipped_no_public_api";
  recordsImported: number;
  message: string;
  executedAt: string;
}

export interface RealDataRegistryState {
  partnerFacilities: RealFacilityRecord[];
  partnerPrices: RealPriceRecord[];
  syncJobs: SyncJobRecord[];
  sourceHealth: Record<string, { lastSyncAt: string | null; lastError: string | null; recordCount: number; disabled?: boolean }>;
  pmjayReferences: {
    facilityName: string;
    officialSearchUrl: string;
    hospitalId: string | null;
    state: string;
    district: string;
    status: "pending_official_check" | "verified_by_admin";
    verifiedAt: string | null;
    note: string;
  }[];
  realAuditEvents: {
    id: string;
    timestamp: string;
    actor: string;
    action: string;
    detail: string;
  }[];
}

const regGlobal = globalThis as unknown as {
  __niropathRealRegistry?: RealDataRegistryState;
};

export function getRealDataRegistry(): RealDataRegistryState {
  if (!regGlobal.__niropathRealRegistry) {
    regGlobal.__niropathRealRegistry = {
      partnerFacilities: [], // intentionally EMPTY — zero fake operational hospitals
      partnerPrices: [], // intentionally EMPTY — zero fabricated treatment prices
      syncJobs: [],
      sourceHealth: {},
      pmjayReferences: [],
      realAuditEvents: [],
    };
  }
  return regGlobal.__niropathRealRegistry;
}

export function getRealDataSources(): ExternalDataSourceDescriptor[] {
  const reg = getRealDataRegistry();
  const dataGovKeyPresent = Boolean(process.env.DATA_GOV_IN_API_KEY?.trim());
  const overpassUrl = process.env.OVERPASS_API_URL?.trim() || "https://overpass-api.de/api/interpreter";
  const osmHealth = reg.sourceHealth["src-osm-overpass"];
  const govHealth = reg.sourceHealth["src-datagov-nhp"];

  return [
    {
      sourceId: "src-osm-overpass",
      name: "OpenStreetMap Overpass API (Facilities)",
      publisher: "OpenStreetMap Foundation",
      officialUrl: overpassUrl,
      dataType: "facilities",
      licenceAndAttribution: "ODbL 1.0 — © OpenStreetMap contributors required",
      apiAvailable: true,
      authRequired: "None (strict fair-use; configure OVERPASS_API_URL for production)",
      configured: true,
      status: osmHealth?.lastError ? "degraded" : "connected",
      lastSyncAt: osmHealth?.lastSyncAt ?? null,
      lastError: osmHealth?.lastError ?? null,
      recordCount: osmHealth?.recordCount ?? 0,
      notes: "Live geospatial discovery for hospitals, clinics, doctors, labs, and pharmacies. Public Nominatim autocomplete is intentionally NOT used per OSM policy.",
    },
    {
      sourceId: "src-datagov-nhp",
      name: "National Hospital Directory (data.gov.in)",
      publisher: "Open Government Data Platform India / NHP",
      officialUrl: OFFICIAL_EXTERNAL_URLS.dataGovHospitalCatalog,
      dataType: "facilities",
      licenceAndAttribution: "Government Open Data License - India (GODL)",
      apiAvailable: true,
      authRequired: "API key from data.gov.in required (DATA_GOV_IN_API_KEY)",
      envKeyName: "DATA_GOV_IN_API_KEY",
      configured: dataGovKeyPresent,
      status: dataGovKeyPresent ? (govHealth?.lastError ? "degraded" : "connected") : "api_key_required",
      lastSyncAt: govHealth?.lastSyncAt ?? null,
      lastError: govHealth?.lastError ?? null,
      recordCount: govHealth?.recordCount ?? 0,
      notes: dataGovKeyPresent
        ? "DATA_GOV_IN_API_KEY detected; ready for import sync."
        : "Not connected yet — set DATA_GOV_IN_API_KEY & DATA_GOV_IN_HOSPITAL_RESOURCE_ID in environment to import official records.",
    },
    {
      sourceId: "src-pmjay-hem",
      name: "PM-JAY Hospital Engagement Module (HEM)",
      publisher: "National Health Authority (India)",
      officialUrl: OFFICIAL_EXTERNAL_URLS.pmjayHemSearch,
      dataType: "schemes",
      licenceAndAttribution: "Official government portal — no unrestricted scraping",
      apiAvailable: false,
      authRequired: "Official NHA onboarding required; public search site is not an open API",
      configured: false,
      status: "no_public_api_link_workflow",
      lastSyncAt: null,
      lastError: null,
      recordCount: reg.pmjayReferences.length,
      notes: "Provides source-linked verification workflow pointing patients & admins directly to https://hem.nha.gov.in/search.",
    },
    {
      sourceId: "src-cghs-rates",
      name: "CGHS Approved Treatment & Investigation Rates (Reference)",
      publisher: "Directorate General of Health Services / MoHFW",
      officialUrl: OFFICIAL_EXTERNAL_URLS.cghsApprovedRates,
      dataType: "pricing",
      licenceAndAttribution: "Official government reference schedule (NOT private hospital quotes)",
      apiAvailable: false,
      authRequired: "Circular PDF/XLSX import — verify current notification",
      configured: false,
      status: "no_public_api_link_workflow",
      lastSyncAt: null,
      lastError: null,
      recordCount: 0,
      notes: "No fabricated CGHS numbers are seeded. Link users directly to official government schedule until verified CSV import is uploaded by Admin.",
    },
    {
      sourceId: "src-partner-submissions",
      name: "NIROPATH Verified Partner Hub Submissions",
      publisher: "Registered Hospitals / Clinics / Labs / Pharmacies",
      officialUrl: "local://partner-hub",
      dataType: "pricing",
      licenceAndAttribution: "Organisation-submitted; Admin verification required",
      apiAvailable: true,
      authRequired: "Authenticated Partner Hub session",
      configured: true,
      status: "local_database",
      lastSyncAt: reg.partnerFacilities[0]?.lastUpdatedAt ?? null,
      lastError: null,
      recordCount: reg.partnerFacilities.length + reg.partnerPrices.length,
      notes: "Starts empty (0 fake records). Real submissions appear after Partner submission & Admin approval.",
    },
  ];
}

export function getApprovedPartnerFacilitiesNear(params: {
  lat: number;
  lng: number;
  radiusKm: number;
}): RealFacilityRecord[] {
  const reg = getRealDataRegistry();
  return reg.partnerFacilities
    .filter((f) => f.approvalStatus === "approved")
    .map((f) => {
      const dist = haversineKm(params.lat, params.lng, f.lat, f.lng);
      const prices = reg.partnerPrices.filter(
        (p) => p.facilityId === f.facilityId && p.verificationStatus === "verified"
      );
      const priceSummary =
        prices.length > 0
          ? {
              lowestInr: Math.min(...prices.map((p) => p.priceInr)),
              highestInr: Math.max(...prices.map((p) => p.priceInr)),
              count: prices.length,
              sourceLabel: "provider_submitted" as const,
              lastUpdatedAt: prices[0].lastUpdatedAt,
            }
          : null;
      return {
        ...f,
        distanceKm: dist,
        publishedPriceSummary: priceSummary,
      };
    })
    .filter((f) => (f.distanceKm ?? 9999) <= params.radiusKm);
}

export function recordSourceSyncResult(
  sourceId: string,
  status: SyncJobRecord["status"],
  recordsImported: number,
  message: string
) {
  const reg = getRealDataRegistry();
  const now = new Date().toISOString();
  const job: SyncJobRecord = {
    jobId: `sync-${Date.now().toString(36)}`,
    sourceId,
    status,
    recordsImported,
    message,
    executedAt: now,
  };
  reg.syncJobs.unshift(job);
  reg.sourceHealth[sourceId] = {
    lastSyncAt: status === "succeeded" ? now : reg.sourceHealth[sourceId]?.lastSyncAt ?? null,
    lastError: status === "failed" ? message : null,
    recordCount: recordsImported,
  };
  return job;
}
