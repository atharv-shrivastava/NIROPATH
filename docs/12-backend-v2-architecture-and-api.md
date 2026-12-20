# 12 — Backend PRD v2.0 Architecture, `/api/v1/*` Catalogue & Run Commands

## Core Modules Built (`src/lib/backend/`)
- `money.ts` — Deterministic integer minor-unit (**paise**) currency arithmetic (`toPaise`, `fromPaise`, `sumPaise`, `lineTotalPaise`, `computeVariancePercent`).
- `envelope.ts` — Standard `/api/v1` response envelope (`data`, `meta`, `warnings`, `errors`) and standard HTTP error codes (`VALIDATION_ERROR`, `UNAUTHENTICATED`, `CONSENT_REQUIRED`, `FORBIDDEN`, `NOT_FOUND`, `STATE_CONFLICT`, `INSUFFICIENT_DATA`, `RATE_LIMITED`, `DEPENDENCY_UNAVAILABLE`).
- `events.ts` — Outbox events, PII/PHI redaction, **SHA-256 tamper-evident hash-chained audit ledger**, idempotency key store, and single-use `confirmation_token` vault.
- `policy.ts` — RBAC + ABAC policy gate enforcing tenant isolation, role scopes, caregiver delegation scope, consent verification, and `R0`–`R3` / `BLOCKED` risk tiers.
- `tool-registry.ts` — Single allowlisted registry of all **16 mandatory AI tools** from PRD Section 7.1.
- `cost-model.ts` — Hierarchical Cost Intelligence engine (reference rate, deterministic adjustment, experimental synthetic-only attribution, `insufficient_data` fallback).
- `pathway-optimiser.ts` — DAG topological sort for Care Pathway milestones, missing-prerequisite & cycle detection, overdue flags, and neutral duplicate diagnostic signal (`"possible duplicate - clinician review"`).
- `reliability.ts` — Sample-threshold-gated Provider Quotation Reliability (`sample_size < 10` withheld).
- `trust-registry.ts` — Official public source registry (NHA PM-JAY HBP 2.2, ABDM Sandbox, synthetic pack) with checksums, versions, freshness, and neutral anomaly signals.

## Versioned `/api/v1/*` Endpoints
| Method & Path | Purpose |
|---|---|
| `GET /api/v1/openapi` | Machine-readable OpenAPI 3.1 contract JSON |
| `GET /api/v1/tools` | Lists all 16 governed AI tools & risk tiers |
| `POST /api/v1/cost-estimates` | Estimate schema with paise totals, confidence, drivers, or `422 INSUFFICIENT_DATA` |
| `POST /api/v1/comparisons` | Explainable neutral provider ranking snapshot (ads excluded) |
| `POST /api/v1/guardian/reconcile` | Integer-paise deterministic reconciliation + `Idempotency-Key` + consent gate |
| `POST /api/v1/care-plans/optimise` | DAG topological optimiser + duplicate-test similarity flag |
| `GET /api/v1/providers/reliability` | Threshold-gated reliability report (`?providerId=...&sampleSize=...`) |
| `GET /api/v1/admin/sources` | Source Trust Registry & neutral anomaly signals |
| `GET /api/v1/admin/audit` | SHA-256 audit chain integrity check & outbox events |
| `GET /api/v1/consents/receipts` | Immutable consent receipt ledger |
| `GET /api/v1/emergency/search` | Emergency-first lookup (no login/consent wall; cost shopping suppressed) |
| `POST /api/v1/voice/sessions` | Opens voice session with codecs, locale, and cancellation token |
| `POST /api/v1/assistant/turns` | Governed AI turn orchestrator issuing single-use `confirmation_token` |
| `POST /api/v1/assistant/actions/confirm` | Consumes confirmation token and executes authorized write |

## Run & Test Commands
```powershell
cd C:\Users\Atharv\Downloads\niropath

# Run Backend v2 acceptance unit tests
pnpm exec vitest run src/test/backend-v2.test.ts

# Start server and inspect OpenAPI / v1 routes
pnpm run dev
# Then in another PowerShell window:
Invoke-RestMethod http://localhost:3000/api/v1/openapi
Invoke-RestMethod http://localhost:3000/api/v1/tools
Invoke-RestMethod http://localhost:3000/api/v1/admin/audit
Invoke-RestMethod http://localhost:3000/api/v1/emergency/search
```
