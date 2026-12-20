# 09 — Provider Portal, Platform Admin, Emergency Mode & Telemetry

## Files Built
- `src/app/api/provider-portal/route.ts` & `src/app/provider/page.tsx` — Provider overview, versioned quotation workspace (creates a new version instead of silently mutating an accepted quote), clarification inbox, and least-privilege facility profile.
- `src/app/api/admin/route.ts` & `src/app/admin/page.tsx` — Provider verification queue, environment feature flags, AI/model health summary, privileged audit log (backend-enforced `platform_admin`/`platform_reviewer` role check + mandatory audit reason), and sanitized analytics viewer.
- `src/app/emergency/page.tsx` — Emergency-first screen (`108` / `112` call actions, emergency-capable facilities, elective cost shopping suppressed, explicit non-live ER bed notice).
- `src/app/api/analytics/route.ts` & `src/lib/analytics-client.ts` — Minimized event instrumentation (Section 15.2) stripping raw health text.

## Run & Verify Commands
```powershell
pnpm run dev
```
- Visit `http://localhost:3000/provider` to create a new quote version (`v2`) or submit a clarification reply.
- Switch Role to `Platform Admin` in the header and visit `http://localhost:3000/admin` to toggle a feature flag or verify a provider with an audit reason.
- Visit `http://localhost:3000/emergency` (or ask the AI about `"chest pain"`) to inspect Emergency-First mode.
