import { NextResponse } from "next/server";
import { DEFAULT_CITY_CENTER, haversineKm } from "@/lib/geo";
import { getStore } from "@/lib/store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get("lat") ?? DEFAULT_CITY_CENTER.lat);
  const lng = Number(searchParams.get("lng") ?? DEFAULT_CITY_CENTER.lng);
  const emergencyOnly = searchParams.get("emergency") === "true";

  let items = getStore().providers.map((p) => ({
    ...p,
    distance: haversineKm(lat, lng, p.coordinates.lat, p.coordinates.lng),
  }));
  if (emergencyOnly) items = items.filter((p) => p.emergencyCapable);
  items.sort((a, b) => a.distance - b.distance);

  return NextResponse.json({
    origin: { lat, lng },
    facilities: items,
    availabilityDisclaimer: "Live bed/ER capacity is not connected in this demo.",
  });
}
