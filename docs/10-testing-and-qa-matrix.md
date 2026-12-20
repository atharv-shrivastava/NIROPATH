# 10 — Testing, Acceptance Criteria & PC/Mobile QA Matrix

## Automated Test Suites Built
- `src/test/reconcile.test.ts` — Deterministic CareCost Guardian totals, neutral classifications (`FE-E2E-08`), and zero fraud-accusation wording check.
- `src/test/assistant-engine.test.ts` — Assistant tool routing across Hindi voice/text (`FE-E2E-02`), cost estimate (`FE-E2E-03`), scheme status separation (`FE-E2E-05`), care plan confirmation preview (`FE-E2E-07`), emergency intent suppression (`FE-E2E-11`), and high-risk safety refusal.
- `src/test/format-and-orbit.test.tsx` — INR Indian digit grouping (`₹1,25,000`) and 2D accessible Care Orbit fallback without WebGL (`FE-E2E-01`, `FE-E2E-10`).

## Run All Checks
```powershell
pnpm run typecheck
pnpm run lint
pnpm run test:run
pnpm run build
```

## PC & Phone QA Checklist
- **Desktop (`1280×800` / `1440×900`)**: 3D Care Orbit interactive with keyboard `1`–`6` and `Tab` focus; persistent Ask NIROPATH drawer preserves context.
- **Mobile Phone (`375×812` / `390×844`)**: Zero horizontal scroll, sticky 5-tab bottom navigation bar, slide-over module drawer, stacked cards on `/compare`, `/guardian`, `/records`, and `/care-plan`, and touch-safe `>= 40px` action buttons.
- **Accessibility & Fallback**: Toggle `2D Accessible Orbit` or `Reduced Motion` in `/settings` (or home bar) and verify all 6 core modules remain operable without WebGL or audio.
