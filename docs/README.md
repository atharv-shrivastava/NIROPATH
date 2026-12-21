# NIROPATH Frontend Documentation Index

All documentation is kept separate from application source code (`src/`) in this `docs/` directory. Each module and subsystem has its own standalone document with architecture notes, file references, and exact run/verification commands.

## Separate Module Docs

| # | Document | Covers |
|---|----------|--------|
| 00 | [Overview & Run Commands](./00-overview-and-run-commands.md) | Master runbook, install, dev (PC + mobile LAN), production build, lint, typecheck, test commands |
| 01 | [Design System & Responsive Shell](./01-design-system-and-responsive-shell.md) | Tokens, fonts, INR formatting, UI primitives, PC + phone navigation shell |
| 02 | [Roles, Delegation & Session](./02-roles-delegation-and-session.md) | 6 user roles, caregiver banner, HttpOnly session cookie, consents, `/settings` |
| 03 | [3D Care Orbit & 2D Fallbacks](./03-care-orbit-3d-and-fallbacks.md) | Lazy Three.js Care Orbit, 6 nodes, keyboard shortcuts, reduced-motion & WebGL fallbacks |
| 04 | [Universal AI Navigator, Voice & 3D Avatar](./04-universal-ai-navigator-voice-and-avatar.md) | `/assistant` + global drawer, tool engine, EN/HI/Hinglish voice/TTS, 3D avatar states, confirmation UX |
| 05 | [Discover, Compare & Appointments](./05-discover-compare-and-appointments.md) | `/discover` synced map/list, `/compare` explainable ranking, `/appointments` verified slot booking |
| 06 | [Cost Intelligence & Scheme Navigator](./06-cost-intelligence-and-scheme-navigator.md) | `/cost-intelligence` ranges & uncertainty, `/schemes` eligibility vs empanelment vs ABDM |
| 07 | [Medical Records & Care Plan](./07-medical-records-and-care-plan.md) | `/records` side-by-side OCR & summary, `/care-plan` milestones, expense ledger & staged payment illustration |
| 08 | [CareCost Guardian Reconciliation](./08-carecost-guardian.md) | `/guardian` 9-step workflow, deterministic backend math, neutral classifications, clarifications |
| 09 | [Provider, Admin, Emergency & Telemetry](./09-provider-admin-emergency-and-telemetry.md) | `/provider`, `/admin`, `/emergency`, `/api/analytics`, error contracts |
| 10 | [Testing & QA Acceptance Matrix](./10-testing-and-qa-matrix.md) | Vitest test suites, FE-E2E-01..12 verification, PC & mobile device checks |
| 11 | [AI Companion "Kimi" & Editorial Redesign](./11-companion-identity-and-editorial-redesign.md) | Ghibli-inspired illustrated avatar, natural conversation, Light/Dark theme |
| 12 | [Backend PRD v2.0 Architecture & `/api/v1` Catalogue](./12-backend-v2-architecture-and-api.md) | Paise money, policy gate, 16 tools, OpenAPI 3.1, outbox & SHA-256 audit chain |
| 13 | [Backend PRD v2.0 Acceptance Matrix](./13-backend-v2-acceptance-matrix.md) | Traceability for `AC-CORE-A..F`, `AC-ADV-01..09`, and `AC-INN-01..06` |
| 14 | [Animated Robot Companion & Rive Integration](./14-robot-companion-and-rive.md) | Replaces human avatar with NIROPATH Bot, Rive runtime slot, sound-wave states |
| 15 | [Business Model & Revenue Strategy](./15-business-model-and-revenue-strategy.md) | B2B2C freemium model, 5 revenue streams, Bhopal → MP → National rollout |
| 16 | [HealthMap (MapLibre GL JS + OSM + AI)](./16-healthmap-maplibre-and-ai-integration.md) | Dedicated `/healthmap`, inline & expandable AI Navigator map, Haversine routing, PostGIS-ready API |
| 17 | [Unified Login & Three-Dashboard Architecture](./17-three-dashboard-multi-role-architecture.md) | Single `/login`, 7 fictional demo accounts, Control Centre, Care Portal, Partner Hub (5 org subtypes) |
| 18 | [All Nine Hackathon Requirements Traceability](./18-nine-hackathon-requirements-traceability.md) | End-to-end matrix for OCR, Report Summary, ML Cost, Recommender, Journey, Public Data, Emergency, Trust & Privacy |
| 19 | [Real Location-Based Data Integration Report](./19-real-location-data-integration-report.md) | Mock-data audit removal, live Overpass API integration, Partner/Admin approval flow, API & honest-gaps report |
| 20 | [Direct Gemini API Multilingual & TTS](./20-gemini-multilingual-tts.md) | Centralized `en`/`hi`/`hinglish` i18n, Gemini `v1beta/interactions` (`gemini-3.8-flash-lite-tts`), WAV audio + Web Audio lip-sync |
| 21 | [Clinical Futurism UI & Interactive 3D](./21-clinical-futurism-ui-and-3d.md) | Design system tokens, light/dark theme hook, lazy Three.js 3D scenes, exact 2D charts & redesigned routes |
| 22 | [Universal Agent, OCR/Pathways & QR Sharing](./22-universal-agent-ocr-pathways-and-qr-sharing.md) | Gemini function calling, 2s voice auto-send, upload/scan OCR, report comparison, care pathways & doctor QR viewer |
| 23 | [Unified Gemini Live Text + Voice Pipeline](./23-gemini-live-unified-voice-and-text.md) | Free-tier `gemini-3.8-live`, ephemeral `v1alpha` tokens, unified text+voice audio+transcription, Spoken Responses setting, tool bridge & PCM replay |
