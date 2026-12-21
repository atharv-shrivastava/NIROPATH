# 20. Direct Gemini API Multilingual Translation & Speech (TTS)

## Root Causes Diagnosed & Fixed

1. **Website-Wide Translation Failure (`src/lib/i18n.ts` & pages)**:
   - Only `AppShell`, `CareOrbitExperience`, and `UniversalAssistant` read `getStrings(lang)`. All route pages (`home`, `user/dashboard`, `login`, `settings`, `healthmap`, `discover`, `compare`, `cost-intelligence`, `schemes`, `guardian`, `records`, `care-plan`, `appointments`, `emergency`, `intelligence`, `business`, `admin/dashboard`, `partner/dashboard`) and `AppShell`'s drawer navigation links used hardcoded English strings.
   - `SessionProvider` held language only in `/api/session` memory (`getStore()`), losing user selection across server restarts and refreshes. Now persisted in `localStorage` (`niropath_language_v1`) synced with `/api/session`.
2. **Hindi Pronunciation Failure (`UniversalAssistant.tsx` + `assistant-engine.ts`)**:
   - `UniversalAssistant.tsx` previously used browser `window.speechSynthesis`, which falls back to an English (`en-US`/`en-GB`) system voice on Windows/desktop browsers lacking an installed `hi-IN` voice, reading Hindi/Hinglish with broken English phonetics.
   - `runAssistantQueryWithRealData` in `src/lib/assistant-engine.ts` also returned English-only response strings when returning live OpenStreetMap hospital results, even when queried in Hindi or Hinglish.
   - Replaced `window.speechSynthesis` completely with direct server-side Gemini Developer API TTS (`POST /api/speech`), language-aware `displayText` + `speechText`, and Web Audio API `AnalyserNode` WAV waveform lip-sync on the NIROPATH robot avatar.

## Architecture & Gemini Models Used

- **SDK & API Version**: Official `@google/genai` (`3.12.0`) configured with `vertexai: false` and `httpOptions: { apiVersion: "v1beta" }`, targeting only the **FREE Google AI Studio Gemini Developer API** `https://generativelanguage.googleapis.com/v1beta/interactions` (never Vertex AI, Google Cloud `aiplatform.googleapis.com`, Agent Platform, or client-side keys).
- **TTS Models**:
  - Default: `gemini-3.8-flash-lite-tts`
  - Optional high-quality override (`GEMINI_TTS_MODEL`): `gemini-3.8-flash-tts`
  - Default voice (`GEMINI_TTS_VOICE`): `Kore`
  - Extracts `interaction.output_audio.data`, decodes base64, validates non-empty bytes, preserves `audio/wav` RIFF container (`response_format: { type: "audio", mime_type: "audio/wav" }`, `store: false`, `Cache-Control: no-store`).
- **Multilingual Companion Model**:
  - Default: `gemini-4-hydrogen` (configurable via `GEMINI_CHAT_MODEL`) with `thinking_level: "low"` and `max_output_tokens: 2048` over deterministic NIROPATH healthcare tools (`HealthMap`, `CareCost Guardian`, `Scheme Navigator`, `Medical Reports`), generating structured JSON `{ detectedLanguage, displayText, speechText }`.
  - Hinglish `speechText` preserves English medical terms and hospital names while expressing conversational Hindi portions in Devanagari for authentic Indian pronunciation.

## Required Server Environment Variables

Add to `.env.local` (git-ignored, never commit keys or expose via `NEXT_PUBLIC_*`):

```env
GEMINI_API_KEY=your_gemini_developer_api_key_here
GEMINI_TTS_MODEL=gemini-3.8-flash-lite-tts
# Optional higher-quality TTS:
# GEMINI_TTS_MODEL=gemini-3.8-flash-tts
GEMINI_CHAT_MODEL=gemini-4-hydrogen
GEMINI_TTS_VOICE=Kore
```

## Run & Verify Commands

```powershell
cd C:\Users\Atharv\Downloads\niropath
pnpm install
pnpm run typecheck
pnpm run lint
pnpm run test:run
pnpm run build
pnpm run start
```
