import { NextResponse } from "next/server";
import { fetchNearbyOsmFacilities } from "@/lib/real-data/osm-overpass";
import { getApprovedPartnerFacilitiesNear } from "@/lib/real-data/registry";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  const radiusKm = Math.max(2, Math.min(50, Number(searchParams.get("radiusKm") ?? 10)));

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json({
      nationalHelplines: [
        { number: "112", label: "National Emergency Response Support System (ERSS - India)" },
        { number: "108", label: "Emergency Ambulance Service (Supported States)" },
      ],
      facilities: [],
      message: "Provide valid lat & lng coordinates to search emergency-tagged facilities nearby.",
      availabilityDisclaimer:
        "Bed availability, ICU capacity, doctor attendance, and response times are NEVER fabricated.",
    });
  }

  const osmRes = await fetchNearbyOsmFacilities({ lat, lng, radiusKm });
  const partnerEr = getApprovedPartnerFacilitiesNear({ lat, lng, radiusKm }).filter(
    (f) => f.emergencyTagged
  );
  const emergencyFacilities = [...partnerEr, ...osmRes.facilities.filter((f) => f.emergencyTagged)].sort(
    (a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999)
  );

  return NextResponse.json({
    origin: { lat, lng, radiusKm },
    nationalHelplines: [
      { number: "112", label: "National Emergency Response Support System (ERSS - India)" },
      { number: "108", label: "Emergency Ambulance Service (Supported States)" },
    ],
    total: emergencyFacilities.length,
    facilities: emergencyFacilities,
    sourceOk: osmRes.ok,
    sourceError: osmRes.error,
    attribution: "© OpenStreetMap contributors (ODbL)",
    availabilityDisclaimer:
      "Only facilities explicitly tagged emergency=yes or Admin-verified are listed. Live bed/ICU/doctor availability is NOT connected.",
  });
}
