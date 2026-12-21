"use client";

import React, { useState } from "react";
import { VISEME_ORDER, VISEMES, type VisemeId } from "@/lib/visemes";
import {
  RobotAvatarCanvas,
  type RobotState,
  type RobotTelemetry,
} from "./RobotAvatarCanvas";

export type AvatarState =
  | RobotState
  | "processing"
  | "happy"
  | "concerned"
  | "explaining"
  | "confirmation"
  | "confirmation_required"
  | "interrupted";

function normalizeRobotState(s: AvatarState): RobotState {
  switch (s) {
    case "processing":
      return "thinking";
    case "happy":
    case "confirmation":
    case "confirmation_required":
      return "acknowledgement";
    case "concerned":
      return "error";
    case "explaining":
      return "speaking";
    case "interrupted":
      return "listening";
    default:
      return s;
  }
}

const STATE_LABELS: Record<RobotState, string> = {
  idle: "Idle · Half-body robot companion",
  greeting: "Greeting · Ready whenever you are",
  listening: "Listening to your voice…",
  thinking: "Thinking through your request…",
  speaking: "Speaking · 7-viseme lip-sync active",
  acknowledgement: "Action acknowledged",
  error: "Check message for details",
  emergency: "Emergency priority — call 108 / 112",
};

export function RobotCompanionAvatar({
  state,
  targetViseme = "neutral",
  activeToken = "—",
  reducedMotion = false,
  isMuted = false,
  compact = false,
  enableTester = false,
  variant = "card",
}: {
  state: AvatarState;
  targetViseme?: VisemeId;
  activeToken?: string;
  reducedMotion?: boolean;
  isMuted?: boolean;
  compact?: boolean;
  enableTester?: boolean;
  variant?: "card" | "immersive";
}) {
  const mode = normalizeRobotState(state);
  const isEmergency = mode === "emergency";
  const isInterrupted = state === "interrupted";
  const [manualHoldViseme, setManualHoldViseme] = useState<VisemeId | null>(null);
  const [testerOpen, setTesterOpen] = useState(false);
  const [telemetry, setTelemetry] = useState<RobotTelemetry>({
    visemeLabel: "Neutral",
    visemeCode: "sil",
    aperture: 0.06,
    width: 0.46,
    blinkClosed: false,
  });

  const effectiveViseme: VisemeId = manualHoldViseme ?? targetViseme;
  const effectiveToken = manualHoldViseme
    ? `TEST:${VISEMES[manualHoldViseme].code}`
    : activeToken;

  const isImmersive = variant === "immersive";
  const canvasHeightClass = isImmersive
    ? "h-[210px] w-full sm:h-[260px] lg:h-[300px]"
    : compact
    ? "h-44 w-full"
    : "h-60 w-full";

  return (
    <div
      className={
        isImmersive
          ? "flex w-full flex-col overflow-hidden border-b transition-colors"
          : "flex w-full flex-col overflow-hidden rounded-2xl border transition-colors"
      }
      style={{
        borderColor: isEmergency ? "var(--np-danger)" : "var(--np-border)",
        backgroundColor: isImmersive ? "#0b1019" : "var(--np-surface)",
      }}
      data-robot-state={mode}
    >
      {/* Half-Body Robot Stage (centered, full visibility, zero cropping) */}
      <div className="relative mx-auto w-full max-w-4xl bg-[#0b1019]">
        <RobotAvatarCanvas
          robotState={mode}
          targetViseme={effectiveViseme}
          isMuted={isMuted}
          reducedMotion={reducedMotion}
          onTelemetry={setTelemetry}
          className={canvasHeightClass}
        />

        {/* Subtle live viseme badge */}
        <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-slate-800/90 bg-slate-950/80 px-2.5 py-1 font-mono text-[10px] text-slate-200 backdrop-blur-sm">
          <span className="font-semibold text-sky-400">
            {telemetry.visemeLabel} ({telemetry.visemeCode})
          </span>
          {!compact && (
            <span className="ml-2 hidden text-slate-400 sm:inline">
              A:{telemetry.aperture.toFixed(2)} · W:{telemetry.width.toFixed(2)}
            </span>
          )}
        </div>

        {/* Active spoken token */}
        {effectiveToken !== "—" && (
          <div className="pointer-events-none absolute bottom-3 left-3 max-w-[85%] truncate rounded-md border border-slate-800/90 bg-slate-950/80 px-2.5 py-0.5 font-mono text-[10px] text-slate-200">
            Token: {effectiveToken}
          </div>
        )}
      </div>

      {/* Caption & Tester Toggle Strip */}
      <div
        className="border-t px-4 py-2 text-left"
        style={{
          borderColor: "var(--np-border)",
          backgroundColor: "var(--np-surface-warm)",
        }}
      >
        <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold" style={{ color: "var(--np-text)" }}>
              NIROPATH Bot
            </span>
            <span style={{ color: "var(--np-border)" }}>·</span>
            <span
              className="text-[11px]"
              style={{ color: "var(--np-text-muted)" }}
              role="status"
              aria-live="polite"
            >
              {isInterrupted ? "Interrupted · Listening again" : STATE_LABELS[mode]}
            </span>
          </div>

          {enableTester && (
            <button
              type="button"
              onClick={() => setTesterOpen((v) => !v)}
              className="rounded-lg border px-2.5 py-1 font-mono text-[10px] font-semibold"
              style={{
                borderColor: "var(--np-border)",
                backgroundColor: "var(--np-surface)",
                color: "var(--np-primary)",
              }}
            >
              {testerOpen ? "Hide Visemes" : "Viseme Tester"}
            </button>
          )}
        </div>
      </div>

      {/* Collapsible 7-Viseme Manual Tester */}
      {enableTester && testerOpen && (
        <div
          className="border-t px-4 py-2.5"
          style={{
            borderColor: "var(--np-border)",
            backgroundColor: "var(--np-surface)",
          }}
        >
          <div className="mx-auto max-w-3xl">
            <p
              className="mb-1.5 font-mono text-[10px] uppercase tracking-wider"
              style={{ color: "var(--np-text-muted)" }}
            >
              Hold any viseme to inspect mouth shape
            </p>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 md:grid-cols-7">
              {VISEME_ORDER.map((id) => {
                const v = VISEMES[id];
                const active = effectiveViseme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onMouseDown={() => setManualHoldViseme(id)}
                    onMouseUp={() => setManualHoldViseme(null)}
                    onMouseLeave={() => setManualHoldViseme(null)}
                    onTouchStart={(e) => {
                      e.preventDefault();
                      setManualHoldViseme(id);
                    }}
                    onTouchEnd={() => setManualHoldViseme(null)}
                    className={`rounded-lg border px-2 py-1.5 text-left text-[11px] transition ${
                      active
                        ? "border-[#0F4C45] bg-[#E6F0EE] font-bold text-[#0F4C45]"
                        : "border-[#D9E0DC] bg-[#F9F7F2] text-[#142321]"
                    }`}
                  >
                    <div className="leading-tight">{v.label}</div>
                    <div className="font-mono text-[9px] opacity-75">{v.code}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
