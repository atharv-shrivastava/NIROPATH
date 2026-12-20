"use client";

import React, { useEffect, useRef } from "react";
import { VISEMES, type VisemeId } from "@/lib/visemes";

export type RobotState =
  | "idle"
  | "greeting"
  | "listening"
  | "thinking"
  | "speaking"
  | "acknowledgement"
  | "error"
  | "emergency";

export interface RobotTelemetry {
  visemeLabel: string;
  visemeCode: string;
  aperture: number;
  width: number;
  blinkClosed: boolean;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function RobotAvatarCanvas({
  robotState,
  targetViseme,
  isMuted,
  reducedMotion,
  onTelemetry,
  className = "h-64 w-full",
}: {
  robotState: RobotState;
  targetViseme: VisemeId;
  isMuted: boolean;
  reducedMotion: boolean;
  onTelemetry?: (t: RobotTelemetry) => void;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const propsRef = useRef({
    robotState,
    targetViseme,
    isMuted,
    reducedMotion,
    onTelemetry,
  });

  useEffect(() => {
    propsRef.current = {
      robotState,
      targetViseme,
      isMuted,
      reducedMotion,
      onTelemetry,
    };
  }, [robotState, targetViseme, isMuted, reducedMotion, onTelemetry]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const animState = {
      current: { ...VISEMES.neutral },
      blinkValue: 0,
      blinkPhase: "open" as "open" | "closing" | "opening",
      nextBlinkAt: performance.now() + 2400,
      blinkStartAt: 0,
      time: 0,
      lastFrameTime: performance.now(),
      prevSpeaking: false,
      interrupting: false,
      telemetryTick: 0,
    };

    const resizeCanvas = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    let rafId = 0;

    const updateBlink = (now: number) => {
      if (propsRef.current.reducedMotion) {
        animState.blinkValue = 0;
        return;
      }
      if (animState.blinkPhase === "open" && now >= animState.nextBlinkAt) {
        animState.blinkPhase = "closing";
        animState.blinkStartAt = now;
      }
      if (animState.blinkPhase === "closing") {
        const p = (now - animState.blinkStartAt) / 70;
        if (p >= 1) {
          animState.blinkValue = 1;
          animState.blinkPhase = "opening";
          animState.blinkStartAt = now;
        } else {
          animState.blinkValue = p;
        }
      } else if (animState.blinkPhase === "opening") {
        const p = (now - animState.blinkStartAt) / 110;
        if (p >= 1) {
          animState.blinkValue = 0;
          animState.blinkPhase = "open";
          animState.nextBlinkAt = now + 2200 + Math.random() * 2800;
        } else {
          animState.blinkValue = 1 - p;
        }
      }
    };

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, (now - animState.lastFrameTime) / 1000);
      animState.lastFrameTime = now;

      const { robotState: mode, targetViseme: vId, isMuted: muted, reducedMotion: rm } =
        propsRef.current;
      const isSpeaking = mode === "speaking" && !muted;

      if (animState.prevSpeaking && !isSpeaking) {
        animState.interrupting = true;
      }
      animState.prevSpeaking = isSpeaking;

      if (!rm) {
        animState.time += dt;
      }

      const activeTargetId: VisemeId =
        muted && mode === "speaking" ? "neutral" : vId;
      const target = VISEMES[activeTargetId] || VISEMES.neutral;

      const dampSpeed = animState.interrupting ? 28 : isSpeaking ? 30 : 16;
      const alpha = rm ? 1 : 1 - Math.exp(-dampSpeed * dt);

      animState.current.width = lerp(animState.current.width, target.width, alpha);
      animState.current.height = lerp(animState.current.height, target.height, alpha);
      animState.current.roundness = lerp(animState.current.roundness, target.roundness, alpha);
      animState.current.curve = lerp(animState.current.curve, target.curve, alpha);
      animState.current.teeth = lerp(animState.current.teeth, target.teeth, alpha);
      animState.current.lipTuck = lerp(animState.current.lipTuck, target.lipTuck, alpha);

      if (
        animState.interrupting &&
        Math.abs(animState.current.height - VISEMES.neutral.height) < 0.01
      ) {
        animState.interrupting = false;
      }

      updateBlink(now);

      const w = container.clientWidth || 320;
      const h = container.clientHeight || 260;
      ctx.clearRect(0, 0, w, h);

      // Subtle studio vignette backdrop
      const bgGrad = ctx.createRadialGradient(
        w * 0.5,
        h * 0.42,
        24,
        w * 0.5,
        h * 0.48,
        Math.max(w, h) * 0.72
      );
      bgGrad.addColorStop(0, "#162032");
      bgGrad.addColorStop(0.6, "#0d1421");
      bgGrad.addColorStop(1, "#080c14");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const scale = Math.min(w / 320, h / 355, 1.25);
      const cx = w * 0.5;
      const baseY = h * 0.94;

      const t = animState.time;
      const breathY = rm ? 0 : Math.sin(t * 1.65) * 3.5 * scale;
      const headDriftX = rm ? 0 : Math.sin(t * 0.72) * 3 * scale;
      const headDriftY = rm
        ? 0
        : Math.cos(t * 0.95) * 2 * scale +
          (isSpeaking ? Math.sin(t * 6.5) * 1.4 * scale : 0);
      const headTilt = rm
        ? 0
        : mode === "listening"
        ? -0.04
        : mode === "thinking"
        ? 0.045
        : Math.sin(t * 0.55) * 0.016 +
          (isSpeaking ? Math.sin(t * 3.8) * 0.012 : 0);

      const eyeColor =
        mode === "emergency"
          ? "#fb7185"
          : mode === "error"
          ? "#f59e0b"
          : mode === "thinking"
          ? "#fbbf24"
          : mode === "listening"
          ? "#34d399"
          : isSpeaking
          ? "#38bdf8"
          : "#7dd3fc";

      const ledColor =
        mode === "emergency"
          ? "#f43f5e"
          : mode === "error"
          ? "#f59e0b"
          : mode === "thinking"
          ? "#fbbf24"
          : isSpeaking
          ? "#38bdf8"
          : "#34d399";

      ctx.save();
      ctx.translate(cx, baseY);

      // A. Upper Torso, Shoulders & Neck
      ctx.save();
      ctx.translate(0, breathY * 0.45);

      ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
      ctx.beginPath();
      ctx.ellipse(0, -10 * scale, 140 * scale, 20 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      const torsoGrad = ctx.createLinearGradient(
        -135 * scale,
        -120 * scale,
        135 * scale,
        0
      );
      torsoGrad.addColorStop(0, "#e2e8f0");
      torsoGrad.addColorStop(0.5, "#cbd5e1");
      torsoGrad.addColorStop(1, "#94a3b8");
      ctx.fillStyle = torsoGrad;
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 1.5 * scale;

      ctx.beginPath();
      ctx.moveTo(-144 * scale, 20 * scale);
      ctx.quadraticCurveTo(-136 * scale, -94 * scale, -70 * scale, -108 * scale);
      ctx.lineTo(70 * scale, -108 * scale);
      ctx.quadraticCurveTo(136 * scale, -94 * scale, 144 * scale, 20 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner chest armor plate (teal/slate accent)
      const plateGrad = ctx.createLinearGradient(0, -100 * scale, 0, -10 * scale);
      plateGrad.addColorStop(0, "#1e293b");
      plateGrad.addColorStop(1, "#0f172a");
      ctx.fillStyle = plateGrad;
      ctx.strokeStyle = "#0f4c45";
      ctx.lineWidth = 1.5 * scale;
      drawRoundedRect(ctx, -74 * scale, -92 * scale, 148 * scale, 106 * scale, 20 * scale);
      ctx.fill();
      ctx.stroke();

      // Chest LED strip
      ctx.fillStyle = ledColor;
      drawRoundedRect(ctx, -22 * scale, -64 * scale, 44 * scale, 5 * scale, 3 * scale);
      ctx.fill();

      // Neck collar & hydraulic joint
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = "#475569";
      drawRoundedRect(ctx, -36 * scale, -140 * scale, 72 * scale, 38 * scale, 10 * scale);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 2 * scale;
      ctx.beginPath();
      ctx.moveTo(-28 * scale, -124 * scale);
      ctx.lineTo(28 * scale, -124 * scale);
      ctx.moveTo(-28 * scale, -114 * scale);
      ctx.lineTo(28 * scale, -114 * scale);
      ctx.stroke();

      ctx.restore();

      // B. Head & Dark Glass Display
      ctx.save();
      ctx.translate(headDriftX, -224 * scale + breathY + headDriftY);
      ctx.rotate(headTilt);

      // Ear / audio sensor pods
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 1.5 * scale;
      drawRoundedRect(ctx, -122 * scale, -28 * scale, 20 * scale, 56 * scale, 9 * scale);
      ctx.fill();
      ctx.stroke();
      drawRoundedRect(ctx, 102 * scale, -28 * scale, 20 * scale, 56 * scale, 9 * scale);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = ledColor;
      drawRoundedRect(ctx, -115 * scale, -8 * scale, 6 * scale, 18 * scale, 3 * scale);
      ctx.fill();
      drawRoundedRect(ctx, 109 * scale, -8 * scale, 6 * scale, 18 * scale, 3 * scale);
      ctx.fill();

      // Main rounded white/ivory head chassis
      const headGrad = ctx.createLinearGradient(-108 * scale, -96 * scale, 108 * scale, 96 * scale);
      headGrad.addColorStop(0, "#f8fafc");
      headGrad.addColorStop(0.55, "#e2e8f0");
      headGrad.addColorStop(1, "#cbd5e1");
      ctx.fillStyle = headGrad;
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 1.8 * scale;
      drawRoundedRect(ctx, -106 * scale, -92 * scale, 212 * scale, 182 * scale, 48 * scale);
      ctx.fill();
      ctx.stroke();

      // Dark glass face display screen
      const screenGrad = ctx.createLinearGradient(0, -68 * scale, 0, 72 * scale);
      screenGrad.addColorStop(0, "#050911");
      screenGrad.addColorStop(1, "#0b1424");
      ctx.fillStyle = screenGrad;
      ctx.strokeStyle = "#0f4c45";
      ctx.lineWidth = 2 * scale;
      drawRoundedRect(ctx, -84 * scale, -64 * scale, 168 * scale, 130 * scale, 28 * scale);
      ctx.fill();
      ctx.stroke();

      // Subtle diagonal glass reflection
      ctx.save();
      drawRoundedRect(ctx, -84 * scale, -64 * scale, 168 * scale, 130 * scale, 28 * scale);
      ctx.clip();
      ctx.fillStyle = "rgba(148, 163, 184, 0.05)";
      ctx.beginPath();
      ctx.moveTo(-95 * scale, -70 * scale);
      ctx.lineTo(-10 * scale, -70 * scale);
      ctx.lineTo(-75 * scale, 75 * scale);
      ctx.lineTo(-120 * scale, 75 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // C. Blinking Digital Eyes
      const eyeOpenFactor = Math.max(0.08, 1 - animState.blinkValue);
      const eyeW = 24 * scale;
      const eyeH =
        (mode === "listening" ? 28 : mode === "greeting" || mode === "acknowledgement" ? 22 : 25) *
        scale *
        eyeOpenFactor;
      const eyeY = -18 * scale;

      ctx.fillStyle = eyeColor;
      ctx.shadowColor = "rgba(56, 189, 248, 0.5)";
      ctx.shadowBlur = 10 * scale;
      drawRoundedRect(ctx, -46 * scale - eyeW / 2, eyeY - eyeH / 2, eyeW, eyeH, 10 * scale);
      ctx.fill();
      drawRoundedRect(ctx, 46 * scale - eyeW / 2, eyeY - eyeH / 2, eyeW, eyeH, 10 * scale);
      ctx.fill();
      ctx.shadowBlur = 0;

      // D. 7-Viseme Digital Mouth Controller
      const m = animState.current;
      const mouthCenterY = 30 * scale;
      const mouthW = (24 + m.width * 68) * scale;
      const mouthH = Math.max(3 * scale, m.height * 46 * scale);
      const mouthRadius = Math.min(
        mouthH / 2,
        (0.25 + m.roundness * 0.75) * (mouthH / 2 + 8 * scale)
      );

      ctx.save();
      ctx.translate(0, mouthCenterY);

      if (m.height < 0.08) {
        const smileCurve =
          mode === "greeting" || mode === "acknowledgement"
            ? 0.24
            : mode === "error" || mode === "emergency"
            ? -0.06
            : m.curve;
        ctx.strokeStyle = eyeColor;
        ctx.lineWidth = 3.6 * scale;
        ctx.lineCap = "round";
        ctx.shadowColor = "rgba(56, 189, 248, 0.45)";
        ctx.shadowBlur = 8 * scale;
        ctx.beginPath();
        ctx.moveTo(-mouthW / 2, 0);
        ctx.quadraticCurveTo(0, smileCurve * 22 * scale, mouthW / 2, 0);
        ctx.stroke();
      } else {
        drawRoundedRect(ctx, -mouthW / 2, -mouthH / 2, mouthW, mouthH, mouthRadius);
        ctx.fillStyle = "#030812";
        ctx.fill();

        ctx.save();
        ctx.clip();
        if (m.teeth > 0.08) {
          const teethH = mouthH * (0.28 + m.lipTuck * 0.25);
          ctx.fillStyle = `rgba(226, 232, 240, ${Math.min(0.95, m.teeth)})`;
          ctx.fillRect(-mouthW / 2, -mouthH / 2, mouthW, teethH);
        }
        if (m.height > 0.35) {
          ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
          ctx.beginPath();
          ctx.ellipse(0, mouthH * 0.45, mouthW * 0.4, mouthH * 0.3, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        ctx.strokeStyle = eyeColor;
        ctx.lineWidth = 3 * scale;
        ctx.shadowColor = "rgba(56, 189, 248, 0.45)";
        ctx.shadowBlur = 8 * scale;
        drawRoundedRect(ctx, -mouthW / 2, -mouthH / 2, mouthW, mouthH, mouthRadius);
        ctx.stroke();
      }

      ctx.restore();
      ctx.restore();
      ctx.restore();

      animState.telemetryTick += 1;
      if (animState.telemetryTick % 4 === 0 && propsRef.current.onTelemetry) {
        propsRef.current.onTelemetry({
          visemeLabel: target.label,
          visemeCode: target.code,
          aperture: Number(animState.current.height.toFixed(2)),
          width: Number(animState.current.width.toFixed(2)),
          blinkClosed: animState.blinkValue > 0.4,
        });
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resizeCanvas);
    };
  }, []);

  return (
    <div ref={containerRef} className={`relative overflow-hidden ${className}`}>
      <canvas
        ref={canvasRef}
        aria-label="NIROPATH Half-Body Robot Avatar with 7-Viseme Lip-Sync"
        className="block h-full w-full"
      />
    </div>
  );
}
