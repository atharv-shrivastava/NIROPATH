"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  Bookmark,
  BookmarkCheck,
  CheckSquare,
  ExternalLink,
  LocateFixed,
  Maximize2,
  Navigation,
  Phone,
  ShieldAlert,
  Square,
} from "lucide-react";
import {
  DEFAULT_CITY_CENTER,
  buildGoogleMapsDirectionsUrl,
  buildOsmDirectionsUrl,
  haversineKm,
} from "@/lib/geo";
import { formatINR } from "@/lib/format";
import type { ProviderCard } from "@/lib/types";
import { ProvenanceBadge, StatusChip } from "@/components/ui/Primitives";

export interface HealthMapViewProps {
  providers: ProviderCard[];
  selectedId?: string | null;
  onSelect?: (providerId: string) => void;
  userLocation?: { lat: number; lng: number; label?: string } | null;
  onRequestLocation?: () => void;
  locationStatus?: "idle" | "locating" | "granted" | "denied";
  savedIds?: string[];
  onToggleSave?: (providerId: string) => void;
  compareIds?: string[];
  onToggleCompare?: (providerId: string) => void;
  routeTargetId?: string | null;
  compact?: boolean;
  heightClassName?: string;
  onExpand?: () => void;
  openFullHref?: string;
}

function markerTone(prov: ProviderCard): {
  bg: string;
  border: string;
  text: string;
  badge: string;
} {
  if (prov.emergencyCapable) {
    return {
      bg: "#B33A3A",
      border: "#FFFFFF",
      text: "#FFFFFF",
      badge: "ER",
    };
  }
  if (prov.isSponsored) {
    return {
      bg: "#B87A1E",
      border: "#FFFFFF",
      text: "#FFFFFF",
      badge: "Ad",
    };
  }
  if (prov.providerType === "Diagnostics") {
    return {
      bg: "#3B6C7A",
      border: "#FFFFFF",
      text: "#FFFFFF",
      badge: "Lab",
    };
  }
  if (prov.providerType === "Clinic" || prov.providerType === "Pharmacy") {
    return {
      bg: "#5B756D",
      border: "#FFFFFF",
      text: "#FFFFFF",
      badge: "Cl",
    };
  }
  return {
    bg: "#0F4C45",
    border: "#FFFFFF",
    text: "#FFFFFF",
    badge: "H",
  };
}

export function HealthMapView({
  providers,
  selectedId,
  onSelect,
  userLocation,
  onRequestLocation,
  locationStatus = "idle",
  savedIds = [],
  onToggleSave,
  compareIds = [],
  onToggleCompare,
  routeTargetId,
  compact = false,
  heightClassName,
  onExpand,
  openFullHref = "/healthmap",
}: HealthMapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("maplibre-gl").Map | null>(null);
  const markersRef = useRef<import("maplibre-gl").Marker[]>([]);
  const [mapReady, setMapReady] = useState(false);
  const [mapMode, setMapMode] = useState<"maplibre" | "fallback">("maplibre");
  const [tileNotice, setTileNotice] = useState<string | null>(null);

  const activeProvider = useMemo(() => {
    if (selectedId) {
      const found = providers.find((p) => p.providerId === selectedId);
      if (found) return found;
    }
    if (routeTargetId) {
      const found = providers.find((p) => p.providerId === routeTargetId);
      if (found) return found;
    }
    return providers[0] ?? null;
  }, [providers, selectedId, routeTargetId]);

  const routeTarget = useMemo(() => {
    if (!routeTargetId) return null;
    return providers.find((p) => p.providerId === routeTargetId) ?? null;
  }, [providers, routeTargetId]);

  const refOrigin = userLocation ?? DEFAULT_CITY_CENTER;

  // Initialize MapLibre GL JS dynamically (safe for SSR & no-WebGL environments)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let cancelled = false;
    let mapInstance: import("maplibre-gl").Map | null = null;

    async function setup() {
      try {
        const testCanvas = document.createElement("canvas");
        const gl =
          testCanvas.getContext("webgl2") ||
          testCanvas.getContext("webgl") ||
          testCanvas.getContext("experimental-webgl");
        if (!gl) {
          if (!cancelled) setMapMode("fallback");
          return;
        }

        const maplibregl = await import("maplibre-gl");
        if (cancelled || !containerRef.current) return;

        // Next.js Turbopack breaks MapLibre v6's relative import.meta.url worker lookup;
        // point explicitly to the self-contained worker served from /public/maplibre/.
        if (typeof maplibregl.setWorkerUrl === "function") {
          maplibregl.setWorkerUrl(
            new URL("/maplibre/maplibre-gl-worker.mjs", window.location.origin).href
          );
        }

        const map = new maplibregl.Map({
          container: containerRef.current,
          center: [refOrigin.lng, refOrigin.lat],
          zoom: 12.2,
          attributionControl: { compact: true },
          style: {
            version: 8,
            sources: {
              osm: {
                type: "raster",
                tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
                tileSize: 256,
                attribution: "© OpenStreetMap contributors",
              },
            },
            layers: [
              {
                id: "osm-tiles",
                type: "raster",
                source: "osm",
                minzoom: 0,
                maxzoom: 19,
                paint: {
                  "raster-saturation": -0.18,
                  "raster-brightness-min": 0.04,
                },
              },
            ],
          },
        });

        map.addControl(
          new maplibregl.NavigationControl({ showCompass: false }),
          "top-right"
        );

        let tileErrorCount = 0;
        map.on("error", (ev) => {
          const msg = String(ev?.error?.message ?? "").toLowerCase();
          if (msg.includes("webgl") || msg.includes("worker")) {
            if (!cancelled) setMapMode("fallback");
            return;
          }
          tileErrorCount += 1;
          if (tileErrorCount >= 2 && !cancelled) {
            setTileNotice(
              "Live OSM map tiles are unreachable offline — interactive facility pins remain active."
            );
          }
        });

        map.on("load", () => {
          if (cancelled) return;
          map.addSource("niropath-route", {
            type: "geojson",
            data: {
              type: "FeatureCollection",
              features: [],
            },
          });
          map.addLayer({
            id: "niropath-route-line",
            type: "line",
            source: "niropath-route",
            layout: { "line-join": "round", "line-cap": "round" },
            paint: {
              "line-color": "#C4654A",
              "line-width": 3.5,
              "line-dasharray": [2, 1.5],
            },
          });
          setMapReady(true);
        });

        mapInstance = map;
        mapRef.current = map;
      } catch {
        if (!cancelled) setMapMode("fallback");
      }
    }

    void setup();

    return () => {
      cancelled = true;
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      if (mapInstance) {
        mapInstance.remove();
      }
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Synchronize markers, bounds, and route polyline whenever providers / selection / userLocation change
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || mapMode !== "maplibre") return;

    let cancelled = false;
    void (async () => {
      const maplibregl = await import("maplibre-gl");
      if (cancelled || !mapRef.current) return;

      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];

      const bounds = new maplibregl.LngLatBounds();
      let hasBounds = false;

      // Origin marker (GPS or reference city centre)
      const originEl = document.createElement("div");
      originEl.className = "flex h-4 w-4 items-center justify-center rounded-full border-2 border-white bg-[#1D6FA5] shadow-md";
      originEl.title = userLocation ? "Your Location (GPS)" : DEFAULT_CITY_CENTER.label;
      const originMarker = new maplibregl.Marker({ element: originEl })
        .setLngLat([refOrigin.lng, refOrigin.lat])
        .addTo(map);
      markersRef.current.push(originMarker);
      bounds.extend([refOrigin.lng, refOrigin.lat]);
      hasBounds = true;

      for (const prov of providers) {
        const tone = markerTone(prov);
        const isSelected = activeProvider?.providerId === prov.providerId;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.setAttribute(
          "aria-label",
          `${prov.name}${prov.isSponsored ? " (Sponsored)" : ""}${prov.emergencyCapable ? " (Emergency)" : ""}`
        );
        btn.style.backgroundColor = tone.bg;
        btn.style.borderColor = isSelected ? "#142321" : tone.border;
        btn.style.color = tone.text;
        btn.style.transform = isSelected ? "scale(1.18)" : "scale(1)";
        btn.style.zIndex = isSelected ? "10" : "1";
        btn.className =
          "flex h-8 min-w-[32px] cursor-pointer items-center justify-center rounded-full border-2 px-1.5 text-[10px] font-extrabold shadow-md transition-transform focus:outline-none focus:ring-2 focus:ring-[#0F4C45]";
        btn.textContent = tone.badge;
        btn.title = `${prov.name} · ${prov.distance} km`;
        btn.onclick = () => {
          onSelect?.(prov.providerId);
        };

        const marker = new maplibregl.Marker({ element: btn })
          .setLngLat([prov.coordinates.lng, prov.coordinates.lat])
          .addTo(map);
        markersRef.current.push(marker);
        bounds.extend([prov.coordinates.lng, prov.coordinates.lat]);
        hasBounds = true;
      }

      // Route polyline source update
      const routeSource = map.getSource("niropath-route") as
        | import("maplibre-gl").GeoJSONSource
        | undefined;
      if (routeSource) {
        if (routeTarget) {
          routeSource.setData({
            type: "FeatureCollection",
            features: [
              {
                type: "Feature",
                properties: {},
                geometry: {
                  type: "LineString",
                  coordinates: [
                    [refOrigin.lng, refOrigin.lat],
                    [routeTarget.coordinates.lng, routeTarget.coordinates.lat],
                  ],
                },
              },
            ],
          });
        } else {
          routeSource.setData({ type: "FeatureCollection", features: [] });
        }
      }

      if (hasBounds) {
        try {
          if (providers.length === 1) {
            map.flyTo({
              center: [providers[0].coordinates.lng, providers[0].coordinates.lat],
              zoom: 13.8,
              pitch: 38,
              duration: 550,
            });
          } else {
            map.fitBounds(bounds, {
              padding: compact ? 42 : 64,
              maxZoom: 14,
              duration: 450,
            });
          }
        } catch {
          // ignore viewport fit error during teardown
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [providers, activeProvider?.providerId, routeTarget, mapReady, mapMode, refOrigin.lat, refOrigin.lng, userLocation, compact, onSelect]);

  // Resize MapLibre canvas when container changes (e.g. expanding from chat to fullscreen)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      mapRef.current?.resize();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [compact, heightClassName]);

  const mapHeight =
    heightClassName ?? (compact ? "h-64 sm:h-72" : "h-[420px] sm:h-[520px] lg:h-[600px]");

  const activeDistanceKm = activeProvider
    ? userLocation
      ? haversineKm(
          userLocation.lat,
          userLocation.lng,
          activeProvider.coordinates.lat,
          activeProvider.coordinates.lng
        )
      : activeProvider.distance
    : null;

  return (
    <div
      className="overflow-hidden rounded-2xl border"
      style={{
        borderColor: "var(--np-border)",
        backgroundColor: "var(--np-surface)",
      }}
    >
      {/* Top Map Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2 text-xs"
        style={{
          borderColor: "var(--np-border)",
          backgroundColor: "var(--np-surface-warm)",
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold" style={{ color: "var(--np-text)" }}>
            HealthMap ({providers.length})
          </span>
          <span className="text-[11px]" style={{ color: "var(--np-text-muted)" }}>
            {mapMode === "maplibre"
              ? "MapLibre GL · OpenStreetMap"
              : "Interactive Coordinate Map (WebGL Fallback)"}
          </span>
          <span className="text-[11px]" style={{ color: "var(--np-text-muted)" }}>
            · {userLocation ? "GPS origin" : DEFAULT_CITY_CENTER.label}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onRequestLocation && (
            <button
              type="button"
              onClick={onRequestLocation}
              className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold"
              style={{
                borderColor: "var(--np-border)",
                backgroundColor: "var(--np-surface)",
                color:
                  locationStatus === "granted"
                    ? "var(--np-primary)"
                    : "var(--np-text)",
              }}
            >
              <LocateFixed className="h-3 w-3" aria-hidden="true" />
              {locationStatus === "locating"
                ? "Locating…"
                : locationStatus === "granted"
                ? "GPS On"
                : "Use GPS"}
            </button>
          )}

          {onExpand && (
            <button
              type="button"
              onClick={onExpand}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white"
              style={{ backgroundColor: "var(--np-primary)" }}
            >
              <Maximize2 className="h-3 w-3" aria-hidden="true" />
              Expand Map
            </button>
          )}

          {compact && (
            <Link
              href={openFullHref}
              className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold"
              style={{
                borderColor: "var(--np-border)",
                backgroundColor: "var(--np-surface)",
                color: "var(--np-primary)",
              }}
            >
              Full Page
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>

      {tileNotice && (
        <div
          role="status"
          className="border-b px-3 py-1.5 text-[11px]"
          style={{
            borderColor: "var(--np-border)",
            backgroundColor: "var(--np-accent-soft)",
            color: "#855207",
          }}
        >
          {tileNotice}
        </div>
      )}

      {/* Map Canvas OR Accessible Coordinate Grid Fallback */}
      <div className={`relative w-full ${mapHeight}`}>
        {mapMode === "maplibre" ? (
          <div
            ref={containerRef}
            className="h-full w-full"
            aria-label="Interactive MapLibre OpenStreetMap Healthcare Map"
          />
        ) : (
          <div
            aria-label="Interactive healthcare facility coordinate map"
            className="relative h-full w-full overflow-hidden bg-[radial-gradient(#C8D5D0_1px,transparent_1px)] [background-size:20px_20px]"
            style={{ backgroundColor: "#F2F5F3" }}
          >
            {/* Simple origin marker */}
            <div
              style={{ left: "50%", top: "50%" }}
              className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#1D6FA5] shadow"
              title={userLocation ? "Your Location" : DEFAULT_CITY_CENTER.label}
            />
            {providers.map((prov) => {
              const tone = markerTone(prov);
              const isSelected = activeProvider?.providerId === prov.providerId;
              return (
                <button
                  key={prov.providerId}
                  type="button"
                  onClick={() => onSelect?.(prov.providerId)}
                  style={{
                    left: `${prov.coordinates.xPct}%`,
                    top: `${prov.coordinates.yPct}%`,
                    backgroundColor: tone.bg,
                    borderColor: isSelected ? "#142321" : tone.border,
                    color: tone.text,
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 px-2 py-1 text-[10px] font-bold shadow transition ${
                    isSelected ? "z-10 scale-110 ring-2 ring-[#0F4C45]/40" : "hover:scale-105"
                  }`}
                >
                  {tone.badge} · {prov.name.split(" ")[0]} ({prov.distance} km)
                </button>
              );
            })}
          </div>
        )}

        {/* Map Marker Legend Overlay */}
        <div
          className="pointer-events-none absolute bottom-2 left-2 z-10 flex flex-wrap gap-1.5 rounded-xl border px-2 py-1 text-[10px] font-semibold backdrop-blur-sm"
          style={{
            borderColor: "var(--np-border)",
            backgroundColor: "rgba(255,255,255,0.92)",
            color: "#142321",
          }}
        >
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0F4C45]" /> Hospital
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#B33A3A]" /> Emergency
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#3B6C7A]" /> Lab
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#5B756D]" /> Clinic/Pharmacy
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#B87A1E]" /> Sponsored
          </span>
        </div>
      </div>

      {/* Selected Facility Action Bar */}
      {activeProvider && (
        <div
          className="border-t p-3 text-xs"
          style={{
            borderColor: "var(--np-border)",
            backgroundColor: "var(--np-surface)",
          }}
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <h4 className="text-sm font-bold" style={{ color: "var(--np-text)" }}>
                  {activeProvider.name}
                </h4>
                <StatusChip label={activeProvider.providerType} tone="sage" />
                {activeProvider.emergencyCapable && (
                  <StatusChip
                    label="Emergency"
                    tone="danger"
                    icon={<ShieldAlert className="h-3 w-3" aria-hidden="true" />}
                  />
                )}
                {activeProvider.isSponsored && (
                  <StatusChip label="Sponsored" tone="amber" />
                )}
              </div>
              <p style={{ color: "var(--np-text-muted)" }}>
                {activeDistanceKm} km · {activeProvider.address}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {activeProvider.priceRange.low > 0 ? (
                  <>
                    <span className="font-bold tabular-nums" style={{ color: "var(--np-primary)" }}>
                      {formatINR(activeProvider.priceRange.low)} –{" "}
                      {formatINR(activeProvider.priceRange.high)}
                    </span>
                    <span style={{ color: "var(--np-text-muted)" }}>
                      ({activeProvider.priceRange.procedure})
                    </span>
                  </>
                ) : (
                  <span className="font-semibold" style={{ color: "var(--np-text-muted)" }}>
                    Price not published by provider.
                  </span>
                )}
              </div>
              <ProvenanceBadge provenance={activeProvider.provenance} />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <a
                href={buildOsmDirectionsUrl({
                  fromLat: userLocation?.lat,
                  fromLng: userLocation?.lng,
                  toLat: activeProvider.coordinates.lat,
                  toLng: activeProvider.coordinates.lng,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-white"
                style={{ backgroundColor: "var(--np-primary)" }}
              >
                <Navigation className="h-3 w-3" aria-hidden="true" />
                OSM Route
              </a>
              <a
                href={buildGoogleMapsDirectionsUrl({
                  fromLat: userLocation?.lat,
                  fromLng: userLocation?.lng,
                  toLat: activeProvider.coordinates.lat,
                  toLng: activeProvider.coordinates.lng,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold"
                style={{
                  borderColor: "var(--np-border)",
                  color: "var(--np-text)",
                }}
              >
                Google Maps
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
              {activeProvider.contactPhone &&
              !activeProvider.contactPhone.toLowerCase().includes("unavailable") ? (
                <a
                  href={`tel:${activeProvider.contactPhone.replace(/[^+\d]/g, "")}`}
                  className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold"
                  style={{
                    borderColor: "var(--np-border)",
                    color: "var(--np-text)",
                  }}
                >
                  <Phone className="h-3 w-3" aria-hidden="true" />
                  Call
                </a>
              ) : (
                <span
                  className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px]"
                  style={{ borderColor: "var(--np-border)", color: "var(--np-text-muted)" }}
                >
                  Phone unavailable
                </span>
              )}

              {onToggleSave && (
                <button
                  type="button"
                  onClick={() => onToggleSave(activeProvider.providerId)}
                  className="inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold"
                  style={{
                    borderColor: "var(--np-border)",
                    color: savedIds.includes(activeProvider.providerId)
                      ? "var(--np-primary)"
                      : "var(--np-text)",
                  }}
                >
                  {savedIds.includes(activeProvider.providerId) ? (
                    <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Save
                </button>
              )}

              {onToggleCompare && (
                <button
                  type="button"
                  onClick={() => onToggleCompare(activeProvider.providerId)}
                  className="inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold"
                  style={{
                    borderColor: "var(--np-border)",
                    color: compareIds.includes(activeProvider.providerId)
                      ? "var(--np-primary)"
                      : "var(--np-text)",
                  }}
                >
                  {compareIds.includes(activeProvider.providerId) ? (
                    <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Square className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Compare
                </button>
              )}
            </div>
          </div>

          <p className="mt-2 text-[11px]" style={{ color: "var(--np-text-muted)" }}>
            Honesty note: Live bed availability, doctor attendance, and real-time slots are not connected in this synthetic demo. Contact the facility desk before travelling.
          </p>
        </div>
      )}
    </div>
  );
}
