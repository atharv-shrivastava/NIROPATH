/**
 * Geospatial utilities for NIROPATH HealthMap.
 * Uses Haversine formula for distance calculations and generates
 * external OpenStreetMap / Google Maps direction links without leaking PHI.
 */

export const DEFAULT_CITY_CENTER = {
  label: "Pune City Centre",
  lat: 18.5204,
  lng: 73.8567,
};

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}

export function buildOsmDirectionsUrl(params: {
  fromLat?: number;
  fromLng?: number;
  toLat: number;
  toLng: number;
}): string {
  const fromLat = params.fromLat ?? DEFAULT_CITY_CENTER.lat;
  const fromLng = params.fromLng ?? DEFAULT_CITY_CENTER.lng;
  return `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${fromLat},${fromLng};${params.toLat},${params.toLng}`;
}

export function buildGoogleMapsDirectionsUrl(params: {
  fromLat?: number;
  fromLng?: number;
  toLat: number;
  toLng: number;
}): string {
  const origin =
    params.fromLat && params.fromLng
      ? `${params.fromLat},${params.fromLng}`
      : `${DEFAULT_CITY_CENTER.lat},${DEFAULT_CITY_CENTER.lng}`;
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
    origin
  )}&destination=${encodeURIComponent(`${params.toLat},${params.toLng}`)}`;
}
