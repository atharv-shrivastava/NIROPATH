import { NextResponse } from "next/server";
import { realRecordToProviderCard } from "@/lib/assistant-engine";
import { deduplicateFacilities, fetchNearbyOsmFacilities } from "@/lib/real-data/osm-overpass";
import { getApprovedPartnerFacilitiesNear } from "@/lib/real-data/registry";
import { REFERENCE_CITY_PRESETS, type RealFacilityRecord } from "@/lib/real-data/types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").toLowerCase().trim();
  const specialty = (searchParams.get("specialty") ?? "").toLowerCase().trim();
  const facilityType = (searchParams.get("type") ?? "").toLowerCase().trim();
  const empanelledOnly = searchParams.get("empanelled") === "true";
  const emergencyOnly = searchParams.get("emergency") === "true";
  const maxPriceRaw = searchParams.get("maxPrice");
  const maxPrice = maxPriceRaw ? Number(maxPriceRaw) : null;
  const latRaw = searchParams.get("lat");
  const lngRaw = searchParams.get("lng");
  const cityParam = (searchParams.get("city") ?? "").toLowerCase().trim();
  const radiusKm = Math.min(50, Math.max(1, Number(searchParams.get("radiusKm") ?? 8)));
  const sortBy = searchParams.get("sort") ?? "distance";

  const presetCity = cityParam
    ? REFERENCE_CITY_PRESETS.find((c) => c.id === cityParam || c.label.toLowerCase().includes(cityParam))
    : undefined;

  const hasCoords =
    latRaw !== null && lngRaw !== null && Number.isFinite(Number(latRaw)) && Number.isFinite(Number(lngRaw));
  const userLat = hasCoords ? Number(latRaw) : presetCity?.lat ?? null;
  const userLng = hasCoords ? Number(lngRaw) : presetCity?.lng ?? null;

  let records: RealFacilityRecord[] = getApprovedPartnerFacilitiesNear({
    lat: userLat ?? 23.2599,
    lng: userLng ?? 77.4126,
    radiusKm: userLat !== null && userLng !== null ? radiusKm : 5000,
  });

  let osmNote = "Verified Partner Hub records only. Share GPS coordinates (?lat=&lng=) or choose a city to load live OpenStreetMap facilities.";
  if (userLat !== null && userLng !== null) {
    const osmRes = await fetchNearbyOsmFacilities({
      lat: userLat,
      lng: userLng,
      radiusKm,
    });
    records = deduplicateFacilities([...records, ...osmRes.facilities]);
    osmNote = osmRes.ok
      ? `Real facility discovery (${osmRes.facilities.length} OSM Overpass records + verified partners) · © OpenStreetMap contributors (ODbL).`
      : `Approved partners only (${osmRes.error ?? "Overpass unavailable"}).`;
  }

  let items = records.map(realRecordToProviderCard);

  if (q) {
    items = items.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.address.toLowerCase().includes(q) ||
        p.services.some((s) => s.toLowerCase().includes(q)) ||
        p.specialties.some((s) => s.toLowerCase().includes(q))
    );
  }

  if (specialty && specialty !== "all") {
    items = items.filter((p) => p.specialties.some((s) => s.toLowerCase().includes(specialty)));
  }

  if (facilityType && facilityType !== "all") {
    items = items.filter(
      (p) =>
        p.providerType.toLowerCase().includes(facilityType) ||
        (facilityType === "pharmacy" &&
          (p.specialties.some((s) => s.toLowerCase().includes("pharmacy")) ||
            p.services.some((s) => s.toLowerCase().includes("pharmacy"))))
    );
  }

  if (empanelledOnly) {
    items = items.filter((p) => p.schemeEmpanelment.status === "empanelled_verified");
  }

  if (emergencyOnly) {
    items = items.filter((p) => p.emergencyCapable);
  }

  if (maxPrice !== null && Number.isFinite(maxPrice) && maxPrice > 0) {
    items = items.filter((p) => p.priceRange.low > 0 && p.priceRange.low <= maxPrice);
  }

  if (sortBy === "price") {
    items.sort((a, b) => (a.priceRange.low || Number.MAX_SAFE_INTEGER) - (b.priceRange.low || Number.MAX_SAFE_INTEGER));
  } else {
    items.sort((a, b) => a.distance - b.distance);
  }

  return NextResponse.json({
    providers: items,
    total: items.length,
    filtersApplied: {
      q: q || null,
      specialty: specialty || "all",
      type: facilityType || "all",
      empanelledOnly,
      emergencyOnly,
      maxPrice: maxPrice && Number.isFinite(maxPrice) ? maxPrice : null,
      distanceSource: hasCoords ? "user_gps_haversine" : presetCity ? `city_preset_${presetCity.id}` : "partner_registry_only",
    },
    provenanceNote: `${osmNote} Live bed/slot availability and unpublished prices are never fabricated.`,
  });
}
