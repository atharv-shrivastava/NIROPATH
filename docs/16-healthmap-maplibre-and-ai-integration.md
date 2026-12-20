# 16 — HealthMap (MapLibre GL JS + OpenStreetMap + AI Navigator Integration)

NIROPATH HealthMap provides two synchronized ways to discover healthcare facilities using the same underlying facility API (`/api/providers`) and filtering engine (`filterProvidersForMap`):

1. **Dedicated HealthMap Experience (`/healthmap`):** Accessible from the main navigation drawer (`AppShell`), the Care Portal homepage (`Open HealthMap`), the 3D Care Orbit toolbar, and `/discover`.
2. **In-Conversation Interactive HealthMap (`UniversalAssistant`):** Rendered inline below AI Navigator responses for location, specialty, affordable, emergency, and routing queries, with an **Expand Map** toggle that temporarily minimizes the robot companion into a compact pill without losing conversation context.

## Architecture & Files

| File | Purpose |
|---|---|
| `src/lib/geo.ts` | `DEFAULT_CITY_CENTER`, `haversineKm()`, `buildOsmDirectionsUrl()`, `buildGoogleMapsDirectionsUrl()` |
| `src/app/api/providers/route.ts` | Shared facility API supporting `q`, `specialty`, `type` (including `pharmacy` matching polyclinics with pharmacy services), `empanelled=true`, `emergency=true`, `maxPrice`, `lat`/`lng` (Haversine distance recalculation), and `sort=distance\|price` |
| `src/lib/assistant-engine.ts` | Extends `AssistantResponsePayload` with `showHealthMap`, `mapFilters`, and `routeInfo`; supports follow-up refinements (`"Show affordable hospitals only"`, `"Give me directions to the closest one"`) |
| `src/app/api/assistant/route.ts` | Forwards optional `mapContext` (`lastFilters`, `lastProviderIds`, `userLocation`) to `runAssistantQuery` |
| `src/components/healthmap/HealthMapView.tsx` | Dynamic **MapLibre GL JS** (`maplibre-gl`) component calling `setWorkerUrl("/maplibre/maplibre-gl-worker.mjs")` for Next.js 16 Turbopack compatibility, OpenStreetMap raster tiles, color-coded markers, dashed GeoJSON route polyline, opt-in GPS button, OSM/Google Maps links, save/compare toggles, provenance badges, and automatic WebGL/worker-unavailable interactive coordinate fallback |
| `public/maplibre/maplibre-gl-worker.mjs` | Self-contained MapLibre GL JS v6.23.0 ES module worker served from `/maplibre/maplibre-gl-worker.mjs` (fixes Turbopack `import.meta.url` worker lookup failure) |
| `src/app/healthmap/page.tsx` | Full dedicated desktop split-panel and mobile map-first HealthMap page with `localStorage` saved locations |
| `src/components/assistant/UniversalAssistant.tsx` | Preserves vertical layout (Header → Large Robot → Chat → Composer); embeds compact `HealthMapView` inline and expands to full viewport on click with a minimized companion bar and **Return to Conversation** button |
| `src/test/healthmap.test.tsx` | Vitest tests for Haversine math, routing URLs, pharmacy filter, AI refinements, directions tool, and `HealthMapView` fallback rendering |

## Data Transparency & PostGIS Readiness

- Facility records in this demo are synthetic demonstration fixtures (`isSynthetic: true`) structured to map cleanly to a **PostgreSQL + PostGIS** `ST_DWithin` / `ST_Distance` repository adapter in production.
- Every marker and facility card clearly separates:
  - **Verification status:** `verified`, `provisional`, `unverified`, `stale`
  - **Pricing type:** `estimate` vs `provider_quote`
  - **Sponsored placement:** amber `Sponsored` label, never altering clinical priority
  - **Availability honesty:** Live hospital beds, doctor attendance, and real-time slot feeds are explicitly noted as unconnected in the demo and are never fabricated.

## Run & Verification Commands

```powershell
# Start dev server (PC + mobile LAN access)
pnpm run dev -- -H 0.0.0.0

# Open HealthMap on PC
# http://localhost:3000/healthmap

# Run full static checks, tests, and production build
pnpm run typecheck
pnpm run lint
pnpm run test:run
pnpm run build

# Run only HealthMap tests
pnpm exec vitest run src/test/healthmap.test.tsx
```

## Example API Queries

```text
GET /api/providers?specialty=cardio&maxPrice=20000
GET /api/providers?type=pharmacy
GET /api/providers?lat=18.52&lng=73.85&sort=distance
POST /api/assistant  {"query": "Find cardiology hospitals near me", "preferredLanguage": "en"}
POST /api/assistant  {"query": "Show affordable hospitals only", "preferredLanguage": "en", "mapContext": {"lastFilters": {"specialty": "cardio"}}}
POST /api/assistant  {"query": "Give me directions to the closest one", "preferredLanguage": "en", "mapContext": {"lastProviderIds": ["prov-sahyadri-cardio"]}}
```
