"use client";

import React, { useCallback } from "react";
import { Layers } from "lucide-react";
import { ThreeDScene, type ThreeSceneContext } from "./ThreeDScene";

export function FinancialLayers3D() {
  const handleSetup = useCallback(({ THREE, scene }: ThreeSceneContext) => {
    scene.add(new THREE.AmbientLight(0x65d6cc, 0.8));
    const key = new THREE.DirectionalLight(0xffffff, 1.2);
    key.position.set(3, 6, 4);
    scene.add(key);

    const group = new THREE.Group();
    scene.add(group);

    // 4 floating layered planes: Procedure, Hospital, Scheme Coverage, Out-of-Pocket
    const layers = [
      { y: 1.05, color: 0x65d6cc, w: 1.8 },
      { y: 0.35, color: 0x23afa5, w: 2.15 },
      { y: -0.35, color: 0x63b7dc, w: 2.45 },
      { y: -1.05, color: 0x0c444b, w: 2.75 },
    ];
    const meshes: import("three").Mesh[] = [];

    layers.forEach((l) => {
      const geo = new THREE.BoxGeometry(l.w, 0.14, 1.45);
      const mat = new THREE.MeshStandardMaterial({
        color: l.color,
        transparent: true,
        opacity: 0.58,
        roughness: 0.18,
        metalness: 0.45,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = l.y;
      mesh.rotation.y = 0.25;
      const edge = new THREE.LineSegments(
        new THREE.EdgesGeometry(geo),
        new THREE.LineBasicMaterial({ color: 0x8ef0e7, transparent: true, opacity: 0.65 })
      );
      mesh.add(edge);
      group.add(mesh);
      meshes.push(mesh);
    });

    // Vertical connecting filament pillars
    const pillarGeo = new THREE.CylinderGeometry(0.014, 0.014, 2.35, 8);
    const pillarMat = new THREE.MeshBasicMaterial({ color: 0x65d6cc, transparent: true, opacity: 0.45 });
    [
      [-0.75, 0.45],
      [0.75, -0.45],
    ].forEach(([x, z]) => {
      const p = new THREE.Mesh(pillarGeo, pillarMat);
      p.position.set(x, 0, z);
      group.add(p);
    });

    return (elapsed: number, pointer: { x: number; y: number }) => {
      group.rotation.y = elapsed * 0.22 + pointer.x * 0.3;
      group.rotation.x = 0.24 + pointer.y * 0.14;
      meshes.forEach((m, i) => {
        m.position.y = layers[i].y + Math.sin(elapsed * 1.1 + i * 0.85) * 0.07;
      });
    };
  }, []);

  return (
    <ThreeDScene
      label="Interactive 3D layered healthcare cost model: Procedure, Hospital, Scheme Coverage, Out-of-Pocket"
      heightClass="h-52"
      cameraPos={[0, 1.35, 4.8]}
      badge="3D Cost Stack"
      className="cf-chamber cf-grid-overlay"
      onSetup={handleSetup}
      fallback={
        <div className="cf-chamber flex h-full w-full flex-col items-center justify-center gap-2 text-white">
          <Layers className="h-8 w-8 text-[#65D6CC]" />
          <span className="text-xs font-semibold">Procedure · Hospital · Scheme · Out-of-Pocket</span>
        </div>
      }
    />
  );
}
