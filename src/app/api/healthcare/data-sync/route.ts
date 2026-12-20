import { NextResponse } from "next/server";
import { fetchNearbyOsmFacilities } from "@/lib/real-data/osm-overpass";
import { recordSourceSyncResult } from "@/lib/real-data/registry";
import { REFERENCE_CITY_PRESETS } from "@/lib/real-data/types";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    sourceId?: string;
    cityId?: string;
    lat?: number;
    lng?: number;
    radiusKm?: number;
  };
  const sourceId = body.sourceId ?? "src-osm-overpass";

  if (sourceId === "src-datagov-nhp") {
    const apiKey = process.env.DATA_GOV_IN_API_KEY?.trim();
    const resourceId = process.env.DATA_GOV_IN_HOSPITAL_RESOURCE_ID?.trim();
    if (!apiKey || !resourceId) {
      const job = recordSourceSyncResult(
        sourceId,
        "api_key_required",
        0,
        "Cannot sync National Hospital Directory: DATA_GOV_IN_API_KEY or DATA_GOV_IN_HOSPITAL_RESOURCE_ID is not configured."
      );
      return NextResponse.json({ ok: false, job }, { status: 400 });
    }
    try {
      const url = `https://api.data.gov.in/resource/${encodeURIComponent(resourceId)}?api-key=${encodeURIComponent(apiKey)}&format=json&limit=25`;
      const res = await fetch(url);
      if (!res.ok) {
        const job = recordSourceSyncResult(
          sourceId,
          "failed",
          0,
          `data.gov.in API returned HTTP ${res.status}.`
        );
        return NextResponse.json({ ok: false, job }, { status: 502 });
      }
      const data = (await res.json()) as { records?: unknown[] };
      const count = Array.isArray(data.records) ? data.records.length : 0;
      const job = recordSourceSyncResult(
        sourceId,
        "succeeded",
        count,
        `Imported ${count} records from official data.gov.in Hospital Directory.`
      );
      return NextResponse.json({ ok: true, job });
    } catch (e) {
      const job = recordSourceSyncResult(
        sourceId,
        "failed",
        0,
        `data.gov.in sync failed: ${e instanceof Error ? e.message : "network error"}`
      );
      return NextResponse.json({ ok: false, job }, { status: 502 });
    }
  }

  if (sourceId === "src-pmjay-hem" || sourceId === "src-cghs-rates") {
    const job = recordSourceSyncResult(
      sourceId,
      "skipped_no_public_api",
      0,
      "Official portal does not expose an unauthenticated open API; automated scraping is intentionally disabled. Use source-linked verification."
    );
    return NextResponse.json({ ok: false, job }, { status: 400 });
  }

  // Default: live OSM Overpass test sync
  const city =
    REFERENCE_CITY_PRESETS.find((c) => c.id === body.cityId) ?? REFERENCE_CITY_PRESETS[0];
  const lat = Number.isFinite(body.lat) ? Number(body.lat) : city.lat;
  const lng = Number.isFinite(body.lng) ? Number(body.lng) : city.lng;
  const radiusKm = Math.max(2, Math.min(25, Number(body.radiusKm ?? 5)));

  const osmRes = await fetchNearbyOsmFacilities({ lat, lng, radiusKm });
  const job = recordSourceSyncResult(
    "src-osm-overpass",
    osmRes.ok ? "succeeded" : "failed",
    osmRes.facilities.length,
    osmRes.ok
      ? `Synchronised ${osmRes.facilities.length} real OSM facilities near ${city.label} via ${osmRes.endpointUsed}.`
      : osmRes.error ?? "OSM Overpass request failed."
  );

  return NextResponse.json({ ok: osmRes.ok, job, sampleCount: osmRes.facilities.length });
}
