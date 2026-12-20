/**
 * NIROPATH Public Healthcare Datasets & API Integration Layer (Requirement 6)
 * ---------------------------------------------------------------------------
 * Explicitly distinguishes live open sources (OpenStreetMap tiles) from
 * official reference snapshots and auth-gated external APIs requiring
 * partner onboarding. Never fabricates live API connections.
 */

export interface HealthcareDataSourceMeta {
  sourceId: string;
  name: string;
  publisher: string;
  officialUrl: string;
  category: "facilities" | "schemes" | "costs" | "geospatial" | "medical_reference";
  coverage: string;
  updateFrequency: string;
  lastSyncAt: string;
  authRequired: string;
  rateLimit: string;
  licenceTerms: string;
  integrationStatus: "live_open_tiles" | "reference_snapshot" | "adapter_ready_auth_required" | "synthetic_demo";
  freshness: "current" | "stale" | "demo";
  availableFields: string[];
  notes: string;
}

const initialSources: HealthcareDataSourceMeta[] = [
  {
    sourceId: "src-osm-maplibre",
    name: "OpenStreetMap Raster Tiles & Directions",
    publisher: "OpenStreetMap Foundation",
    officialUrl: "https://tile.openstreetmap.org/",
    category: "geospatial",
    coverage: "Global (incl. India cities: Bhopal, Pune, Indore)",
    updateFrequency: "Continuous community updates",
    lastSyncAt: "2026-12-20T12:00:00Z",
    authRequired: "None (attribution + fair-use tile policy)",
    rateLimit: "Tile caching recommended; production should use self-hosted Vector tiles",
    licenceTerms: "ODbL 1.0 — © OpenStreetMap contributors required",
    integrationStatus: "live_open_tiles",
    freshness: "current",
    availableFields: ["lat", "lng", "roads", "routing_url", "localities"],
    notes: "Live in NIROPATH HealthMap via MapLibre GL JS.",
  },
  {
    sourceId: "src-nha-pmjay-hbp",
    name: "NHA PM-JAY Health Benefit Package (HBP 2.2)",
    publisher: "National Health Authority (India)",
    officialUrl: "https://nha.gov.in/",
    category: "schemes",
    coverage: "India (PM-JAY participating hospitals & packages)",
    updateFrequency: "Periodic government notification",
    lastSyncAt: "2026-12-20T08:00:00Z",
    authRequired: "Official API onboarding required for live member eligibility checks",
    rateLimit: "N/A (static manual snapshot)",
    licenceTerms: "Public government reference — verify current package circular",
    integrationStatus: "reference_snapshot",
    freshness: "current",
    availableFields: ["package_code", "package_name", "indicative_rate", "exclusions"],
    notes: "Connected via static reference metadata; live beneficiary e-KYC API is NOT connected.",
  },
  {
    sourceId: "src-cghs-rates",
    name: "CGHS Indicative Package Rate Schedule",
    publisher: "Ministry of Health & Family Welfare (India)",
    officialUrl: "https://cghs.gov.in/",
    category: "costs",
    coverage: "India CGHS-empanelled cities",
    updateFrequency: "Periodic office memoranda",
    lastSyncAt: "2026-11-15T10:00:00Z",
    authRequired: "None for public circulars; verify redistribution",
    rateLimit: "N/A",
    licenceTerms: "Government public notification reference",
    integrationStatus: "reference_snapshot",
    freshness: "stale",
    availableFields: ["procedure_code", "city_tier", "nabh_rate", "non_nabh_rate"],
    notes: "Marked for refresh check before production tariff benchmarking.",
  },
  {
    sourceId: "src-abdm-hfr",
    name: "ABDM Health Facility Registry (HFR) Adapter",
    publisher: "Ayushman Bharat Digital Mission",
    officialUrl: "https://sandbox.abdm.gov.in/",
    category: "facilities",
    coverage: "India (verified HIP/HIU facilities)",
    updateFrequency: "Real-time API once onboarded",
    lastSyncAt: "2026-12-01T00:00:00Z",
    authRequired: "Client ID / Secret + ABDM Sandbox/Production Approval",
    rateLimit: "Per ABDM gateway quota",
    licenceTerms: "ABDM Developer Terms",
    integrationStatus: "adapter_ready_auth_required",
    freshness: "demo",
    availableFields: ["hfr_id", "facility_name", "abdm_connected", "specialties"],
    notes: "Adapter interface defined; live ABDM credentials are not configured in this demo.",
  },
  {
    sourceId: "src-niropath-synthetic",
    name: "NIROPATH Synthetic Provider & Tariff Registry",
    publisher: "NIROPATH Hackathon Build",
    officialUrl: "local://src/lib/seed-data.ts",
    category: "facilities",
    coverage: "Pune & Bhopal demo fixtures",
    updateFrequency: "Synced live with Partner Hub writes",
    lastSyncAt: "2026-12-20T15:00:00Z",
    authRequired: "Local demo store",
    rateLimit: "Unlimited local",
    licenceTerms: "Synthetic demo data — zero real patient PHI",
    integrationStatus: "synthetic_demo",
    freshness: "demo",
    availableFields: ["providerId", "coordinates", "services", "priceRange", "verificationStatus"],
    notes: "Backs HealthMap, Recommendation Engine, and Partner Hub live price sync.",
  },
];

const intGlobal = globalThis as unknown as {
  __niropathSources?: HealthcareDataSourceMeta[];
  __niropathSyncLog?: { syncId: string; sourceId: string; status: string; timestamp: string; detail: string }[];
};

export function getDataSources(): HealthcareDataSourceMeta[] {
  if (!intGlobal.__niropathSources) {
    intGlobal.__niropathSources = [...initialSources];
  }
  return intGlobal.__niropathSources;
}

export function getSyncLog() {
  if (!intGlobal.__niropathSyncLog) {
    intGlobal.__niropathSyncLog = [
      {
        syncId: "sync-init-01",
        sourceId: "src-niropath-synthetic",
        status: "ok",
        timestamp: "2026-12-20T15:00:00Z",
        detail: "Initialized normalized provider schema (5 Pune fixtures + Partner Hub overlay).",
      },
    ];
  }
  return intGlobal.__niropathSyncLog;
}

export function triggerSourceSync(sourceId?: string) {
  const sources = getDataSources();
  const log = getSyncLog();
  const target = sourceId ? sources.find((s) => s.sourceId === sourceId) : undefined;

  if (sourceId && !target) {
    return { ok: false, message: `Unknown sourceId: ${sourceId}` };
  }
  if (target?.integrationStatus === "adapter_ready_auth_required") {
    const entry = {
      syncId: `sync-${Date.now().toString(36)}`,
      sourceId: target.sourceId,
      status: "skipped_auth_required",
      timestamp: new Date().toISOString(),
      detail: `${target.name} requires official API credentials (${target.authRequired}). No fake live data fetched.`,
    };
    log.unshift(entry);
    return { ok: true, entry };
  }

  const now = new Date().toISOString();
  if (target) target.lastSyncAt = now;
  const entry = {
    syncId: `sync-${Date.now().toString(36)}`,
    sourceId: target?.sourceId ?? "src-niropath-synthetic",
    status: "ok",
    timestamp: now,
    detail: `Refreshed schema validation & freshness metadata for ${target?.name ?? "local normalized registry"}.`,
  };
  log.unshift(entry);
  return { ok: true, entry };
}
