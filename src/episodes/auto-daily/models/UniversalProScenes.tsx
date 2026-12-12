import React, { useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { staticFile } from "remotion";
import {
  AnimatedPart,
  FlowArrow3D,
  clamp01,
  easeInOutCubic,
  easeOutBack,
} from "../assemblyUtils";
import { ArchetypeId } from "../types";

interface UniversalProSceneProps {
  archetype: Exclude<ArchetypeId, "aerospace-lightning">;
  frame60: number;
  sceneIndex: number; // 0..5 -> 6 distinct hard-cut scenes for EVERY episode!
  beatLocalFrame60: number;
  accent: string;
}

const MODEL_MAP: Record<Exclude<ArchetypeId, "aerospace-lightning">, string> = {
  "skyscraper-mechanics": staticFile("models/skyscraper-kitabedah.glb"),
  "maritime-pressure": staticFile("models/maritime-kitabedah.glb"),
  "automotive-impact": staticFile("models/automotive-kitabedah.glb"),
  "rail-infrastructure": staticFile("models/rail-kitabedah.glb"),
  "everyday-physics": staticFile("models/physics-lock-kitabedah.glb"),
};

/**
 * Clones a named Blender GLB node safely so each scene/part animates independently.
 */
const GlbNode: React.FC<{
  node: THREE.Object3D | undefined;
  positionOffset?: [number, number, number];
  rotationOffset?: [number, number, number];
  scale?: number;
}> = ({ node, positionOffset = [0, 0, 0], rotationOffset = [0, 0, 0], scale = 1 }) => {
  const cloned = useMemo(() => {
    if (!node) return null;
    const c = node.clone(true);
    c.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return c;
  }, [node]);

  if (!cloned) return null;
  return (
    <group position={positionOffset} rotation={rotationOffset} scale={scale}>
      <primitive object={cloned} />
    </group>
  );
};

/**
 * SCENE 1 (Beat 1) UNIVERSAL 3D FORCE / SCALE SHOWDOWN DIORAMA:
 * Hard-cuts away from the hero model to a crisp Kita Bedah side-by-side 3D bar/sphere comparison
 * tailored visually to each engineering archetype (prevents visual fatigue on ALL 30 episodes!).
 */
const UniversalScaleShowdown: React.FC<{
  archetype: Exclude<ArchetypeId, "aerospace-lightning">;
  beatLocalFrame60: number;
  frame60: number;
  accent: string;
}> = ({ archetype, beatLocalFrame60, frame60, accent }) => {
  const t = frame60 / 60;
  const leftPop = easeOutBack(clamp01(beatLocalFrame60 / 24), 1.35);
  const rightRise = easeOutBack(clamp01((beatLocalFrame60 - 14) / 36), 1.25);

  const palettes: Record<
    Exclude<ArchetypeId, "aerospace-lightning">,
    { leftCol: string; rightCol: string; ratio: number }
  > = {
    "skyscraper-mechanics": { leftCol: "#ef4444", rightCol: "#facc15", ratio: 3.8 },
    "maritime-pressure": { leftCol: "#64748b", rightCol: "#0ea5e9", ratio: 3.6 },
    "automotive-impact": { leftCol: "#ef4444", rightCol: "#22c55e", ratio: 4.0 },
    "rail-infrastructure": { leftCol: "#f97316", rightCol: "#06b6d4", ratio: 3.7 },
    "everyday-physics": { leftCol: "#ef4444", rightCol: "#f59e0b", ratio: 3.5 },
  };
  const cfg = palettes[archetype];

  return (
    <group position={[0, 0.55, 0]}>
      {/* Left Pedestal: Baseline / Unprotected Force */}
      <group position={[-1.42, -1.05, 0]} scale={leftPop}>
        <mesh position={[0, -0.88, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.96, 1.06, 0.34, 32]} />
          <meshStandardMaterial color="#1e293b" roughness={0.38} metalness={0.5} />
        </mesh>
        <mesh position={[0, -0.15, 0]} castShadow>
          <cylinderGeometry args={[0.45, 0.45, 1.15, 28]} />
          <meshStandardMaterial
            color={cfg.leftCol}
            emissive={cfg.leftCol}
            emissiveIntensity={0.45}
            roughness={0.28}
          />
        </mesh>
        <mesh position={[0, 0.85, 0]} rotation={[0, t * 0.9, 0]} castShadow>
          <octahedronGeometry args={[0.56, 1]} />
          <meshStandardMaterial
            color={cfg.leftCol}
            emissive={cfg.leftCol}
            emissiveIntensity={0.85}
            roughness={0.24}
            metalness={0.35}
          />
        </mesh>
      </group>

      {/* Right Pedestal: Towering Engineered Counter-Force / Safety Multiplier */}
      <group position={[1.42, -1.05, 0]}>
        <mesh position={[0, -0.88, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.04, 1.14, 0.34, 32]} />
          <meshStandardMaterial color="#0f172a" roughness={0.34} metalness={0.55} />
        </mesh>
        <group position={[0, -0.72, 0]} scale={[1, Math.max(0.06, rightRise), 1]}>
          <mesh position={[0, cfg.ratio / 2, 0]} castShadow>
            <cylinderGeometry args={[0.48, 0.54, cfg.ratio, 28]} />
            <meshPhysicalMaterial
              color={cfg.rightCol}
              emissive={cfg.rightCol}
              emissiveIntensity={0.95}
              transparent
              opacity={0.78}
              roughness={0.18}
              toneMapped={false}
            />
          </mesh>
          {/* Animated Engineering Calibration Rings rising along the engineered tower */}
          {[0.6, 1.4, 2.2, 3.0].map((ry, idx) => (
            <mesh
              key={idx}
              position={[0, ry + Math.sin(t * 5.5 + idx) * 0.08, 0]}
              rotation={[Math.PI / 2, 0, t * (idx % 2 === 0 ? 1.8 : -1.8)]}
            >
              <torusGeometry args={[0.68, 0.032, 8, 32]} />
              <meshStandardMaterial
                color="#ffffff"
                emissive={accent}
                emissiveIntensity={2.1}
                toneMapped={false}
              />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
};

/**
 * Universal 6-Scene Hard-Cut Blender GLB Director for ALL 5 Engineering Archetypes!
 * Gives Episodes 3 through 30 the exact same Kita Bedah v3 Pro visual variety:
 *   - Scene 0: Staggered 1-by-1 Blender GLB Part Assembly + Hero Hook
 *   - Scene 1: Hard-Cut -> 3D Scientific Force / Scale Comparison Pedestals
 *   - Scene 2: Hard-Cut -> Exploded Macro Anatomy of Key Internal Mechanism
 *   - Scene 3: Hard-Cut -> Full Blender GLB Cutaway with Lift-Open Outer Shell + 3D Force Arrows
 *   - Scene 4: Hard-Cut -> Tight Resolution Mechanism Macro Focus
 *   - Scene 5: Hard-Cut -> Heroic Re-Assembly Click-Shut Closing
 */
export const UniversalProScenes: React.FC<UniversalProSceneProps> = ({
  archetype,
  frame60,
  sceneIndex,
  beatLocalFrame60,
  accent,
}) => {
  const { nodes } = useGLTF(MODEL_MAP[archetype]);
  const t = frame60 / 60;

  // SCENE 1: Dedicated 3D Scale / Force Comparison Diorama
  if (sceneIndex === 1) {
    return (
      <UniversalScaleShowdown
        archetype={archetype}
        beatLocalFrame60={beatLocalFrame60}
        frame60={frame60}
        accent={accent}
      />
    );
  }

  const assemblyF = sceneIndex === 0 ? frame60 : 9999;
  const cut =
    sceneIndex === 2
      ? easeInOutCubic(clamp01(beatLocalFrame60 / 26))
      : sceneIndex === 3
        ? 1.0
        : sceneIndex === 4
          ? 0.85
          : sceneIndex === 5
            ? 1 - easeOutBack(clamp01(beatLocalFrame60 / 30), 1.15)
            : 0;

  const macroZoom = sceneIndex === 2 || sceneIndex === 4 ? 1.16 : 1.0;

  // 1. SKYSCRAPER / ELEVATOR / TUNED MASS DAMPER / BASE ISOLATION
  if (archetype === "skyscraper-mechanics") {
    const sway = Math.sin(t * 2.3) * 0.08 * (sceneIndex === 3 ? 1.0 : 0.4);
    const damperSwing = -sway * 2.1;
    const towerScale = 0.76 * (sceneIndex === 2 || sceneIndex === 4 ? 1.08 : 1.0);
    return (
      <group position={[0, -0.55, 0]} rotation={[0, 0.36 + Math.sin(t * 0.5) * 0.08, sway]} scale={towerScale}>
        <AnimatedPart frame60={assemblyF} order={0} stepFrames={8} durFrames={22} enterFrom={[0, -2.6, 0]}>
          <GlbNode node={nodes.Base_Isolators} />
        </AnimatedPart>
        <AnimatedPart frame60={assemblyF} order={1} stepFrames={8} durFrames={22} enterFrom={[0, 3.0, 0]}>
          <GlbNode node={nodes.Tower_Skeleton} />
        </AnimatedPart>
        <AnimatedPart
          frame60={assemblyF}
          order={2}
          stepFrames={8}
          durFrames={22}
          enterFrom={[0, 3.4, 0]}
          explodeOffset={sceneIndex === 2 ? [-0.6, 0.25, 0.6] : [0, 0, 0]}
          cutaway={cut}
        >
          <GlbNode node={nodes.Damper_Pendulum} rotationOffset={[0, 0, damperSwing]} />
        </AnimatedPart>
        <AnimatedPart
          frame60={assemblyF}
          order={3}
          stepFrames={8}
          durFrames={22}
          enterFrom={[2.5, 0, 1.2]}
          explodeOffset={sceneIndex === 4 ? [0.55, 0.1, 0.55] : [0, 0, 0]}
          cutaway={cut}
        >
          <GlbNode node={nodes.Elevator_System} positionOffset={[0, Math.sin(t * 1.4) * 0.35, 0]} />
        </AnimatedPart>
        <AnimatedPart
          frame60={assemblyF}
          order={4}
          stepFrames={8}
          durFrames={22}
          enterFrom={[0, 0, 3.6]}
          explodeOffset={[1.45, 0, 1.45]}
          cutaway={cut}
        >
          <GlbNode node={nodes.Cutaway_Facade} />
        </AnimatedPart>
        {(sceneIndex === 0 || sceneIndex === 3) &&
          [0.8, 2.0, 3.2].map((wy, i) => (
            <FlowArrow3D
              key={i}
              position={[-2.5 + ((t * 1.4 + i * 0.33) % 1) * 0.75, wy, 0.4]}
              direction={[1, 0, 0]}
              length={0.68}
              color={accent}
              emissiveIntensity={2.3}
            />
          ))}
      </group>
    );
  }

  // 2. MARITIME / CRUISE SHIP / BALLAST / ARCH DAM / SUBMARINE
  if (archetype === "maritime-pressure") {
    const roll = Math.sin(t * 1.5) * 0.11 * (1 - cut * 0.55);
    return (
      <group position={[0, 0.75, 0]} scale={macroZoom}>
        <mesh position={[0, -0.22, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[9.5, 48]} />
          <meshPhysicalMaterial color="#0284c7" roughness={0.14} transparent opacity={0.38} />
        </mesh>
        <group rotation={[roll, 0.28 + Math.sin(t * 0.45) * 0.08, 0]}>
          <AnimatedPart frame60={assemblyF} order={0} stepFrames={8} durFrames={22} enterFrom={[0, -2.6, 0]}>
            <GlbNode node={nodes.Ship_Hull} />
          </AnimatedPart>
          <AnimatedPart
            frame60={assemblyF}
            order={1}
            stepFrames={8}
            durFrames={22}
            enterFrom={[0, 2.2, 0]}
            explodeOffset={[0, 0.55, 0]}
            cutaway={cut}
          >
            <GlbNode node={nodes.Ballast_Core} />
          </AnimatedPart>
          <AnimatedPart frame60={assemblyF} order={2} stepFrames={8} durFrames={22} enterFrom={[0, -1.6, 2.4]}>
            <GlbNode node={nodes.Stabilizer_Fins} rotationOffset={[Math.sin(t * 2.8) * 0.12, 0, 0]} />
          </AnimatedPart>
          <AnimatedPart
            frame60={assemblyF}
            order={3}
            stepFrames={8}
            durFrames={24}
            enterFrom={[0, 3.4, 0]}
            explodeOffset={[0, 1.75, 0]}
            explodeRot={[0.12, 0, 0]}
            cutaway={cut}
          >
            <GlbNode node={nodes.Superstructure_Decks} />
          </AnimatedPart>
        </group>
        {(sceneIndex === 2 || sceneIndex === 3 || sceneIndex === 4) &&
          [-1.2, 0, 1.2].map((x, idx) => (
            <FlowArrow3D
              key={idx}
              position={[x, -1.45 + ((t * 0.9 + idx * 0.3) % 1) * 0.55, 1.05]}
              direction={[0, 1, 0]}
              length={0.65}
              color={accent}
              emissiveIntensity={2.4}
            />
          ))}
      </group>
    );
  }

  // 3. AUTOMOTIVE / AIRBAG / ABS / TURBO / CRUMPLE ZONE / EV REGEN
  if (archetype === "automotive-impact") {
    const inflate = sceneIndex === 3 || sceneIndex === 4 ? clamp01(beatLocalFrame60 / 16) : 0;
    return (
      <group position={[0, 0.65, 0]} rotation={[0, 0.42 + Math.sin(t * 0.5) * 0.08, 0]} scale={macroZoom}>
        <AnimatedPart frame60={assemblyF} order={0} stepFrames={8} durFrames={22} enterFrom={[0, -2.2, 0]}>
          <GlbNode node={nodes.Chassis_Crumple} />
        </AnimatedPart>
        <AnimatedPart frame60={assemblyF} order={1} stepFrames={8} durFrames={22} enterFrom={[0, 2.4, 0]}>
          <GlbNode node={nodes.Engine_Cage} />
        </AnimatedPart>
        <AnimatedPart
          frame60={assemblyF}
          order={2}
          stepFrames={8}
          durFrames={22}
          enterFrom={[0, -0.6, 2.6]}
          explodeOffset={[0, 0, sceneIndex === 2 ? 0.35 : 0]}
          cutaway={cut}
        >
          <GlbNode node={nodes.Wheels_Brakes} />
        </AnimatedPart>
        <AnimatedPart
          frame60={assemblyF}
          order={3}
          stepFrames={8}
          durFrames={24}
          enterFrom={[0, 3.4, 0]}
          explodeOffset={[0, 1.82, 0]}
          explodeRot={[0.14, 0, 0]}
          cutaway={cut}
        >
          <GlbNode node={nodes.Body_Shell} />
        </AnimatedPart>
        {/* Rapidly Inflating Pleated Airbag Cushion during Conflict / Resolution */}
        {inflate > 0.05 && (
          <mesh position={[0.24, 0.66, 0.36]} scale={0.25 + easeOutBack(inflate, 1.35) * 0.68}>
            <sphereGeometry args={[0.46, 20, 18]} />
            <meshStandardMaterial color="#f8fafc" emissive={accent} emissiveIntensity={0.65} roughness={0.4} />
          </mesh>
        )}
        {(sceneIndex === 2 || sceneIndex === 3) &&
          [-0.6, 0.6].map((z, i) => (
            <FlowArrow3D
              key={i}
              position={[2.45 - ((t * 1.4 + i * 0.4) % 1) * 0.65, 0.2, z]}
              direction={[-1, 0, 0]}
              length={0.62}
              color={accent}
              emissiveIntensity={2.4}
            />
          ))}
      </group>
    );
  }

  // 4. RAIL / SHINKANSEN / MAGLEV / SUN KINK / BRIDGE / TBM
  if (archetype === "rail-infrastructure") {
    const hover = 0.24 + Math.sin(t * 3.5) * 0.045;
    return (
      <group position={[0, 0.45, 0]} rotation={[0, 0.32 + Math.sin(t * 0.5) * 0.08, 0]} scale={macroZoom}>
        <AnimatedPart frame60={assemblyF} order={0} stepFrames={8} durFrames={22} enterFrom={[0, -2.4, 0]}>
          <GlbNode node={nodes.Track_Bed} />
        </AnimatedPart>
        <group position={[0, hover, 0]}>
          <AnimatedPart frame60={assemblyF} order={1} stepFrames={8} durFrames={22} enterFrom={[0, 2.0, 0]}>
            <GlbNode node={nodes.Maglev_Bogie} />
          </AnimatedPart>
          <AnimatedPart frame60={assemblyF} order={2} stepFrames={8} durFrames={22} enterFrom={[3.8, 0.4, 0]}>
            <GlbNode node={nodes.Kingfisher_Nose} />
          </AnimatedPart>
          <AnimatedPart
            frame60={assemblyF}
            order={3}
            stepFrames={8}
            durFrames={24}
            enterFrom={[0, 3.2, 0]}
            explodeOffset={[0, 1.5, 0]}
            cutaway={cut}
          >
            <GlbNode node={nodes.Coach_Upper_Cutaway} />
          </AnimatedPart>
        </group>
        {[0, 1, 2].map((i) => {
          const u = (t * 1.2 + i * 0.33) % 1;
          return (
            <FlowArrow3D
              key={i}
              position={[3.6 - u * 7.2, 0.85 + Math.sin(u * Math.PI) * 0.6, i % 2 === 0 ? 1.0 : -1.0]}
              direction={[-1, 0, 0]}
              length={0.62}
              color={accent}
              emissiveIntensity={2.4}
            />
          );
        })}
      </group>
    );
  }

  // 5. EVERYDAY PHYSICS / KITA BEDAH BRASS PIN-TUMBLER LOCK / P-TRAP / BATTERY / MICROWAVE
  const keySlide = sceneIndex >= 3 ? easeOutBack(clamp01(beatLocalFrame60 / 28), 1.15) : 0;
  return (
    <group position={[0, 1.05, 0]} rotation={[0, 0.28 + Math.sin(t * 0.5) * 0.08, 0]} scale={macroZoom}>
      <AnimatedPart frame60={assemblyF} order={0} stepFrames={8} durFrames={22} enterFrom={[0, -2.2, -1.6]}>
        <GlbNode node={nodes.Brass_Body_Rear} />
      </AnimatedPart>
      <AnimatedPart frame60={assemblyF} order={1} stepFrames={8} durFrames={22} enterFrom={[0, 2.8, 0]}>
        <GlbNode node={nodes.Pins_And_Springs} positionOffset={[0, keySlide * 0.14, 0]} />
      </AnimatedPart>
      <AnimatedPart frame60={assemblyF} order={2} stepFrames={8} durFrames={22} enterFrom={[-3.4, 0, 0]}>
        <GlbNode node={nodes.Brass_Key} positionOffset={[-1.4 + keySlide * 1.4, 0, 0]} />
      </AnimatedPart>
      <AnimatedPart
        frame60={assemblyF}
        order={3}
        stepFrames={8}
        durFrames={24}
        enterFrom={[0, 0, 3.2]}
        explodeOffset={[0, 2.25, -0.15]}
        explodeRot={[-0.12, 0, 0]}
        cutaway={cut}
      >
        <GlbNode node={nodes.Brass_Cover_Cutaway} />
      </AnimatedPart>
      {/* Glowing Shear-Line Plane */}
      <mesh position={[0, 0.34, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.5, 0.95]} />
        <meshBasicMaterial
          color={sceneIndex >= 4 ? "#10b981" : accent}
          transparent
          opacity={0.28 + cut * 0.24}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <FlowArrow3D
        position={[-0.6 + keySlide * 1.2, -0.85, 0.55]}
        direction={[1, 0, 0]}
        length={0.62}
        color={accent}
        emissiveIntensity={2.4}
      />
    </group>
  );
};
