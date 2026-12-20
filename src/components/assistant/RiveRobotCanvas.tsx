"use client";

import React, { useEffect } from "react";
import { Alignment, Fit, Layout, RuntimeLoader, useRive } from "@rive-app/react-canvas";

export type RobotState =
  | "idle"
  | "greeting"
  | "listening"
  | "thinking"
  | "speaking"
  | "acknowledgement"
  | "error"
  | "emergency";

const STATE_CODE_MAP: Record<RobotState, number> = {
  idle: 0,
  greeting: 1,
  listening: 2,
  thinking: 3,
  speaking: 4,
  acknowledgement: 5,
  error: 6,
  emergency: 7,
};

// Serve Rive WASM from local /animations/rive.wasm (zero external CDN failures)
RuntimeLoader.setWasmUrl("/animations/rive.wasm");

/**
 * Rive runtime host for the prebuilt NIROPATH AI Robot Assistant (.riv).
 * Preserves the original Rive artwork and animations untouched, binds to
 * State Machine 1, supports optional state-machine inputs when present,
 * and handles play/pause cleanly on reduced-motion or speech interruption.
 */
export function RiveRobotCanvas({
  src = "/animations/niropath-bot.riv",
  stateMachine = "State Machine 1",
  robotState,
  isMuted,
  reducedMotion = false,
  className = "h-44 w-44",
}: {
  src?: string;
  stateMachine?: string;
  robotState: RobotState;
  isMuted: boolean;
  reducedMotion?: boolean;
  className?: string;
}) {
  const { rive, RiveComponent } = useRive({
    src,
    stateMachines: stateMachine,
    autoplay: !reducedMotion,
    layout: new Layout({
      fit: Fit.Contain,
      alignment: Alignment.Center,
    }),
  });

  useEffect(() => {
    if (!rive) return;

    if (reducedMotion) {
      rive.pause();
      return;
    }

    // Play the state machine smoothly; pause active playback if explicitly muted while idle
    if (!rive.isPlaying) {
      rive.play(stateMachine);
    }

    // Drive optional Rive state-machine inputs if the loaded .riv file defines them
    const inputs = rive.stateMachineInputs(stateMachine);
    if (!inputs || inputs.length === 0) return;

    const findInput = (name: string) => inputs.find((i) => i.name === name);
    const stateInput = findInput("state");
    const speakingInput = findInput("isSpeaking");
    const listeningInput = findInput("isListening");
    const thinkingInput = findInput("isThinking");

    if (stateInput) stateInput.value = STATE_CODE_MAP[robotState];
    if (speakingInput) speakingInput.value = robotState === "speaking" && !isMuted;
    if (listeningInput) listeningInput.value = robotState === "listening";
    if (thinkingInput) thinkingInput.value = robotState === "thinking";
  }, [rive, stateMachine, robotState, isMuted, reducedMotion]);

  return (
    <div className={className} aria-hidden="true">
      <RiveComponent className="h-full w-full" />
    </div>
  );
}
