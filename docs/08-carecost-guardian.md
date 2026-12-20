# 08 — CareCost Guardian Quote-to-Bill Reconciliation

## Files Built
- `src/lib/reconcile.ts` — Deterministic line-matching and arithmetic engine (`computeDeterministicReconciliation`).
- `src/app/api/guardian/route.ts` — `GET` reconciliation report; `POST` supports OCR field corrections (`update_invoice_item`), adding invoice items, sending edited clarification requests (`send_clarification`), logging provider replies (`provider_respond`), and resolving/escalating cases (`close_case`).
- `src/app/guardian/page.tsx` — Implements the 9-step reconciliation workflow: quote context, invoice summary, inline OCR editing with deterministic backend recalculation, neutral classification chips (`Matched`, `Changed amount/quantity`, `Additional item`, `Missing expected item`, `Arithmetic issue`, `Unclear mapping`, `Explained difference`, `Unresolved`), editable clarification request draft, receipt generation, provider reply display, and audit timeline.

## Neutrality & Math Guarantees
- Every variance (`invoiceTotal - quotedTotal`) and bucket (`Matched`, `New Additions`, `Needs Review`) is computed in `src/lib/reconcile.ts` on the server.
- No UI string ever labels a provider fraudulent or a charge medically unnecessary.

## Run & Verify Commands
```powershell
pnpm exec vitest run src/test/reconcile.test.ts
pnpm run dev
```
Open `http://localhost:3000/guardian` to edit an OCR invoice line item, send a clarification draft, and simulate a provider reply.
