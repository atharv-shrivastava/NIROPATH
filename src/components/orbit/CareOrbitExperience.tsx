"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  Calculator,
  Compass,
  FileText,
  ListTree,
  MapPin,
  Scale,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { useSession } from "@/components/providers/SessionProvider";
import { trackEvent } from "@/lib/analytics-client";
import { getStrings } from "@/lib/i18n";
import { StatusChip } from "@/components/ui/Primitives";

export interface OrbitModuleDef {
  id: string;
  route: string;
  title: string;
  description: string;
  hint: string;
  badge?: string;
  icon: React.ReactNode;
  angleDeg: number;
  colorHex: string;
}

export function CareOrbitExperience({
  unresolvedGuardianCount = 4,
  docCount = 2,
  nextMilestoneTitle = "Biometry & IOL Consult (22 Dec)",
}: {
  unresolvedGuardianCount?: number;
  docCount?: number;
  nextMilestoneTitle?: string;
}) {
  const router = useRouter();
  const {
    session,
    prefersReducedMotion,
    highlightedModules,
    activeAiOperation,
    updateSession,
    setAssistantOpen,
  } = useSession();

  const strings = getStrings(session?.language ?? "en");
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const [webglReady, setWebglReady] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [projectedCoords, setProjectedCoords] = useState<
    Record<string, { x: number; y: number; scale: number }>
  >({});

  const use2DFallback = Boolean(
    session?.orbit2DMode || webglFailed || prefersReducedMotion
  );

  const modules: OrbitModuleDef[] = [
    {
      id: "discover",
      route: "/discover",
      title: strings.nodes.discover.title,
      description: strings.nodes.discover.desc,
      hint: strings.nodes.discover.hint,
      badge: "5 facilities",
      icon: <Compass className="h-5 w-5" aria-hidden="true" />,
      angleDeg: -90,
      colorHex: "#0F5C54",
    },
    {
      id: "cost-intelligence",
      route: "/cost-intelligence",
      title: strings.nodes.cost.title,
      description: strings.nodes.cost.desc,
      hint: strings.nodes.cost.hint,
      badge: "Ranges & sources",
      icon: <Calculator className="h-5 w-5" aria-hidden="true" />,
      angleDeg: -30,
      colorHex: "#1B6E64",
    },
    {
      id: "schemes",
      route: "/schemes",
      title: strings.nodes.schemes.title,
      description: strings.nodes.schemes.desc,
      hint: strings.nodes.schemes.hint,
      badge: "Caveats shown",
      icon: <Scale className="h-5 w-5" aria-hidden="true" />,
      angleDeg: 30,
      colorHex: "#5D7A72",
    },
    {
      id: "guardian",
      route: "/guardian",
      title: strings.nodes.guardian.title,
      description: strings.nodes.guardian.desc,
      hint: strings.nodes.guardian.hint,
      badge: unresolvedGuardianCount > 0 ? `${unresolvedGuardianCount} items to review` : undefined,
      icon: <ShieldAlert className="h-5 w-5" aria-hidden="true" />,
      angleDeg: 90,
      colorHex: "#C8821A",
    },
    {
      id: "records",
      route: "/records",
      title: strings.nodes.records.title,
      description: strings.nodes.records.desc,
      hint: strings.nodes.records.hint,
      badge: docCount > 0 ? `${docCount} docs` : undefined,
      icon: <FileText className="h-5 w-5" aria-hidden="true" />,
      angleDeg: 150,
      colorHex: "#2F6F68",
    },
    {
      id: "care-plan",
      route: "/care-plan",
      title: strings.nodes.carePlan.title,
      description: strings.nodes.carePlan.desc,
      hint: strings.nodes.carePlan.hint,
      badge: nextMilestoneTitle,
      icon: <Activity className="h-5 w-5" aria-hidden="true" />,
      angleDeg: 210,
      colorHex: "#0F5C54",
    },
  ];

  // Keyboard shortcuts 1..6 and Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "Escape") {
        setSelectedId(null);
        return;
      }
      const num = Number(e.key);
      if (num >= 1 && num <= 6) {
        const mod = modules[num - 1];
        if (mod) {
          void trackEvent({
            name: "orbit_node_opened",
            route: "/home",
            role: session?.role,
            meta: { node: mod.id, trigger: "keyboard_shortcut" },
          });
          router.push(mod.route);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, session?.role]);

  // Lazy-loaded Three.js WebGL Care Orbit
  useEffect(() => {
    if (use2DFallback) return;
    const host = canvasHostRef.current;
    if (!host) return;

    let cancelled = false;
    let rafId = 0;
    let cleanup: (() => void) | null = null;

    async function initOrbit() {
      try {
        const THREE = await import("three");
        if (cancelled || !host) return;

        // Probe WebGL availability safely
        const testCanvas = document.createElement("canvas");
        const gl =
          testCanvas.getContext("webgl2") ||
          testCanvas.getContext("webgl") ||
          testCanvas.getContext("experimental-webgl");
        if (!gl) {
          setWebglFailed(true);
          return;
        }

        const width = host.clientWidth || 640;
        const height = host.clientHeight || 420;

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
        camera.position.set(0, 1.4, 7.6);
        camera.lookAt(0, 0, 0);

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setSize(width, height);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        host.innerHTML = "";
        host.appendChild(renderer.domElement);

        // Soft studio lighting
        scene.add(new THREE.AmbientLight(0xffffff, 0.85));
        const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
        dirLight.position.set(4, 6, 5);
        scene.add(dirLight);

        const orbitGroup = new THREE.Group();
        scene.add(orbitGroup);

        // Central nucleus
        const coreGeo = new THREE.IcosahedronGeometry(0.92, 2);
        const coreMat = new THREE.MeshStandardMaterial({
          color: 0x0f5c54,
          roughness: 0.35,
          metalness: 0.1,
        });
        const coreMesh = new THREE.Mesh(coreGeo, coreMat);
        orbitGroup.add(coreMesh);

        // Orbital rings
        const ringGeo = new THREE.TorusGeometry(2.75, 0.025, 16, 96);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0x5d7a72,
          transparent: true,
          opacity: 0.45,
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.rotation.x = Math.PI / 2.3;
        orbitGroup.add(ringMesh);

        const outerRingGeo = new THREE.TorusGeometry(3.15, 0.014, 12, 96);
        const outerRingMat = new THREE.MeshBasicMaterial({
          color: 0xc8821a,
          transparent: true,
          opacity: 0.25,
        });
        const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
        outerRing.rotation.x = Math.PI / 2.3;
        outerRing.rotation.y = 0.18;
        orbitGroup.add(outerRing);

        // 6 orbital node spheres
        const nodeMeshes: { id: string; mesh: InstanceType<typeof THREE.Mesh>; baseAngle: number }[] = [];
        modules.forEach((mod, i) => {
          const angle = (i / modules.length) * Math.PI * 2;
          const isHighlighted = highlightedModules.includes(mod.id);
          const geo = new THREE.SphereGeometry(isHighlighted ? 0.34 : 0.26, 24, 24);
          const mat = new THREE.MeshStandardMaterial({
            color: isHighlighted ? 0xc8821a : 0x0f5c54,
            roughness: 0.3,
            metalness: 0.15,
          });
          const mesh = new THREE.Mesh(geo, mat);
          mesh.position.set(
            Math.cos(angle) * 2.75,
            Math.sin(angle) * 0.48,
            Math.sin(angle) * 2.15
          );
          orbitGroup.add(mesh);
          nodeMeshes.push({ id: mod.id, mesh, baseAngle: angle });
        });

        let pointerX = 0;
        let pointerY = 0;
        const onPointerMove = (e: PointerEvent) => {
          const rect = host.getBoundingClientRect();
          pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.25;
          pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 0.18;
        };
        host.addEventListener("pointermove", onPointerMove);

        const onResize = () => {
          if (!host) return;
          const w = host.clientWidth || 640;
          const h = host.clientHeight || 420;
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        };
        window.addEventListener("resize", onResize);

        let t = 0;
        let frameCount = 0;
        setWebglReady(true);

        const animate = () => {
          if (cancelled) return;
          t += 0.0028; // Slow, calm rotation (PRD 5.3)
          frameCount += 1;

          coreMesh.rotation.y = t * 1.4;
          orbitGroup.rotation.y = t + pointerX;
          orbitGroup.rotation.x = 0.08 + pointerY * 0.4;

          renderer.render(scene, camera);

          // Update accessible DOM overlay positions every 2 frames for smooth zero-jank alignment
          if (frameCount % 2 === 0 && host) {
            const w = host.clientWidth || 640;
            const h = host.clientHeight || 420;
            const nextCoords: Record<string, { x: number; y: number; scale: number }> = {};
            const vec = new THREE.Vector3();
            for (const item of nodeMeshes) {
              item.mesh.getWorldPosition(vec);
              vec.project(camera);
              const x = (vec.x * 0.5 + 0.5) * w;
              const y = (-vec.y * 0.5 + 0.5) * h;
              const depthScale = Math.max(0.86, Math.min(1.12, 1.0 - vec.z * 0.15));
              nextCoords[item.id] = { x, y, scale: depthScale };
            }
            setProjectedCoords(nextCoords);
          }

          rafId = requestAnimationFrame(animate);
        };
        rafId = requestAnimationFrame(animate);

        cleanup = () => {
          cancelAnimationFrame(rafId);
          window.removeEventListener("resize", onResize);
          host.removeEventListener("pointermove", onPointerMove);
          renderer.dispose();
        };
      } catch {
        if (!cancelled) setWebglFailed(true);
      }
    }

    void initOrbit();

    return () => {
      cancelled = true;
      cleanup?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [use2DFallback, highlightedModules.join(",")]);

  const handleNodeOpen = (mod: OrbitModuleDef, trigger: string) => {
    setSelectedId(mod.id);
    void trackEvent({
      name: "orbit_node_opened",
      route: "/home",
      role: session?.role,
      meta: { node: mod.id, trigger },
    });
    router.push(mod.route);
  };

  const activeDetails = modules.find((m) => m.id === (hoveredId ?? selectedId));

  return (
    <section aria-labelledby="care-orbit-heading" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 id="care-orbit-heading" className="text-2xl font-bold tracking-tight text-[#132624] sm:text-3xl">
            {strings.orbitTitle}
          </h1>
          <p className="mt-1 text-sm text-[#475E5B]">{strings.orbitSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/healthmap"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4DFDC] bg-white px-3 py-2 text-xs font-semibold text-[#132624] hover:bg-[#EDF2EF]"
          >
            <MapPin className="h-4 w-4 text-[#0F5C54]" aria-hidden="true" />
            HealthMap
          </Link>
          <button
            type="button"
            onClick={() => void updateSession({ orbit2DMode: !session?.orbit2DMode })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4DFDC] bg-white px-3 py-2 text-xs font-semibold text-[#132624] hover:bg-[#EDF2EF]"
          >
            <ListTree className="h-4 w-4 text-[#0F5C54]" aria-hidden="true" />
            {session?.orbit2DMode ? strings.open3DMode : strings.open2DMode}
          </button>

          <button
            type="button"
            onClick={() => setAssistantOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F5C54] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B4640]"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {strings.askNiropath}
          </button>
        </div>
      </div>

      {activeAiOperation && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-xl border border-[#E8CC99] bg-[#FDF5E6] px-4 py-2.5 text-sm text-[#855207]"
        >
          <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="font-medium">AI Navigator active: {activeAiOperation}</span>
        </div>
      )}

      {/* Main Orbit Stage (3D WebGL OR Accessible 2D Radial Fallback) */}
      <div className="relative overflow-hidden rounded-3xl border border-[#D4DFDC] bg-gradient-to-b from-[#FFFFFF] via-[#F8F7F3] to-[#EDF2EF]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4ECEA] px-4 py-2.5 text-xs text-[#475E5B]">
          <span>
            {use2DFallback
              ? webglFailed
                ? "2D Accessible Orbit (WebGL unavailable)"
                : prefersReducedMotion
                ? "2D Static Orbit (Reduced motion active)"
                : "2D Accessible Orbit Mode"
              : webglReady
              ? "Interactive 3D Care Orbit (WebGL)"
              : "Loading 3D Care Orbit (accessible controls ready)…"}
          </span>
          <span>Shortcuts: Keys 1–6 · Tab / Enter · Esc</span>
        </div>

        {/* 3D WebGL Canvas + Projected Accessible Node Pins (Desktop & Capable Mobile) */}
        {!use2DFallback ? (
          <div className="relative h-[430px] w-full sm:h-[470px]">
            <div
              ref={canvasHostRef}
              className="h-full w-full"
              aria-hidden="true"
            />
            {/* Center nucleus accessible card */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <button
                type="button"
                onClick={() => setAssistantOpen(true)}
                className="pointer-events-auto flex h-24 w-24 flex-col items-center justify-center rounded-full border-2 border-[#0F5C54] bg-white/90 p-2 text-center shadow-sm backdrop-blur transition hover:scale-105"
              >
                <Sparkles className="h-5 w-5 text-[#0F5C54]" aria-hidden="true" />
                <span className="mt-1 text-[11px] font-bold leading-tight text-[#132624]">
                  Ask NIROPATH
                </span>
              </button>
            </div>

            {/* Synchronized keyboard/pointer overlay buttons */}
            {modules.map((mod, idx) => {
              const coord = projectedCoords[mod.id];
              const fallbackAngle = ((idx * 60 - 90) * Math.PI) / 180;
              const leftPx = coord ? coord.x : 320 + Math.cos(fallbackAngle) * 180;
              const topPx = coord ? coord.y : 225 + Math.sin(fallbackAngle) * 145;
              const isHighlighted = highlightedModules.includes(mod.id);
              const isSelected = selectedId === mod.id || hoveredId === mod.id;

              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => handleNodeOpen(mod, "orbit_3d")}
                  onMouseEnter={() => setHoveredId(mod.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onFocus={() => setHoveredId(mod.id)}
                  onBlur={() => setHoveredId(null)}
                  style={{
                    left: `${Math.max(76, Math.min(leftPx, 920))}px`,
                    top: `${Math.max(48, Math.min(topPx, 390))}px`,
                    transform: `translate(-50%, -50%) scale(${isSelected ? 1.07 : coord?.scale ?? 1})`,
                  }}
                  className={`absolute z-10 flex max-w-[165px] items-center gap-2 rounded-2xl border px-3 py-2 text-left transition-shadow ${
                    isHighlighted
                      ? "border-[#C8821A] bg-[#FDF5E6] ring-2 ring-[#C8821A]/40"
                      : isSelected
                      ? "border-[#0F5C54] bg-[#E6F2F0] shadow-md"
                      : "border-[#D4DFDC] bg-white/95 hover:border-[#0F5C54]"
                  }`}
                  aria-label={`${mod.title}: ${mod.description} (${mod.hint})`}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#E6F2F0] text-[#0F5C54]">
                    {mod.icon}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-bold text-[#132624]">
                      {mod.title}
                    </span>
                    {mod.badge && (
                      <span className="block truncate text-[10px] font-medium text-[#475E5B]">
                        {mod.badge}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          /* 2D Radial & Responsive Grid Fallback (PRD 5.4: identical labels & actions, zero horizontal scroll) */
          <div className="p-4 sm:p-8">
            <div className="mx-auto grid max-w-4xl grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {modules.map((mod) => {
                const isHighlighted = highlightedModules.includes(mod.id);
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => handleNodeOpen(mod, "orbit_2d")}
                    className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                      isHighlighted
                        ? "border-[#C8821A] bg-[#FDF5E6] ring-2 ring-[#C8821A]/40"
                        : "border-[#D4DFDC] bg-white hover:border-[#0F5C54] hover:bg-[#F7FBF9]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F2F0] text-[#0F5C54]">
                        {mod.icon}
                      </span>
                      <StatusChip label={mod.hint} tone="sage" />
                    </div>
                    <div className="mt-3">
                      <h2 className="text-base font-bold text-[#132624]">{mod.title}</h2>
                      <p className="mt-1 text-xs text-[#475E5B]">{mod.description}</p>
                    </div>
                    {mod.badge && (
                      <p className="mt-3 text-xs font-semibold text-[#0F5C54]">{mod.badge}</p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Hover / Focus Detail Strip */}
        {activeDetails && (
          <div className="border-t border-[#E4ECEA] bg-white/90 px-4 py-3 text-xs text-[#132624]">
            <span className="font-bold text-[#0F5C54]">{activeDetails.title}</span>
            <span className="mx-2 text-[#CBD8D2]">|</span>
            <span>{activeDetails.description}</span>
            <span className="ml-2 text-[#475E5B]">({activeDetails.hint})</span>
          </div>
        )}
      </div>

      {/* Persistent Accessible "All Modules" Directory (PRD 5.3) */}
      <div className="rounded-2xl border border-[#D4DFDC] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#132624]">{strings.allModules}</h2>
          <span className="text-xs text-[#475E5B]">
            Keyboard & screen-reader accessible navigation for every core task
          </span>
        </div>
        <nav aria-label="All NIROPATH modules" className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((mod) => (
            <Link
              key={mod.id}
              href={mod.route}
              onClick={() =>
                void trackEvent({
                  name: "orbit_node_opened",
                  route: "/home",
                  role: session?.role,
                  meta: { node: mod.id, trigger: "accessible_list" },
                })
              }
              className="flex items-center justify-between gap-3 rounded-xl border border-[#E4ECEA] px-3 py-2.5 text-sm hover:border-[#0F5C54] hover:bg-[#F7FBF9]"
            >
              <span className="flex items-center gap-2.5 font-semibold text-[#132624]">
                <span className="text-[#0F5C54]">{mod.icon}</span>
                {mod.title}
              </span>
              <span className="text-xs text-[#475E5B]">{mod.hint}</span>
            </Link>
          ))}
        </nav>
      </div>
    </section>
  );
}
