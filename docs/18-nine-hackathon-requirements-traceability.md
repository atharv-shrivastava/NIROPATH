# 18 — All Nine Hackathon Requirements: Traceability & Architecture

This document maps all **9 hackathon requirements** to the exact backend engines, APIs, database migration schema, frontend screens, AI Agent tools, tests, and honest remaining external dependencies inside NIROPATH.

## Requirement-to-Feature Matrix

| Req | Capability | Core Engine | API Endpoints | UI Entry | Status |
|---|---|---|---|---|---|
| 1 | AI Medical Report Summarisation (Synthetic Dataset + Comparison) | `src/lib/intelligence/medical-reports.ts` | `GET /api/medical-reports/synthetic-samples`, `POST /api/medical-reports/upload`, `GET /api/medical-reports/[id]`, `GET /api/medical-reports/[id]/summary`, `POST /api/medical-reports/compare`, `GET /api/medical-reports/history` | `/intelligence` (Reports & OCR), `/records` | Implemented (synthetic stamped) |
| 2 | Shared OCR & AI Vision Document Extraction | `src/lib/intelligence/ocr-engine.ts` | `POST /api/medical-reports/process`, `/api/records` | `/intelligence`, `/records`, `/guardian` | Implemented (deterministic demo parser; swap `runSharedOcrPipeline` for cloud Vision OCR) |
| 3 | Healthcare Cost Prediction using ML + SHAP | `src/lib/intelligence/cost-ml.ts` (real Ridge Regression + 25-round Gradient Boosted Stumps on 80/20 split, `n=120`) | `POST /api/cost-prediction/predict`, `GET /api/cost-prediction/models`, `GET /api/cost-prediction/coverage`, `GET /api/cost-prediction/[id]/explanation`, `GET /api/cost-prediction/[id]/details` | `/intelligence` (ML Cost Predictor), `/cost-intelligence` | Implemented (real held-out metrics; synthetic-only warning displayed) |
| 4 | Explainable Cost-Effective Recommendation Engine | `src/lib/intelligence/recommendations.ts` | `POST /api/recommendations/healthcare`, `POST /api/recommendations/compare`, `GET /api/recommendations/[id]`, `POST /api/recommendations/[id]/feedback` | `/intelligence` (Recommender), `/healthmap` | Implemented (sponsored ads excluded from score) |
| 5 | AI-Generated Personalised Healthcare Journey Planning | `src/lib/backend/pathway-optimiser.ts` + `src/lib/assistant-engine.ts` | `/api/care-plan`, `/api/v1/care-plans/optimise`, `/api/assistant` | `/care-plan`, `/assistant` | Implemented (DAG order + duplicate flags + confirmation gate) |
| 6 | Public Healthcare Datasets & API Integrations | `src/lib/intelligence/public-integrations.ts` | `GET /api/integrations/sources`, `GET /api/integrations/status`, `POST /api/integrations/sync`, `GET /api/healthcare/facilities`, `GET /api/healthcare/facilities/[id]`, `GET /api/healthcare/facilities/nearby`, `GET /api/healthcare/pricing`, `GET /api/healthcare/schemes` | `/intelligence` (Data Sources) | Implemented (OSM live tiles; ABDM/NHA/CGHS snapshots & auth-gated adapters honestly marked) |
| 7 | Emergency Healthcare Facility Discovery | `src/components/healthmap/HealthMapView.tsx`, `src/lib/geo.ts` | `/api/v1/emergency/search`, `/api/healthcare/facilities/nearby?emergency=true` | `/emergency`, `/healthmap`, `/assistant` | Implemented (never fabricates live bed/ER capacity) |
| 8 | Healthcare Information Credibility Detection | `src/lib/intelligence/trust-credibility.ts` | `POST /api/trust/check-claim`, `POST /api/trust/analyse-url`, `POST /api/trust/analyse-document`, `GET /api/trust/reports/[id]`, `POST /api/trust/review` | `/intelligence` (Claim Checker), `/assistant` | Implemented (8-class framework + controlled corpus + human review) |
| 9 | Privacy-Preserving Health Data Management | `src/lib/intelligence/privacy.ts` + `src/lib/auth/demo-auth.ts` + `RoleGuard.tsx` | `GET/POST /api/privacy`, `/api/v1/consents/receipts`, `/api/platform` | `/intelligence` (Privacy Centre), `/settings` | Implemented (PII redaction, consent withdrawal, RBAC/isolation, DPDP checklist) |

## Database Schema Migration

- PostgreSQL 16 + PostGIS DDL migration: [001_niropath_complete_schema.sql](../db/migrations/001_niropath_complete_schema.sql) covering all 8 entity groups (`medical_documents`, `cost_datasets`/`model_evaluations`, `healthcare_recommendations`, `care_journeys`, `external_facility_records` with `GEOGRAPHY(POINT,4326)` GiST index, `emergency_facilities`, `healthcare_claims`/`human_review_records`, `user_consents`/`data_access_logs`/`privacy_requests`).

## Universal AI Agent (19 Extended Tools)

Exported from `EXTENDED_INTELLIGENCE_TOOLS` in `src/lib/backend/tool-registry.ts` (preserving the 16-tool `GOVERNED_TOOL_REGISTRY` PRD v2.0 contract).

## Remaining External Production Dependencies

1. **Cloud OCR / Vision API** (e.g., Google Document AI / Azure Vision / Tesseract worker) for arbitrary scanned PDF binary bytes.
2. **Real Indian Market Pricing Dataset** to replace the synthetic ML training dataset (`n=120`) before claiming real-world cost prediction accuracy.
3. **ABDM HIP/HIU & NHA PM-JAY Production Credentials** for live e-KYC eligibility and facility sync.
4. **Managed PostgreSQL + PostGIS + KMS Storage + OAuth2/OIDC IdP** to replace the in-memory demo store and fictional hackathon credentials.
5. **Legal & Regulatory Sign-off** on DPDP Act 2023 notices, retention periods, and Indian pharmaceutical advertising rules.

## Run & Verification Commands

```powershell
# Start dev server (PC + mobile LAN)
pnpm run dev -- -H 0.0.0.0

# Open Intelligence Hub:
# http://localhost:3000/intelligence

# Run all automated tests
pnpm exec vitest run src/test/hackathon-nine-reqs.test.ts
pnpm run typecheck
pnpm run lint
pnpm run test:run
pnpm run build
```
