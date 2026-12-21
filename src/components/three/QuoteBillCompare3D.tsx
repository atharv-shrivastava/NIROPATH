"use client";

import React, { useCallback } from "react";
import { Scale } from "lucide-react";
import { ThreeDScene, type ThreeSceneContext } from "./ThreeDScene";

export function QuoteBillCompare3D({
  varianceRatio = 0.1,
  matchedCount = 3,
  diffCount = 2,
}: {
  varianceRatio?: number;
  matchedCount?: number;
  diffCount?: number;
}) {
  const handleSetup = useCallback(
    ({ THREE, scene }: ThreeSceneContext) => {
      scene.add(new THREE.AmbientLight(0xffffff, 0.7));
      const key = new THREE.DirectionalLight(0x65d6cc, 1.2);
      key.position.set(2, 5, 4);
      scene.add(key);

      const group = new THREE.Group();
      scene.add(group);

      const clampedDiff = Math.max(0.05, Math.min(0.65, varianceRatio));
      const quoteH = 1.6;
      const billH = quoteH * (1 + clampedDiff);

      // Left Monolith: Initial Quotation
      const qGeo = new THREE.BoxGeometry(0.95, quoteH, 0.75);
      const qMesh = new THREE.Mesh(
        qGeo,
        new THREE.MeshStandardMaterial({
          color: 0x23afa5,
          transparent: true,
          opacity: 0.72,
          roughness: 0.25,
          metalness: 0.35,
        })
      );
      qMesh.position.set(-1.15, (quoteH - billH) * 0.25, 0);
      qMesh.add(
        new THREE.LineSegments(
          new THREE.EdgesGeometry(qGeo),
          new THREE.LineBasicMaterial({ color: 0x8ef0e7 })
        )
      );
      group.add(qMesh);

      // Right Monolith: Final Invoice
      const bGeo = new THREE.BoxGeometry(0.95, billH, 0.75);
      const bMesh = new THREE.Mesh(
        bGeo,
        new THREE.MeshStandardMaterial({
          color: diffCount > 0 ? 0xf0b44b : 0x63b7dc,
          transparent: true,
          opacity: 0.72,
          roughness: 0.25,
          metalness: 0.35,
        })
      );
      bMesh.position.set(1.15, 0.12, 0);
      bMesh.add(
        new THREE.LineSegments(
          new THREE.EdgesGeometry(bGeo),
          new THREE.LineBasicMaterial({ color: diffCount > 0 ? 0xfbd38d : 0x9cdaf5 })
        )
      );
      group.add(bMesh);

      // Connecting glowing bridges (teal = matched, amber = difference)
      const bridges = Math.max(2, Math.min(5, matchedCount + diffCount));
      for (let i = 0; i < bridges; i++) {
        const isDiff = i >= Math.min(matchedCount, bridges - 1);
        const y = -0.55 + (i / Math.max(1, bridges - 1)) * 1.1;
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(1.38, 0.045, 0.045),
          new THREE.MeshBasicMaterial({
            color: isDiff ? 0xf0b44b : 0x42c9ba,
            transparent: true,
            opacity: 0.85,
          })
        );
        bar.position.set(0, y, 0);
        group.add(bar);
      }

      return (elapsed: number, pointer: { x: number; y: number }) => {
        group.rotation.y = Math.sin(elapsed * 0.35) * 0.28 + pointer.x * 0.35;
        group.rotation.x = 0.16 + pointer.y * 0.12;
      };
    },
    [varianceRatio, matchedCount, diffCount]
  );

  return (
    <ThreeDScene
      label="3D comparison between initial quotation and final hospital invoice"
      heightClass="h-48"
      cameraPos={[0, 0.9, 4.9]}
      badge="3D Quote ↔ Bill"
      className="cf-chamber cf-grid-overlay"
      onSetup={handleSetup}
      fallback={
        <div className="cf-chamber flex h-full w-full flex-col items-center justify-center gap-2 text-white">
          <Scale className="h-8 w-8 text-[#65D6CC]" />
          <span className="text-xs font-semibold">Quotation vs Final Invoice</span>
        </div>
      }
    />
  );
}
