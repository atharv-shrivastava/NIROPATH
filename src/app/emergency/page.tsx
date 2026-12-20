"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ExternalLink, LocateFixed, MapPin, Navigation, PhoneCall, WifiOff } from "lucide-react";
import { buildGoogleMapsDirectionsUrl, buildOsmDirectionsUrl } from "@/lib/geo";
import { REFERENCE_CITY_PRESETS, type RealFacilityRecord } from "@/lib/real-data/types";
import { Card, StatusChip } from "@/components/ui/Primitives";

const OFFLINE_ER_KEY = "niropath_offline_emergency_snapshot_v1";

export default function EmergencyPage() {
  const [facilities, setFacilities] = useState<RealFacilityRecord[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(OFFLINE_ER_KEY);
      return raw ? (JSON.parse(raw) as { facilities?: RealFacilityRecord[] }).facilities ?? [] : [];
    } catch {
      return [];
    }
  });
  const [cachedAt, setCachedAt] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(OFFLINE_ER_KEY);
      return raw ? (JSON.parse(raw) as { savedAt?: string }).savedAt ?? null : null;
    } catch {
      return null;
    }
  });
  const [cityId, setCityId] = useState("");
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const searchEmergency = useCallback(async (lat: number, lng: number, label: string) => {
    setLoading(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/healthcare/emergency?lat=${lat}&lng=${lng}&radiusKm=15`, {
        cache: "no-store",
      });
      const d = (await res.json()) as {
        facilities?: RealFacilityRecord[];
        sourceError?: string | null;
      };
      const list = d.facilities ?? [];
      setFacilities(list);
      const savedAt = new Date().toISOString();
      setCachedAt(savedAt);
      try {
        window.localStorage.setItem(OFFLINE_ER_KEY, JSON.stringify({ savedAt, label, facilities: list }));
      } catch {
        // ignore
      }
      if (d.sourceError) setNotice(d.sourceError);
      else if (list.length === 0) {
        setNotice(`No OpenStreetMap nodes explicitly tagged emergency=yes found within 15 km of ${label}. Call 108 or 112 immediately in a medical emergency.`);
      }
    } catch {
      setNotice("Network unreachable — showing last locally cached emergency snapshot if available.");
    } finally {
      setLoading(false);
    }
  }, []);

  const detectLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setNotice("Location unavailable; pick a city below or call 108 / 112.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => void searchEmergency(pos.coords.latitude, pos.coords.longitude, "Browser GPS"),
      () => setNotice("Location permission denied. Select a city below or call 108 / 112.")
    );
  };

  return (
    <div className="space-y-5">
      <div role="alert" className="rounded-3xl border-2 border-[#B83B3B] bg-[#FCEEEE] p-5 text-[#8E2323]">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-1 h-7 w-7 shrink-0" aria-hidden="true" />
          <div>
            <StatusChip label="Emergency-First Priority Mode" tone="danger" />
            <h1 className="mt-2 text-2xl font-extrabold">Seek Immediate Emergency Medical Care</h1>
            <p className="mt-1 text-sm">
              Cost shopping and non-urgent questionnaires are suppressed. NIROPATH never fabricates hospital bed capacity, ICU availability, doctor attendance, or ambulance ETAs.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a href="tel:108" className="inline-flex items-center gap-2 rounded-xl bg-[#B83B3B] px-5 py-3 text-sm font-bold text-white hover:bg-[#8E2323]">
                <PhoneCall className="h-4 w-4" aria-hidden="true" />
                Call 108 (Ambulance)
              </a>
              <a href="tel:112" className="inline-flex items-center gap-2 rounded-xl border border-[#B83B3B] bg-white px-5 py-3 text-sm font-bold text-[#8E2323]">
                <PhoneCall className="h-4 w-4" aria-hidden="true" />
                Call 112 (National Emergency)
              </a>
            </div>
          </div>
        </div>
      </div>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#132624]">
              Real Emergency-Tagged Facilities (`emergency=yes` or Verified Partner)
            </h2>
            <p className="mt-0.5 text-xs text-[#855207]">
              Only facilities explicitly tagged emergency-capable in OpenStreetMap or Admin-verified are shown. Call before travelling if safe.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={detectLocation}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F5C54] px-3.5 py-2 text-xs font-semibold text-white"
            >
              <LocateFixed className="h-3.5 w-3.5" /> Find Near Me (GPS)
            </button>
            <select
              aria-label="Manual city for emergency lookup"
              value={cityId}
              onChange={(e) => {
                const c = REFERENCE_CITY_PRESETS.find((x) => x.id === e.target.value);
                setCityId(e.target.value);
                if (c) void searchEmergency(c.lat, c.lng, c.label);
              }}
              className="rounded-xl border border-[#D4DFDC] bg-[#F8F7F3] px-3 py-2 text-xs font-semibold"
            >
              <option value="">Manual city lookup…</option>
              {REFERENCE_CITY_PRESETS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}, {c.state}
                </option>
              ))}
            </select>
          </div>
        </div>

        {cachedAt && (
          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-[#5B756D]">
            <WifiOff className="h-3.5 w-3.5" />
            Offline emergency snapshot stored locally: {new Date(cachedAt).toLocaleString("en-IN")} (offline data may be outdated).
          </p>
        )}

        {notice && (
          <p className="mt-3 rounded-xl bg-[#FDF5E6] px-3.5 py-2 text-xs text-[#855207]">{notice}</p>
        )}

        {loading ? (
          <p className="mt-4 text-xs text-[#5B756D]">Querying OpenStreetMap Overpass &amp; verified partners…</p>
        ) : facilities.length === 0 ? (
          <p className="mt-4 text-xs text-[#5B756D]">
            No emergency facilities loaded yet. Grant GPS permission or select a city above.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {facilities.map((f) => (
              <div key={f.facilityId} className="rounded-2xl border border-[#D4DFDC] bg-[#FAF9F6] p-4 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#132624]">{f.name}</h3>
                  <StatusChip label={`${f.distanceKm ?? "?"} km`} tone="teal" />
                </div>
                <p className="mt-1 flex items-center gap-1 text-[#475E5B]">
                  <MapPin className="h-3.5 w-3.5" />
                  {f.address ?? "Address unavailable in source"}
                </p>
                <p className="mt-1 font-semibold text-[#8E2323]">
                  Live ER bed / ICU capacity: Not connected (never fabricated)
                </p>
                <p className="mt-1 text-[11px] text-[#5B756D]">
                  Source: {f.sourceName} · {f.emergencySourceNote ?? ""}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {f.phone ? (
                    <a href={`tel:${f.phone}`} className="inline-flex items-center gap-1 rounded-xl bg-[#0F5C54] px-3 py-1.5 font-semibold text-white">
                      <PhoneCall className="h-3.5 w-3.5" /> Call {f.phone}
                    </a>
                  ) : (
                    <span className="rounded-xl border border-[#D4DFDC] px-3 py-1.5 text-[#5B756D]">
                      Phone unavailable
                    </span>
                  )}
                  <a
                    href={buildOsmDirectionsUrl({ toLat: f.lat, toLng: f.lng })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-[#D4DFDC] bg-white px-3 py-1.5 font-semibold"
                  >
                    <Navigation className="h-3.5 w-3.5" /> OSM Directions
                  </a>
                  <a
                    href={buildGoogleMapsDirectionsUrl({ toLat: f.lat, toLng: f.lng })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-[#D4DFDC] bg-white px-3 py-1.5 font-semibold"
                  >
                    Google Maps <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <div>
        <Link href="/healthmap" className="text-xs font-semibold text-[#0F5C54] hover:underline">
          Open Full HealthMap →
        </Link>
      </div>
    </div>
  );
}
