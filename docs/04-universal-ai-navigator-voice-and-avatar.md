# 04 — Universal AI Navigator (Full-Screen Vertical Immersive Layout)

## Layout Architecture
Both `/assistant` (`src/app/assistant/page.tsx`) and the global **Ask NIROPATH** overlay (`src/components/shell/AppShell.tsx`) render `UniversalAssistant` (`src/components/assistant/UniversalAssistant.tsx`) in a **full-viewport (`100dvh`) vertical stack**:

1. **Compact Header**: NIROPATH brand mark, `Universal AI Navigator` title, language selector (`Auto` / `EN` / `हिन्दी` / `Hinglish`), `Show/Hide Robot` toggle, `Clear`, and `Close`.
2. **Prominent Centered Robot Stage**: `RobotCompanionAvatar` (`variant="immersive"`) centered at full width with complete head, neck, shoulders, and upper torso visibility, live viseme telemetry, collapsible 7-viseme tester, and an inline playback/speed/context bar directly below it.
3. **Scrollable Conversation Area Below Robot**: Comfortable reading width (`max-w-3xl`) directly underneath the robot stage; auto-scrolls on new messages without shifting or cropping the robot above.
4. **Sticky Bottom Message Composer**: Attachment toggle, multi-line `textarea` (`Enter` sends, `Shift + Enter` inserts a newline), voice input button, and send button.

## Preserved Functionality
- 7-viseme TTS `onboundary` lip-sync (`src/lib/visemes.ts`), immediate speech interruption, Hindi/English/Hinglish NLU & tool routing (`src/lib/assistant-engine.ts`), confirmation dialogs, and `/api/assistant` + `/api/v1/assistant/turns`.

## Run & Verify Commands
```powershell
cd C:\Users\Atharv\Downloads\niropath
pnpm run typecheck
pnpm run lint
pnpm run test:run
pnpm run dev
```
Open `http://localhost:3000/assistant` or click **Ask NIROPATH** from any page on desktop or mobile.
