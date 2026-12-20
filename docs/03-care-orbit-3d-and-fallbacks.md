# 03 — 3D Care Orbit & Accessible 2D Fallbacks

## Files Built
- `src/components/orbit/CareOrbitExperience.tsx` — Signature NIROPATH home workspace.
- `src/app/home/page.tsx` & `src/app/page.tsx` — Hosts the Care Orbit plus live shortcut summaries from `/api/guardian` and `/api/records`.

## Capabilities Implemented
- **Lazy Three.js WebGL Engine**: `import("three")` loads asynchronously inside `useEffect` so the application shell and "All Modules" controls are interactive immediately without blocking.
- **6 Required Nodes**: `Discover Care` (`/discover`), `Cost Intelligence` (`/cost-intelligence`), `Scheme Navigator` (`/schemes`), `CareCost Guardian` (`/guardian`), `Medical Records` (`/records`), `Care Journey` (`/care-plan`).
- **Synchronized Accessible Controls**: 3D node positions project onto keyboard-focusable HTML buttons (`Tab` / `Enter` / `Space`), plus keyboard shortcuts `1`–`6` and `Escape`.
- **Automatic Fallbacks**: Switches cleanly to a responsive 2D accessible grid when:
  - WebGL is unavailable or fails initialization,
  - `prefers-reduced-motion` is enabled or reduced-motion override is active,
  - User clicks "Switch to 2D Accessible Orbit".
- **AI Highlighting**: When the Universal AI Navigator invokes a tool, relevant orbital nodes highlight and an operation banner appears.

## Run & Verify Commands
```powershell
pnpm exec vitest run src/test/format-and-orbit.test.tsx
pnpm run dev
```
Visit `http://localhost:3000/home` on desktop and mobile, and test toggling **2D Accessible Orbit** or keyboard keys `1`–`6`.
