import { envelopeOk, makeRequestId } from "@/lib/backend/envelope";
import { deduplicateFacilities, fetchNearbyOsmFacilities } from "@/lib/real-data/osm-overpass";
import { getApprovedPartnerFacilitiesNear } from "@/lib/real-data/registry";

/**
 * Emergency-first geospatial lookup (PRD Section 15.1).
 * Queries verified Partner Hub emergency records + live OSM Overpass emergency tags when coordinates are supplied.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const latRaw = searchParams.get("lat");
  const lngRaw = searchParams.get("lng");
  const radiusKm = Math.min(50, Math.max(1, Number(searchParams.get("radiusKm") ?? 10)));

  const hasCoords =
    latRaw !== null && lngRaw !== null && Number.isFinite(Number(latRaw)) && Number.isFinite(Number(lngRaw));
  const lat = hasCoords ? Number(latRaw) : null;
  const lng = hasCoords ? Number(lngRaw) : null;

  let merged = getApprovedPartnerFacilitiesNear({
    lat: lat ?? 23.2599,
    lng: lng ?? 77.4126,
    radiusKm: lat !== null && lng !== null ? radiusKm : 5000,
  });

  if (lat !== null && lng !== null) {
    const osm = await fetchNearbyOsmFacilities({ lat, lng, radiusKm });
    merged = deduplicateFacilities([...merged, ...osm.facilities]);
  }

  const facilities = merged
    .filter((f) => f.emergencyTagged || f.facilityType === "hospital")
    .sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999))
    .slice(0, 20)
    .map((f) => ({
      provider_id: f.facilityId,
      name: f.name,
      address: f.address ?? "Address unavailable in source",
      distance_km: f.distanceKm ?? null,
      contact_phone: f.phone ?? "Contact unavailable",
      live_bed_availability: "unknown_not_live",
      source_updated_at: f.lastUpdatedAt,
      source_attribution: f.sourceAttribution,
      is_synthetic: false,
    }));

  return envelopeOk(
    {
      emergency_mode: true,
      cost_comparison_suppressed: true,
      helplines: ["108", "112"],
      facilities,
    },
    {
      requestId: makeRequestId(),
      warnings: [
        hasCoords
          ? "Live ER bed and ambulance capacity are NOT connected; call the facility phone number (when listed) or 108/112 before travelling."
          : "Pass ?lat=<lat>&lng=<lng> (or enable browser location on /emergency) to query nearby real hospitals from OpenStreetMap.",
      ],
    }
  );
}
