# 21 — NIROPATH | Clinical Futurism UI & Interactive 3D Architecture

This document covers the **Clinical Futurism** visual transformation and lazy-loaded Three.js 3D modules integrated across NIROPATH without altering any backend APIs, Gemini speech endpoints, real OpenStreetMap discovery, or authentication contracts.

## Design System & Theme Tokens

- **Tokens & Glassmorphism Utilities:** [src/app/globals.css](../src/app/globals.css)
  - Light palette: midnight teal `#082F35`, deep ocean `#0C444B`, healthcare teal `#23AFA5`, aqua `#65D6CC`, sky blue `#63B7DC`, soft white `#F7FAFA`, cool grey `#E7EEEE`.
  - Dark palette: background `#10191D`, surface `#18262B`, elevated `#20343A`, primary `#42C9BA`, secondary `#65BCE2`.
  - Shared classes: `.cf-glass`, `.cf-glass-dark`, `.cf-gradient-btn`, `.cf-chamber`, `.cf-grid-overlay`, `.cf-schedule-backdrop`.
- **Theme Persistence Hook:** [src/lib/theme.ts](../src/lib/theme.ts) (`useSyncExternalStore` backed by `localStorage` key `niropath_theme_v1` and `document.documentElement.dataset.theme`).
- **Reusable Primitives:** [src/components/clinical-futurism/DesignSystem.tsx](../src/components/clinical-futurism/DesignSystem.tsx)
  - Surfaces & buttons: `GlassPanel`, `FloatingPanel`, `GradientButton`, `GlassModal`
  - Analytics & KPIs: `MetricCard`, `DataVisualizationCard`, `CostBreakdownCard`, `MedicalStatusIndicator`
  - **Exact 2D Data Visualizations (no 3D distortion):** `ClinicalRangeBar`, `DonutRingChart`
  - Scheduling & journey: `AppointmentCard`, `TimelineNode`

## Lazy-Loaded Interactive 3D Modules (`three@0.187.0`)

All WebGL scenes run through [src/components/three/ThreeDScene.tsx](../src/components/three/ThreeDScene.tsx), which dynamically imports `three` on the client, checks WebGL availability, honors `prefers-reduced-motion`, disposes renderer/resources on unmount, and renders accessible 2D fallbacks when WebGL is unavailable or reduced motion is enabled.

| Component | Route | Purpose |
| --- | --- | --- |
| `AuthHologramScene` | `/login` | Cinematic midnight-teal floating hologram, wireframe core, ring, and atmospheric particles |
| `CareOrbitExperience` | `/home`, `/user/dashboard` | Interactive midnight-chamber 3D Care Orbit with drag rotation, filaments, particles, and 2D grid fallback |
| `FinancialLayers3D` | `/cost-intelligence` | Layered translucent planes illustrating procedure, hospital, scheme, and out-of-pocket components |
| `QuoteBillCompare3D` | `/guardian` | Dual monoliths comparing quotation vs final invoice with teal/amber reconciliation filaments |
| `MedicalScanViewer` | `/records` | Rotating glass document stack with animated laser scan plane during upload/rescan |
| `CareJourneyDepth3D` | `/care-plan` | 3D Catmull-Rom milestone ribbon reflecting live completed/pending milestone progress |

## Redesigned Routes

1. **Auth (`/login`):** Cinematic split-screen layout with `AuthHologramScene` on the left, clean Sign In / Sign Up / Recover tabs on the right, and all 7 demo identities preserved.
2. **Home & Care Portal (`/home`, `/user/dashboard`):** Chamber hero with animated robot companion + upgraded 3D Care Orbit + dark Guardian summary panel.
3. **Cost Intelligence (`/cost-intelligence`):** Dark-by-default (Light/Dark toggleable) financial intelligence workspace with `FinancialLayers3D`, exact 2D `DonutRingChart`, `CostBreakdownCard`s, real provider pricing, and official CGHS/PM-JAY source links.
4. **CareCost Guardian (`/guardian`):** Dark/Light toggleable quote-to-bill comparison with `QuoteBillCompare3D`, deterministic KPI metrics, inline OCR editing, clarification draft, and audit timeline.
5. **Medical Records (`/records`):** Clinical analytics sidebar + `MedicalScanViewer` + exact 2D `ClinicalRangeBar` blood/lab visualizations + structured raw table + separated AI summary + synthetic report label.
6. **Appointments (`/appointments`):** Glassmorphism scheduling backdrop with Day/Week/Month view switch, floating `AppointmentCard`s, expandable booking composer, and Monthly Activity mini-calendar.
7. **Care Journey (`/care-plan`):** Glassmorphism journey workspace with `CareJourneyDepth3D`, budget KPIs, and connected vertical `TimelineNode`s.

## Verification Commands

```bash
pnpm run typecheck
pnpm run lint
pnpm run test:run
pnpm run build
pnpm run dev
```

Open `http://localhost:3000/login` (or `/home`, `/cost-intelligence`, `/guardian`, `/records`, `/appointments`, `/care-plan`) after running `pnpm run dev`.
