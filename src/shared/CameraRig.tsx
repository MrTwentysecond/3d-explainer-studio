import React, { useLayoutEffect } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { Easing, interpolate } from "remotion";

export interface CameraKeyframe {
  frame: number;
  position: [number, number, number];
  target: [number, number, number];
}

interface CameraRigProps {
  frame: number;
  keyframes: CameraKeyframe[];
  groundY?: number;
  minClearance?: number;
  heroCenter?: [number, number, number];
  heroMinRadius?: number;
  isVertical?: boolean;
}

/**
 * Deterministic spline camera controller with anti-clipping ground clamp
 * and vertical 9:16 safe-distance compensation.
 */
export const CameraRig: React.FC<CameraRigProps> = ({
  frame,
  keyframes,
  groundY = 0,
  minClearance = 0.45,
  heroCenter = [0, 1.5, 0],
  heroMinRadius = 2.0,
  isVertical = false,
}) => {
  const { camera } = useThree();

  useLayoutEffect(() => {
    if (keyframes.length === 0) return;

    let prev = keyframes[0];
    let next = keyframes[keyframes.length - 1];
    for (let i = 0; i < keyframes.length - 1; i++) {
      if (frame >= keyframes[i].frame && frame <= keyframes[i + 1].frame) {
        prev = keyframes[i];
        next = keyframes[i + 1];
        break;
      }
      if (frame < keyframes[0].frame) {
        prev = next = keyframes[0];
        break;
      }
    }

    const t =
      prev.frame === next.frame
        ? 0
        : interpolate(frame, [prev.frame, next.frame], [0, 1], {
            easing: Easing.inOut(Easing.cubic),
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });

    const target = new THREE.Vector3(
      THREE.MathUtils.lerp(prev.target[0], next.target[0], t),
      THREE.MathUtils.lerp(prev.target[1], next.target[1], t),
      THREE.MathUtils.lerp(prev.target[2], next.target[2], t)
    );

    const pos = new THREE.Vector3(
      THREE.MathUtils.lerp(prev.position[0], next.position[0], t),
      THREE.MathUtils.lerp(prev.position[1], next.position[1], t),
      THREE.MathUtils.lerp(prev.position[2], next.position[2], t)
    );

    // Pull back slightly for narrow 9:16 portrait framing
    if (isVertical) {
      const offset = pos.clone().sub(target).multiplyScalar(1.38);
      pos.copy(target).add(offset);
    }

    // Anti-clipping bounding-sphere pushout
    const center = new THREE.Vector3(...heroCenter);
    const toCam = pos.clone().sub(center);
    if (toCam.length() < heroMinRadius) {
      toCam.normalize().multiplyScalar(heroMinRadius);
      pos.copy(center).add(toCam);
    }

    // Anti-clipping ground clamp
    pos.y = Math.max(pos.y, groundY + minClearance);

    camera.position.copy(pos);
    camera.lookAt(target);
    camera.updateMatrixWorld();
  }, [camera, frame, keyframes, groundY, minClearance, heroCenter, heroMinRadius, isVertical]);

  return null;
};
