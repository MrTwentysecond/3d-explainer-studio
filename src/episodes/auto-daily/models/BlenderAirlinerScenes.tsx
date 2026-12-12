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

interface BlenderAirlinerScenesProps {
  frame60: number;
  sceneIndex: number; // 0..5 -> 6 COMPLETELY DISTINCT HARD-CUT VISUAL SCENES!
  beatLocalFrame60: number; // 60fps frames elapsed since start of current scene
  accent: string;
}

const AIRLINER_GLB_URL = staticFile("models/airliner-kitabedah.glb");
const FARADAY_SLAB_GLB_URL = staticFile("models/faraday-cross-section.glb");

/**
 * Helper: renders a named mesh node from a Blender-sculpted GLB with cloned geometry
 * and crisp optional Kita Bedah silhouette outline.
 */
const GlbMeshNode: React.FC<{
  node: THREE.Object3D | undefined;
  rotationOffset?: [number, number, number];
  positionOffset?: [number, number, number];
  castShadow?: boolean;
}> = ({ node, rotationOffset = [0, 0, 0], positionOffset = [0, 0, 0], castShadow = true }) => {
  const cloned = useMemo(() => {
    if (!node) return null;
    const c = node.clone(true);
    c.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.castShadow = castShadow;
        m.receiveShadow = true;
      }
    });
    return c;
  }, [node, castShadow]);

  if (!cloned) return null;
  return (
    <group position={positionOffset} rotation={rotationOffset}>
      <primitive object={cloned} />
    </group>
  );
};

/**
 * SCENE 1 (Beat 1): 3D SCIENTIFIC SCALE SHOWDOWN — 200.000 AMPERE / 30.000°C vs MATAHARI (5.500°C)
 * Breaks visual fatigue completely by hard-cutting to a dedicated 3D infographic diorama!
 */
const ThermalComparisonScene: React.FC<{
  beatLocalFrame60: number;
  frame60: number;
  accent: string;
}> = ({ beatLocalFrame60, frame60, accent }) => {
  const t = frame60 / 60;
  const sunPop = easeOutBack(clamp01(beatLocalFrame60 / 26), 1.35);
  const boltRise = easeOutBack(clamp01((beatLocalFrame60 - 16) / 38), 1.25);

  const boltGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -1.6, 0),
      new THREE.Vector3(0.22, -0.7, 0.14),
      new THREE.Vector3(-0.24, 0.25, -0.15),
      new THREE.Vector3(0.26, 1.2, 0.12),
      new THREE.Vector3(-0.18, 2.2, -0.12),
      new THREE.Vector3(0.14, 3.1, 0.08),
      new THREE.Vector3(0, 3.85, 0),
    ]);
    return new THREE.TubeGeometry(curve, 36, 0.11, 10, false);
  }, []);

  return (
    <group position={[0, 0.65, 0]}>
      {/* Left Pedestal: Glowing 3D Solar Photosphere (5.500°C) */}
      <group position={[-1.45, -1.1, 0]} scale={sunPop}>
        {/* Studio plinth */}
        <mesh position={[0, -0.9, 0]} receiveShadow castShadow>
          <cylinderGeometry args={[0.98, 1.08, 0.34, 32]} />
          <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.5} />
        </mesh>
        {/* 5.500°C Scale Column Bar (Height = 1.0x) */}
        <mesh position={[0, -0.22, 0]} castShadow>
          <cylinderGeometry args={[0.42, 0.42, 1.0, 24]} />
          <meshStandardMaterial
            color="#f59e0b"
            emissive="#ea580c"
            emissiveIntensity={0.65}
            roughness={0.25}
          />
        </mesh>
        {/* Sculpted Glowing Sun Sphere + Solar Corona Rings */}
        <group position={[0, 0.85, 0]} rotation={[0, t * 0.7, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.78, 32, 24]} />
            <meshStandardMaterial
              color="#fde047"
              emissive="#f97316"
              emissiveIntensity={1.6}
              roughness={0.3}
              toneMapped={false}
            />
          </mesh>
          <mesh rotation={[Math.PI / 3, t * 0.8, 0]}>
            <torusGeometry args={[1.02, 0.035, 10, 40]} />
            <meshStandardMaterial
              color="#fed7aa"
              emissive="#f97316"
              emissiveIntensity={1.8}
              toneMapped={false}
            />
          </mesh>
        </group>
      </group>

      {/* Right Pedestal: Towering 5x Taller 30.000°C / 200.000A Plasma Lightning Column */}
      <group position={[1.38, -1.1, 0]}>
        <mesh position={[0, -0.9, 0]} receiveShadow castShadow>
          <cylinderGeometry args={[1.05, 1.15, 0.34, 32]} />
          <meshStandardMaterial color="#0f172a" roughness={0.35} metalness={0.55} />
        </mesh>
        {/* Rising 5x Thermal Plasma Core Column */}
        <group position={[0, -0.72, 0]} scale={[1, Math.max(0.05, boltRise), 1]}>
          <mesh position={[0, 2.35, 0]}>
            <cylinderGeometry args={[0.46, 0.56, 4.7, 28]} />
            <meshPhysicalMaterial
              color="#7dd3fc"
              emissive={accent}
              emissiveIntensity={1.25}
              transparent
              opacity={0.32}
              roughness={0.1}
            />
          </mesh>
          {/* Jagged High-Voltage Plasma Bolt Core surging inside cylinder */}
          <mesh geometry={boltGeo} position={[0, 1.65, 0]}>
            <meshStandardMaterial
              color="#ffffff"
              emissive="#38bdf8"
              emissiveIntensity={3.2}
              toneMapped={false}
            />
          </mesh>
          {/* 5 Pulsing Electromagnetic Ampere Rings climbing the column */}
          {[0.6, 1.5, 2.4, 3.3, 4.2].map((ry, idx) => (
            <mesh
              key={idx}
              position={[0, ry + Math.sin(t * 6 + idx) * 0.08, 0]}
              rotation={[Math.PI / 2, 0, t * (idx % 2 === 0 ? 2.2 : -2.2)]}
            >
              <torusGeometry args={[0.66, 0.032, 8, 32]} />
              <meshStandardMaterial
                color="#e0f2fe"
                emissive="#38bdf8"
                emissiveIntensity={2.4}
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
 * SCENE 2 (Beat 2): KITA BEDAH 3-LAYER MACRO MATERIAL ANATOMY SLAB (Blender GLB!)
 * Explodes the sculpted Aluminum Skin, real 3D Woven Copper Wire Mesh, and Composite Cabin Core
 * while electric current arcs skim safely across the top copper mesh!
 */
const FaradayCrossSectionScene: React.FC<{
  beatLocalFrame60: number;
  frame60: number;
  accent: string;
}> = ({ beatLocalFrame60, frame60, accent }) => {
  const { nodes } = useGLTF(FARADAY_SLAB_GLB_URL);
  const t = frame60 / 60;
  const explode = easeInOutCubic(clamp01((beatLocalFrame60 - 12) / 36));
  const enter = easeOutBack(clamp01(beatLocalFrame60 / 24), 1.25);

  // Electric current ribbons skimming horizontally across the top of the woven copper mesh
  const arcGeos = useMemo(() => {
    return [-0.75, 0.0, 0.75].map((zOff, i) => {
      const c = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.85, 0.45, zOff),
        new THREE.Vector3(-0.95, 0.56 + (i % 2) * 0.08, zOff + 0.14),
        new THREE.Vector3(0.0, 0.48, zOff - 0.14),
        new THREE.Vector3(0.95, 0.58, zOff + 0.1),
        new THREE.Vector3(1.85, 0.45, zOff),
      ]);
      return { curve: c, tube: new THREE.TubeGeometry(c, 24, 0.035, 8, false) };
    });
  }, []);

  return (
    <group
      position={[0, 1.1, 0]}
      rotation={[0.08, 0.58 + Math.sin(t * 0.6) * 0.12, 0]}
      scale={0.95 * enter}
    >
      {/* Layer 1 (Top): Sculpted Riveted Aluminum Outer Skin lifting cleanly */}
      <GlbMeshNode
        node={nodes.Layer_Aluminum_Skin}
        positionOffset={[0, 0.55 * explode, 0]}
      />
      {/* Layer 2 (Middle): Genuine Blender 3D Woven Copper Faraday Mesh */}
      <GlbMeshNode node={nodes.Layer_Copper_Mesh} positionOffset={[0, 0.05 * explode, 0]} />
      {/* Layer 3 (Bottom): Carbon Composite + Thermal Insulation Core dropping cleanly below */}
      <GlbMeshNode
        node={nodes.Layer_Cabin_Core}
        positionOffset={[0, -0.58 * explode, 0]}
      />

      {/* Emerald "0 VOLT" Shield Plane protecting the cabin core underneath */}
      <mesh position={[0, -0.08 - 0.25 * explode, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.15, 3.15]} />
        <meshBasicMaterial
          color="#10b981"
          transparent
          opacity={0.18 + 0.1 * Math.sin(t * 6)}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* High-Voltage Cyan Current Arcs & 3D Directional Arrows skimming across copper mesh */}
      {arcGeos.map((arc, idx) => {
        const u = (t * 0.95 + idx * 0.28) % 1;
        const pt = arc.curve.getPointAt(u);
        const tan = arc.curve.getTangentAt(u);
        return (
          <group key={idx} position={[0, 0.05 * explode, 0]}>
            <mesh geometry={arc.tube}>
              <meshStandardMaterial
                color="#e0f2fe"
                emissive={accent}
                emissiveIntensity={2.8}
                toneMapped={false}
              />
            </mesh>
            <FlowArrow3D
              position={[pt.x, pt.y + 0.06, pt.z]}
              direction={[tan.x, tan.y, tan.z]}
              length={0.52}
              color="#38bdf8"
              emissiveIntensity={2.5}
            />
          </group>
        );
      })}
    </group>
  );
};

/**
 * Main 6-Scene Hard-Cut Director for Aerospace Episodes (uses Blender 4.0 sculpted GLB assets!):
 *   - Scene 0: Staggered 14-part Blender GLB Airliner Assembly + Branching Lightning Strike
 *   - Scene 1: Hard-Cut -> 3D Thermal Comparison (Sun 5.500°C vs Lightning 30.000°C / 200.000A)
 *   - Scene 2: Hard-Cut -> Blender GLB 3-Layer Faraday Cross-Section Macro Slab
 *   - Scene 3: Hard-Cut -> Blender GLB Airliner Thick-Walled Cutaway + Protected Fuel Tank
 *   - Scene 4: Hard-Cut -> Tight Wingtip Macro + Static Wicks Corona Discharge Sparks
 *   - Scene 5: Hard-Cut -> Heroic Re-Assembly Click-Shut & Clear-Sky Flyaway
 */
export const BlenderAirlinerScenes: React.FC<BlenderAirlinerScenesProps> = ({
  frame60,
  sceneIndex,
  beatLocalFrame60,
  accent,
}) => {
  const { nodes } = useGLTF(AIRLINER_GLB_URL);
  const t = frame60 / 60;

  // Lightning bolt & Faraday flow tube geometries
  const fxGeos = useMemo(() => {
    const boltMain = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(2.9, 3.7, -0.35),
        new THREE.Vector3(3.45, 2.75, -0.15),
        new THREE.Vector3(3.02, 1.9, 0.18),
        new THREE.Vector3(3.58, 1.05, -0.1),
        new THREE.Vector3(3.22, 0.35, 0.08),
        new THREE.Vector3(3.34, -0.15, 0.0),
      ]),
      28,
      0.068,
      8,
      false
    );
    const boltFork = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(3.02, 1.9, 0.18),
        new THREE.Vector3(2.35, 1.3, 0.65),
        new THREE.Vector3(1.85, 0.9, 0.98),
      ]),
      10,
      0.032,
      6,
      false
    );

    const makeArc = (pts: THREE.Vector3[]) => {
      const curve = new THREE.CatmullRomCurve3(pts);
      return { curve, tube: new THREE.TubeGeometry(curve, 32, 0.026, 6, false) };
    };
    const faradayArcs = [
      makeArc([
        new THREE.Vector3(3.3, -0.12, 0),
        new THREE.Vector3(2.0, 0.68, 0),
        new THREE.Vector3(0.0, 0.72, 0),
        new THREE.Vector3(-1.8, 0.72, 0),
        new THREE.Vector3(-3.3, 1.9, 0),
      ]),
      makeArc([
        new THREE.Vector3(3.3, -0.12, 0.05),
        new THREE.Vector3(1.8, 0.12, 0.72),
        new THREE.Vector3(0.4, 0.02, 1.65),
        new THREE.Vector3(-0.35, 0.12, 2.85),
        new THREE.Vector3(-1.05, 0.62, 4.02),
      ]),
      makeArc([
        new THREE.Vector3(3.3, -0.12, -0.05),
        new THREE.Vector3(1.8, 0.12, -0.72),
        new THREE.Vector3(0.4, 0.02, -1.65),
        new THREE.Vector3(-0.35, 0.12, -2.85),
        new THREE.Vector3(-1.05, 0.62, -4.02),
      ]),
    ];

    const wickDischarges = [3.05, 3.32, 3.58, 3.82].map((zw, idx) => {
      const wx = -1.32 - idx * 0.07;
      const wy = 0.01 + idx * 0.028;
      const c = new THREE.CatmullRomCurve3([
        new THREE.Vector3(wx, wy, zw),
        new THREE.Vector3(wx - 0.55, wy + (idx % 2 === 0 ? 0.12 : -0.08), zw + 0.25),
        new THREE.Vector3(wx - 1.25, wy + (idx % 2 === 0 ? -0.06 : 0.15), zw + 0.55),
      ]);
      return new THREE.TubeGeometry(c, 12, 0.025, 6, false);
    });

    return { boltMain, boltFork, faradayArcs, wickDischarges };
  }, []);

  // === SCENE 1 (Beat 1): Dedicated 3D Thermal Comparison (Sun vs Lightning) ===
  if (sceneIndex === 1) {
    return (
      <ThermalComparisonScene
        beatLocalFrame60={beatLocalFrame60}
        frame60={frame60}
        accent={accent}
      />
    );
  }

  // === SCENE 2 (Beat 2): Dedicated Blender GLB 3-Layer Faraday Cross-Section Macro ===
  if (sceneIndex === 2) {
    return (
      <FaradayCrossSectionScene
        beatLocalFrame60={beatLocalFrame60}
        frame60={frame60}
        accent={accent}
      />
    );
  }

  // === SCENES 0, 3, 4, 5: BLENDER 4.0 SCULPTED AIRLINER GLB ===
  // Scene 0: Rapid staggered 1-by-1 assembly in first 2.5s!
  // Scene 3: Thick-walled cutaway lid lifted open exposing Faraday Cage + Cabin + Fuel Tank!
  // Scene 4: Tight macro on sculpted Wingtip + Static Wicks shooting sparks!
  // Scene 5: Smooth cutaway close click-shut into heroic flyaway!
  const assemblyFrame = sceneIndex === 0 ? frame60 : 9999;
  const cutawayAmount =
    sceneIndex === 3
      ? easeInOutCubic(clamp01(beatLocalFrame60 / 28))
      : sceneIndex === 5
        ? 1 - easeOutBack(clamp01(beatLocalFrame60 / 32), 1.15)
        : 0;

  const hoverY = Math.sin(t * 1.45) * 0.08;
  const bank = Math.sin(t * 1.1) * 0.065 * (1 - cutawayAmount * 0.65);
  const fanSpin = t * 24;
  const boltPulse =
    (sceneIndex === 0 && frame60 > 78) || sceneIndex === 3
      ? 0.55 + 0.45 * Math.pow(Math.max(0, Math.sin(t * 12)), 2)
      : 0;
  const sparkPulse = sceneIndex === 4 ? 0.65 + 0.35 * Math.abs(Math.sin(t * 18)) : 0;

  return (
    <group position={[0, 1.15 + hoverY, 0]} rotation={[0.02, 0.16, bank]}>
      {/* Part 0: Internal Cabin Skeleton (Floor + 10 Bulkhead Ribs) */}
      <AnimatedPart frame60={assemblyFrame} order={0} stepFrames={6} durFrames={20} enterFrom={[0, -2.5, 0]}>
        <GlbMeshNode node={nodes.Cabin_Skeleton} />
      </AnimatedPart>

      {/* Part 1: Under-Floor Baffled Wing-Box Fuel Tank */}
      <AnimatedPart
        frame60={assemblyFrame}
        order={1}
        stepFrames={6}
        durFrames={20}
        enterFrom={[0, -2.6, 1.2]}
        explodeOffset={[0, -0.22, 0]}
        cutaway={cutawayAmount}
      >
        <GlbMeshNode node={nodes.Fuel_Tank_Core} />
        {sceneIndex === 3 && (
          <mesh position={[0.08, -0.36, 0]}>
            <boxGeometry args={[1.54, 0.48, 1.16]} />
            <meshBasicMaterial
              color="#10b981"
              transparent
              opacity={0.28 * (0.7 + 0.3 * Math.sin(t * 7))}
              wireframe
            />
          </mesh>
        )}
      </AnimatedPart>

      {/* Part 2: 16 Contoured Passenger Seats */}
      <AnimatedPart frame60={assemblyFrame} order={2} stepFrames={6} durFrames={20} enterFrom={[0, 2.2, 0]}>
        <GlbMeshNode node={nodes.Cabin_Seats} />
      </AnimatedPart>

      {/* Part 3: Lower Thick-Walled Aluminum Belly Hull */}
      <AnimatedPart frame60={assemblyFrame} order={3} stepFrames={6} durFrames={20} enterFrom={[0, -2.4, 0]}>
        <GlbMeshNode node={nodes.Fuselage_Lower} />
      </AnimatedPart>

      {/* Part 4: True 3D Woven Copper Faraday Cage */}
      <AnimatedPart
        frame60={assemblyFrame}
        order={4}
        stepFrames={6}
        durFrames={20}
        enterFrom={[0, 2.5, 0]}
        explodeOffset={[0, 0.36, 0]}
        cutaway={cutawayAmount}
      >
        <GlbMeshNode node={nodes.Faraday_Cage} />
      </AnimatedPart>

      {/* Part 5: Sculpted Drooped Aerodynamic Nose + 6-Pane Cockpit Glass */}
      <AnimatedPart frame60={assemblyFrame} order={5} stepFrames={6} durFrames={20} enterFrom={[3.8, 0.4, 0]}>
        <GlbMeshNode node={nodes.Cockpit_Nose} />
      </AnimatedPart>

      {/* Part 6: Upswept Tail Empennage + NACA Vertical & Horizontal Stabilizers */}
      <AnimatedPart frame60={assemblyFrame} order={6} stepFrames={6} durFrames={20} enterFrom={[-3.8, 0.4, 0]}>
        <GlbMeshNode node={nodes.Tail_Empennage} />
      </AnimatedPart>

      {/* Part 7 & 8: Sculpted NACA Swept Wings with Blended Scimitar Winglets + Static Wicks */}
      <AnimatedPart frame60={assemblyFrame} order={7} stepFrames={6} durFrames={20} enterFrom={[0, -0.3, -4.4]}>
        <GlbMeshNode node={nodes.Wing_Left} />
      </AnimatedPart>
      <AnimatedPart frame60={assemblyFrame} order={8} stepFrames={6} durFrames={20} enterFrom={[0, -0.3, 4.4]}>
        <GlbMeshNode node={nodes.Wing_Right} />
      </AnimatedPart>

      {/* Part 9 & 10: Sculpted Turbofan Nacelles + Live Spinning 16-Blade Fans */}
      <AnimatedPart frame60={assemblyFrame} order={9} stepFrames={6} durFrames={20} enterFrom={[0.8, -2.2, -2.0]}>
        <GlbMeshNode node={nodes.Engine_Nacelle_L} />
        <group position={[0.89, -0.58, -1.56]} rotation={[fanSpin, 0, 0]}>
          <GlbMeshNode node={nodes.Engine_Fan_L} positionOffset={[-0.89, 0.58, 1.56]} />
        </group>
      </AnimatedPart>
      <AnimatedPart frame60={assemblyFrame} order={10} stepFrames={6} durFrames={20} enterFrom={[0.8, -2.2, 2.0]}>
        <GlbMeshNode node={nodes.Engine_Nacelle_R} />
        <group position={[0.89, -0.58, 1.56]} rotation={[-fanSpin, 0, 0]}>
          <GlbMeshNode node={nodes.Engine_Fan_R} positionOffset={[-0.89, 0.58, -1.56]} />
        </group>
      </AnimatedPart>

      {/* Part 11: Thick-Walled Lift-Open Cutaway Upper Roof with 3D Sculpted Windows */}
      <AnimatedPart
        frame60={assemblyFrame}
        order={11}
        stepFrames={6}
        durFrames={22}
        enterFrom={[0, 3.6, 0]}
        explodeOffset={[0, 1.58, 0]}
        explodeRot={[0.2, 0, 0]}
        cutaway={cutawayAmount}
      >
        <GlbMeshNode node={nodes.Fuselage_Upper_Cutaway} />
      </AnimatedPart>

      {/* === HDR-BLOOMED 3D JAGGED LIGHTNING STRIKE & FARADAY SKIN CURRENTS === */}
      {boltPulse > 0.05 && (
        <group>
          <mesh geometry={fxGeos.boltMain}>
            <meshStandardMaterial
              color="#ffffff"
              emissive="#7dd3fc"
              emissiveIntensity={4.2 * boltPulse}
              toneMapped={false}
            />
          </mesh>
          <mesh geometry={fxGeos.boltFork}>
            <meshStandardMaterial
              color="#e0f2fe"
              emissive="#38bdf8"
              emissiveIntensity={3.2 * boltPulse}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[3.34, -0.15, 0]} scale={0.75 + boltPulse * 0.65}>
            <sphereGeometry args={[0.22, 14, 14]} />
            <meshStandardMaterial
              color="#ffffff"
              emissive="#38bdf8"
              emissiveIntensity={4.0 * boltPulse}
              toneMapped={false}
            />
          </mesh>
          {fxGeos.faradayArcs.map((arc, idx) => (
            <group key={idx}>
              <mesh geometry={arc.tube}>
                <meshStandardMaterial
                  color="#bae6fd"
                  emissive={accent}
                  emissiveIntensity={2.6 * boltPulse}
                  transparent
                  opacity={0.85}
                  toneMapped={false}
                />
              </mesh>
              {[0.2, 0.55, 0.85].map((off, k) => {
                const u = (t * 1.05 + off + idx * 0.17) % 1;
                const pt = arc.curve.getPointAt(u);
                const tan = arc.curve.getTangentAt(u);
                return (
                  <FlowArrow3D
                    key={k}
                    position={[pt.x, pt.y, pt.z]}
                    direction={[tan.x, tan.y, tan.z]}
                    length={0.48}
                    color="#38bdf8"
                    emissiveIntensity={2.6}
                  />
                );
              })}
            </group>
          ))}
        </group>
      )}

      {/* === SCENE 4 MACRO: STATIC WICK CORONA DISCHARGE ARCS & SPARKS === */}
      {sparkPulse > 0.05 && (
        <group>
          {fxGeos.wickDischarges.map((dGeo, idx) => (
            <mesh key={idx} geometry={dGeo}>
              <meshStandardMaterial
                color="#ffffff"
                emissive="#38bdf8"
                emissiveIntensity={3.8 * sparkPulse}
                toneMapped={false}
              />
            </mesh>
          ))}
          {[3.05, 3.32, 3.58, 3.82].map((zw, idx) => (
            <mesh
              key={idx}
              position={[-1.34 - idx * 0.07, 0.01 + idx * 0.028, zw]}
              scale={0.8 + sparkPulse * 0.75}
            >
              <octahedronGeometry args={[0.075, 0]} />
              <meshStandardMaterial
                color="#ffffff"
                emissive="#38bdf8"
                emissiveIntensity={4.0 * sparkPulse}
                toneMapped={false}
              />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
};
