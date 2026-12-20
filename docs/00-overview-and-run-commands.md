# 00 — Overview & Master Run Commands

## Purpose
NIROPATH Frontend v1.0 is a Next.js (App Router, TypeScript, Tailwind CSS) implementation of the NIROPATH Frontend Product Requirements Document. It runs on both **PC (desktop/laptop)** and **mobile phones**, featuring a lazy-loaded Three.js **3D Care Orbit**, **3D Navigator Avatar**, **EN/Hindi/Hinglish voice & text AI Navigator**, **Scheme-aware Cost Intelligence**, **CareCost Guardian quote-to-bill reconciliation**, **Provider Portal**, **Platform Admin Console**, and **Emergency-First Mode**.

> All demonstration clinical, provider, scheme, and billing records are labelled **SYNTHETIC DEMO DATA**.

## Prerequisites
- Node.js `>= 24`
- `pnpm` `>= 10` (or `npm`)

## Exact Run Commands

### 1. Install dependencies
```powershell
pnpm install
```

### 2. Run development server (PC localhost)
```powershell
pnpm run dev
```
Open `http://localhost:3000` in your browser.

### 3. Run development server accessible from your Phone on the same Wi-Fi/LAN
```powershell
pnpm exec next dev -H 0.0.0.0 -p 3000
```
Then open `http://<YOUR_PC_LAN_IP>:3000` on your phone browser (e.g. `http://192.168.1.25:3000`).

### 4. TypeScript typecheck
```powershell
pnpm run typecheck
```

### 5. ESLint check
```powershell
pnpm run lint
```

### 6. Unit & Component Test Suite (Vitest)
Run once (CI / verification):
```powershell
pnpm run test:run
```
Run in watch mode:
```powershell
pnpm run test
```

### 7. Production build & start
```powershell
pnpm run build
pnpm run start
```
Open `http://localhost:3000`.
