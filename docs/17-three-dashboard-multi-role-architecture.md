# 17 — Unified Login & Three-Dashboard Multi-Role Architecture

NIROPATH implements **one unified login screen (`/login`)**, **seven fictional demo accounts**, and **exactly three primary dashboards** powered by a shared backend platform store:

1. **NIROPATH Control Centre (`/admin/dashboard`)** — Administrator only
2. **NIROPATH Care Portal (`/user/dashboard`)** — Patients, families & caregivers
3. **NIROPATH Partner Hub (`/partner/dashboard`)** — One adaptive dashboard for **Hospital**, **Clinic**, **Diagnostic Centre**, **Pharmacy**, and **Pharmaceutical Company** organisations

> **Security Notice:** The credentials below are **fictional demonstration accounts** strictly for hackathon evaluation. No real Gmail accounts, OAuth, or emails are used. Replace `src/lib/auth/demo-auth.ts` with server-side IdP/OIDC, salted hashing, CSRF tokens, and RBAC/ABAC middleware before any production deployment.

## Fictional Demo Accounts

| Role | Demo Email | Password | Redirect |
|---|---|---|---|
| Admin | `niropath.admin.demo@gmail.com` | `Admin@2026` | `/admin/dashboard` |
| Patient | `niropath.patient.demo@gmail.com` | `Patient@2026` | `/user/dashboard` |
| Hospital | `niropath.hospital.demo@gmail.com` | `Hospital@2026` | `/partner/dashboard` |
| Clinic | `niropath.clinic.demo@gmail.com` | `Clinic@2026` | `/partner/dashboard` |
| Diagnostics | `niropath.diagnostics.demo@gmail.com` | `Diagnostics@2026` | `/partner/dashboard` |
| Pharmacy | `niropath.pharmacy.demo@gmail.com` | `Pharmacy@2026` | `/partner/dashboard` |
| Pharma Co. | `niropath.pharma.demo@gmail.com` | `Pharma@2026` | `/partner/dashboard` |

## Cross-Dashboard Connections (Shared Backend Store)

- **Hospital Pricing → HealthMap & Cost Intelligence:** Publishing a Cardiology package price update in Partner Hub updates `getStore().providers` (`prov-sahyadri-cardio`), reflected immediately across `/api/providers` and HealthMap.
- **Pharma/Hospital Campaign Submission → Admin Approval Queue → Patient Portal:** Submitted campaigns enter Control Centre as `pending_review`. Only **Admin-approved** `general_public` campaigns appear in the clearly labelled **Sponsored** section on `/user/dashboard`.
- **Indian Pharmaceutical Advertising Guardrail:** `/api/platform` rejects any campaign with `rxPrescriptionDirectedAtPatients: true` targeting `general_public` (`PHARMA_RX_AD_BLOCKED`, HTTP `400`).
- **Role Isolation:** `RoleGuard` blocks unauthenticated visits and cross-dashboard URL navigation on `/admin/dashboard`, `/user/dashboard`, and `/partner/dashboard`; `/api/platform` enforces HTTP `403` on mismatched role scopes.

## Key Files

| File | Purpose |
|---|---|
| `src/lib/auth/demo-auth.ts` | 7 fictional demo accounts, credential verifier, URL access matrix |
| `src/app/api/auth/demo/route.ts` | `GET`/`POST`/`DELETE` session cookie handler (`niropath_demo_auth`) |
| `src/components/auth/DemoAuthProvider.tsx` | Shared client auth context |
| `src/components/auth/RoleGuard.tsx` | Protected route guard with cross-role restriction screen |
| `src/app/login/page.tsx` | Unified login screen + Demo Accounts autofill & one-click buttons |
| `src/lib/platform/store.ts` | Shared multi-role dataset (`1,250` users KPI, `42` orgs KPI, `8` campaigns, 5 org subtypes, family profiles, audit log) |
| `src/app/api/platform/route.ts` | Role-scoped backend API connecting all 3 dashboards |
| `src/app/admin/dashboard/page.tsx` | Control Centre (8 sections incl. Advertisement Manager) |
| `src/app/user/dashboard/page.tsx` | Care Portal (3D Care Orbit, Robot Companion, True Out-of-Pocket Calculator, Family Profiles, Offline Snapshot, Approved Sponsored Content) |
| `src/app/partner/dashboard/page.tsx` | Partner Hub dynamically adapting across 5 organisation subtypes |
| `src/test/multi-role-platform.test.ts` | Automated auth, RBAC isolation, and store tests |

## Run & Verification Commands

```powershell
# Start dev server (PC + mobile LAN)
pnpm run dev -- -H 0.0.0.0

# Unified login:
# http://localhost:3000/login

# Run tests, typecheck, lint, build
pnpm exec vitest run src/test/multi-role-platform.test.ts
pnpm run typecheck
pnpm run lint
pnpm run test:run
pnpm run build
```
