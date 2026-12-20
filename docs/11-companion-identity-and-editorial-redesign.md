# 11 — AI Companion "Kimi" & Editorial Redesign (Parts 9 & 10)

## What Was Added
1. **Original Ghibli-Inspired Hand-Painted Companion ("Kimi")** (`src/components/assistant/NavigatorAvatar3D.tsx`):
   - Warm linen cloak, terracotta neckerchief, pressed-leaf hairpin, soft sunlit parchment backdrop, breathing/blinking idle loops, and **10 expressive states**: `idle`, `greeting`, `listening`, `thinking`, `speaking`, `happy`, `concerned`, `explaining`, `confirmation`, `emergency`.
   - Mouth animation runs strictly while speaking and unmuted; respects `prefers-reduced-motion`.
   - Zero copyrighted character copying; clearly identified as an AI companion, never a human doctor.
2. **Natural Conversational Intelligence** (`src/lib/assistant-engine.ts`):
   - Recognizes greetings (`Hi`, `Hello`, `Good Morning`, `Namaste`), well-being check-ins (`How are you?`), gratitude, farewells, boredom/small talk, emotional/stressed messages (compassionate & calm, no humour), and identity queries across **English, Hindi, and Hinglish**.
   - Returns `companionMood` so Kimi's expression responds dynamically to every message.
   - Smoothly transitions into healthcare tools (Discover, Cost Intelligence, Schemes, CareCost Guardian, Medical Records, Care Plan, Emergency Priority).
3. **Editorial Light & Dark Theme Redesign** (`src/styles/tokens.ts`, `src/app/globals.css`, `src/app/home/page.tsx`, `src/components/shell/AppShell.tsx`):
   - Warm ivory (`#F9F7F2`), deep forest green (`#0F4C45`), soft sage (`#EBF0EC`), muted terracotta (`#C4654A`), and dark-mode forest slate (`#0E1716`).
   - Header Light/Dark theme toggle button (`Sun` / `Moon`).
   - Asymmetric editorial homepage replacing generic uniform card grids, keeping the interactive 3D Care Orbit and 2D accessible fallback intact.

## Run & Verify Commands
```powershell
cd C:\Users\Atharv\Downloads\niropath
pnpm run typecheck
pnpm run lint
pnpm run test:run
pnpm run dev
```
Open `http://localhost:3000/home`, say `"Hi"`, `"How are you?"`, `"I'm bored"`, or `"मुझे नजदीकी अस्पताल बताएं"` to Kimi, and toggle the Light/Dark theme button in the header.
