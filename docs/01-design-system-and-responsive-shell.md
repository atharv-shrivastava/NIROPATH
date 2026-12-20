# 01 — Design System & PC/Phone Responsive Shell

## Files Built
- `src/styles/tokens.ts` — Color, radius, and focus-ring design tokens (`#0F5C54` Deep Forest Teal, `#F8F7F3` Warm Off-White, `#5D7A72` Muted Sage, `#C8821A` Soft Amber, `#B83B3B` Restrained Coral/Red, `#132624` Charcoal).
- `src/app/globals.css` — Tailwind v4 theme variables, high-contrast overrides (`[data-contrast="high"]`), reduced-motion rules (`prefers-reduced-motion` and `[data-reduced-motion="true"]`), and mobile 40px+ tap targets.
- `src/app/layout.tsx` — Loads `Plus Jakarta Sans`, `Noto Sans Devanagari`, and `JetBrains Mono` via `next/font/google`, sets mobile `viewport`, wraps the app in `SessionProvider` and `AppShell`.
- `src/lib/format.ts` — `formatINR()` (Indian digit grouping, e.g. `₹1,25,000`), `formatAmountTypeLabel()`, `formatSourceTypeLabel()`, `formatVerificationLabel()`, `formatShortDate()`.
- `src/components/ui/Primitives.tsx` — `StatusChip`, `ProvenanceBadge`, `AmountDisplay`, `Card`, `SkeletonCard`, `EmptyState`, `ErrorBanner`.
- `src/components/shell/AppShell.tsx` — Sticky header, role switcher, language selector, caregiver delegation banner, emergency button, persistent "Ask NIROPATH" drawer, mobile bottom navigation bar (`<768px`), and slide-over module drawer.

## PC & Mobile Behaviour
- **PC (`>= 768px`)**: Full top utility bar with role/language/emergency/AI controls, multi-column workspace grids, and breadcrumb return-to-orbit links.
- **Phone (`< 768px`)**: Zero horizontal overflow, sticky 5-tab bottom navigation (`Orbit`, `Ask AI`, `Discover`, `Care Plan`, `More`), slide-over module & language drawer, and stacked card layouts.

## Run & Verify Commands
```powershell
pnpm run typecheck
pnpm exec vitest run src/test/format-and-orbit.test.tsx
pnpm run dev
```
Verify in browser DevTools responsive mode at `375x812` (mobile phone) and `1440x900` (desktop PC).
