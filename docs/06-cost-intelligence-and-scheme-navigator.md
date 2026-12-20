# 06 — Cost Intelligence & Scheme Navigator

## Files Built
- `src/app/api/estimates/route.ts` — Serves `CostEstimateCard` payloads including adequate, limited-data, and stale fixtures.
- `src/app/cost-intelligence/page.tsx` — Displays procedure/facility/room summary, Low/Expected/High INR ranges, itemized breakdown, inclusions/exclusions/caps/assumptions, provenance badges, "Why this range?" cost drivers & unknowns, and prominent stale-source warnings.
- `src/app/api/schemes/route.ts` — Serves and recalculates `SchemeStatusCard` payloads against declared user criteria.
- `src/app/schemes/page.tsx` — Lists PM-JAY, MJPJAY, and CGHS reference cards with explicit separation of **Eligibility Status** (`Likely Match`, `More Information Required`, `Not Matched by Entered Criteria`, `Official Confirmation Required`), **Provider Empanelment**, and **ABDM Connectivity**, plus private vs scheme-covered out-of-pocket scenarios and document checklists.

## Run & Verify Commands
```powershell
pnpm run dev
Invoke-RestMethod "http://localhost:3000/api/estimates"
Invoke-RestMethod "http://localhost:3000/api/schemes"
```
Visit `http://localhost:3000/cost-intelligence` (click "Knee Arthroscopy" to inspect the stale-source warning) and `http://localhost:3000/schemes`.
