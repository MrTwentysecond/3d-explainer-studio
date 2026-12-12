import React, { useMemo } from "react";
import * as THREE from "three";

/**
 * Clamps value between 0 and 1.
 */
export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/**
 * Tactile overshoot spring easing (easeOutBack) so individual parts fly in
 * and "click" together with satisfying physical weight instead of stiff linear slides.
 */
export function easeOutBack(t: number, overshoot = 1.45): number {
  const x = clamp01(t);
  const c3 = overshoot + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + overshoot * Math.pow(x - 1, 2);
}

/**
 * Smooth cubic S-curve for exploded cutaway separation & re-assembly.
 */
export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Computes staggered assembly progress (0 -> 1 with spring overshoot) for part #index
 * during the opening hook (first ~3.5 seconds = 210 frames at 60 FPS reference).
 */
export function partAssembly(frame60: number, orderIndex: number, stepFrames = 11, durFrames = 30): number {
  const start = orderIndex * stepFrames;
  const raw = clamp01((frame60 - start) / durFrames);
  if (raw <= 0) return 0;
  if (raw >= 1) return 1;
  return easeOutBack(raw, 1.35);
}

/**
 * Linear interpolation helper.
 */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Wraps any individual sub-part so it flies in smoothly during the staggered
 * part-by-part build, clicks into place, and optionally separates during cutaway dissection!
 */
export const AnimatedPart: React.FC<{
  frame60: number;
  order: number;
  enterFrom?: [number, number, number];
  enterRot?: [number, number, number];
  explodeOffset?: [number, number, number];
  explodeRot?: [number, number, number];
  cutaway?: number;
  stepFrames?: number;
  durFrames?: number;
  children: React.ReactNode;
}> = ({
  frame60,
  order,
  enterFrom = [0, 3.2, 0],
  enterRot = [0.25, -0.35, 0.15],
  explodeOffset = [0, 0, 0],
  explodeRot = [0, 0, 0],
  cutaway = 0,
  stepFrames = 10,
  durFrames = 28,
  children,
}) => {
  const raw = clamp01((frame60 - order * stepFrames) / durFrames);
  if (raw <= 0.001) return null;

  const p = raw >= 1 ? 1 : easeOutBack(raw, 1.25);
  const inv = 1 - p;
  const ex = easeInOutCubic(cutaway);

  const px = enterFrom[0] * inv + explodeOffset[0] * ex;
  const py = enterFrom[1] * inv + explodeOffset[1] * ex;
  const pz = enterFrom[2] * inv + explodeOffset[2] * ex;

  const rx = enterRot[0] * inv + explodeRot[0] * ex;
  const ry = enterRot[1] * inv + explodeRot[1] * ex;
  const rz = enterRot[2] * inv + explodeRot[2] * ex;

  const sc = clamp01(raw * 3.2) * (0.85 + 0.15 * Math.min(1.06, p));

  return (
    <group position={[px, py, pz]} rotation={[rx, ry, rz]} scale={sc}>
      {children}
    </group>
  );
};

/**
 * Kita Bedah signature crisp dark technical edge contour line overlay for any BufferGeometry.
 */
export const TechOutline: React.FC<{
  geometry: THREE.BufferGeometry;
  thresholdAngle?: number;
  color?: string;
  opacity?: number;
}> = ({ geometry, thresholdAngle = 24, color = "#0f172a", opacity = 0.55 }) => {
  const edges = useMemo(
    () => new THREE.EdgesGeometry(geometry, thresholdAngle),
    [geometry, thresholdAngle]
  );
  return (
    <lineSegments geometry={edges}>
      <lineBasicMaterial color={color} transparent opacity={opacity} />
    </lineSegments>
  );
};

/**
 * 3D Engineering Directional Force / Flow Arrow (cylinder shaft + cone tip)
 * replacing amateur floating spheres.
 */
export const FlowArrow3D: React.FC<{
  position: [number, number, number];
  direction: [number, number, number];
  length?: number;
  color?: string;
  emissiveIntensity?: number;
  opacity?: number;
}> = ({
  position,
  direction,
  length = 0.55,
  color = "#38bdf8",
  emissiveIntensity = 1.6,
  opacity = 0.92,
}) => {
  const quat = useMemo(() => {
    const dir = new THREE.Vector3(...direction).normalize();
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  }, [direction[0], direction[1], direction[2]]);

  return (
    <group position={position} quaternion={quat}>
      <mesh position={[0, length * 0.32, 0]}>
        <coneGeometry args={[0.085, length * 0.45, 10]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={emissiveIntensity}
          transparent
          opacity={opacity}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, -length * 0.16, 0]}>
        <cylinderGeometry args={[0.028, 0.028, length * 0.58, 8]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={emissiveIntensity * 0.85}
          transparent
          opacity={opacity * 0.9}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
};
