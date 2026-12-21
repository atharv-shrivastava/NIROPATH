# 22 — Universal Gemini Agent, Advanced OCR & Pathways, and QR Temporary Medical History Sharing

## 1. Gemini Function-Calling Command Center (`src/lib/agent/`)

- **Permissions ([tool-permissions.ts](../src/lib/agent/tool-permissions.ts)):** Server-side role & consent verification (`patient`, `caregiver`, `provider_staff`, `provider_admin`, `platform_reviewer`, `platform_admin`). Model-supplied user IDs or roles are never trusted.
- **Universal Tool Registry ([tool-registry.ts](../src/lib/agent/tool-registry.ts)):** Structured Gemini `FunctionT` declarations covering Discover Care / HealthMap, Cost Intelligence, ML Cost, Scheme Navigator, CareCost Guardian, Medical OCR/Summaries, Report Comparison, Trends, Care Pathway Engine, Care Journey, Appointments, Privacy/Consents, Trust/Claim Checks, UI Navigation/Theme/Language actions, **all 8 QR Medical Sharing tools**, and role-restricted Partner/Admin tools.
- **Executor ([tool-executor.ts](../src/lib/agent/tool-executor.ts)):** Timeout-guarded (12s), permission-checked, confirmation-gated execution logging sanitized audit entries (zero raw PHI logged).
- **Orchestrator ([tool-orchestrator.ts](../src/lib/agent/tool-orchestrator.ts)):** Native Gemini `gemini-4-hydrogen` Interactions API multi-step function-calling loop (`vertexai: false`, `httpOptions: { apiVersion: "v1beta" }`, `MAX_TOOL_ROUNDS = 5`). Honestly falls back to `runAssistantQueryWithRealData` labeled `engineUsed: "fallback_deterministic"` only when `GEMINI_API_KEY` is missing or upstream rejects.
- **Capability Audit Endpoint:** `GET /api/assistant` returns the live inventory with status (`accessible_through_chat`, `requires_user_confirmation`, `restricted_by_permissions`).

## 2. Automatic Voice Conversation (`VOICE_AUTO_SEND_DELAY_MS = 2000`)

In [UniversalAssistant.tsx](../src/components/assistant/UniversalAssistant.tsx):
- Continuous speech recognition (`continuous = true`, `interimResults = true`)
- Every speech update resets a **2000ms** inactivity countdown; resuming speech cancels pending submission
- `onend` alone never submits the message
- Duplicate-submit lock prevents double sends; empty transcripts are never sent
- Manual Send & Cancel remain preserved

## 3. Advanced OCR, Report Comparison & Care Pathway Engine

- **Upload & Scan Endpoint ([ocr-scan/route.ts](../src/app/api/medical-reports/ocr-scan/route.ts)):** Validates extension/size (max 15 MB), runs shared deterministic OCR parser, and optionally calls **Gemini Vision** (`gemini-4-hydrogen`) for photographed/scanned image reports.
- **Upload & Scan UI ([records/page.tsx](../src/app/records/page.tsx)):** Supports PDF/JPG/PNG/WEBP/TXT + mobile camera capture (`capture="environment"`), live pipeline stage progress, Gemini Vision toggle, inline correction, and quick link to QR sharing.
- **Enhanced Comparison & Trends ([medical-reports.ts](../src/lib/intelligence/medical-reports.ts)):** Detects increased, decreased, stable, newly abnormal, normalized, newly reported, missing, unit mismatch (never subtracts incompatible units!), and differing lab reference ranges.
- **Care Pathway Engine ([care-pathway.ts](../src/lib/intelligence/care-pathway.ts)):** Generates clinician-discussion options backed by ICMR, MoHFW, NHA PM-JAY, and WHO links.

## 4. QR-Based Temporary Medical History Access

- **Pure-TS Offline QR Generator ([qr-svg.ts](../src/lib/sharing/qr-svg.ts)):** Zero-dependency ISO/IEC 18004 Model 2 Byte-mode ECC-M SVG encoder (Versions 1–8).
- **Secure Store ([share-store.ts](../src/lib/sharing/share-store.ts)):**
  - 256-bit opaque bearer token — **only SHA-256 hash stored** (zero PHI inside QR!).
  - Separate 6-digit patient-presented PIN (salted SHA-256 hash, **never in QR**), 5-attempt lockout for 15 min.
  - History date range (`7d`, `30d`, `6m`, `1y`, `3y`, `custom`, `all`) configured independently from access duration (`15m`, `30m`, `1h`, `6h`, `24h`).
  - Redeemed into short-lived `HttpOnly; SameSite=Lax` cookie (`np_share_sess`) with `Cache-Control: no-store` and `Referrer-Policy: no-referrer`.
  - Immediate patient revocation invalidates all redeemed clinician sessions.
- **Pages:**
  - Patient 5-step QR Wizard + **"Who Viewed My Medical History?"** audit log: `/share-history`
  - Standalone Doctor Browser Viewer (no app install, no main nav): `/shared-records/[shareToken]`

## Production Security Gate (Honest Gaps)

- In this build, share sessions persist to `.niropath-data/medical-shares.json` (and medical reports live in `globalThis` demo memory). Production deployment **must** migrate both to PostgreSQL/Supabase with RLS, KMS encryption-at-rest, signed vendor DPAs, real object storage with short-lived URLs, distributed rate limiting, and legal/DPDP/ABDM review.
- Use **synthetic test reports** only during free-tier Gemini development.
