import React, { useLayoutEffect } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { Easing, interpolate } from "remotion";
import { BEATS } from "./config";

interface Pose {
  pos: [number, number, number];
  target: [number, number, number];
}

function lerpPose(a: Pose, b: Pose, t: number): { pos: THREE.Vector3; target: THREE.Vector3 } {
  return {
    pos: new THREE.Vector3(
      THREE.MathUtils.lerp(a.pos[0], b.pos[0], t),
      THREE.MathUtils.lerp(a.pos[1], b.pos[1], t),
      THREE.MathUtils.lerp(a.pos[2], b.pos[2], t)
    ),
    target: new THREE.Vector3(
      THREE.MathUtils.lerp(a.target[0], b.target[0], t),
      THREE.MathUtils.lerp(a.target[1], b.target[1], t),
      THREE.MathUtils.lerp(a.target[2], b.target[2], t)
    ),
  };
}

function evalSegment(frame: number, f0: number, f1: number, a: Pose, b: Pose) {
  const t = interpolate(frame, [f0, f1], [0, 1], {
    easing: Easing.inOut(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return lerpPose(a, b, t);
}

/**
 * Deterministic 6-scene camera choreography tailored for 9:16 vertical framing
 * with hard scene cuts (zero motion smearing across cuts), implosion recoil shake,
 * and anti-clipping seabed clamp.
 */
export const SubmarineCameraController: React.FC<{
  frame: number;
  isVertical: boolean;
}> = ({ frame, isVertical }) => {
  const { camera } = useThree();

  useLayoutEffect(() => {
    let pose: { pos: THREE.Vector3; target: THREE.Vector3 };

    if (frame < BEATS.HOOK_END) {
      // Scene 1: Hook — 3/4 wide reveal keeping submarine silhouette & viewport visible while pushing toward micro-crack
      if (frame < 270) {
        pose = evalSegment(
          frame,
          BEATS.HOOK_START,
          270,
          { pos: [5.4, 2.35, 6.2], target: [0.3, 1.35, 0.1] },
          { pos: [2.7, 2.1, 4.1], target: [0.35, 1.55, 0.45] }
        );
      } else {
        pose = evalSegment(
          frame,
          270,
          BEATS.HOOK_END,
          { pos: [2.7, 2.1, 4.1], target: [0.35, 1.55, 0.45] },
          { pos: [1.85, 2.15, 3.85], target: [0.25, 1.62, 0.55] }
        );
      }
    } else if (frame < BEATS.SCALE_END) {
      // Scene 2: Scale Diorama — crane climb framed so all 12 SUVs + ATM card stay cleanly between HUD and captions
      if (frame < 680) {
        pose = evalSegment(
          frame,
          BEATS.SCALE_START,
          680,
          { pos: [3.6, -1.1, 4.4], target: [0, -2.15, 0] },
          { pos: [5.2, 1.2, 6.4], target: [0, -0.1, 0] }
        );
      } else {
        pose = evalSegment(
          frame,
          680,
          BEATS.SCALE_END,
          { pos: [5.2, 1.2, 6.4], target: [0, -0.1, 0] },
          { pos: [8.4, 4.2, 10.6], target: [0, 1.45, 0] }
        );
      }
    } else if (frame < BEATS.CUTAWAY_END) {
      // Scene 3: Cutaway / X-Ray — 180° orbit revealing warm 1 ATM cabin vs 380 ATM arrows
      if (frame < 1420) {
        pose = evalSegment(
          frame,
          BEATS.CUTAWAY_START,
          1420,
          { pos: [5.2, 2.3, 5.2], target: [0, 1.3, 0] },
          { pos: [0.5, 2.1, 6.4], target: [0, 1.3, 0] }
        );
      } else {
        pose = evalSegment(
          frame,
          1420,
          BEATS.CUTAWAY_END,
          { pos: [0.5, 2.1, 6.4], target: [0, 1.3, 0] },
          { pos: [-4.2, 2.4, 5.2], target: [0, 1.3, 0] }
        );
      }
    } else if (frame < BEATS.CONFLICT_END) {
      // Scene 4: Conflict & 20ms Implosion
      if (frame < 2045) {
        pose = evalSegment(
          frame,
          BEATS.CONFLICT_START,
          2045,
          { pos: [2.8, 2.2, 4.4], target: [0.25, 1.7, 0.6] },
          { pos: [1.65, 2.05, 3.3], target: [0.25, 1.72, 0.65] }
        );
      } else if (frame < 2145) {
        // Sudden shockwave recoil
        const t = interpolate(frame, [2045, 2145], [0, 1], {
          easing: Easing.out(Easing.exp),
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        pose = lerpPose(
          { pos: [1.65, 2.05, 3.3], target: [0.25, 1.72, 0.65] },
          { pos: [4.8, 2.5, 6.4], target: [0, 1.35, 0] },
          t
        );
      } else {
        pose = evalSegment(
          frame,
          2145,
          BEATS.CONFLICT_END,
          { pos: [4.8, 2.5, 6.4], target: [0, 1.35, 0] },
          { pos: [5.6, 3.1, 6.9], target: [0, 1.6, 0] }
        );
      }
    } else if (frame < BEATS.RESOLUTION_END) {
      // Scene 5: Titanium Sphere Resolution — serene 360° orbit
      if (frame < 2740) {
        pose = evalSegment(
          frame,
          BEATS.RESOLUTION_START,
          2740,
          { pos: [4.4, 2.3, 4.8], target: [0, 1.35, 0] },
          { pos: [-1.8, 2.05, 5.2], target: [0, 1.35, 0] }
        );
      } else {
        pose = evalSegment(
          frame,
          2740,
          BEATS.RESOLUTION_END,
          { pos: [-1.8, 2.05, 5.2], target: [0, 1.35, 0] },
          { pos: [4.1, 2.15, 4.7], target: [0, 1.35, 0] }
        );
      }
    } else {
      // Scene +1: Contrasting Closing — sweeping crane pull-back as sub glides into abyss
      pose = evalSegment(
        frame,
        BEATS.CLOSING_START,
        BEATS.CLOSING_END,
        { pos: [4.1, 2.15, 4.7], target: [0.2, 1.35, 0] },
        { pos: [8.8, 3.9, 9.4], target: [2.8, 1.35, -0.8] }
      );
    }

    // Vertical 9:16 portrait distance compensation so hero never crops off left/right
    if (isVertical) {
      const offset = pose.pos.clone().sub(pose.target).multiplyScalar(1.24);
      pose.pos.copy(pose.target).add(offset);
    }

    // Deterministic implosion shockwave camera shake
    if (frame >= 2055 && frame <= 2165) {
      const decay = 1 - (frame - 2055) / 110;
      const amp = 0.22 * decay * decay;
      pose.pos.x += Math.sin(frame * 2.7) * amp;
      pose.pos.y += Math.cos(frame * 3.3) * amp;
    }

    // Anti-clipping seabed clamp (seabed sits at y = -3.2)
    pose.pos.y = Math.max(pose.pos.y, -2.2);

    camera.position.copy(pose.pos);
    camera.lookAt(pose.target);
    camera.updateMatrixWorld();
  }, [camera, frame, isVertical]);

  return null;
};
