/**
 * NIROPATH Real-Data Schema & Provenance Types
 * ------------------------------------------------------------------------
 * Strictly separates verified, provider-submitted, community-mapped (OSM),
 * official government reference, and unavailable information.
 * Zero fabricated ratings, reviews, bed availability, or invented prices.
 */

export type RealFacilityType =
  | "hospital"
  | "clinic"
  | "doctor"
  | "diagnostics"
  | "pharmacy"
  | "phc"
  | "chc"
  | "government_hospital"
  | "emergency";

export type RealProvenanceLabel =
  | "official_government_source"
  | "verified_by_niropath"
  | "provider_submitted"
  | "community_mapped"
  | "unverified"
  | "cached"
  | "information_outdated";

export interface RealFacilityRecord {
  facilityId: string;
  externalRef: string;
  name: string;
  facilityType: RealFacilityType;
  lat: number;
  lng: number;
  distanceKm: number | null;
  address: string | null; // null => render "Information unavailable"
  city: string | null;
  state: string | null;
  phone: string | null;
  website: string | null;
  operatingHoursRaw: string | null;
  specialties: string[]; // only when explicitly tagged or submitted
  services: string[];
  emergencyTagged: boolean; // true ONLY when source explicitly tags emergency=yes or verified submission
  emergencySourceNote: string | null;
  publishedPriceSummary: {
    lowestInr: number;
    highestInr: number;
    count: number;
    sourceLabel: "provider_submitted";
    lastUpdatedAt: string;
  } | null; // null => render "Price not published by provider"
  pmjayStatus: "verified_empanelled" | "not_verified";
  pmjayVerificationSource: string | null;
  pmjayVerifiedAt: string | null;
  sourceId: string;
  sourceName: string;
  sourceAttribution: string;
  provenanceLabel: RealProvenanceLabel;
  retrievedAt: string;
  lastUpdatedAt: string;
  isStale: boolean;
  isSponsored: boolean;
  ownerOrgId?: string;
  approvalStatus?: "pending_review" | "approved" | "rejected";
}

export interface RealPriceRecord {
  priceId: string;
  facilityId: string;
  orgId: string;
  providerName: string;
  serviceOrProduct: string;
  category: "consultation" | "procedure" | "package" | "lab_test" | "imaging" | "pharmacy_product";
  priceInr: number;
  currency: "INR";
  location: string;
  conditions: string;
  effectiveDate: string;
  lastUpdatedAt: string;
  verificationStatus: "pending_review" | "verified" | "rejected" | "expired";
  sourceLabel: "provider_submitted";
}

export interface ExternalDataSourceDescriptor {
  sourceId: string;
  name: string;
  publisher: string;
  officialUrl: string;
  dataType: "facilities" | "pricing" | "schemes" | "geospatial";
  licenceAndAttribution: string;
  apiAvailable: boolean;
  authRequired: string;
  envKeyName?: string;
  configured: boolean;
  status: "connected" | "degraded" | "api_key_required" | "no_public_api_link_workflow" | "local_database";
  lastSyncAt: string | null;
  lastError: string | null;
  recordCount: number;
  notes: string;
}

export interface ReferenceCityPreset {
  id: string;
  label: string;
  state: string;
  lat: number;
  lng: number;
}

export const REFERENCE_CITY_PRESETS: ReferenceCityPreset[] = [
  { id: "bhopal", label: "Bhopal", state: "Madhya Pradesh", lat: 23.2599, lng: 77.4126 },
  { id: "indore", label: "Indore", state: "Madhya Pradesh", lat: 22.7196, lng: 75.8577 },
  { id: "pune", label: "Pune", state: "Maharashtra", lat: 18.5204, lng: 73.8567 },
  { id: "mumbai", label: "Mumbai", state: "Maharashtra", lat: 19.076, lng: 72.8777 },
  { id: "delhi", label: "New Delhi", state: "Delhi", lat: 28.6139, lng: 77.209 },
  { id: "bengaluru", label: "Bengaluru", state: "Karnataka", lat: 12.9716, lng: 77.5946 },
];

export const SEARCH_RADIUS_OPTIONS_KM = [2, 5, 10, 25, 50] as const;

export const OFFICIAL_EXTERNAL_URLS = {
  dataGovHospitalCatalog: "https://data.gov.in/catalog/hospital-directory-national-health-portal",
  dataGovDirectoryGroup: "https://data.gov.in/dataset-group-name/Directory%20Services",
  pmjayHemSearch: "https://hem.nha.gov.in/search",
  cghsApprovedRates:
    "https://dgehs.delhi.gov.in/dghs/cghs-approved-rates-treatment-and-investigative-procedures",
  osmNominatimPolicy: "https://operations.osmfoundation.org/policies/nominatim/",
};
