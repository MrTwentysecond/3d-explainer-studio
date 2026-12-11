import React, { useMemo } from "react";
import * as THREE from "three";
import { Easing, interpolate } from "remotion";
import { LightingRig } from "../../shared/LightingRig";
import { LightingPresetName } from "../../shared/lightingPresets";
import { createBrushedMetalTexture, createConcreteTexture } from "../../shared/proceduralTextures";
import { CameraKeyframe, CameraRig } from "../../shared/CameraRig";

export const DEMO_DURATION_FRAMES = 360; // 6s @ 60 FPS starter demo
export const DEMO_FPS = 60;

export const DEMO_KEYFRAMES: CameraKeyframe[] = [
  { frame: 0, position: [5.5, 3.2, 6.5], target: [0, 1.4, 0] },
  { frame: 120, position: [3.2, 2.3, 4.2], target: [0, 1.5, 0] },
  { frame: 240, position: [-3.8, 2.5, 4.4], target: [0, 1.5, 0] },
  { frame: 360, position: [6.0, 3.6, 6.2], target: [0, 1.4, 0] },
];

interface DemoWorldProps {
  frame: number;
  lightingPreset?: LightingPresetName;
  useCameraRig?: boolean;
  isVertical?: boolean;
  forceCutaway?: boolean;
}

export const DemoHydraulicValveWorld: React.FC<DemoWorldProps> = ({
  frame,
  lightingPreset = "studio-crisp",
  useCameraRig = true,
  isVertical = false,
  forceCutaway = false,
}) => {
  const metalTex = useMemo(() => createBrushedMetalTexture(42, "#9ca8b8"), []);
  const concreteTex = useMemo(() => createConcreteTexture(101, "#333a45"), []);

  // Smooth X-ray cutaway between frames 90..270
  const cutaway = forceCutaway
    ? 1
    : interpolate(frame, [75, 115, 260, 300], [0, 1, 1, 0], {
        easing: Easing.inOut(Easing.cubic),
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });

  // Deterministic piston cycle driven strictly by frame
  const pistonY = 1.5 + Math.sin((frame / DEMO_FPS) * Math.PI * 2) * 0.42;

  // Deterministic pressurized flow particles
  const particleCount = 18;
  const particles = Array.from({ length: particleCount }, (_, i) => {
    const t = ((frame * 0.014 + i / particleCount) % 1);
    const x = -2.2 + t * 4.4;
    const y = 1.5 + Math.sin(t * Math.PI) * (pistonY - 1.5) * 0.45;
    return { x, y, z: ((i % 3) - 1) * 0.14 };
  });

  return (
    <>
      <LightingRig preset={lightingPreset} />
      {useCameraRig && (
        <CameraRig
          frame={frame}
          keyframes={DEMO_KEYFRAMES}
          groundY={0}
          heroCenter={[0, 1.5, 0]}
          heroMinRadius={2.4}
          isVertical={isVertical}
        />
      )}

      {/* 360° Grounded Industrial Floor + Distant Enclosure */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, 0, 0]}>
        <circleGeometry args={[65, 64]} />
        <meshStandardMaterial map={concreteTex} roughness={0.88} metalness={0.05} />
      </mesh>
      <mesh position={[0, 12, 0]}>
        <cylinderGeometry args={[52, 52, 26, 32, 1, true]} />
        <meshStandardMaterial color="#1a212e" side={THREE.BackSide} roughness={0.95} />
      </mesh>

      {/* Hero Hydraulic Pressure Valve Assembly */}
      <group position={[0, 0, 0]}>
        {/* Pedestal Base */}
        <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.4, 0.5, 2.2]} />
          <meshStandardMaterial map={concreteTex} color="#3b4452" roughness={0.82} />
        </mesh>

        {/* Left & Right Inlet/Outlet Flanges */}
        {[-1.7, 1.7].map((x) => (
          <group key={x} position={[x, 1.5, 0]} rotation={[0, 0, Math.PI / 2]}>
            <mesh castShadow receiveShadow>
              <cylinderGeometry args={[0.48, 0.48, 1.1, 32]} />
              <meshStandardMaterial map={metalTex} roughness={0.32} metalness={0.88} />
            </mesh>
            <mesh position={[0, x > 0 ? -0.45 : 0.45, 0]} castShadow>
              <cylinderGeometry args={[0.72, 0.72, 0.16, 24]} />
              <meshStandardMaterial color="#475569" roughness={0.4} metalness={0.82} />
            </mesh>
          </group>
        ))}

        {/* Outer Valve Chamber (transitions smoothly into X-Ray Glass Shell) */}
        <mesh position={[0, 1.5, 0]} castShadow={cutaway < 0.5} receiveShadow>
          <cylinderGeometry args={[0.92, 0.92, 2.1, 40]} />
          <meshPhysicalMaterial
            map={cutaway < 0.2 ? metalTex : undefined}
            color={cutaway > 0.2 ? "#bae6fd" : "#c7d2e0"}
            roughness={0.22}
            metalness={1 - cutaway * 0.85}
            transparent={cutaway > 0.02}
            opacity={1 - cutaway * 0.82}
            depthWrite={cutaway < 0.2}
          />
        </mesh>

        {/* Internal Moving Brass Piston & Seal Rings */}
        <group position={[0, pistonY, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.62, 0.62, 0.46, 32]} />
            <meshStandardMaterial color="#eab308" roughness={0.25} metalness={0.92} />
          </mesh>
          <mesh position={[0, 0.65, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.16, 1.1, 20]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.2} metalness={0.95} />
          </mesh>
        </group>

        {/* Internal Pressurized Flow Particles */}
        {particles.map((p, idx) => (
          <mesh key={idx} position={[p.x, p.y, p.z]}>
            <sphereGeometry args={[0.09, 12, 12]} />
            <meshStandardMaterial
              color="#38bdf8"
              emissive="#0ea5e9"
              emissiveIntensity={2.0}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>
    </>
  );
};
