"use client";

import React, { useCallback } from "react";
import { FileText } from "lucide-react";
import { ThreeDScene, type ThreeSceneContext } from "./ThreeDScene";

export function MedicalScanViewer({
  scanning = false,
  docLabel = "Report",
}: {
  scanning?: boolean;
  docLabel?: string;
}) {
  const handleSetup = useCallback(
    ({ THREE, scene }: ThreeSceneContext) => {
      scene.add(new THREE.AmbientLight(0xffffff, 0.85));
      const key = new THREE.DirectionalLight(0x65d6cc, 1.3);
      key.position.set(2, 4, 4);
      scene.add(key);

      const docGroup = new THREE.Group();
      scene.add(docGroup);

      // Glass document stack (3 subtle translucent layers)
      for (let i = 0; i < 3; i++) {
        const sheet = new THREE.Mesh(
          new THREE.BoxGeometry(1.7, 2.25, 0.035),
          new THREE.MeshStandardMaterial({
            color: i === 0 ? 0xffffff : 0x65d6cc,
            transparent: true,
            opacity: i === 0 ? 0.9 : 0.22,
            roughness: 0.2,
            metalness: 0.15,
          })
        );
        sheet.position.set(-i * 0.12, -i * 0.05, -i * 0.16);
        docGroup.add(sheet);

        if (i === 0) {
          // Simulated subtle text bars on front sheet
          for (let l = 0; l < 6; l++) {
            const bar = new THREE.Mesh(
              new THREE.PlaneGeometry(l % 2 === 0 ? 1.15 : 0.82, 0.065),
              new THREE.MeshBasicMaterial({
                color: l === 0 ? 0x0c444b : l === 2 ? 0x23afa5 : 0xcbd8d8,
              })
            );
            bar.position.set(-0.08, 0.72 - l * 0.26, 0.022);
            sheet.add(bar);
          }
        }
      }

      // Animated laser scan bar sweeping across the document
      const laser = new THREE.Mesh(
        new THREE.BoxGeometry(2.05, 0.04, 0.45),
        new THREE.MeshBasicMaterial({
          color: scanning ? 0x65d6cc : 0x23afa5,
          transparent: true,
          opacity: scanning ? 0.85 : 0.45,
        })
      );
      docGroup.add(laser);

      return (elapsed: number, pointer: { x: number; y: number }) => {
        const speed = scanning ? 2.6 : 1.05;
        docGroup.rotation.y = Math.sin(elapsed * 0.5) * 0.35 + pointer.x * 0.35;
        docGroup.rotation.x = pointer.y * 0.16;
        laser.position.y = Math.sin(elapsed * speed) * 0.98;
      };
    },
    [scanning]
  );

  return (
    <ThreeDScene
      label={`3D document scan visualization for ${docLabel}`}
      heightClass="h-44"
      cameraPos={[0, 0.2, 4.1]}
      badge={scanning ? "3D OCR Scanning" : "3D Doc Preview"}
      className="cf-chamber cf-grid-overlay"
      onSetup={handleSetup}
      fallback={
        <div className="cf-chamber flex h-full w-full flex-col items-center justify-center gap-2 text-white">
          <FileText className="h-8 w-8 text-[#65D6CC]" />
          <span className="text-xs font-semibold">{docLabel}</span>
        </div>
      }
    />
  );
}
