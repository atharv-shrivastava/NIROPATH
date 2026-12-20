# 02 — User Roles, Caregiver Delegation & Session Surfaces

## Files Built
- `src/app/api/session/route.ts` — `GET` and `PATCH` session state with HttpOnly same-site cookie (`niropath_session`), role switching (`patient`, `caregiver`, `provider_staff`, `provider_admin`, `platform_reviewer`, `platform_admin`), consent grant/withdraw, and sign-out.
- `src/components/providers/SessionProvider.tsx` — Client context syncing role, language, accessibility overrides, AI module highlights, and system `prefers-reduced-motion`.
- `src/app/settings/page.tsx` — Session expiry & identity display, optional/skippable onboarding checklist, language/voice preferences, accessibility toggles (`orbit2DMode`, `reducedMotionOverride`, `highContrast`), and consent receipt grant/withdraw controls.

## Security & Delegation Rules Enforced
- Acting as `caregiver` sets `actingOnBehalfOf` (`Ramesh Sharma`) and displays a high-visibility amber delegation banner in `AppShell`.
- Mutations in Care Plan, Appointments, and CareCost Guardian attribute actions to the acting user (`Priya Sharma (Caregiver)`).
- Privileged admin routes (`/api/admin`) enforce backend role checks regardless of UI controls.
- No long-lived access tokens are stored in `localStorage`.

## Run & Verify Commands
```powershell
pnpm run dev
# Test session API directly while dev server runs:
Invoke-RestMethod http://localhost:3000/api/session
```
Open `http://localhost:3000/settings` or switch Role to `Caregiver Delegate` in the header to verify the delegation banner and consent withdrawal.
