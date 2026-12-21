# 23. Unified Gemini Live Text + Voice Pipeline

NIROPATH uses the **free Google AI Studio Gemini Developer API Live API** (`gemini-3.8-live`) so that **both typed AND spoken messages** receive **synchronized written transcripts AND natural spoken audio** by default across Hindi, Hinglish, and English.

> **Important Security & Billing Guarantee:**
> - **Zero Vertex AI / Agent Platform / Paid Billing:** Explicitly sets `vertexai: false`.
> - **Permanent Key Stays Server-Side:** `GEMINI_API_KEY` is never exposed to browser JS, `localStorage`, or client requests.
> - **Short-Lived Ephemeral Tokens:** `POST /api/live/token` uses `client.authTokens.create()` on `v1alpha` (`uses: 2`, 10-min TTL) with `liveConnectConstraints` locking the model, `AUDIO` modality, `inputAudioTranscription`, `outputAudioTranscription`, voice (`Kore`), system prompt, and role-authorized tools.
> - **Synthetic Data Only on Free Tier:** Do not upload real patient records during free-tier development testing.

## Environment Variables (`.env.local`)

```env
GEMINI_API_KEY=your_google_ai_studio_key
GEMINI_LIVE_MODEL=gemini-3.8-live
GEMINI_CHAT_MODEL=gemini-4-hydrogen
GEMINI_TTS_MODEL=gemini-3.8-flash-lite-tts
GEMINI_TTS_VOICE=Kore
```

## Architecture

| Component | File | Purpose |
| --- | --- | --- |
| Ephemeral Token API | `src/app/api/live/token/route.ts` | Issues locked short-lived `v1alpha` tokens with RBAC-filtered `FunctionDeclaration` schemas (`parametersJsonSchema`). |
| Trusted Tool Bridge | `src/app/api/live/tool/route.ts` | Executes Gemini Live `toolCall` requests via `executeAgentTool()` (enforces RBAC, consent, 12s timeout, privacy audit log, confirmation gating). |
| Browser Live Client | `src/lib/gemini/live-client.ts` | Manages WebSocket session, 16kHz PCM mic capture (`audio/pcm;rate=16000`), Hybrid VAD (`audioStreamEnd: true`), 24kHz PCM playback queue, `AnalyserNode` lip-sync RMS, pause/resume/stop/interrupt/replay WAV wrapper, and `sendRealtimeInput({ text })`. |
| Spoken Responses Policy | `src/lib/gemini/client.ts` | `resolveSpokenResponsePolicy()` + `shouldSpeakForInput()` supporting `always` (**default ON**), `voice_only`, and `text_only` (maps legacy values to `always`). |
| Assistant UI | `src/components/assistant/UniversalAssistant.tsx` | Routes both typed and voiced messages through Gemini Live when spoken responses are enabled, with automatic graceful fallback to `/api/assistant` + `/api/speech` WAV (and `VOICE_AUTO_SEND_DELAY_MS = 2000` for fallback browser `SpeechRecognition`). |
| Robot Companion | `src/components/assistant/RobotCompanionAvatar.tsx` | Syncs 7-viseme mouth motion to real audio output on the very first chunk; supports `idle`, `listening`, `thinking`, `speaking`, `interrupted`, `error`, and `emergency`. |

## Spoken Responses Setting (3 Options)

Available in both **Settings (`/settings`)** and the **AI Assistant (`/assistant`)** audio strip:

1. **Always speak responses (`always`, default ON):** Typed messages and voice messages both return synchronized written text + spoken Gemini audio.
2. **Speak only when the user uses voice input (`voice_only`):** Voice messages receive audio + text; typed messages receive text only.
3. **Text only (`text_only`):** Written responses only (zero audio playback).

Controls retained: **Mute**, **Pause/Resume**, **Stop**, **Replay** (zero-cost local WAV replay of the last Live turn), **Interrupt / barge-in**, **Live audio progress bar**, and **Live Captions**.

## Local Verification Commands

```powershell
cd C:\Users\Atharv\Downloads\niropath
pnpm run typecheck
pnpm run lint
pnpm run test:run
pnpm run build
pnpm run dev
```

Open `http://localhost:3000/assistant` with a valid `GEMINI_API_KEY` in `.env.local` and verify all 10 scenarios:
1. Speak Hindi → Hindi written transcript + Hindi spoken audio.
2. Type Hindi → Hindi written transcript + Hindi spoken audio.
3. Speak Hinglish → Roman Hinglish text + natural bilingual spoken audio.
4. Type Hinglish → Roman Hinglish text + natural bilingual spoken audio.
5. Speak English → English text + English audio.
6. Type English → English text + English audio.
7. Ask for hospitals / HealthMap via voice or text → Live tool executes via `/api/live/tool`, map/cards render, and Gemini speaks the real results.
8. Interrupt / barge-in mid-sentence → audio stops immediately, robot shows `Interrupted · Listening again`.
9. Switch Spoken Responses to `Voice input only` and `Text only` → verify typed messages behave accordingly.
10. Replay, Pause, Resume, Stop, and Mute controls respond immediately without extra API errors.
