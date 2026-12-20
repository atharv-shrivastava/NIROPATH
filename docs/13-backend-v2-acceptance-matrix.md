# 13 — Backend PRD v2.0 Acceptance Verification Matrix

| Test ID | Covered By | Endpoint / Module | Verification Status |
|---|---|---|---|
| `AC-CORE-A-01` / `A-02` | `src/lib/assistant-engine.ts`, `src/test/assistant-engine.test.ts` | `POST /api/v1/assistant/turns` | Implemented & Tested |
| `AC-CORE-B-01` / `B-02` | `src/lib/backend/cost-model.ts`, `src/test/backend-v2.test.ts` | `POST /api/v1/cost-estimates` | Implemented & Tested |
| `AC-CORE-C-01` | `src/app/api/providers/route.ts` | `GET /api/providers` | Implemented |
| `AC-CORE-D-01` | `src/app/api/v1/comparisons/route.ts` | `POST /api/v1/comparisons` | Implemented |
| `AC-CORE-E-01` | `src/app/api/care-plan/route.ts` | `GET/POST /api/care-plan` | Implemented |
| `AC-CORE-F-01` | `src/lib/backend/policy.ts`, `src/test/backend-v2.test.ts` | RBAC/ABAC Policy Gate | Implemented & Tested |
| `AC-ADV-01` / `ADV-02` | `src/app/api/records/route.ts` | `GET/POST/PATCH/DELETE /api/records` | Implemented |
| `AC-ADV-03` | `src/lib/backend/cost-model.ts` | Experimental synthetic-only metrics & fallback | Implemented & Tested |
| `AC-ADV-04` | `src/app/api/v1/comparisons/route.ts` | Zero commercial/sponsored score weight | Implemented |
| `AC-ADV-05` | `src/lib/backend/pathway-optimiser.ts`, `src/test/backend-v2.test.ts` | `POST /api/v1/care-plans/optimise` | Implemented & Tested |
| `AC-ADV-06` | `src/lib/backend/trust-registry.ts`, `src/test/backend-v2.test.ts` | `GET /api/v1/admin/sources` | Implemented & Tested |
| `AC-ADV-07` | `src/app/api/v1/emergency/search/route.ts` | `GET /api/v1/emergency/search` | Implemented |
| `AC-ADV-08` | `src/lib/backend/trust-registry.ts`, `src/test/backend-v2.test.ts` | Neutral anomaly signals (`automated_fraud_accusation: false`) | Implemented & Tested |
| `AC-ADV-09` | `src/lib/backend/policy.ts`, `src/lib/backend/events.ts` | Consent gate, PII redaction & SHA-256 audit chain | Implemented & Tested |
| `AC-INN-01` | `src/lib/reconcile.ts`, `src/app/api/v1/guardian/reconcile/route.ts` | Integer-paise reconciliation + `Idempotency-Key` | Implemented & Tested |
| `AC-INN-02` | `src/app/api/schemes/route.ts` | Separated eligibility, empanelment & ABDM | Implemented & Tested |
| `AC-INN-03` | `src/lib/backend/tool-registry.ts`, `src/app/api/v1/tools/route.ts` | 16 governed tools + single-use confirmation token | Implemented & Tested |
| `AC-INN-04` / `INN-06` | `src/app/api/v1/voice/sessions/route.ts`, `src/components/assistant/NavigatorAvatar3D.tsx` | Voice session contract + avatar events | Implemented |
| `AC-INN-05` | `src/lib/backend/reliability.ts`, `src/test/backend-v2.test.ts` | `GET /api/v1/providers/reliability` | Implemented & Tested |

> Note: Production PostgreSQL/PostGIS, Redis queue brokers, external ABDM/PM-JAY live APIs, and licensed Python FastAPI OCR/XGBoost workers are external deployment dependencies; this prototype implements their governed contracts, deterministic arithmetic, audit integrity, and clearly labelled synthetic data cleanly in Next.js.

## Run Full Verification
```powershell
pnpm run typecheck
pnpm run lint
pnpm run test:run
pnpm run build
```
