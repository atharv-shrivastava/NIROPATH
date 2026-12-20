import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import {
  DEFAULT_CITY_CENTER,
  buildGoogleMapsDirectionsUrl,
  buildOsmDirectionsUrl,
  haversineKm,
} from "@/lib/geo";
import { filterProvidersForMap, runAssistantQuery } from "@/lib/assistant-engine";
import { SEED_PROVIDERS } from "@/lib/seed-data";
import { HealthMapView } from "@/components/healthmap/HealthMapView";

vi.mock("maplibre-gl", () => ({
  Map: class {},
  Marker: class {},
  LngLatBounds: class {},
  NavigationControl: class {},
  setWorkerUrl: vi.fn(),
}));

describe("NIROPATH HealthMap utilities", () => {
  it("computes accurate Haversine distances", () => {
    const zero = haversineKm(18.5204, 73.8567, 18.5204, 73.8567);
    expect(zero).toBe(0);

    const sahyadriDist = haversineKm(
      DEFAULT_CITY_CENTER.lat,
      DEFAULT_CITY_CENTER.lng,
      18.528,
      73.848
    );
    expect(sahyadriDist).toBeGreaterThan(0.5);
    expect(sahyadriDist).toBeLessThan(3);
  });

  it("builds valid OpenStreetMap and Google Maps routing URLs", () => {
    const osm = buildOsmDirectionsUrl({ toLat: 18.528, toLng: 73.848 });
    expect(osm).toContain("openstreetmap.org/directions");
    expect(osm).toContain("18.528,73.848");

    const gmaps = buildGoogleMapsDirectionsUrl({
      fromLat: 18.52,
      fromLng: 73.85,
      toLat: 18.528,
      toLng: 73.848,
    });
    expect(gmaps).toContain("google.com/maps/dir/");
    expect(gmaps).toContain("18.52%2C73.85");
  });

  it("filters pharmacy facilities even when listed under polyclinic providerType", () => {
    const pharmacies = filterProvidersForMap(SEED_PROVIDERS, { type: "pharmacy" });
    expect(pharmacies.some((p) => p.providerId === "prov-lokmanya-clinic")).toBe(true);
  });
});

describe("AI Navigator HealthMap tool orchestration", () => {
  it("returns interactive HealthMap data for cardiology query", () => {
    const res = runAssistantQuery({
      query: "Find cardiology hospitals near me",
      preferredLanguage: "en",
    });
    expect(res.data?.showHealthMap).toBe(true);
    expect(res.data?.mapFilters?.specialty).toBe("cardio");
    expect((res.data?.providers ?? []).length).toBeGreaterThan(0);
    expect(
      res.data?.providers?.every((p) =>
        p.specialties.some((s) => s.toLowerCase().includes("cardio"))
      )
    ).toBe(true);
  });

  it("refines previous cardiology search when asked for affordable hospitals only", () => {
    const res = runAssistantQuery({
      query: "Show affordable hospitals only",
      preferredLanguage: "en",
      mapContext: {
        lastFilters: { specialty: "cardio" },
      },
    });
    expect(res.data?.showHealthMap).toBe(true);
    expect(res.data?.mapFilters?.maxPrice).toBe(20000);
    expect(res.data?.mapFilters?.specialty).toBe("cardio");
    expect((res.data?.providers ?? []).every((p) => p.priceRange.low <= 20000)).toBe(true);
  });

  it("provides OSM and Google Maps routeInfo for directions to closest facility", () => {
    const res = runAssistantQuery({
      query: "Give me directions to the closest one",
      preferredLanguage: "en",
      mapContext: {
        lastProviderIds: ["prov-sahyadri-cardio", "prov-kalyani-heart"],
      },
    });
    expect(res.data?.showHealthMap).toBe(true);
    expect(res.data?.routeInfo?.providerId).toBe("prov-sahyadri-cardio");
    expect(res.data?.routeInfo?.osmUrl).toContain("openstreetmap.org/directions");
    expect(res.data?.routeInfo?.googleMapsUrl).toContain("google.com/maps/dir/");
  });
});

describe("HealthMapView fallback rendering", () => {
  it("renders interactive coordinate fallback cleanly when WebGL is unavailable", () => {
    const onExpand = vi.fn();
    const onSelect = vi.fn();
    render(
      <HealthMapView
        providers={SEED_PROVIDERS.slice(0, 2)}
        compact
        onExpand={onExpand}
        onSelect={onSelect}
      />
    );

    expect(screen.getByText(/HealthMap \(2\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Interactive Coordinate Map/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Expand Map/i }));
    expect(onExpand).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /NetraJyoti/i }));
    expect(onSelect).toHaveBeenCalledWith("prov-netra-vision");
  });
});
