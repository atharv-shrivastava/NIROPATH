import { NextResponse } from "next/server";
import { deduplicateFacilities, fetchNearbyOsmFacilities } from "@/lib/real-data/osm-overpass";
import {
  getApprovedPartnerFacilitiesNear,
  recordSourceSyncResult,
} from "@/lib/real-data/registry";
import { REFERENCE_CITY_PRESETS } from "@/lib/real-data/types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const latRaw = searchParams.get("lat");
  const lngRaw = searchParams.get("lng");
  const cityId = searchParams.get("city")?.toLowerCase().trim();
  const radiusKm = Math.max(2, Math.min(50, Number(searchParams.get("radiusKm") ?? 5)));
  const typeFilter = (searchParams.get("type") ?? "all").toLowerCase().trim();
  const q = (searchParams.get("q") ?? "").toLowerCase().trim();
  const emergencyOnly = searchParams.get("emergency") === "true";

  let lat = latRaw !== null ? Number(latRaw) : NaN;
  let lng = lngRaw !== null ? Number(lngRaw) : NaN;
  let locationLabel = "User coordinates";

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    const preset =
      REFERENCE_CITY_PRESETS.find(
        (c) => c.id === cityId || c.label.toLowerCase() === cityId
      ) ?? null;
    if (!preset) {
      return NextResponse.json(
        {
          code: "LOCATION_REQUIRED",
          message:
            "Provide valid lat & lng coordinates (from browser Geolocation permission) or choose a city preset.",
          availableCities: REFERENCE_CITY_PRESETS,
          facilities: [],
        },
        { status: 400 }
      );
    }
    lat = preset.lat;
    lng = preset.lng;
    locationLabel = `${preset.label}, ${preset.state}`;
  }

  const osmRes = await fetchNearbyOsmFacilities({ lat, lng, radiusKm });
  recordSourceSyncResult(
    "src-osm-overpass",
    osmRes.ok ? "succeeded" : "failed",
    osmRes.facilities.length,
    osmRes.ok
      ? `Fetched ${osmRes.facilities.length} OSM facilities around ${locationLabel} (${radiusKm} km)${osmRes.cached ? " [cached]" : ""}.`
      : osmRes.error ?? "Overpass unavailable."
  );

  const partnerRecords = getApprovedPartnerFacilitiesNear({ lat, lng, radiusKm });
  let merged = deduplicateFacilities([...partnerRecords, ...osmRes.facilities]);

  if (typeFilter && typeFilter !== "all") {
    merged = merged.filter((f) => f.facilityType === typeFilter);
  }
  if (emergencyOnly) {
    merged = merged.filter((f) => f.emergencyTagged);
  }
  if (q) {
    merged = merged.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        (f.address ?? "").toLowerCase().includes(q) ||
        f.specialties.some((s) => s.toLowerCase().includes(q))
    );
  }

  merged.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));

  return NextResponse.json({
    origin: { lat, lng, label: locationLabel, radiusKm },
    total: merged.length,
    facilities: merged,
    sourceStatus: {
      osmOk: osmRes.ok,
      osmCached: osmRes.cached,
      osmEndpoint: osmRes.endpointUsed,
      osmError: osmRes.error,
      partnerApprovedCount: partnerRecords.length,
      attribution: "© OpenStreetMap contributors (ODbL)",
      retrievedAt: osmRes.retrievedAt,
    },
    honestyNotice:
      "Missing phone numbers, operating hours, specialties, prices, and PM-JAY statuses are shown honestly as unavailable — never fabricated.",
  });
}
