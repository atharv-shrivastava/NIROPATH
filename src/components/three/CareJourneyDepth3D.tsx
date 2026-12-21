"use client";

import React, { useCallback } from "react";
import { Activity } from "lucide-react";
import { ThreeDScene, type ThreeSceneContext } from "./ThreeDScene";

export function CareJourneyDepth3D({
  completedCount = 1,
  totalCount = 4,
}: {
  completedCount?: number;
  totalCount?: number;
}) {
  const handleSetup = useCallback(
    ({ THREE, scene }: ThreeSceneContext) => {
      scene.add(new THREE.AmbientLight(0xffffff, 0.85));
      const key = new THREE.DirectionalLight(0x65d6cc, 1.3);
      key.position.set(3, 5, 4);
      scene.add(key);

      const group = new THREE.Group();
      scene.add(group);

      const count = Math.max(2, Math.min(7, totalCount));
      const pts: import("three").Vector3[] = [];
      const nodes: import("three").Mesh[] = [];

      for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        const x = (t - 0.5) * 4.4;
        const y = Math.sin(t * Math.PI) * 0.55 - 0.15;
        const z = Math.cos(t * Math.PI * 1.4) * 0.35;
        const v = new THREE.Vector3(x, y, z);
        pts.push(v);

        const done = i < completedCount;
        const mesh = new THREE.Mesh(
          new THREE.SphereGeometry(done ? 0.24 : 0.19, 20, 20),
          new THREE.MeshStandardMaterial({
            color: done ? 0x42c9ba : 0x63b7dc,
            emissive: done ? 0x0c444b : 0x000000,
            roughness: 0.25,
            metalness: 0.35,
          })
        );
        mesh.position.copy(v);
        group.add(mesh);
        nodes.push(mesh);
      }

      const curve = new THREE.CatmullRomCurve3(pts);
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 36, 0.032, 8, false),
        new THREE.MeshBasicMaterial({ color: 0x65d6cc, transparent: true, opacity: 0.6 })
      );
      group.add(tube);

      return (elapsed: number, pointer: { x: number; y: number }) => {
        group.rotation.y = Math.sin(elapsed * 0.28) * 0.2 + pointer.x * 0.25;
        group.rotation.x = 0.12 + pointer.y * 0.1;
        nodes.forEach((n, i) => {
          n.position.y = pts[i].y + Math.sin(elapsed * 1.4 + i) * 0.04;
        });
      };
    },
    [completedCount, totalCount]
  );

  return (
    <ThreeDScene
      label="Interactive 3D care journey milestone trajectory"
      heightClass="h-44"
      cameraPos={[0, 0.65, 4.9]}
      badge="3D Milestone Path"
      className="cf-chamber cf-grid-overlay"
      onSetup={handleSetup}
      fallback={
        <div className="cf-chamber flex h-full w-full flex-col items-center justify-center gap-2 text-white">
          <Activity className="h-8 w-8 text-[#65D6CC]" />
          <span className="text-xs font-semibold">
            {completedCount} / {totalCount} milestones completed
          </span>
        </div>
      }
    />
  );
}
