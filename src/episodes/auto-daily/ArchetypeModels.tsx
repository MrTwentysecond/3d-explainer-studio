import React, { useMemo } from "react";
import * as THREE from "three";
import { createBrushedMetalTexture, createConcreteTexture } from "../../shared/proceduralTextures";
import { ArchetypeId } from "./types";

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface ArchetypeSceneProps {
  archetype: ArchetypeId;
  frame60: number;
  sceneIndex: number; // 0..5 (Hook, Scale, Cutaway, Conflict, Resolution, Closing)
  cutaway: number; // 0..1
  actionIntensity: number; // 0..1
  accentColor: string;
}

/**
 * 360° Grounded Studio / World Backdrop shared across auto-daily archetypes
 */
export const AutoWorldFloor: React.FC<{ accentColor: string; frame60: number }> = ({
  accentColor,
  frame60,
}) => {
  const concreteTex = useMemo(() => createConcreteTexture(202, "#243040"), []);
  const particles = useMemo(() => {
    const rand = mulberry32(555);
    return Array.from({ length: 85 }, () => ({
      x: (rand() - 0.5) * 24,
      y: rand() * 14 - 1,
      z: (rand() - 0.5) * 24,
      speed: 0.25 + rand() * 0.45,
      phase: rand() * Math.PI * 2,
    }));
  }, []);
  const t = frame60 / 60;

  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.4, 0]} receiveShadow>
        <circleGeometry args={[95, 48]} />
        <meshStandardMaterial map={concreteTex} color="#3b4d63" roughness={0.88} metalness={0.08} />
      </mesh>
      {/* Subtle Glowing Engineering Reference Grid Ring */}
      <mesh position={[0, -2.38, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[3.4, 3.55, 64]} />
        <meshBasicMaterial color={accentColor} transparent opacity={0.35} side={THREE.DoubleSide} />
      </mesh>
      {/* Single-Draw-Call Ambient Particles */}
      <points>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={particles.length}
            array={
              new Float32Array(
                particles.flatMap((p) => [
                  p.x + Math.sin(t * 0.7 + p.phase) * 0.3,
                  ((p.y + t * p.speed) % 14) - 2,
                  p.z,
                ])
              )
            }
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial color="#bae6fd" size={0.12} transparent opacity={0.45} sizeAttenuation />
      </points>
    </>
  );
};

/** 1. AEROSPACE / JETLINER / LIGHTNING FARADAY CAGE / WINGLET / TURBOFAN */
const AerospaceHero: React.FC<{
  frame60: number;
  cutaway: number;
  action: number;
  accent: string;
}> = ({ frame60, cutaway, action, accent }) => {
  const metalTex = useMemo(() => createBrushedMetalTexture(11, "#d8e3ee"), []);
  const t = frame60 / 60;
  const fanSpin = t * 18;
  const bank = Math.sin(t * 0.9) * 0.08;
  const boltFlash = action > 0.15 ? 0.55 + Math.abs(Math.sin(t * 16)) * 0.45 : 0;

  return (
    <group position={[0, 1.2 + Math.sin(t * 1.3) * 0.1, 0]} rotation={[0, 0.25, bank]}>
      {/* Main Fuselage (transitions to X-ray glass) */}
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
        <capsuleGeometry args={[0.72, 4.4, 16, 32]} />
        <meshStandardMaterial
          map={cutaway < 0.3 ? metalTex : undefined}
          color={cutaway > 0.3 ? "#7dd3fc" : "#e2ecf6"}
          roughness={0.28}
          metalness={0.48}
          transparent={cutaway > 0.05}
          opacity={1 - cutaway * 0.82}
          depthWrite={cutaway < 0.2}
        />
      </mesh>
      {/* Cockpit Windshield */}
      <mesh position={[2.45, 0.28, 0]} rotation={[0, 0, -0.35]}>
        <boxGeometry args={[0.55, 0.24, 0.68]} />
        <meshStandardMaterial color="#0f172a" roughness={0.1} metalness={0.6} />
      </mesh>
      {/* Swept Wings + Curved Winglets */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[0.15, -0.1, side * 2.15]} rotation={[0, side * -0.28, 0]} castShadow>
            <boxGeometry args={[1.25, 0.12, 3.6]} />
            <meshStandardMaterial map={metalTex} color="#cbd5e1" roughness={0.32} metalness={0.5} />
          </mesh>
          {/* Winglet tip */}
          <mesh position={[-0.4, 0.38, side * 3.85]} rotation={[side * -0.25, 0, 0]}>
            <boxGeometry args={[0.62, 0.85, 0.08]} />
            <meshStandardMaterial color={accent} roughness={0.3} metalness={0.4} />
          </mesh>
          {/* Under-wing Turbofan Engine with Spinning Fan */}
          <group position={[0.55, -0.48, side * 1.55]}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.38, 0.34, 1.2, 24]} />
              <meshStandardMaterial color="#64748b" roughness={0.35} metalness={0.58} />
            </mesh>
            <group position={[0.58, 0, 0]} rotation={[fanSpin, 0, 0]}>
              {[0, 1, 2, 3].map((b) => (
                <mesh key={b} rotation={[(b * Math.PI) / 4, 0, 0]}>
                  <boxGeometry args={[0.04, 0.64, 0.08]} />
                  <meshStandardMaterial color="#f8fafc" roughness={0.25} metalness={0.7} />
                </mesh>
              ))}
            </group>
          </group>
        </group>
      ))}
      {/* Vertical Tail Fin */}
      <mesh position={[-2.2, 0.95, 0]} rotation={[0, 0, 0.28]} castShadow>
        <boxGeometry args={[1.1, 1.5, 0.1]} />
        <meshStandardMaterial color={accent} roughness={0.32} metalness={0.35} />
      </mesh>
      {/* Internal Protected Fuel Tank + Cabin Core (revealed in X-Ray!) */}
      <group visible={cutaway > 0.05}>
        <mesh position={[0.2, 0.05, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.45, 0.45, 3.2, 20]} />
          <meshStandardMaterial
            color="#fbbf24"
            emissive="#f59e0b"
            emissiveIntensity={0.8}
            transparent
            opacity={0.75 * cutaway}
          />
        </mesh>
      </group>
      {/* Faraday Cage Outer Lightning / Airflow Streams */}
      {boltFlash > 0.05 &&
        [-0.85, 0.85].map((zOff, idx) => (
          <group key={idx}>
            {Array.from({ length: 10 }, (_, i) => {
              const p = ((t * 2.2 + i / 10) % 1);
              const x = 2.8 - p * 5.6;
              const y = Math.sin(p * Math.PI) * 0.95 + Math.sin(i * 4 + t * 25) * 0.08;
              const z = zOff * Math.sin(p * Math.PI);
              return (
                <mesh key={i} position={[x, y, z]}>
                  <sphereGeometry args={[0.085, 8, 8]} />
                  <meshStandardMaterial
                    color="#e0f2fe"
                    emissive={accent}
                    emissiveIntensity={2.6 * boltFlash}
                    toneMapped={false}
                  />
                </mesh>
              );
            })}
          </group>
        ))}
    </group>
  );
};

/** 2. SKYSCRAPER / TUNED MASS DAMPER / ELEVATOR SAFETY BRAKES / BASE ISOLATION */
const SkyscraperHero: React.FC<{
  frame60: number;
  cutaway: number;
  action: number;
  accent: string;
}> = ({ frame60, cutaway, action, accent }) => {
  const t = frame60 / 60;
  const sway = Math.sin(t * 2.4) * 0.16 * (0.2 + action * 0.8);
  const counterPendulum = -sway * 1.9;
  const carY = -1.2 + ((Math.sin(t * 1.2) + 1) / 2) * 3.2;

  return (
    <group position={[0, -0.2, 0]} rotation={[0, 0.35, sway * 0.35]}>
      {/* Tall Glass-and-Steel Skyscraper Frame */}
      <mesh position={[0, 1.4, 0]} castShadow>
        <boxGeometry args={[2.5, 5.6, 2.5]} />
        <meshStandardMaterial
          color={cutaway > 0.25 ? "#38bdf8" : "#334155"}
          roughness={0.22}
          metalness={0.55}
          transparent={cutaway > 0.05}
          opacity={1 - cutaway * 0.84}
          depthWrite={cutaway < 0.2}
        />
      </mesh>
      {/* Structural Steel Corner Columns */}
      {[
        [-1.25, -1.25],
        [1.25, -1.25],
        [-1.25, 1.25],
        [1.25, 1.25],
      ].map(([cx, cz], i) => (
        <mesh key={i} position={[cx, 1.4, cz]}>
          <boxGeometry args={[0.16, 5.65, 0.16]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.35} metalness={0.62} />
        </mesh>
      ))}
      {/* Glowing Floor Slabs */}
      {[-0.8, 0.2, 1.2, 2.2, 3.2, 4.1].map((y, idx) => (
        <mesh key={idx} position={[0, y, 0]}>
          <boxGeometry args={[2.46, 0.08, 2.46]} />
          <meshStandardMaterial color="#475569" roughness={0.5} metalness={0.4} />
        </mesh>
      ))}
      {/* Base Isolation Rubber/Steel Bearings under Foundation */}
      {[-0.9, 0.9].map((bx) =>
        [-0.9, 0.9].map((bz) => (
          <mesh key={`${bx}-${bz}`} position={[bx, -1.65, bz]}>
            <cylinderGeometry args={[0.32, 0.32, 0.42, 18]} />
            <meshStandardMaterial color={accent} roughness={0.55} metalness={0.35} />
          </mesh>
        ))
      )}
      {/* Internal Giant Golden Tuned Mass Damper Pendulum + Elevator Shaft */}
      <group position={[0, 3.8, 0]} rotation={[0, 0, counterPendulum]}>
        <mesh position={[0, -0.75, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 1.5, 12]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.3} metalness={0.7} />
        </mesh>
        <mesh position={[0, -1.55, 0]} castShadow>
          <sphereGeometry args={[0.78, 28, 28]} />
          <meshStandardMaterial
            color="#facc15"
            emissive="#ca8a04"
            emissiveIntensity={0.45}
            roughness={0.26}
            metalness={0.62}
          />
        </mesh>
      </group>
      {/* Elevator Car + Steel Guide Rails */}
      <mesh position={[0.65, carY, 0.45]}>
        <boxGeometry args={[0.65, 0.9, 0.65]} />
        <meshStandardMaterial
          color="#e2e8f0"
          emissive={accent}
          emissiveIntensity={0.5}
          roughness={0.3}
          metalness={0.55}
        />
      </mesh>
    </group>
  );
};

/** 3. MARITIME / ARCH DAM / CRUISE SHIP / BALLAST PRESSURE */
const MaritimeHero: React.FC<{
  frame60: number;
  cutaway: number;
  action: number;
  accent: string;
}> = ({ frame60, cutaway, action, accent }) => {
  const metalTex = useMemo(() => createBrushedMetalTexture(33, "#cbd5e1"), []);
  const t = frame60 / 60;
  const roll = Math.sin(t * 1.4) * 0.14 * (0.3 + action * 0.7);

  return (
    <group position={[0, 0.8, 0]}>
      {/* Translucent Ocean Surface Plane */}
      <mesh position={[0, -0.35, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[12, 40]} />
        <meshStandardMaterial
          color="#0284c7"
          roughness={0.18}
          metalness={0.25}
          transparent
          opacity={0.48}
        />
      </mesh>
      {/* Vessel / Curved Arch Structure */}
      <group rotation={[roll, 0.3, 0]}>
        {/* Lower Ballast Hull */}
        <mesh position={[0, -0.45, 0]} castShadow>
          <boxGeometry args={[4.4, 1.15, 1.85]} />
          <meshStandardMaterial
            map={cutaway < 0.3 ? metalTex : undefined}
            color={cutaway > 0.3 ? "#38bdf8" : "#1e3a5f"}
            roughness={0.32}
            metalness={0.48}
            transparent={cutaway > 0.05}
            opacity={1 - cutaway * 0.8}
            depthWrite={cutaway < 0.2}
          />
        </mesh>
        {/* Upper Multi-Deck Superstructure */}
        {[0.45, 1.05, 1.6].map((y, idx) => (
          <mesh key={idx} position={[-idx * 0.15, y, 0]} castShadow>
            <boxGeometry args={[3.9 - idx * 0.55, 0.52, 1.65 - idx * 0.14]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.32} metalness={0.2} />
          </mesh>
        ))}
        {/* Internal Heavy Ballast Water Tanks (Glowing Cyan inside Hull) */}
        <group visible={cutaway > 0.05}>
          {[-1.2, 0, 1.2].map((x) => (
            <mesh key={x} position={[x, -0.58, 0]}>
              <boxGeometry args={[0.95, 0.65, 1.4]} />
              <meshStandardMaterial
                color={accent}
                emissive={accent}
                emissiveIntensity={1.2}
                transparent
                opacity={0.78 * cutaway}
              />
            </mesh>
          ))}
        </group>
        {/* Active Underwater Stabilizer Fins */}
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            position={[0.2, -0.78, side * 1.25]}
            rotation={[side * Math.sin(t * 2.5) * 0.28, 0, 0]}
          >
            <boxGeometry args={[0.9, 0.08, 0.9]} />
            <meshStandardMaterial color="#f59e0b" roughness={0.3} metalness={0.55} />
          </mesh>
        ))}
      </group>
      {/* Hydrostatic Force Streams */}
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2;
        const r = 3.2 - ((t * 1.4 + i * 0.15) % 1) * 1.2;
        return (
          <mesh key={i} position={[Math.cos(a) * r, -0.5, Math.sin(a) * r]}>
            <sphereGeometry args={[0.1, 8, 8]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={2} toneMapped={false} />
          </mesh>
        );
      })}
    </group>
  );
};

/** 4. AUTOMOTIVE / AIRBAG 30MS / ABS BRAKES / TURBOCHARGER / CRUMPLE ZONE */
const AutomotiveHero: React.FC<{
  frame60: number;
  cutaway: number;
  action: number;
  accent: string;
}> = ({ frame60, cutaway, action, accent }) => {
  const metalTex = useMemo(() => createBrushedMetalTexture(44, "#94a3b8"), []);
  const t = frame60 / 60;
  const wheelSpin = t * 14 * (1 - action * 0.6);
  const inflate = Math.min(1, action * 1.4);

  return (
    <group position={[0, 0.85, 0]} rotation={[0, 0.4, 0]}>
      {/* Sleek Vehicle Chassis Outer Body */}
      <mesh position={[0, 0.25, 0]} castShadow>
        <boxGeometry args={[4.0, 0.9, 1.9]} />
        <meshStandardMaterial
          color={cutaway > 0.3 ? "#60a5fa" : "#dc2626"}
          roughness={0.25}
          metalness={0.38}
          transparent={cutaway > 0.05}
          opacity={1 - cutaway * 0.84}
          depthWrite={cutaway < 0.2}
        />
      </mesh>
      <mesh position={[-0.25, 0.95, 0]} castShadow>
        <boxGeometry args={[2.1, 0.68, 1.65]} />
        <meshStandardMaterial
          color="#1e293b"
          roughness={0.18}
          metalness={0.5}
          transparent={cutaway > 0.05}
          opacity={1 - cutaway * 0.84}
          depthWrite={cutaway < 0.2}
        />
      </mesh>
      {/* 4 Wheels with Glowing Brake Discs & Calipers */}
      {[
        [-1.3, -0.35, 1.0],
        [1.3, -0.35, 1.0],
        [-1.3, -0.35, -1.0],
        [1.3, -0.35, -1.0],
      ].map(([wx, wy, wz], idx) => (
        <group key={idx} position={[wx, wy, wz]}>
          <mesh rotation={[Math.PI / 2, wheelSpin, 0]} castShadow>
            <cylinderGeometry args={[0.45, 0.45, 0.28, 22]} />
            <meshStandardMaterial color="#1f2937" roughness={0.85} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.28, 0.28, 0.31, 18]} />
            <meshStandardMaterial
              map={metalTex}
              color="#e2e8f0"
              emissive={action > 0.3 ? "#f97316" : "#000000"}
              emissiveIntensity={action * 1.4}
              roughness={0.3}
              metalness={0.65}
            />
          </mesh>
        </group>
      ))}
      {/* Internal Engine / Turbo / Crumple Beams + Expanding Airbag Core */}
      <mesh position={[1.15, 0.25, 0]}>
        <boxGeometry args={[1.15, 0.65, 1.1]} />
        <meshStandardMaterial map={metalTex} color="#cbd5e1" roughness={0.3} metalness={0.65} />
      </mesh>
      {/* Expanding Airbag / Energy Cushion inside Cabin */}
      {inflate > 0.05 && (
        <mesh position={[0.1, 0.72, 0]} scale={0.25 + inflate * 0.7}>
          <sphereGeometry args={[0.68, 24, 24]} />
          <meshStandardMaterial
            color="#f8fafc"
            emissive={accent}
            emissiveIntensity={0.6}
            roughness={0.45}
            transparent
            opacity={0.88}
          />
        </mesh>
      )}
    </group>
  );
};

/** 5. RAIL / SHINKANSEN / MAGLEV / SUSPENSION BRIDGE / TBM TUNNEL */
const RailHero: React.FC<{
  frame60: number;
  cutaway: number;
  action: number;
  accent: string;
}> = ({ frame60, cutaway, action, accent }) => {
  const metalTex = useMemo(() => createBrushedMetalTexture(55, "#e2e8f0"), []);
  const t = frame60 / 60;
  const hover = 0.22 + Math.sin(t * 3.5) * 0.05;

  return (
    <group position={[0, 0.5, 0]} rotation={[0, 0.35, 0]}>
      {/* Twin Steel Rail Tracks + Sleepers */}
      {[-0.75, 0.75].map((rz) => (
        <mesh key={rz} position={[0, -0.55, rz]} receiveShadow>
          <boxGeometry args={[9.5, 0.16, 0.14]} />
          <meshStandardMaterial
            color={action > 0.35 && cutaway < 0.5 ? "#f97316" : "#94a3b8"}
            emissive={action > 0.35 ? "#ea580c" : "#000000"}
            emissiveIntensity={action * 1.1}
            roughness={0.35}
            metalness={0.65}
          />
        </mesh>
      ))}
      {Array.from({ length: 12 }, (_, i) => (
        <mesh key={i} position={[-4.2 + i * 0.78, -0.7, 0]} receiveShadow>
          <boxGeometry args={[0.26, 0.16, 2.2]} />
          <meshStandardMaterial color="#475569" roughness={0.85} />
        </mesh>
      ))}
      {/* Aerodynamic High-Speed Bullet Train / Maglev Body */}
      <group position={[0, hover, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <capsuleGeometry args={[0.72, 3.6, 16, 28]} />
          <meshStandardMaterial
            map={cutaway < 0.3 ? metalTex : undefined}
            color={cutaway > 0.3 ? "#7dd3fc" : "#f8fafc"}
            roughness={0.22}
            metalness={0.42}
            transparent={cutaway > 0.05}
            opacity={1 - cutaway * 0.78}
            depthWrite={cutaway < 0.2}
          />
        </mesh>
        {/* Streamlined Accent Stripe */}
        <mesh position={[0, -0.08, 0]}>
          <boxGeometry args={[3.9, 0.18, 1.46]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.65} />
        </mesh>
      </group>
      {/* Aerodynamic / Magnetic Flow Ribbons */}
      {Array.from({ length: 14 }, (_, i) => {
        const p = (t * 2.2 + i / 14) % 1;
        const x = 3.2 - p * 6.4;
        const y = 0.25 + Math.sin(p * Math.PI) * 0.9;
        return (
          <mesh key={i} position={[x, y, (i % 2 === 0 ? 1 : -1) * 0.95]}>
            <boxGeometry args={[0.45, 0.04, 0.04]} />
            <meshBasicMaterial color={accent} transparent opacity={0.75} />
          </mesh>
        );
      })}
    </group>
  );
};

/** 6. EVERYDAY PHYSICS / P-TRAP / PIN-TUMBLER LOCK / FIBER OPTIC / BATTERY / MICROWAVE */
const EverydayPhysicsHero: React.FC<{
  frame60: number;
  cutaway: number;
  action: number;
  accent: string;
}> = ({ frame60, cutaway, action, accent }) => {
  const metalTex = useMemo(() => createBrushedMetalTexture(66, "#d4dee9"), []);
  const t = frame60 / 60;

  return (
    <group position={[0, 1.1, 0]} rotation={[0, 0.3, 0]}>
      {/* Cutaway Precision Chamber / U-Bend Mechanism */}
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.95, 0.95, 3.6, 32]} />
        <meshStandardMaterial
          map={cutaway < 0.3 ? metalTex : undefined}
          color={cutaway > 0.3 ? "#bae6fd" : "#94a3b8"}
          roughness={0.26}
          metalness={0.55}
          transparent={cutaway > 0.05}
          opacity={1 - cutaway * 0.84}
          depthWrite={cutaway < 0.2}
        />
      </mesh>
      {/* 5 Precision Moving Brass Pins / Layered Cells Inside */}
      {[-1.2, -0.6, 0, 0.6, 1.2].map((x, idx) => {
        const lift = Math.sin(t * 2.6 + idx * 0.7) * 0.25 * (1 - action * 0.75);
        return (
          <group key={idx} position={[x, lift, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.16, 0.16, 0.85, 18]} />
              <meshStandardMaterial color="#facc15" roughness={0.28} metalness={0.62} />
            </mesh>
            <mesh position={[0, 0.58, 0]}>
              <cylinderGeometry args={[0.16, 0.16, 0.45, 18]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.65} />
            </mesh>
          </group>
        );
      })}
      {/* Glowing Shear-Line / Water-Seal / Laser Core Plane */}
      <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.5, 1.65]} />
        <meshBasicMaterial
          color={accent}
          transparent
          opacity={0.22 + action * 0.22}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {/* Flowing Signal / Water / Gas Particles */}
      {Array.from({ length: 18 }, (_, i) => {
        const p = (t * 1.6 + i / 18) % 1;
        const x = -1.9 + p * 3.8;
        const y = Math.sin(p * Math.PI * 3) * 0.45;
        return (
          <mesh key={i} position={[x, y, 0.25]}>
            <sphereGeometry args={[0.09, 10, 10]} />
            <meshStandardMaterial
              color={accent}
              emissive={accent}
              emissiveIntensity={2.2}
              toneMapped={false}
            />
          </mesh>
        );
      })}
    </group>
  );
};

export const ArchetypeHeroSwitch: React.FC<ArchetypeSceneProps> = ({
  archetype,
  frame60,
  cutaway,
  actionIntensity,
  accentColor,
}) => {
  switch (archetype) {
    case "aerospace-lightning":
      return (
        <AerospaceHero
          frame60={frame60}
          cutaway={cutaway}
          action={actionIntensity}
          accent={accentColor}
        />
      );
    case "skyscraper-mechanics":
      return (
        <SkyscraperHero
          frame60={frame60}
          cutaway={cutaway}
          action={actionIntensity}
          accent={accentColor}
        />
      );
    case "maritime-pressure":
      return (
        <MaritimeHero
          frame60={frame60}
          cutaway={cutaway}
          action={actionIntensity}
          accent={accentColor}
        />
      );
    case "automotive-impact":
      return (
        <AutomotiveHero
          frame60={frame60}
          cutaway={cutaway}
          action={actionIntensity}
          accent={accentColor}
        />
      );
    case "rail-infrastructure":
      return (
        <RailHero
          frame60={frame60}
          cutaway={cutaway}
          action={actionIntensity}
          accent={accentColor}
        />
      );
    case "everyday-physics":
    default:
      return (
        <EverydayPhysicsHero
          frame60={frame60}
          cutaway={cutaway}
          action={actionIntensity}
          accent={accentColor}
        />
      );
  }
};
