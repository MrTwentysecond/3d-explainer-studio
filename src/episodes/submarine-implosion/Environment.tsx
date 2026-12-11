import React, { useMemo } from "react";
import * as THREE from "three";
import { createSeabedTexture } from "./materials";

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface DeepOceanEnvironmentProps {
  frame: number;
  fps: number;
  flashIntensity?: number;
}

/**
 * 360° Enclosed Abyssal Deep-Ocean Environment:
 * - Sculpted basalt seabed with zero void gaps
 * - Distant 360° canyon trench cliffs
 * - Overhead volumetric-style pelagic light shafts
 * - Deterministic drifting marine snow particles
 */
export const DeepOceanEnvironment: React.FC<DeepOceanEnvironmentProps> = ({
  frame,
  fps,
  flashIntensity = 0,
}) => {
  const seabedTex = useMemo(() => createSeabedTexture(91), []);

  // Deterministic sculpted seabed terrain
  const terrainGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(140, 140, 64, 64);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const dist = Math.hypot(x, z);
      // Keep central staging zone gently flat, rise into trench ridges farther out
      const ridge =
        Math.sin(x * 0.14) * Math.cos(z * 0.14) * 1.4 +
        Math.sin(x * 0.37 + z * 0.29) * 0.45 +
        Math.max(0, (dist - 18) * 0.22);
      const blend = Math.min(1, Math.max(0, (dist - 6) / 14));
      pos.setY(i, ridge * blend - 3.2);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Deterministic basalt boulders encircling all 4 quadrants
  const boulders = useMemo(() => {
    const rand = mulberry32(314);
    return Array.from({ length: 28 }, (_, i) => {
      const angle = (i / 28) * Math.PI * 2 + rand() * 0.25;
      const radius = 9 + rand() * 24;
      const sx = 1.2 + rand() * 2.8;
      const sy = 0.8 + rand() * 2.6;
      const sz = 1.2 + rand() * 2.6;
      return {
        pos: [Math.cos(angle) * radius, -3.1 + sy * 0.3, Math.sin(angle) * radius] as [
          number,
          number,
          number,
        ],
        scale: [sx, sy, sz] as [number, number, number],
        rot: [rand() * 0.6, rand() * Math.PI, rand() * 0.6] as [number, number, number],
      };
    });
  }, []);

  // Deterministic drifting marine snow particles (360° around camera)
  const marineSnow = useMemo(() => {
    const rand = mulberry32(808);
    return Array.from({ length: 110 }, () => ({
      x: (rand() - 0.5) * 26,
      y: (rand() - 0.5) * 18 + 2,
      z: (rand() - 0.5) * 26,
      speed: 0.18 + rand() * 0.35,
      size: 0.025 + rand() * 0.04,
      phase: rand() * Math.PI * 2,
    }));
  }, []);

  const tSec = frame / fps;

  return (
    <>
      <color attach="background" args={["#031726"]} />
      <fog attach="fog" args={["#041d30", 12, 58]} />

      {/* Deep-ocean multi-light rig with balanced metallic fill */}
      <hemisphereLight args={["#72d6f0", "#0c2538", 1.35]} />
      <directionalLight
        castShadow
        position={[6, 26, 8]}
        intensity={2.5 + flashIntensity * 1.4}
        color="#a6f0ff"
        shadow-mapSize={[512, 512]}
        shadow-camera-near={1}
        shadow-camera-far={70}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-bias={-0.0006}
      />
      {/* Front-side cyan-silver key fill for carbon weave & brushed titanium */}
      <directionalLight position={[10, 6, 14]} intensity={1.35} color="#b8e8ff" />
      <directionalLight position={[-12, 8, -10]} intensity={1.55} color="#38bdf8" />
      <directionalLight position={[0, -6, 10]} intensity={0.65} color="#155e75" />

      {/* 360° Abyssal Water Dome (prevents any empty background edges) */}
      <mesh position={[0, 8, 0]}>
        <sphereGeometry args={[72, 20, 14]} />
        <meshBasicMaterial color="#031524" side={THREE.BackSide} />
      </mesh>

      {/* Sculpted Seabed Terrain */}
      <mesh geometry={terrainGeo} receiveShadow>
        <meshStandardMaterial
          map={seabedTex}
          color="#16364a"
          roughness={0.92}
          metalness={0.04}
        />
      </mesh>

      {/* Encircling Basalt Boulders & Trench Silhouette */}
      {boulders.map((b, i) => (
        <mesh key={i} position={b.pos} rotation={b.rot} scale={b.scale} receiveShadow>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#0b2233" roughness={0.94} metalness={0.05} />
        </mesh>
      ))}

      {/* Faint Descending Pelagic Light Shafts */}
      {[-5, 0, 5.5].map((x, idx) => (
        <mesh
          key={idx}
          position={[x, 12, -8 + idx * 3]}
          rotation={[0.08, 0, -0.14]}
        >
          <coneGeometry args={[4.5 + idx * 0.6, 28, 16, 1, true]} />
          <meshBasicMaterial
            color="#38bdf8"
            transparent
            opacity={0.045}
            side={THREE.DoubleSide}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}

      {/* Single-Draw-Call Drifting Marine Snow Particles */}
      <points>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={marineSnow.length}
            array={
              new Float32Array(
                marineSnow.flatMap((p) => [
                  p.x + Math.sin(tSec * 0.6 + p.phase) * 0.25,
                  ((p.y - tSec * p.speed + 12) % 22) - 4,
                  p.z,
                ])
              )
            }
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial color="#9ae6ff" size={0.14} transparent opacity={0.5} sizeAttenuation />
      </points>
    </>
  );
};
