"use client";

import React, { useEffect, useRef, useState } from "react";
import { useSession } from "@/components/providers/SessionProvider";

export interface ThreeSceneContext {
  THREE: typeof import("three");
  scene: import("three").Scene;
  camera: import("three").PerspectiveCamera;
  renderer: import("three").WebGLRenderer;
  host: HTMLDivElement;
}

export function ThreeDScene({
  label,
  heightClass = "h-56",
  cameraPos = [0, 1.2, 5.2],
  onSetup,
  fallback,
  badge,
  className = "",
}: {
  label: string;
  heightClass?: string;
  cameraPos?: [number, number, number];
  onSetup: (ctx: ThreeSceneContext) => (elapsed: number, pointer: { x: number; y: number }) => void;
  fallback: React.ReactNode;
  badge?: string;
  className?: string;
}) {
  const { prefersReducedMotion } = useSession();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const setupRef = useRef(onSetup);
  useEffect(() => {
    setupRef.current = onSetup;
  }, [onSetup]);

  const [state, setState] = useState<"loading" | "ready" | "fallback">("loading");
  const isStatic = prefersReducedMotion;

  useEffect(() => {
    if (isStatic) return;
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    let rafId = 0;
    let disposeAll: (() => void) | null = null;

    async function mount() {
      try {
        const probe = document.createElement("canvas");
        const gl =
          probe.getContext("webgl2") ||
          probe.getContext("webgl") ||
          probe.getContext("experimental-webgl");
        if (!gl) {
          if (!cancelled) setState("fallback");
          return;
        }

        const THREE = await import("three");
        if (cancelled || !host) return;

        const w = host.clientWidth || 320;
        const h = host.clientHeight || 220;
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
        camera.position.set(cameraPos[0], cameraPos[1], cameraPos[2]);
        camera.lookAt(0, 0, 0);

        const renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: true,
          powerPreference: "low-power",
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        renderer.setSize(w, h);
        host.innerHTML = "";
        host.appendChild(renderer.domElement);

        const update = setupRef.current({ THREE, scene, camera, renderer, host });

        const pointer = { x: 0, y: 0 };
        const onPointerMove = (e: PointerEvent) => {
          const rect = host.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) return;
          pointer.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
          pointer.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
        };
        const onResize = () => {
          if (!host) return;
          const nw = host.clientWidth || 320;
          const nh = host.clientHeight || 220;
          camera.aspect = nw / nh;
          camera.updateProjectionMatrix();
          renderer.setSize(nw, nh);
        };
        host.addEventListener("pointermove", onPointerMove);
        window.addEventListener("resize", onResize);

        if (!cancelled) setState("ready");

        let elapsed = 0;
        const tick = () => {
          if (cancelled) return;
          elapsed += 0.016;
          update(elapsed, pointer);
          renderer.render(scene, camera);
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);

        disposeAll = () => {
          cancelAnimationFrame(rafId);
          host.removeEventListener("pointermove", onPointerMove);
          window.removeEventListener("resize", onResize);
          renderer.dispose();
        };
      } catch {
        if (!cancelled) setState("fallback");
      }
    }

    void mount();
    return () => {
      cancelled = true;
      disposeAll?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStatic]);

  if (isStatic || state === "fallback") {
    return (
      <div className={`relative overflow-hidden rounded-2xl ${heightClass} ${className}`} aria-label={label}>
        {badge && (
          <span className="absolute left-3 top-3 z-10 rounded-full border border-[#65D6CC]/30 bg-[#082F35]/70 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#65D6CC] backdrop-blur">
            {badge} · 2D Static
          </span>
        )}
        {fallback}
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden rounded-2xl ${heightClass} ${className}`} role="img" aria-label={label}>
      <div ref={hostRef} className="h-full w-full" />
      {badge && (
        <span className="pointer-events-none absolute left-3 top-3 z-10 rounded-full border border-[#65D6CC]/30 bg-[#082F35]/70 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#65D6CC] backdrop-blur">
          {badge}
        </span>
      )}
    </div>
  );
}
