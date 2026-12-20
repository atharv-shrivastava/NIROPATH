# 05 — Discover Healthcare, Provider Comparison & Appointments

## Files Built
- `src/app/api/providers/route.ts` — Search/filter providers by query, specialty, verified scheme empanelment, and emergency capability.
- `src/app/api/bookings/route.ts` — Lists, creates (only after confirmation, generating `BK-*` reference), and cancels appointments.
- `src/app/discover/page.tsx` — Search bar, specialty/empanelment filters, city selector (never demands GPS), synchronized schematic area map + accessible facility list, multi-provider compare selection, and provider detail panel.
- `src/app/compare/page.tsx` — Side-by-side comparison of 2–4 providers with adjustable Cost/Distance/Verification weights, hard empanelment constraint toggle, explainable "Why ranked here" rationale, and strict exclusion of Sponsored status from ranking scores.
- `src/app/appointments/page.tsx` — Provider feed slot picker, final booking review with fee estimate & cancellation terms, backend booking confirmation receipt, and visit schedule management.

## Run & Verify Commands
```powershell
pnpm run dev
# Test providers API:
Invoke-RestMethod "http://localhost:3000/api/providers?specialty=cardio"
```
Visit `/discover`, `/compare`, and `/appointments` on both PC and phone viewports.
