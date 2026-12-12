import React, { useMemo } from "react";
import * as THREE from "three";
import { ArchetypeId } from "./types";
import { BlenderAirlinerScenes } from "./models/BlenderAirlinerScenes";
import { UniversalProScenes } from "./models/UniversalProScenes";
import { createBlueprintGridTexture, mulberry32 } from "./studioTextures";

interface ArchetypeSceneProps {
  archetype: ArchetypeId;
  frame60: number;
  sceneIndex: number; // 0..5 (6 distinct hard-cut scenes across ALL 30 episodes!)
  beatLocalFrame60: number;
  cutaway: number;
  actionIntensity: number;
  accentColor: string;
}

/**
 * Clean Kita Bedah technical drafting / blueprint studio ground plane
 * switching seamlessly between warm architectural paper grid & cool sky blueprint.
 */
export const AutoWorldFloor: React.FC<{
  accentColor: string;
  frame60: number;
  archetype?: ArchetypeId;
  sceneIndex?: number;
}> = ({ accentColor, frame60, archetype, sceneIndex = 0 }) => {
  const useWarmPaper = archetype !== "aerospace-lightning" || sceneIndex === 1 || sceneIndex === 2;
  const gridTex = useMemo(
    () =>
      useWarmPaper
        ? createBlueprintGridTexture("#f0ede4", "rgba(15, 23, 42, 0.06)", "rgba(15, 23, 42, 0.16)")
        : createBlueprintGridTexture("#dbe8f6", "rgba(30, 58, 95, 0.07)", "rgba(30, 58, 95, 0.16)"),
    [useWarmPaper]
  );

  const particles = useMemo(() => {
    const rand = mulberry32(555);
    const arr = new Float32Array(70 * 3);
    for (let i = 0; i < 70; i++) {
      arr[i * 3] = (rand() - 0.5) * 20;
      arr[i * 3 + 1] = rand() * 11 - 1;
      arr[i * 3 + 2] = (rand() - 0.5) * 20;
    }
    return arr;
  }, []);

  const t = frame60 / 60;
  const floorY = archetype === "aerospace-lightning" && sceneIndex !== 1 ? -2.25 : -1.95;

  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, floorY, 0]} receiveShadow>
        <circleGeometry args={[95, 48]} />
        <meshStandardMaterial
          map={gridTex}
          color={useWarmPaper ? "#f5f2ea" : "#e5eff9"}
          roughness={0.94}
          metalness={0.02}
        />
      </mesh>
      <mesh position={[0, floorY + 0.02, 0]} rotation={[-Math.PI / 2, 0, t * 0.1]}>
        <ringGeometry args={[3.55, 3.68, 64]} />
        <meshBasicMaterial color={accentColor} transparent opacity={0.42} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, floorY + 0.02, 0]} rotation={[-Math.PI / 2, 0, -t * 0.06]}>
        <ringGeometry args={[4.45, 4.5, 64]} />
        <meshBasicMaterial color="#0f172a" transparent opacity={0.18} side={THREE.DoubleSide} />
      </mesh>
      <points position={[0, Math.sin(t * 0.5) * 0.25, 0]} rotation={[0, t * 0.04, 0]}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" count={70} array={particles} itemSize={3} />
        </bufferGeometry>
        <pointsMaterial
          color={useWarmPaper ? "#64748b" : "#ffffff"}
          size={0.085}
          transparent
          opacity={0.3}
          sizeAttenuation
        />
      </points>
    </>
  );
};

export const ArchetypeHeroSwitch: React.FC<ArchetypeSceneProps> = ({
  archetype,
  frame60,
  sceneIndex,
  beatLocalFrame60,
  accentColor,
}) => {
  if (archetype === "aerospace-lightning") {
    return (
      <BlenderAirlinerScenes
        frame60={frame60}
        sceneIndex={sceneIndex}
        beatLocalFrame60={beatLocalFrame60}
        accent={accentColor}
      />
    );
  }
  return (
    <UniversalProScenes
      archetype={archetype}
      frame60={frame60}
      sceneIndex={sceneIndex}
      beatLocalFrame60={beatLocalFrame60}
      accent={accentColor}
    />
  );
};
