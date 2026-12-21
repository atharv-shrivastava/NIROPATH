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

        // Soft clinical futurism studio lighting
        scene.add(new THREE.AmbientLight(0xbbeee8, 0.55));
        const keyLight = new THREE.PointLight(0x65d6cc, 2.4, 24);
        keyLight.position.set(3.5, 4, 4.5);
        scene.add(keyLight);
        const rimLight = new THREE.PointLight(0x63b7dc, 1.9, 24);
        rimLight.position.set(-4, -2, 3);
        scene.add(rimLight);

        const orbitGroup = new THREE.Group();
        scene.add(orbitGroup);

        // Central translucent intelligence nucleus + glowing wireframe lattice
        const coreGeo = new THREE.IcosahedronGeometry(0.95, 2);
        const coreMat = new THREE.MeshPhysicalMaterial({
          color: 0x23afa5,
          emissive: 0x0c444b,
          emissiveIntensity: 0.55,
          roughness: 0.18,
          metalness: 0.2,
          transparent: true,
          opacity: 0.86,
        });
        const coreMesh = new THREE.Mesh(coreGeo, coreMat);
        orbitGroup.add(coreMesh);

        const wireGeo = new THREE.IcosahedronGeometry(1.18, 1);
        const wireMat = new THREE.MeshBasicMaterial({
          color: 0x65d6cc,
          wireframe: true,
          transparent: true,
          opacity: 0.34,
        });
        const wireMesh = new THREE.Mesh(wireGeo, wireMat);
        orbitGroup.add(wireMesh);

        // Atmospheric particle field
        const pCount = 110;
        const pPositions = new Float32Array(pCount * 3);
        for (let i = 0; i < pCount; i++) {
          const r = 3.2 + Math.random() * 2.8;
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.acos(2 * Math.random() - 1);
          pPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
          pPositions[i * 3 + 1] = r * Math.cos(phi) * 0.65;
          pPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
        }
        const pGeo = new THREE.BufferGeometry();
        pGeo.setAttribute("position", new THREE.BufferAttribute(pPositions, 3));
        const pMat = new THREE.PointsMaterial({
          color: 0x65d6cc,
          size: 0.045,
          transparent: true,
          opacity: 0.55,
        });
        const particles = new THREE.Points(pGeo, pMat);
        scene.add(particles);

        // Orbital rings (aqua & sky blue)
        const ringGeo = new THREE.TorusGeometry(2.75, 0.022, 16, 112);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0x65d6cc,
          transparent: true,
          opacity: 0.52,
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.rotation.x = Math.PI / 2.25;
        orbitGroup.add(ringMesh);

        const outerRingGeo = new THREE.TorusGeometry(3.22, 0.014, 12, 112);
        const outerRingMat = new THREE.MeshBasicMaterial({
          color: 0x63b7dc,
          transparent: true,
          opacity: 0.34,
        });
        const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
        outerRing.rotation.x = Math.PI / 2.4;
        outerRing.rotation.y = 0.22;
        orbitGroup.add(outerRing);

        // 6 orbital node spheres + animated connecting filaments to core
        const nodeMeshes: { id: string; mesh: InstanceType<typeof THREE.Mesh>; baseAngle: number }[] = [];
        modules.forEach((mod, i) => {
          const angle = (i / modules.length) * Math.PI * 2;
          const isHighlighted = highlightedModules.includes(mod.id);
          const nodePos = new THREE.Vector3(
            Math.cos(angle) * 2.75,
            Math.sin(angle * 2) * 0.42,
            Math.sin(angle) * 2.18
          );
          const geo = new THREE.SphereGeometry(isHighlighted ? 0.34 : 0.25, 24, 24);
          const mat = new THREE.MeshStandardMaterial({
            color: isHighlighted ? 0xf0b44b : 0x65d6cc,
            emissive: isHighlighted ? 0x8a5300 : 0x0c444b,
            emissiveIntensity: 0.6,
            roughness: 0.2,
            metalness: 0.35,
          });
          const mesh = new THREE.Mesh(geo, mat);
          mesh.position.copy(nodePos);
          orbitGroup.add(mesh);

          // Connecting filament from core to node
          const lineGeo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, 0, 0),
            nodePos,
          ]);
          const lineMat = new THREE.LineBasicMaterial({
            color: isHighlighted ? 0xf0b44b : 0x65d6cc,
            transparent: true,
            opacity: isHighlighted ? 0.65 : 0.28,
          });
          orbitGroup.add(new THREE.Line(lineGeo, lineMat));

          nodeMeshes.push({ id: mod.id, mesh, baseAngle: angle });
        });

        let pointerX = 0;
        let pointerY = 0;
        let dragOffset = 0;
        let isDragging = false;
        let lastDragX = 0;
        const onPointerDown = (e: PointerEvent) => {
          isDragging = true;
          lastDragX = e.clientX;
        };
        const onPointerUp = () => {
          isDragging = false;
        };
        const onPointerMove = (e: PointerEvent) => {
          const rect = host.getBoundingClientRect();
          pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.28;
          pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 0.2;
          if (isDragging) {
            dragOffset += (e.clientX - lastDragX) * 0.006;
            lastDragX = e.clientX;
          }
        };
        host.addEventListener("pointerdown", onPointerDown);
        window.addEventListener("pointerup", onPointerUp);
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
          t += 0.0026; // Calm, smooth orbital motion
          frameCount += 1;

          coreMesh.rotation.y = t * 1.6;
          wireMesh.rotation.y = -t * 1.1;
          wireMesh.rotation.x = Math.sin(t * 2) * 0.2;
          particles.rotation.y = t * 0.35;
          orbitGroup.rotation.y = t + dragOffset + pointerX;
          orbitGroup.rotation.x = 0.1 + pointerY * 0.35;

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
          host.removeEventListener("pointerdown", onPointerDown);
          window.removeEventListener("pointerup", onPointerUp);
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#59777B] bg-white px-3 py-2 text-xs font-semibold text-[#082F35] hover:border-[#0B5F5B] hover:bg-[#E3F5F3]"
          >
            <MapPin className="h-4 w-4 text-[#0B5F5B]" aria-hidden="true" />
            HealthMap
          </Link>
          <button
            type="button"
            onClick={() => void updateSession({ orbit2DMode: !session?.orbit2DMode })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#59777B] bg-white px-3 py-2 text-xs font-semibold text-[#082F35] hover:border-[#0B5F5B] hover:bg-[#E3F5F3]"
          >
            <ListTree className="h-4 w-4 text-[#0B5F5B]" aria-hidden="true" />
            {session?.orbit2DMode ? strings.open3DMode : strings.open2DMode}
          </button>

          <button
            type="button"
            onClick={() => setAssistantOpen(true)}
            className="cf-gradient-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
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

      {/* Main Orbit Stage — Clinical Futurism Midnight Chamber (3D WebGL OR Accessible 2D Radial Fallback) */}
      <div className="cf-chamber cf-grid-overlay relative overflow-hidden rounded-3xl border border-[#65D6CC]/25 shadow-[0_24px_60px_rgba(8,47,53,0.28)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#06252A]/55 px-4 py-2.5 text-xs text-[#B7DDD9] backdrop-blur">
          <span className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#65D6CC]" aria-hidden="true" />
            {use2DFallback
              ? webglFailed
                ? "2D Accessible Orbit (WebGL unavailable)"
                : prefersReducedMotion
                ? "2D Static Orbit (Reduced motion active)"
                : "2D Accessible Orbit Mode"
              : webglReady
              ? "Interactive 3D Care Orbit (WebGL · Drag to rotate)"
              : "Loading 3D Care Orbit (accessible controls ready)…"}
          </span>
          <span className="text-[#8AB9B5]">Shortcuts: Keys 1–6 · Tab / Enter · Esc</span>
        </div>

        {/* 3D WebGL Canvas + Projected Accessible Node Pins (Desktop & Capable Mobile) */}
        {!use2DFallback ? (
          <div className="relative h-[440px] w-full sm:h-[500px]">
            <div
              ref={canvasHostRef}
              className="h-full w-full cursor-grab active:cursor-grabbing"
              aria-hidden="true"
            />
            {/* Center nucleus accessible card */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <button
                type="button"
                onClick={() => setAssistantOpen(true)}
                className="pointer-events-auto flex h-24 w-24 flex-col items-center justify-center rounded-full border border-[#65D6CC]/60 bg-[#082F35]/75 p-2 text-center text-white shadow-[0_0_32px_rgba(101,214,204,0.35)] backdrop-blur-md transition hover:scale-105 hover:border-[#65D6CC]"
              >
                <Sparkles className="h-5 w-5 text-[#65D6CC]" aria-hidden="true" />
                <span className="mt-1 text-[11px] font-bold leading-tight text-white">
                  Ask NIROPATH
                </span>
              </button>
            </div>

            {/* Synchronized keyboard/pointer glass overlay buttons */}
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
                    left: `${Math.max(82, Math.min(leftPx, 920))}px`,
                    top: `${Math.max(48, Math.min(topPx, 420))}px`,
                    transform: `translate(-50%, -50%) scale(${isSelected ? 1.07 : coord?.scale ?? 1})`,
                  }}
                  className={`absolute z-10 flex max-w-[175px] items-center gap-2 rounded-2xl border px-3 py-2 text-left backdrop-blur-md transition-shadow ${
                    isHighlighted
                      ? "border-[#F0B44B] bg-[#3A2D12]/80 text-[#FFF4DC] ring-2 ring-[#F0B44B]/40"
                      : isSelected
                      ? "border-[#65D6CC] bg-[#0C444B]/90 text-white shadow-[0_0_24px_rgba(101,214,204,0.38)]"
                      : "border-[#65D6CC]/30 bg-[#082F35]/72 text-[#EFF7F7] hover:border-[#65D6CC]"
                  }`}
                  aria-label={`${mod.title}: ${mod.description} (${mod.hint})`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                      isHighlighted
                        ? "bg-[#F0B44B]/20 text-[#F0B44B]"
                        : "bg-[#23AFA5]/25 text-[#65D6CC]"
                    }`}
                  >
                    {mod.icon}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-bold">{mod.title}</span>
                    {mod.badge && (
                      <span className="block truncate text-[10px] font-medium text-[#A9D5D1]">
                        {mod.badge}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          /* 2D Radial & Responsive Grid Fallback (identical labels & actions, zero horizontal scroll) */
          <div className="p-4 sm:p-8">
            <div className="mx-auto grid max-w-4xl grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {modules.map((mod) => {
                const isHighlighted = highlightedModules.includes(mod.id);
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => handleNodeOpen(mod, "orbit_2d")}
                    className={`flex flex-col justify-between rounded-2xl border p-4 text-left backdrop-blur-md transition ${
                      isHighlighted
                        ? "border-[#F0B44B] bg-[#3A2D12]/75 text-[#FFF4DC] ring-2 ring-[#F0B44B]/35"
                        : "border-[#65D6CC]/25 bg-[#0C444B]/65 text-white hover:border-[#65D6CC] hover:bg-[#0C444B]/85"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#23AFA5]/25 text-[#65D6CC]">
                        {mod.icon}
                      </span>
                      <StatusChip label={mod.hint} tone="teal" />
                    </div>
                    <div className="mt-3">
                      <h2 className="text-base font-bold text-white">{mod.title}</h2>
                      <p className="mt-1 text-xs text-[#C1E2DF]">{mod.description}</p>
                    </div>
                    {mod.badge && (
                      <p className="mt-3 text-xs font-semibold text-[#65D6CC]">{mod.badge}</p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Hover / Focus Detail Strip */}
        {activeDetails && (
          <div className="border-t border-white/10 bg-[#06252A]/85 px-4 py-3 text-xs text-[#E4F4F2] backdrop-blur">
            <span className="font-bold text-[#65D6CC]">{activeDetails.title}</span>
            <span className="mx-2 text-white/30">|</span>
            <span>{activeDetails.description}</span>
            <span className="ml-2 text-[#9BCAC6]">({activeDetails.hint})</span>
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
