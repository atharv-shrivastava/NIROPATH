"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  BookmarkCheck,
  Clock,
  ExternalLink,
  Globe,
  LocateFixed,
  Navigation,
  Phone,
  Search,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { HealthMapView } from "@/components/healthmap/HealthMapView";
import { useSession } from "@/components/providers/SessionProvider";
import { Card, EmptyState, ErrorBanner, SkeletonCard, StatusChip } from "@/components/ui/Primitives";
import { formatINR } from "@/lib/format";
import { buildGoogleMapsDirectionsUrl, buildOsmDirectionsUrl } from "@/lib/geo";
import {
  OFFICIAL_EXTERNAL_URLS,
  REFERENCE_CITY_PRESETS,
  SEARCH_RADIUS_OPTIONS_KM,
  type RealFacilityRecord,
} from "@/lib/real-data/types";
import type { ProviderCard } from "@/lib/types";

const SAVED_REAL_FAC_KEY = "niropath_saved_real_facilities_v1";
const CONSENTED_LOC_KEY = "niropath_consented_location_v1";

function toMapCard(f: RealFacilityRecord): ProviderCard {
  return {
    providerId: f.facilityId,
    name: f.name,
    providerType:
      f.facilityType === "diagnostics"
        ? "Diagnostics"
        : f.facilityType === "pharmacy"
        ? "Pharmacy"
        : f.facilityType === "clinic" || f.facilityType === "doctor"
        ? "Clinic"
        : "Hospital",
    address: f.address ?? "Address unavailable in source",
    city: f.city ?? "Location unavailable",
    services: f.services,
    specialties: f.specialties,
    distance: f.distanceKm ?? 0,
    availabilityStatus: "not_live",
    verificationStatus: f.provenanceLabel === "verified_by_niropath" ? "verified" : "unverified",
    sourceUpdatedAt: f.lastUpdatedAt,
    provenance: {
      sourceName: `${f.sourceName} (${f.sourceAttribution})`,
      sourceType: f.provenanceLabel === "verified_by_niropath" ? "provider_supplied" : "official",
      retrievedAt: f.retrievedAt,
      verificationStatus: f.provenanceLabel === "verified_by_niropath" ? "verified" : "unverified",
      isSynthetic: false,
    },
    priceRange: f.publishedPriceSummary
      ? {
          low: f.publishedPriceSummary.lowestInr,
          high: f.publishedPriceSummary.highestInr,
          amountType: "provider_quote",
          procedure: "Provider-submitted published tariff",
        }
      : {
          low: 0,
          high: 0,
          amountType: "estimate",
          procedure: "Price not published by provider",
        },
    schemeEmpanelment: {
      schemes: f.pmjayStatus === "verified_empanelled" ? ["PM-JAY"] : [],
      status: f.pmjayStatus === "verified_empanelled" ? "empanelled_verified" : "unverified",
    },
    abdmConnected: false,
    abdmStatusDate: "Not connected",
    coordinates: { lat: f.lat, lng: f.lng, xPct: 50, yPct: 50 },
    isSponsored: f.isSponsored,
    emergencyCapable: f.emergencyTagged,
    contactPhone: f.phone ?? "Contact unavailable",
  };
}

export default function HealthMapPage() {
  const { setAssistantOpen } = useSession();
  const [facilities, setFacilities] = useState<RealFacilityRecord[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sourceMeta, setSourceMeta] = useState<{
    osmOk: boolean;
    osmCached: boolean;
    osmError: string | null;
    retrievedAt: string;
  } | null>(null);

  const [cityId, setCityId] = useState<string>("");
  const [manualLat, setManualLat] = useState<string>("");
  const [manualLng, setManualLng] = useState<string>("");
  const [radiusKm, setRadiusKm] = useState<number>(5);
  const [facilityType, setFacilityType] = useState<string>("all");
  const [emergencyOnly, setEmergencyOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [rememberConsent, setRememberConsent] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number; label?: string } | null>(
    () => {
      if (typeof window === "undefined") return null;
      try {
        const raw = window.localStorage.getItem(CONSENTED_LOC_KEY);
        return raw ? (JSON.parse(raw) as { lat: number; lng: number; label?: string }) : null;
      } catch {
        return null;
      }
    }
  );
  const [locationStatus, setLocationStatus] = useState<"idle" | "locating" | "granted" | "denied">(
    userLocation ? "granted" : "idle"
  );
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(SAVED_REAL_FAC_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const runNearbySearch = useCallback(
    async (opts?: { lat?: number; lng?: number; city?: string; label?: string }) => {
      const params = new URLSearchParams();
      params.set("radiusKm", String(radiusKm));
      if (facilityType !== "all") params.set("type", facilityType);
      if (emergencyOnly) params.set("emergency", "true");
      if (query.trim()) params.set("q", query.trim());

      const targetLat = opts?.lat ?? userLocation?.lat ?? (manualLat ? Number(manualLat) : NaN);
      const targetLng = opts?.lng ?? userLocation?.lng ?? (manualLng ? Number(manualLng) : NaN);
      const targetCity = opts?.city ?? cityId;

      if (Number.isFinite(targetLat) && Number.isFinite(targetLng)) {
        params.set("lat", String(targetLat));
        params.set("lng", String(targetLng));
      } else if (targetCity) {
        params.set("city", targetCity);
      } else {
        setLocationNotice(
          "Please allow browser location permission, select a city, or enter manual coordinates to search real healthcare facilities."
        );
        return;
      }

      setLoading(true);
      setHasSearched(true);
      setError(null);
      try {
        const res = await fetch(`/api/location/nearby?${params.toString()}`, { cache: "no-store" });
        const data = (await res.json()) as {
          origin?: { lat: number; lng: number; label: string };
          facilities?: RealFacilityRecord[];
          sourceStatus?: {
            osmOk: boolean;
            osmCached: boolean;
            osmError: string | null;
            retrievedAt: string;
          };
          message?: string;
        };
        if (!res.ok) {
          setError(data.message ?? "Could not fetch location-based healthcare facilities.");
          setFacilities([]);
          return;
        }
        const list = data.facilities ?? [];
        setFacilities(list);
        setSourceMeta(data.sourceStatus ?? null);
        if (list[0]) setSelectedId(list[0].facilityId);
      } catch {
        setError("Network error while contacting HealthMap backend.");
      } finally {
        setLoading(false);
      }
    },
    [radiusKm, facilityType, emergencyOnly, query, userLocation, manualLat, manualLng, cityId]
  );

  const requestBrowserLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationStatus("denied");
      setLocationNotice("Browser Geolocation is unavailable. Use city or manual coordinate entry below.");
      return;
    }
    setLocationStatus("locating");
    setLocationNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          label: "Browser GPS",
        };
        setUserLocation(loc);
        setManualLat(String(loc.lat));
        setManualLng(String(loc.lng));
        setLocationStatus("granted");
        if (rememberConsent) {
          try {
            window.localStorage.setItem(CONSENTED_LOC_KEY, JSON.stringify(loc));
          } catch {
            // ignore
          }
        }
        void runNearbySearch({ lat: loc.lat, lng: loc.lng, label: "Browser GPS" });
      },
      () => {
        setLocationStatus("denied");
        setLocationNotice("Location permission was denied. Choose a city or enter manual coordinates instead.");
      },
      { enableHighAccuracy: false, timeout: 7000 }
    );
  };

  const toggleSave = (id: string) => {
    setSavedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        window.localStorage.setItem(SAVED_REAL_FAC_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const selected = facilities.find((f) => f.facilityId === selectedId) ?? facilities[0] ?? null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em]" style={{ color: "var(--np-terracotta)" }}>
            Real Location-Based Healthcare Discovery
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl" style={{ color: "var(--np-text)" }}>
            NIROPATH HealthMap
          </h1>
          <p className="mt-1 max-w-2xl text-sm" style={{ color: "var(--np-text-muted)" }}>
            Queries genuine community-mapped facilities via OpenStreetMap Overpass API and Admin-verified Partner Hub submissions. Missing phone numbers, hours, prices, or PM-JAY statuses are shown honestly — never fabricated.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={requestBrowserLocation}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
            style={{ backgroundColor: "var(--np-primary)" }}
          >
            <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
            {locationStatus === "locating" ? "Detecting GPS…" : "Use My Location (GPS)"}
          </button>
          <button
            type="button"
            onClick={() => setAssistantOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold"
            style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-surface)" }}
          >
            <Sparkles className="h-3.5 w-3.5" /> Ask AI Navigator
          </button>
        </div>
      </div>

      {/* Real Location Selector & Search Radius Controls */}
      <Card>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-3">
            <label className="mb-1 block text-[11px] font-bold text-[#5B756D]">City / Locality Preset</label>
            <select
              aria-label="Select city"
              value={cityId}
              onChange={(e) => {
                const next = e.target.value;
                setCityId(next);
                const preset = REFERENCE_CITY_PRESETS.find((c) => c.id === next);
                if (preset) {
                  setUserLocation({ lat: preset.lat, lng: preset.lng, label: preset.label });
                  setManualLat(String(preset.lat));
                  setManualLng(String(preset.lng));
                  void runNearbySearch({ lat: preset.lat, lng: preset.lng, city: preset.id });
                }
              }}
              className="w-full rounded-xl border px-3 py-2 text-xs font-semibold"
              style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-bg)" }}
            >
              <option value="">-- Choose city or use GPS --</option>
              {REFERENCE_CITY_PRESETS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}, {c.state}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-bold text-[#5B756D]">Radius</label>
            <select
              aria-label="Search radius"
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              className="w-full rounded-xl border px-3 py-2 text-xs font-semibold"
              style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-bg)" }}
            >
              {SEARCH_RADIUS_OPTIONS_KM.map((km) => (
                <option key={km} value={km}>
                  {km} km
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-[11px] font-bold text-[#5B756D]">Facility Type</label>
            <select
              aria-label="Facility type"
              value={facilityType}
              onChange={(e) => setFacilityType(e.target.value)}
              className="w-full rounded-xl border px-3 py-2 text-xs font-semibold"
              style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-bg)" }}
            >
              <option value="all">All Real Facilities</option>
              <option value="hospital">Hospitals</option>
              <option value="government_hospital">Government Hospitals</option>
              <option value="clinic">Clinics</option>
              <option value="doctor">Doctors</option>
              <option value="diagnostics">Diagnostics / Labs</option>
              <option value="pharmacy">Pharmacies</option>
              <option value="phc">Primary Health Centres (PHC)</option>
              <option value="chc">Community Health Centres (CHC)</option>
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="mb-1 block text-[11px] font-bold text-[#5B756D]">Filter by name / street</label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#5B756D]" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter loaded results…"
                  className="w-full rounded-xl border py-2 pl-8 pr-2.5 text-xs"
                  style={{ borderColor: "var(--np-border)", backgroundColor: "var(--np-bg)" }}
                />
              </div>
              <button
                type="button"
                onClick={() => void runNearbySearch()}
                className="rounded-xl px-3.5 py-2 text-xs font-semibold text-white"
                style={{ backgroundColor: "var(--np-primary)" }}
              >
                Search
              </button>
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-1.5 font-semibold">
              <input
                type="checkbox"
                checked={emergencyOnly}
                onChange={(e) => setEmergencyOnly(e.target.checked)}
                className="h-4 w-4 accent-[#B33A3A]"
              />
              Emergency-tagged only (`emergency=yes`)
            </label>
            <label className="flex items-center gap-1.5 text-[#5B756D]">
              <input
                type="checkbox"
                checked={rememberConsent}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setRememberConsent(checked);
                  if (!checked) window.localStorage.removeItem(CONSENTED_LOC_KEY);
                }}
                className="h-4 w-4"
              />
              Remember location locally (opt-in consent)
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span>Manual coords:</span>
            <input
              value={manualLat}
              onChange={(e) => setManualLat(e.target.value)}
              placeholder="Lat"
              className="w-20 rounded-lg border px-2 py-1"
              style={{ borderColor: "var(--np-border)" }}
            />
            <input
              value={manualLng}
              onChange={(e) => setManualLng(e.target.value)}
              placeholder="Lng"
              className="w-20 rounded-lg border px-2 py-1"
              style={{ borderColor: "var(--np-border)" }}
            />
          </div>
        </div>
      </Card>

      {locationNotice && (
        <p role="status" className="rounded-xl border border-[#E8CC99] bg-[#FDF5E6] px-4 py-2 text-xs text-[#855207]">
          {locationNotice}
        </p>
      )}
      {sourceMeta?.osmError && (
        <p role="status" className="rounded-xl border border-[#E7B7B7] bg-[#FCEEEE] px-4 py-2 text-xs text-[#8E2323]">
          {sourceMeta.osmError}
        </p>
      )}
      {error && <ErrorBanner error={error} onRetry={() => void runNearbySearch()} />}

      {!hasSearched ? (
        <EmptyState
          title="Select a location or grant GPS permission to load real facilities"
          description="NIROPATH never pre-populates fake nearby hospitals. Click 'Use My Location (GPS)' or pick a city above (such as Bhopal or Pune) to query OpenStreetMap & verified partners."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={requestBrowserLocation}
                className="rounded-full px-4 py-2 text-xs font-semibold text-white"
                style={{ backgroundColor: "var(--np-primary)" }}
              >
                Use My Location
              </button>
              <button
                type="button"
                onClick={() => {
                  const bpl = REFERENCE_CITY_PRESETS[0];
                  setCityId(bpl.id);
                  setUserLocation({ lat: bpl.lat, lng: bpl.lng, label: bpl.label });
                  setManualLat(String(bpl.lat));
                  setManualLng(String(bpl.lng));
                  void runNearbySearch({ lat: bpl.lat, lng: bpl.lng, city: bpl.id });
                }}
                className="rounded-full border px-4 py-2 text-xs font-semibold"
                style={{ borderColor: "var(--np-border)" }}
              >
                Search Real Facilities in Bhopal
              </button>
            </div>
          }
        />
      ) : loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Map + Inspector */}
          <div className="order-1 space-y-4 lg:order-2 lg:col-span-7">
            <HealthMapView
              providers={facilities.map(toMapCard)}
              selectedId={selected?.facilityId}
              onSelect={(id) => setSelectedId(id)}
              userLocation={userLocation}
              onRequestLocation={requestBrowserLocation}
              locationStatus={locationStatus}
              savedIds={savedIds}
              onToggleSave={toggleSave}
              routeTargetId={selected?.facilityId}
              heightClassName="h-[340px] sm:h-[440px] lg:h-[500px]"
            />

            {selected && (
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h2 className="text-base font-bold">{selected.name}</h2>
                      <StatusChip label={selected.facilityType.replaceAll("_", " ")} tone="sage" />
                      <StatusChip
                        label={selected.provenanceLabel.replaceAll("_", " ")}
                        tone={selected.provenanceLabel === "verified_by_niropath" ? "teal" : "neutral"}
                      />
                      {selected.emergencyTagged && <StatusChip label="Emergency Tagged" tone="danger" />}
                    </div>
                    <p className="mt-1 text-xs" style={{ color: "var(--np-text-muted)" }}>
                      {selected.distanceKm ?? "?"} km · {selected.address ?? "Address unavailable in source"}
                    </p>
                  </div>

                  <div className="text-right text-xs">
                    {selected.publishedPriceSummary ? (
                      <p className="font-bold text-[#0F4C45]">
                        {formatINR(selected.publishedPriceSummary.lowestInr)} –{" "}
                        {formatINR(selected.publishedPriceSummary.highestInr)}
                      </p>
                    ) : (
                      <p className="font-semibold text-[#855207]">Price not published by provider.</p>
                    )}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                  <p className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-[#0F4C45]" />
                    <span>{selected.phone ?? "Contact number unavailable"}</span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#0F4C45]" />
                    <span>{selected.operatingHoursRaw ?? "Operating hours unavailable"}</span>
                  </p>
                  {selected.website && (
                    <a href={selected.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-[#0F4C45] underline">
                      <Globe className="h-3.5 w-3.5" /> Official Website
                    </a>
                  )}
                  <p className="flex items-center gap-1.5">
                    <ShieldAlert className="h-3.5 w-3.5 text-[#5B756D]" />
                    <span>
                      PM-JAY:{" "}
                      {selected.pmjayStatus === "verified_empanelled" ? (
                        <strong className="text-[#0F4C45]">Verified ({selected.pmjayVerificationSource})</strong>
                      ) : (
                        <>
                          Not verified ·{" "}
                          <a href={OFFICIAL_EXTERNAL_URLS.pmjayHemSearch} target="_blank" rel="noopener noreferrer" className="underline">
                            Check official NHA HEM
                          </a>
                        </>
                      )}
                    </span>
                  </p>
                </div>

                <p className="mt-3 text-[11px]" style={{ color: "var(--np-text-muted)" }}>
                  Source: <strong>{selected.sourceName}</strong> ({selected.sourceAttribution}) · Retrieved:{" "}
                  {new Date(selected.retrievedAt).toLocaleString("en-IN")} · Live bed/doctor availability is not connected.
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href={buildOsmDirectionsUrl({ fromLat: userLocation?.lat, fromLng: userLocation?.lng, toLat: selected.lat, toLng: selected.lng })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold text-white"
                    style={{ backgroundColor: "var(--np-primary)" }}
                  >
                    <Navigation className="h-3.5 w-3.5" /> Directions (OSM)
                  </a>
                  <a
                    href={buildGoogleMapsDirectionsUrl({ fromLat: userLocation?.lat, fromLng: userLocation?.lng, toLat: selected.lat, toLng: selected.lng })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold"
                    style={{ borderColor: "var(--np-border)" }}
                  >
                    Google Maps <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </Card>
            )}
          </div>

          {/* Real Facility List */}
          <div className="order-2 space-y-2.5 lg:order-1 lg:col-span-5">
            {facilities.length === 0 ? (
              <EmptyState
                title="No verified data found for this location & filter"
                description="Try increasing the search radius (10–50 km) or clearing facility type / emergency filters."
              />
            ) : (
              <div className="space-y-2 lg:max-h-[640px] lg:overflow-y-auto lg:pr-1">
                {facilities.map((f) => {
                  const active = selected?.facilityId === f.facilityId;
                  const saved = savedIds.includes(f.facilityId);
                  return (
                    <div
                      key={f.facilityId}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedId(f.facilityId)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedId(f.facilityId);
                        }
                      }}
                      className="cursor-pointer rounded-2xl border p-3.5 text-xs transition"
                      style={{
                        borderColor: active ? "var(--np-primary)" : "var(--np-border)",
                        backgroundColor: active ? "var(--np-primary-soft)" : "var(--np-surface)",
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h3 className="text-sm font-bold">{f.name}</h3>
                            {f.emergencyTagged && <StatusChip label="ER" tone="danger" />}
                          </div>
                          <p style={{ color: "var(--np-text-muted)" }}>
                            {f.facilityType.replaceAll("_", " ")} · {f.distanceKm ?? "?"} km ·{" "}
                            {f.address ?? "Address unavailable"}
                          </p>
                          <p className="mt-1 text-[11px]" style={{ color: "var(--np-text-muted)" }}>
                            {f.publishedPriceSummary
                              ? `Published: ${formatINR(f.publishedPriceSummary.lowestInr)}+`
                              : "Price not published"}{" "}
                            · {f.sourceName}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSave(f.facilityId);
                          }}
                          aria-label={saved ? `Unsave ${f.name}` : `Save ${f.name}`}
                          className="rounded-lg border p-1"
                          style={{ borderColor: "var(--np-border)" }}
                        >
                          {saved ? (
                            <BookmarkCheck className="h-3.5 w-3.5 text-[#0F4C45]" />
                          ) : (
                            <Bookmark className="h-3.5 w-3.5 text-[#5B756D]" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <p className="text-[11px]" style={{ color: "var(--np-text-muted)" }}>
              © OpenStreetMap contributors (ODbL). Official directories:{" "}
              <Link href="/intelligence" className="underline">
                View Data Sources
              </Link>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
