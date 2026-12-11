import React, { useMemo } from "react";
import * as THREE from "three";
import {
  createAtmCardTexture,
  createCarbonFiberTexture,
  createRadialGlowTexture,
  createTitaniumTexture,
} from "./materials";

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 360° Inward Hydrostatic Pressure Arrows surrounding a target center.
 */
export const PressureArrows360: React.FC<{
  frame: number;
  radius: number;
  color?: string;
  intensity?: number;
  concentrateOn?: [number, number, number] | null;
  opacity?: number;
}> = ({
  frame,
  radius,
  color = "#38bdf8",
  intensity = 1.6,
  concentrateOn = null,
  opacity = 0.88,
}) => {
  const dirs = useMemo(() => {
    const list: THREE.Vector3[] = [];
    const rings = [-0.65, 0, 0.65];
    for (const ry of rings) {
      const count = ry === 0 ? 10 : 7;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + (ry !== 0 ? 0.35 : 0);
        const rHoriz = Math.sqrt(1 - ry * ry);
        list.push(new THREE.Vector3(Math.cos(a) * rHoriz, ry, Math.sin(a) * rHoriz).normalize());
      }
    }
    return list;
  }, []);

  if (opacity <= 0.01) return null;

  const pulse = (frame * 0.025) % 1;

  return (
    <group>
      {dirs.map((dir, i) => {
        const phase = (pulse + (i % 4) * 0.25) % 1;
        const rNow = radius + (1 - phase) * 1.1;
        const target = concentrateOn
          ? new THREE.Vector3(...concentrateOn)
          : new THREE.Vector3(0, 0, 0);
        const pos = target.clone().addScaledVector(dir, rNow);

        const quat = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          dir.clone().negate()
        );
        const fade = Math.sin(phase * Math.PI) * opacity;

        return (
          <group key={i} position={[pos.x, pos.y, pos.z]} quaternion={quat}>
            <mesh position={[0, 0.2, 0]}>
              <coneGeometry args={[0.1, 0.28, 12]} />
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={intensity}
                transparent
                opacity={fade}
                toneMapped={false}
              />
            </mesh>
            <mesh position={[0, -0.09, 0]}>
              <cylinderGeometry args={[0.032, 0.032, 0.32, 8]} />
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={intensity}
                transparent
                opacity={fade * 0.85}
                toneMapped={false}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

/**
 * MODEL A (BEFORE): Cylindrical Carbon-Fiber Submersible with Flush Micro-Crack,
 * Soft Radial Stress Glow, X-Ray Cabin (1 ATM), Buckling & Realistic Water-Jet Implosion.
 */
export const CylindricalSubmarine: React.FC<{
  frame: number;
  fps: number;
  cutawayAmount: number;
  crackGlow: number;
  buckleAmount: number;
  implosionProgress: number;
  showPressureArrows?: boolean;
  concentrateArrows?: boolean;
}> = ({
  frame,
  fps,
  cutawayAmount,
  crackGlow,
  buckleAmount,
  implosionProgress,
  showPressureArrows = false,
  concentrateArrows = false,
}) => {
  const carbonTex = useMemo(() => createCarbonFiberTexture(7), []);
  const titaniumTex = useMemo(() => createTitaniumTexture(29), []);
  const crackGlowTex = useMemo(() => createRadialGlowTexture("#fff5d6", "#ff4d24"), []);

  const debris = useMemo(() => {
    const rand = mulberry32(404);
    return Array.from({ length: 32 }, () => ({
      dir: new THREE.Vector3(rand() - 0.5, rand() - 0.45, rand() - 0.5).normalize(),
      speed: 1.5 + rand() * 3.4,
      rotSpeed: [rand() * 8, rand() * 8, rand() * 8] as [number, number, number],
      size: [0.16 + rand() * 0.36, 0.05 + rand() * 0.1, 0.16 + rand() * 0.34] as [
        number,
        number,
        number,
      ],
      isTitanium: rand() > 0.62,
    }));
  }, []);

  // 36 radial water-jet streaks slamming inward during the 20ms implosion (replaces wireframe sphere)
  const waterJets = useMemo(() => {
    const rand = mulberry32(777);
    return Array.from({ length: 36 }, () => {
      const dir = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      return { dir, quat, len: 0.7 + rand() * 0.9, offset: rand() * 0.4 };
    });
  }, []);

  const bubbles = useMemo(() => {
    const rand = mulberry32(909);
    return Array.from({ length: 48 }, () => ({
      x: (rand() - 0.5) * 2.4,
      y: (rand() - 0.5) * 1.4,
      z: (rand() - 0.5) * 2.4,
      riseSpeed: 1.4 + rand() * 2.8,
      r: 0.04 + rand() * 0.12,
    }));
  }, []);

  const tSec = frame / fps;
  const hoverY = implosionProgress > 0.02 ? 0 : Math.sin(tSec * 1.1) * 0.08;
  const propSpin = tSec * 14;

  const collapseFactor = Math.min(1, implosionProgress / 0.18);
  const isShattered = implosionProgress > 0.18;

  const heatFlash =
    implosionProgress > 0.09 && implosionProgress < 0.38
      ? Math.sin(((implosionProgress - 0.09) / 0.29) * Math.PI)
      : 0;

  const hullPinchY = 1 - buckleAmount * 0.18 - collapseFactor * 0.74;
  const hullPinchZ = 1 - buckleAmount * 0.16 - collapseFactor * 0.74;
  const hullPinchX = 1 - collapseFactor * 0.45;

  const jitterX =
    buckleAmount > 0.1 && !isShattered ? Math.sin(frame * 2.3) * 0.03 * buckleAmount : 0;
  const jitterY =
    buckleAmount > 0.1 && !isShattered ? Math.cos(frame * 2.9) * 0.03 * buckleAmount : 0;

  return (
    <group position={[jitterX, 1.3 + hoverY + jitterY, 0]}>
      {!isShattered && (
        <group scale={[hullPinchX, hullPinchY, hullPinchZ]}>
          {/* Main Cylindrical Carbon-Fiber Pressure Hull */}
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow={cutawayAmount < 0.4} receiveShadow>
            <cylinderGeometry args={[0.92, 0.92, 3.2, 48, 12]} />
            <meshPhysicalMaterial
              map={cutawayAmount < 0.35 ? carbonTex : undefined}
              color={cutawayAmount > 0.3 ? "#7dd3fc" : "#4b5b70"}
              roughness={cutawayAmount > 0.3 ? 0.14 : 0.38}
              metalness={cutawayAmount > 0.3 ? 0.1 : 0.28}
              clearcoat={0.65}
              clearcoatRoughness={0.22}
              transparent={cutawayAmount > 0.02}
              opacity={1 - cutawayAmount * 0.84}
              depthWrite={cutawayAmount < 0.2}
            />
          </mesh>

          {/* Front & Rear Brushed Titanium End-Ring Flanges */}
          {[-1.62, 1.62].map((x) => (
            <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.97, 0.97, 0.24, 40]} />
              <meshStandardMaterial
                map={titaniumTex}
                color="#dbe6f2"
                roughness={0.3}
                metalness={0.55}
                transparent={cutawayAmount > 0.4}
                opacity={1 - cutawayAmount * 0.55}
              />
            </mesh>
          ))}

          {/* Front Conical Viewport Cap + Acrylic Glass Dome */}
          <mesh position={[1.85, 0, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow>
            <sphereGeometry args={[0.92, 36, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial
              map={titaniumTex}
              color="#e2ebf5"
              roughness={0.28}
              metalness={0.52}
              transparent={cutawayAmount > 0.4}
              opacity={1 - cutawayAmount * 0.65}
            />
          </mesh>
          <mesh position={[2.68, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <sphereGeometry args={[0.38, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshPhysicalMaterial
              color="#e0f2fe"
              roughness={0.05}
              metalness={0.05}
              transparent
              opacity={0.45}
              ior={1.49}
            />
          </mesh>

          {/* Rear Tail Cone + Vertical Stabilizer */}
          <mesh position={[-2.25, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <coneGeometry args={[0.92, 1.3, 32]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.35} metalness={0.3} />
          </mesh>
          <mesh position={[-2.4, 0.72, 0]} castShadow>
            <boxGeometry args={[0.85, 0.85, 0.1]} />
            <meshStandardMaterial color="#f59e0b" roughness={0.3} metalness={0.25} />
          </mesh>

          {/* Dual Side Thruster Shrouds + Spinning Blades */}
          {[-1.15, 1.15].map((z) => (
            <group key={z} position={[-1.4, -0.1, z]}>
              <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.24, 0.24, 0.46, 20, 1, true]} />
                <meshStandardMaterial
                  color="#475569"
                  roughness={0.4}
                  metalness={0.55}
                  side={THREE.DoubleSide}
                />
              </mesh>
              <group rotation={[propSpin, 0, 0]}>
                <mesh>
                  <boxGeometry args={[0.04, 0.36, 0.08]} />
                  <meshStandardMaterial color="#f59e0b" roughness={0.3} metalness={0.45} />
                </mesh>
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                  <boxGeometry args={[0.04, 0.36, 0.08]} />
                  <meshStandardMaterial color="#f59e0b" roughness={0.3} metalness={0.45} />
                </mesh>
              </group>
            </group>
          ))}

          {/* Lower Twin Landing Skids & Connected Struts */}
          {[-0.68, 0.68].map((z) => (
            <group key={z}>
              <mesh position={[0.1, -1.16, z]} rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.075, 0.075, 3.6, 16]} />
                <meshStandardMaterial color="#64748b" roughness={0.42} metalness={0.58} />
              </mesh>
              {[-0.95, 0.95].map((x) => (
                <mesh
                  key={x}
                  position={[x, -0.92, z * 0.85]}
                  rotation={[z > 0 ? -0.32 : 0.32, 0, 0]}
                >
                  <cylinderGeometry args={[0.05, 0.05, 0.62, 12]} />
                  <meshStandardMaterial color="#94a3b8" roughness={0.38} metalness={0.55} />
                </mesh>
              ))}
            </group>
          ))}

          {/* Dual Front LED Spotlights + Volumetric Beams */}
          {[-0.45, 0.45].map((z) => (
            <group key={z} position={[2.25, 0.56, z]}>
              <mesh>
                <sphereGeometry args={[0.09, 12, 12]} />
                <meshStandardMaterial
                  color="#ffffff"
                  emissive="#e0f7ff"
                  emissiveIntensity={3}
                  toneMapped={false}
                />
              </mesh>
              <mesh position={[3.6, -0.35, 0]} rotation={[0, 0, Math.PI / 2 - 0.1]}>
                <coneGeometry args={[1.4, 7.2, 20, 1, true]} />
                <meshBasicMaterial
                  color="#bae6fd"
                  transparent
                  opacity={0.09}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                  blending={THREE.AdditiveBlending}
                />
              </mesh>
            </group>
          ))}

          {/* INTERNAL CABIN (1 ATM Warm Glow — revealed during X-Ray Cutaway!) */}
          <group visible={cutawayAmount > 0.05}>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.76, 0.76, 2.85, 32]} />
              <meshBasicMaterial
                color="#fbbf24"
                transparent
                opacity={0.14 * cutawayAmount}
                depthWrite={false}
              />
            </mesh>
            <mesh position={[0, -0.42, 0]}>
              <boxGeometry args={[2.75, 0.08, 1.1]} />
              <meshStandardMaterial color="#475569" roughness={0.65} metalness={0.35} />
            </mesh>
            <mesh position={[1.1, -0.1, 0]}>
              <boxGeometry args={[0.35, 0.56, 0.92]} />
              <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.5} />
            </mesh>
            <mesh position={[0.91, 0.05, 0]}>
              <planeGeometry args={[0.68, 0.28]} />
              <meshStandardMaterial
                color="#38bdf8"
                emissive="#0ea5e9"
                emissiveIntensity={1.6}
                toneMapped={false}
              />
            </mesh>
            <pointLight
              position={[0, 0.15, 0]}
              color="#fbbf24"
              intensity={2.4 * cutawayAmount}
              distance={4}
            />
          </group>

          {/* MICRO-CRACK: Razor-thin jagged fracture + soft radial heat glow (ZERO flat donut!) */}
          {crackGlow > 0.01 && (
            <group position={[0.25, 0.47, 0.805]} rotation={[-0.53, 0, 0]}>
              {/* Soft radial crimson/amber stress halo using procedural gradient CanvasTexture */}
              <mesh position={[0, 0, 0.008]}>
                <planeGeometry args={[1.05 + buckleAmount * 0.55, 1.05 + buckleAmount * 0.55]} />
                <meshBasicMaterial
                  map={crackGlowTex}
                  transparent
                  opacity={Math.min(0.95, 0.78 * crackGlow)}
                  depthWrite={false}
                  blending={THREE.AdditiveBlending}
                />
              </mesh>
              {/* Razor-thin jagged branching micro-fracture lines */}
              {[
                { pos: [-0.26, 0.04, 0.014], rot: 0.22, len: 0.24, w: 0.011 },
                { pos: [-0.07, 0.0, 0.016], rot: -0.32, len: 0.22, w: 0.015 },
                { pos: [0.11, 0.01, 0.016], rot: 0.28, len: 0.22, w: 0.014 },
                { pos: [0.28, 0.05, 0.014], rot: -0.18, len: 0.19, w: 0.01 },
                { pos: [0.02, -0.07, 0.014], rot: -0.78, len: 0.16, w: 0.009 },
                { pos: [-0.05, 0.08, 0.014], rot: 0.85, len: 0.14, w: 0.009 },
              ].map((seg, i) => (
                <mesh
                  key={i}
                  position={seg.pos as [number, number, number]}
                  rotation={[0, 0, seg.rot]}
                >
                  <planeGeometry args={[seg.len, seg.w + buckleAmount * 0.01]} />
                  <meshBasicMaterial
                    color={i === 1 || i === 2 ? "#fff5d6" : "#ff5526"}
                    transparent
                    opacity={Math.min(1, crackGlow)}
                  />
                </mesh>
              ))}
              <pointLight
                position={[0, 0, 0.32]}
                color="#ff4518"
                intensity={3.2 * crackGlow}
                distance={3.6}
              />
            </group>
          )}
        </group>
      )}

      {/* 360° Hydrostatic Pressure Arrows */}
      {showPressureArrows && !isShattered && (
        <PressureArrows360
          frame={frame}
          radius={concentrateArrows ? 1.15 : 1.75}
          color={concentrateArrows ? "#ff4d2e" : "#38bdf8"}
          intensity={concentrateArrows ? 2.2 : 1.7}
          concentrateOn={concentrateArrows ? [0.25, 0.47, 0.8] : null}
          opacity={1 - collapseFactor}
        />
      )}

      {/* REALISTIC HIGH-SPEED WATER-JET IMPLOSION STREAKS (replaces CG wireframe sphere) */}
      {implosionProgress > 0.01 && implosionProgress < 0.42 && (
        <group>
          {waterJets.map((j, i) => {
            const p = Math.min(1, implosionProgress / 0.24);
            const dist = Math.max(0.15, (1 - p) * 3.8 + j.offset * (1 - p));
            const alpha = Math.sin(Math.min(1, implosionProgress / 0.42) * Math.PI) * 0.72;
            return (
              <mesh
                key={i}
                position={[j.dir.x * dist, j.dir.y * dist, j.dir.z * dist]}
                quaternion={j.quat}
              >
                <cylinderGeometry args={[0.015, 0.055, j.len, 6]} />
                <meshBasicMaterial
                  color="#bae6fd"
                  transparent
                  opacity={alpha}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                />
              </mesh>
            );
          })}
          {/* Soft expanding underwater pressure refraction rings */}
          {[0, Math.PI / 3, -Math.PI / 3].map((rx, idx) => (
            <mesh
              key={idx}
              rotation={[rx, idx * 0.8, 0]}
              scale={0.6 + implosionProgress * 7.5}
            >
              <torusGeometry args={[1, 0.018, 10, 48]} />
              <meshBasicMaterial
                color="#7dd3fc"
                transparent
                opacity={Math.max(0, 0.42 * (1 - implosionProgress / 0.42))}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* ADIABATIC COMPRESSION HEAT FLASH (Soft Radial Core Burst) */}
      {heatFlash > 0.01 && (
        <group>
          <mesh scale={0.5 + heatFlash * 1.5}>
            <sphereGeometry args={[1, 24, 24]} />
            <meshBasicMaterial
              color="#fff6d6"
              transparent
              opacity={heatFlash * 0.88}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
          <mesh scale={0.9 + heatFlash * 2.4}>
            <sphereGeometry args={[1, 20, 20]} />
            <meshBasicMaterial
              color="#ff6b1a"
              transparent
              opacity={heatFlash * 0.45}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
          <pointLight color="#ffaa44" intensity={12 * heatFlash} distance={14} />
        </group>
      )}

      {/* SHATTERED HULL DEBRIS & RISING IMPLOSION BUBBLES */}
      {isShattered && (
        <group>
          {debris.map((d, i) => {
            const dt = implosionProgress - 0.18;
            const travel = Math.pow(dt, 0.65) * d.speed * 2.2;
            const sink = -dt * dt * 1.6;
            return (
              <mesh
                key={i}
                position={[d.dir.x * travel, d.dir.y * travel + sink, d.dir.z * travel]}
                rotation={[d.rotSpeed[0] * dt, d.rotSpeed[1] * dt, d.rotSpeed[2] * dt]}
                castShadow
              >
                <boxGeometry args={d.size} />
                <meshStandardMaterial
                  color={d.isTitanium ? "#dbe6f2" : "#374354"}
                  roughness={d.isTitanium ? 0.3 : 0.55}
                  metalness={d.isTitanium ? 0.58 : 0.25}
                />
              </mesh>
            );
          })}
          {bubbles.map((b, i) => {
            const dt = implosionProgress - 0.18;
            return (
              <mesh
                key={i}
                position={[
                  b.x + Math.sin(dt * 8 + i) * 0.18,
                  b.y + dt * b.riseSpeed * 3.4,
                  b.z + Math.cos(dt * 7 + i) * 0.18,
                ]}
              >
                <sphereGeometry args={[b.r, 10, 10]} />
                <meshPhysicalMaterial
                  color="#e0f2fe"
                  roughness={0.05}
                  transparent
                  opacity={Math.max(0, 0.65 * (1 - dt * 0.9))}
                />
              </mesh>
            );
          })}
        </group>
      )}
    </group>
  );
};

/**
 * MODEL B (SCALE DIORAMA — SCENE 2):
 * 12 Detailed Procedural SUVs stacked vertically on top of 1 glowing ATM card
 */
export const ScaleSuvTowerDiorama: React.FC<{ frame: number; localProgress: number }> = ({
  frame,
  localProgress,
}) => {
  const cardTex = useMemo(() => createAtmCardTexture(), []);
  const suvColors = [
    "#38bdf8",
    "#e2e8f0",
    "#f59e0b",
    "#94a3b8",
    "#ef4444",
    "#0ea5e9",
    "#cbd5e1",
    "#f97316",
    "#64748b",
    "#22d3ee",
    "#e2e8f0",
    "#3b82f6",
  ];

  return (
    <group position={[0, -2.6, 0]}>
      <mesh position={[0, -0.35, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[2.2, 2.7, 0.7, 36]} />
        <meshStandardMaterial color="#123047" roughness={0.82} metalness={0.18} />
      </mesh>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.65, 1.88, 48]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.8} side={THREE.DoubleSide} />
      </mesh>

      {/* Glowing ATM Card */}
      <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.1, 0.06, 1.32]} />
        <meshStandardMaterial map={cardTex} roughness={0.28} metalness={0.35} />
      </mesh>

      {/* Tower of 12 Stacked Detailed SUVs */}
      {suvColors.map((hex, i) => {
        const appearAt = (i / 12) * 0.48;
        const dropT = Math.min(1, Math.max(0, (localProgress - appearAt) / 0.14));
        const eased = 1 - Math.pow(1 - dropT, 3);
        const targetY = 0.4 + i * 0.66;
        const yPos = targetY + (1 - eased) * 4.0;
        if (dropT <= 0.001) return null;

        const sway = Math.sin(frame * 0.04 + i * 0.35) * 0.014 * (i / 12);

        return (
          <group
            key={i}
            position={[sway, yPos, 0]}
            rotation={[0, (i % 2 === 0 ? 1 : -1) * 0.06, 0]}
          >
            {/* Main SUV Chassis */}
            <mesh castShadow receiveShadow>
              <boxGeometry args={[1.64, 0.3, 0.78]} />
              <meshPhysicalMaterial
                color={hex}
                roughness={0.25}
                metalness={0.25}
                clearcoat={0.85}
              />
            </mesh>
            {/* Upper Cabin with Glass Tint */}
            <mesh position={[-0.12, 0.24, 0]} castShadow>
              <boxGeometry args={[1.04, 0.22, 0.68]} />
              <meshPhysicalMaterial
                color="#334155"
                roughness={0.14}
                metalness={0.35}
                clearcoat={0.95}
              />
            </mesh>
            {/* Roof Cap Matching Body Paint */}
            <mesh position={[-0.12, 0.36, 0]}>
              <boxGeometry args={[0.98, 0.04, 0.64]} />
              <meshStandardMaterial color={hex} roughness={0.28} metalness={0.25} />
            </mesh>
            {/* 4 Wheels with Silver Alloy Rims */}
            {[
              [-0.5, -0.15, 0.38],
              [0.5, -0.15, 0.38],
              [-0.5, -0.15, -0.38],
              [0.5, -0.15, -0.38],
            ].map((wp, wi) => (
              <group key={wi} position={wp as [number, number, number]}>
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.13, 0.13, 0.1, 14]} />
                  <meshStandardMaterial color="#1f2937" roughness={0.85} />
                </mesh>
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.07, 0.07, 0.11, 12]} />
                  <meshStandardMaterial color="#cbd5e1" roughness={0.3} metalness={0.6} />
                </mesh>
              </group>
            ))}
            {/* Headlights */}
            {[-0.24, 0.24].map((hz, hi) => (
              <mesh key={hi} position={[0.83, 0.02, hz]}>
                <boxGeometry args={[0.03, 0.08, 0.14]} />
                <meshStandardMaterial
                  color="#ffffff"
                  emissive="#bae6fd"
                  emissiveIntensity={1.6}
                  toneMapped={false}
                />
              </mesh>
            ))}
          </group>
        );
      })}

      {/* Downward Hydrostatic Force Streams */}
      {Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2;
        const r = 1.65 + (i % 3) * 0.45;
        const y = 9.5 - ((frame * 0.08 + i * 0.7) % 9.5);
        return (
          <mesh key={i} position={[Math.cos(a) * r, y, Math.sin(a) * r]}>
            <cylinderGeometry args={[0.022, 0.022, 0.7, 6]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.5} />
          </mesh>
        );
      })}
    </group>
  );
};

/**
 * MODEL C (AFTER / SAFE ENGINEERING — SCENES 5 & +1):
 * Gleaming Satin-Brushed TITANIUM SPHERE Submersible with sculpted hydrodynamic
 * fairing, connected landing skids, and smooth luminous cyan pressure field.
 */
export const TitaniumSphereSub: React.FC<{
  frame: number;
  fps: number;
  fairingXray: number;
  showEvenPressure?: boolean;
  driftForward?: number;
}> = ({ frame, fps, fairingXray, showEvenPressure = true, driftForward = 0 }) => {
  const titaniumTex = useMemo(() => createTitaniumTexture(55), []);
  const tSec = frame / fps;
  const hoverY = Math.sin(tSec * 1.1) * 0.07;
  const propSpin = tSec * 12;

  return (
    <group position={[driftForward * 4.2, 1.35 + hoverY, -driftForward * 1.1]}>
      {/* PERFECT SATIN-BRUSHED TITANIUM PRESSURE SPHERE (Balanced metalness=0.52 so it gleams bright silver!) */}
      <mesh castShadow receiveShadow>
        <sphereGeometry args={[1.18, 48, 48]} />
        <meshPhysicalMaterial
          map={titaniumTex}
          color="#dce8f4"
          roughness={0.28}
          metalness={0.52}
          clearcoat={0.45}
          clearcoatRoughness={0.2}
        />
      </mesh>

      {/* Precision Bolted Titanium Equator Seam + Top Hatch Ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.19, 0.048, 16, 48]} />
        <meshStandardMaterial color="#e2ecf7" roughness={0.28} metalness={0.55} />
      </mesh>
      <mesh position={[0, 1.16, 0]}>
        <cylinderGeometry args={[0.38, 0.44, 0.22, 32]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.3} metalness={0.55} />
      </mesh>

      {/* Thick Conical Acrylic Viewport on Sphere Front */}
      <mesh position={[1.1, 0.05, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <cylinderGeometry args={[0.34, 0.48, 0.24, 32]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.32} metalness={0.58} />
      </mesh>
      <mesh position={[1.22, 0.05, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <sphereGeometry args={[0.33, 24, 18, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshPhysicalMaterial
          color="#e0f2fe"
          roughness={0.04}
          metalness={0.05}
          transparent
          opacity={0.58}
        />
      </mesh>
      <pointLight position={[1.28, 0.05, 0]} color="#fbbf24" intensity={1.5} distance={2.5} />

      {/* Smooth Luminous Even Stress Distribution Shell (NO clunky wireframe!) */}
      {showEvenPressure && (
        <group>
          <mesh scale={1.06}>
            <sphereGeometry args={[1.18, 36, 36]} />
            <meshBasicMaterial
              color="#22d3ee"
              transparent
              opacity={0.12 + Math.sin(tSec * 3.2) * 0.04}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          {[0, Math.PI / 3, -Math.PI / 3].map((rot, idx) => (
            <mesh key={idx} rotation={[rot, tSec * 0.35 + idx, 0]}>
              <torusGeometry args={[1.34, 0.015, 10, 64]} />
              <meshBasicMaterial
                color="#38bdf8"
                transparent
                opacity={0.55}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* Sleek Sculpted Hydrodynamic Outer Fairing (Capsule hull + tail fin — ZERO boxy clipping!) */}
      <group>
        {/* Streamlined Rear Syntactic Foam Nacelle behind the Titanium Sphere */}
        <mesh position={[-1.45, 0.15, 0]} rotation={[0, 0, Math.PI / 2]} castShadow={fairingXray < 0.4}>
          <capsuleGeometry args={[0.78, 1.35, 16, 28]} />
          <meshPhysicalMaterial
            color="#f59e0b"
            roughness={0.28}
            metalness={0.22}
            clearcoat={0.78}
            transparent={fairingXray > 0.02}
            opacity={1 - fairingXray * 0.88}
            depthWrite={fairingXray < 0.2}
          />
        </mesh>
        {/* Sleek Top Dorsal Conning Fin */}
        <mesh position={[-0.75, 1.05, 0]} castShadow={fairingXray < 0.4}>
          <capsuleGeometry args={[0.26, 0.72, 12, 20]} />
          <meshPhysicalMaterial
            color="#fbbf24"
            roughness={0.28}
            metalness={0.2}
            clearcoat={0.7}
            transparent={fairingXray > 0.02}
            opacity={1 - fairingXray * 0.88}
            depthWrite={fairingXray < 0.2}
          />
        </mesh>
        {/* Swept Tail Stabilizer */}
        <mesh position={[-2.55, 0.58, 0]} rotation={[0, 0, -0.22]}>
          <boxGeometry args={[0.72, 0.95, 0.09]} />
          <meshStandardMaterial
            color="#e2e8f0"
            roughness={0.32}
            metalness={0.35}
            transparent={fairingXray > 0.02}
            opacity={1 - fairingXray * 0.85}
          />
        </mesh>

        {/* Twin Side Thrusters Connected by Arms */}
        {[-1.32, 1.32].map((z) => (
          <group key={z}>
            <mesh position={[-1.1, 0.15, z * 0.65]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.07, 0.07, 0.9, 12]} />
              <meshStandardMaterial color="#64748b" roughness={0.4} metalness={0.55} />
            </mesh>
            <group position={[-1.1, 0.15, z]}>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.24, 0.24, 0.46, 20, 1, true]} />
                <meshStandardMaterial
                  color="#475569"
                  roughness={0.38}
                  metalness={0.58}
                  side={THREE.DoubleSide}
                />
              </mesh>
              <group rotation={[propSpin, 0, 0]}>
                <mesh>
                  <boxGeometry args={[0.04, 0.36, 0.08]} />
                  <meshStandardMaterial color="#38bdf8" roughness={0.3} metalness={0.55} />
                </mesh>
              </group>
            </group>
          </group>
        ))}

        {/* Dual Lower Skids Connected Cleanly with Diagonal Struts */}
        {[-0.82, 0.82].map((z) => (
          <group key={z}>
            <mesh position={[-0.45, -1.36, z]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.08, 0.08, 3.1, 16]} />
              <meshStandardMaterial color="#64748b" roughness={0.4} metalness={0.58} />
            </mesh>
            {[-1.2, 0.3].map((x) => (
              <mesh
                key={x}
                position={[x, -1.06, z * 0.82]}
                rotation={[z > 0 ? -0.35 : 0.35, 0, 0]}
              >
                <cylinderGeometry args={[0.055, 0.055, 0.72, 12]} />
                <meshStandardMaterial color="#94a3b8" roughness={0.38} metalness={0.55} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Forward Light Bar + Abyssal Spotlights + Volumetric Cones */}
        <mesh position={[0.45, 1.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 1.35, 12]} />
          <meshStandardMaterial color="#64748b" roughness={0.38} metalness={0.58} />
        </mesh>
        {[-0.55, 0.55].map((z) => (
          <group key={z} position={[0.52, 1.05, z]}>
            <mesh>
              <sphereGeometry args={[0.09, 12, 12]} />
              <meshStandardMaterial
                color="#ffffff"
                emissive="#e0f7ff"
                emissiveIntensity={3.2}
                toneMapped={false}
              />
            </mesh>
            <mesh position={[4.2, -0.55, 0]} rotation={[0, 0, Math.PI / 2 - 0.13]}>
              <coneGeometry args={[1.6, 8.5, 20, 1, true]} />
              <meshBasicMaterial
                color="#7dd3fc"
                transparent
                opacity={0.11}
                side={THREE.DoubleSide}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* Even 360° Cyan Hydrostatic Pressure Arrows */}
      {showEvenPressure && (
        <PressureArrows360
          frame={frame}
          radius={1.58}
          color="#22d3ee"
          intensity={1.8}
          opacity={0.9}
        />
      )}
    </group>
  );
};
