# 14 — Half-Body Robot Avatar & 7-Viseme Lip-Sync Integration

## Overview
Integrated the **NIROPATH Half-Body Robot Avatar & 7-Viseme Digital Mouth Controller** directly into the NIROPATH assistant and homepage.

## Files Built / Updated
- `src/lib/visemes.ts` — 7 smoothly interpolated mouth shapes (`neutral` / `sil`, `closed` / `PP`, `teeth` / `FF`, `slight` / `TH/DD`, `wide` / `E/I`, `open` / `aa`, `rounded` / `O/U`), `wordToVisemes()` with digraph (`ph`, `qu`, `oo`, `ai`, `th`) & silent-`e` rules for **English, Hinglish, and Hindi (Devanagari)**, plus `wordToTimedVisemes()` weighting vowels ~1.6x longer than bilabial stops and relaxing to `neutral` on punctuation pauses.
- `src/components/assistant/RobotAvatarCanvas.tsx` — Half-body robot canvas renderer with snappy speaking articulation damping (`dampSpeed = 30`, ~35ms response) and fast ~80ms interrupt damping back to neutral.
- `src/components/assistant/RobotCompanionAvatar.tsx` — Displays `RobotAvatarCanvas`, live viseme telemetry (`Aperture`, `Width`, active `Token`), and an interactive **Viseme Tester** bar.
- `src/components/assistant/UniversalAssistant.tsx` — Adaptive `SpeechSynthesisUtterance.onboundary` word timing (continuously calibrating `msPerChar` from live boundary deltas, plus a 190ms punctuation-aware fallback) driving `wordToTimedVisemes()`.
- `src/test/robot-avatar.test.tsx` — Verifies English/Hinglish/Hindi phoneme-to-viseme mapping, all 8 robot states, and the interactive Viseme Tester.

## Run & Verify Commands
```powershell
cd C:\Users\Atharv\Downloads\niropath
pnpm exec vitest run src/test/robot-avatar.test.tsx
pnpm run typecheck
pnpm run lint
pnpm run test:run
pnpm run build
pnpm run dev
```
Open `http://localhost:3000/assistant`, type any English, Hindi, or Hinglish sentence, and click **Send** (or open **Viseme Tester** below the robot to hold and inspect all 7 mouth shapes live).
