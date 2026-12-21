"use client";

import React, { useCallback } from "react";
import { ThreeDScene, type ThreeSceneContext } from "./ThreeDScene";

export function AuthHologramScene() {
  const handleSetup = useCallback(({ THREE, scene }: ThreeSceneContext) => {
    scene.add(new THREE.AmbientLight(0x65d6cc, 0.75));
    const key = new THREE.DirectionalLight(0xffffff, 1.15);
    key.position.set(3, 5, 4);
    scene.add(key);
    const rim = new THREE.PointLight(0x63b7dc, 2.2, 16);
    rim.position.set(-3, 1, 2.5);
    scene.add(rim);

    const group = new THREE.Group();
    scene.add(group);

    // Translucent holographic glass panels resembling floating diagnostic slides
    const panelGeo = new THREE.BoxGeometry(2.7, 1.75, 0.04);
    const panelMat = new THREE.MeshPhysicalMaterial({
      color: 0x23afa5,
      transparent: true,
      opacity: 0.2,
      roughness: 0.15,
      metalness: 0.25,
      wireframe: false,
    });
    const backPanel = new THREE.Mesh(panelGeo, panelMat);
    backPanel.position.set(-0.35, 0.1, -0.45);
    backPanel.rotation.y = 0.28;
    group.add(backPanel);

    const frameEdges = new THREE.EdgesGeometry(panelGeo);
    const lineMat = new THREE.LineBasicMaterial({ color: 0x65d6cc, transparent: true, opacity: 0.5 });
    const frame = new THREE.LineSegments(frameEdges, lineMat);
    backPanel.add(frame);

    // Wireframe neural core sphere
    const coreGeo = new THREE.IcosahedronGeometry(0.9, 2);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x42c9ba,
      emissive: 0x0c444b,
      roughness: 0.25,
      metalness: 0.4,
      wireframe: true,
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.set(0.45, 0.15, 0.2);
    group.add(core);

    const innerSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0x65d6cc, transparent: true, opacity: 0.45 })
    );
    core.add(innerSphere);

    // Orbiting telemetry rings
    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(1.38, 0.015, 10, 72),
      new THREE.MeshBasicMaterial({ color: 0x63b7dc, transparent: true, opacity: 0.55 })
    );
    ring1.rotation.x = Math.PI / 2.6;
    ring1.position.copy(core.position);
    group.add(ring1);

    // Subtle atmospheric particle cloud
    const count = 90;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.sin(i * 12.9898) * 43758.5453 % 1) * 7 - 3.5;
      positions[i * 3 + 1] = (Math.sin(i * 78.233) * 43758.5453 % 1) * 4.5 - 2.25;
      positions[i * 3 + 2] = (Math.sin(i * 37.719) * 43758.5453 % 1) * 4 - 2;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const particles = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({ color: 0x65d6cc, size: 0.045, transparent: true, opacity: 0.65 })
    );
    scene.add(particles);

    return (elapsed: number, pointer: { x: number; y: number }) => {
      core.rotation.y = elapsed * 0.35;
      core.rotation.x = elapsed * 0.12;
      ring1.rotation.z = -elapsed * 0.25;
      backPanel.position.y = 0.1 + Math.sin(elapsed * 0.9) * 0.07;
      group.rotation.y = pointer.x * 0.24;
      group.rotation.x = -pointer.y * 0.12;
      particles.rotation.y = elapsed * 0.03;
    };
  }, []);

  return (
    <ThreeDScene
      label="Interactive 3D NIROPATH clinical telemetry hologram"
      heightClass="h-56 sm:h-64"
      cameraPos={[0, 0.35, 4.7]}
      badge="Live 3D Telemetry"
      onSetup={handleSetup}
      fallback={
        <div className="cf-chamber cf-grid-overlay flex h-full w-full items-center justify-center">
          <div className="h-28 w-28 rounded-full border border-[#65D6CC]/50 bg-[#23AFA5]/20 shadow-[0_0_50px_rgba(101,214,204,0.35)]" />
        </div>
      }
    />
  );
}
