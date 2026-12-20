# 19 — Real Location-Based Healthcare Data Integration Report

This document summarizes the removal of fabricated operational healthcare data and the integration of real location-aware discovery, verified Partner Hub contributions, and honest unavailable-state handling across NIROPATH.

## 1. Mock / Fabricated Data Removed
- **Control Centre (`/admin/dashboard` & `src/lib/platform/store.ts`):** Removed fabricated counters (`1,250` users, `894` active, `42` organisations, `₹4,86,000` MRR, `₹2,40,000` fake SaaS revenue breakdown, `84%` Pune/`79%` service adoption charts, `18,420` fake ad impressions, and 8 pre-populated fake ad campaigns). Admin metrics now calculate strictly from live database/store records (`7` demo auth accounts, `5` partner accounts, `0` campaigns until created/submitted).
- **Partner Hub (`/partner/dashboard`):** Removed fabricated hospital departments, clinic doctor fees, diagnostic test prices, pharmacy inventory lists, and pharma invoices. Replaced with live `/api/partner/facilities` & `/api/partner/pricing` submission forms feeding the Admin Control Centre verification queue.
- **HealthMap & Emergency (`/healthmap`, `/emergency`, `/api/location/nearby`, `/api/healthcare/emergency`):** Replaced hardcoded Pune provider cards with live **OpenStreetMap Overpass API** + **Admin-approved Partner Hub** records. Missing fields show explicit honest states (`"Address unavailable"`, `"Contact number unavailable"`, `"Price not published by provider"`, `"PM-JAY empanelment not verified"`).
- **Recommendation Engine & ML Cost Predictor (`/api/recommendations/healthcare`, `/api/cost-prediction/predict`):** Recommender now operates on real retrieved facilities without inventing missing prices; ML predictor defaults to `insufficient_verified_real_data` when `<10` verified real tariff rows exist unless the user explicitly enables `demonstrationMode=true`.
- **Preserved Intentionally:**
  - All **7 fictional demo login accounts** (`@gmail.com` fixtures in `src/lib/auth/demo-auth.ts`) for hackathon evaluation.
  - Stamped **synthetic medical reports** (`SYNTHETIC DEMONSTRATION DATA - NOT A REAL PATIENT REPORT.`) isolated in `src/lib/intelligence/medical-reports.ts` for Requirement 1.

## 2. Real Data Sources & API Status

| Source | Official URL / Endpoint | Status | Key / Licensing Notes |
|---|---|---|---|
| **OpenStreetMap Overpass API** | `OVERPASS_API_URL` / `lz4.overpass-api.de`, `overpass-api.de`, `overpass.kumi.systems` | **Connected (Live)** | ODbL 1.0 (`© OpenStreetMap contributors`). 10-min TTL cache. Tested live against Bhopal (`23.2599, 77.4126`), returning real nodes such as *Vardaan Hospital, Bhopal* and *Khan Shakir ali khan aspataal, Bhopal*. Public Nominatim autocomplete is intentionally NOT used per OSM policy. |
| **OpenStreetMap MapLibre Raster Tiles** | `https://tile.openstreetmap.org/{z}/{x}/{y}.png` | **Connected (Live)** | Attributed `© OpenStreetMap contributors`. Production should use a commercial/self-hosted vector tile provider. |
| **National Hospital Directory (`data.gov.in`)** | `https://data.gov.in/catalog/hospital-directory-national-health-portal` | **API Key Required** | Adapter implemented in `POST /api/healthcare/data-sync`; requires `DATA_GOV_IN_API_KEY` and `DATA_GOV_IN_HOSPITAL_RESOURCE_ID`. |
| **NHA PM-JAY HEM Portal** | `https://hem.nha.gov.in/search` | **No Open Public API** | Scraping restricted portals is disabled. Source-linked verification workflow provided in Admin & HealthMap (`/api/healthcare/schemes/pmjay/hospitals`). |
| **CGHS Approved Rates** | `https://dgehs.delhi.gov.in/dghs/cghs-approved-rates-treatment-and-investigative-procedures` | **Reference Link Only** | No fabricated numbers seeded; linked cleanly as a government reference schedule separate from private hospital prices. |
| **Verified Partner Hub Submissions** | `/api/partner/facilities`, `/api/partner/pricing` | **Live Local Registry** | PostgreSQL + PostGIS schema ready in `db/migrations/002_real_data_and_provenance.sql`. |

## 3. Database & API Architecture Added
- Migration DDL: `db/migrations/002_real_data_and_provenance.sql` (`healthcare_facilities`, `facility_locations` with PostGIS GiST index, `facility_services`, `facility_specialities`, `facility_contacts`, `facility_operating_hours`, `provider_pricing`, `pricing_reference_schedules`, `pmjay_empanelment_records`, `healthcare_data_sync_jobs`, `facility_verification_records`, `facility_data_provenance`, `facility_change_history`, `emergency_facility_information`).
- Backend APIs implemented:
  - `GET /api/location/nearby`, `GET /api/healthmap/facilities`, `GET /api/healthmap/facilities/[id]`, `GET /api/healthmap/search`
  - `GET /api/healthcare/pricing`, `GET /api/healthcare/pricing/references`, `GET /api/healthcare/schemes/pmjay/hospitals`, `GET /api/healthcare/emergency`
  - `GET /api/healthcare/data-sources`, `GET /api/healthcare/data-status`, `POST /api/healthcare/data-sync`
  - `GET, POST /api/partner/facilities`, `GET, POST /api/partner/pricing`, `POST /api/partner/facilities/[id]/updates`
  - `GET, POST /api/admin/data-management`

## 4. Run & Verification Commands

```powershell
# Optional environment variables for official data.gov.in import or dedicated Overpass mirror:
# $env:OVERPASS_API_URL="https://lz4.overpass-api.de/api/interpreter"
# $env:DATA_GOV_IN_API_KEY="<your-key>"
# $env:DATA_GOV_IN_HOSPITAL_RESOURCE_ID="<resource-id>"

pnpm run dev -- -H 0.0.0.0
# Open HealthMap: http://localhost:3000/healthmap
# Open Emergency: http://localhost:3000/emergency
# Open Login:     http://localhost:3000/login

pnpm run typecheck
pnpm run lint
pnpm run test:run
pnpm run build
```
