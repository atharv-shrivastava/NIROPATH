# 07 — Medical Records & Care Plan Journey Tracker

## Files Built
- `src/app/api/records/route.ts` — `GET`, `POST` (simulated document upload/OCR job), `PATCH` (correct classification or extracted field with user attribution without mutating original), `DELETE` (purge document).
- `src/app/records/page.tsx` — File-picker upload + sample simulator, document list, side-by-side immutable original preview & editable extracted fields with confidence badges & page/region tags, data-retention notice, and clinical-restraint patient summary.
- `src/app/api/care-plan/route.ts` — `GET` and `POST` (`toggle_milestone`, `add_milestone`, `add_reminder`, `add_delegate`, `revoke_delegate`, `save_plan_preview`).
- `src/app/care-plan/page.tsx` — Plan overview, milestones with prerequisite dependency labels, separated Planned / Quoted / Actual expense ledger, IST reminders, caregiver delegation revocation, plan change history, and informational staged-payment illustration (saveable without authorizing payment).

## Run & Verify Commands
```powershell
pnpm run dev
Invoke-RestMethod "http://localhost:3000/api/records"
Invoke-RestMethod "http://localhost:3000/api/care-plan"
```
Visit `http://localhost:3000/records` to edit a low-confidence OCR field and `http://localhost:3000/care-plan` to toggle milestones or add reminders.
