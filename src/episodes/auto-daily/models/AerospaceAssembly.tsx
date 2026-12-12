import React, { useMemo } from "react";
import * as THREE from "three";
import {
  AnimatedPart,
  FlowArrow3D,
  TechOutline,
  easeInOutCubic,
} from "../assemblyUtils";
import {
  createAircraftSkinTexture,
  createCopperMeshTexture,
  createPanelMetalTexture,
  mulberry32,
} from "../studioTextures";

interface AerospaceAssemblyProps {
  frame60: number;
  sceneIndex: number;
  cutaway: number;
  action: number;
  accent: string;
}

/**
 * High-craftsmanship multi-part Commercial Airliner (~30+ individual sculpted sub-parts)
 * built piece-by-piece in the "Kita Bedah" anatomical cutaway style:
 *   - LatheGeometry nose radome & tapered tailcone
 *   - Split lower belly + lift-open upper cutaway fuselage hatch with window & rivet livery
 *   - Woven copper Faraday lightning cage + 10 curved structural bulkhead ribs
 *   - Dual passenger seat rows, cockpit instrument deck, & central baffled wing-box fuel tank
 *   - Extruded beveled swept wings, flap track fairings, curved scimitar winglets & 10 static wicks
 *   - Twin sculpted LatheGeometry turbofan nacelles with 14 spinning titanium blades + inner core
 *   - Branching 3D TubeGeometry lightning bolts, Faraday skin-current ribbons & static discharge sparks
 */
export const AerospaceAssembly: React.FC<AerospaceAssemblyProps> = ({
  frame60,
  sceneIndex,
  cutaway,
  action,
  accent,
}) => {
  const skinTex = useMemo(() => createAircraftSkinTexture(accent), [accent]);
  const copperTex = useMemo(() => createCopperMeshTexture(), []);
  const wingMetalTex = useMemo(() => createPanelMetalTexture(14, "#dbe4ee"), []);
  const darkMetalTex = useMemo(() => createPanelMetalTexture(28, "#64748b"), []);

  // 1. Sculpted LatheGeometry Nosecone & Tailcone
  const geometries = useMemo(() => {
    const nosePts = [
      new THREE.Vector2(0.62, 0.0),
      new THREE.Vector2(0.615, 0.18),
      new THREE.Vector2(0.57, 0.48),
      new THREE.Vector2(0.47, 0.85),
      new THREE.Vector2(0.32, 1.18),
      new THREE.Vector2(0.15, 1.44),
      new THREE.Vector2(0.0, 1.54),
    ];
    const noseGeo = new THREE.LatheGeometry(nosePts, 32);

    const tailPts = [
      new THREE.Vector2(0.62, 0.0),
      new THREE.Vector2(0.58, 0.35),
      new THREE.Vector2(0.46, 0.78),
      new THREE.Vector2(0.30, 1.18),
      new THREE.Vector2(0.14, 1.50),
      new THREE.Vector2(0.08, 1.58),
    ];
    const tailGeo = new THREE.LatheGeometry(tailPts, 28);

    // Split Fuselage Shells: lower belly [0..PI], upper cutaway hatch [PI..2PI]
    const lowerShellGeo = new THREE.CylinderGeometry(0.62, 0.62, 3.7, 32, 1, true, 0, Math.PI);
    const upperShellGeo = new THREE.CylinderGeometry(
      0.626,
      0.626,
      3.7,
      32,
      1,
      true,
      Math.PI,
      Math.PI
    );
    const faradayMeshGeo = new THREE.CylinderGeometry(
      0.595,
      0.595,
      3.62,
      28,
      1,
      true,
      Math.PI * 0.88,
      Math.PI * 1.24
    );

    // Sculpted Tapered Swept Wings (ExtrudeGeometry with aerodynamic bevels)
    const makeWingGeo = (side: 1 | -1) => {
      const s = new THREE.Shape();
      // 2D shape in XY, rotated [-PI/2, 0, 0] -> world (x, z_extrude, -y)
      // So y = -side * span maps to world z = side * span
      const zRoot = -side * 0.42;
      const zTip = -side * 3.85;
      s.moveTo(0.92, zRoot);
      s.lineTo(-0.42, zTip);
      s.lineTo(-1.06, zTip);
      s.lineTo(-0.78, zRoot);
      s.closePath();
      return new THREE.ExtrudeGeometry(s, {
        depth: 0.09,
        bevelEnabled: true,
        bevelThickness: 0.035,
        bevelSize: 0.04,
        bevelSegments: 3,
      });
    };
    const leftWingGeo = makeWingGeo(-1);
    const rightWingGeo = makeWingGeo(1);

    // Swept Scimitar Winglet
    const wlShape = new THREE.Shape();
    wlShape.moveTo(0.0, 0.0);
    wlShape.lineTo(-0.56, 0.0);
    wlShape.lineTo(-0.88, 0.78);
    wlShape.lineTo(-0.56, 0.82);
    wlShape.closePath();
    const wingletGeo = new THREE.ExtrudeGeometry(wlShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
    });

    // Swept Vertical Tail Fin (Stabilizer)
    const vTailShape = new THREE.Shape();
    vTailShape.moveTo(0.55, 0.0);
    vTailShape.lineTo(-0.78, 0.0);
    vTailShape.lineTo(-1.55, 1.58);
    vTailShape.lineTo(-0.88, 1.62);
    vTailShape.closePath();
    const vTailGeo = new THREE.ExtrudeGeometry(vTailShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 2,
    });

    // Swept Horizontal Tail Stabilizers
    const makeHTail = (side: 1 | -1) => {
      const s = new THREE.Shape();
      const z0 = -side * 0.22;
      const z1 = -side * 1.48;
      s.moveTo(0.32, z0);
      s.lineTo(-0.42, z1);
      s.lineTo(-0.82, z1);
      s.lineTo(-0.48, z0);
      s.closePath();
      return new THREE.ExtrudeGeometry(s, {
        depth: 0.05,
        bevelEnabled: true,
        bevelThickness: 0.018,
        bevelSize: 0.018,
        bevelSegments: 2,
      });
    };
    const leftHTailGeo = makeHTail(-1);
    const rightHTailGeo = makeHTail(1);

    // Sculpted Turbofan Engine Nacelle Cowling (LatheGeometry with rounded lip)
    const nacPts = [
      new THREE.Vector2(0.27, 0.0),
      new THREE.Vector2(0.34, 0.12),
      new THREE.Vector2(0.365, 0.45),
      new THREE.Vector2(0.355, 0.88),
      new THREE.Vector2(0.28, 1.24),
      new THREE.Vector2(0.22, 1.24),
      new THREE.Vector2(0.25, 0.14),
      new THREE.Vector2(0.27, 0.0),
    ];
    const nacelleGeo = new THREE.LatheGeometry(nacPts, 24);

    // Central Trapezoidal Wing-Box Fuel Tank
    const tankShape = new THREE.Shape();
    tankShape.moveTo(0.68, -0.48);
    tankShape.lineTo(0.68, 0.48);
    tankShape.lineTo(-0.65, 0.48);
    tankShape.lineTo(-0.65, -0.48);
    tankShape.closePath();
    const fuelTankGeo = new THREE.ExtrudeGeometry(tankShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    });

    // Branching 3D Jagged Lightning Bolt descending visibly inside 9:16 frame onto nose radome
    const boltMainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.85, 3.85, -0.45),
      new THREE.Vector3(3.38, 2.95, -0.18),
      new THREE.Vector3(2.96, 2.1, 0.2),
      new THREE.Vector3(3.52, 1.32, -0.12),
      new THREE.Vector3(3.12, 0.65, 0.1),
      new THREE.Vector3(3.25, 0.06, 0.0),
    ]);
    const boltMainGeo = new THREE.TubeGeometry(boltMainCurve, 28, 0.065, 8, false);

    const boltFork1 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.96, 2.1, 0.2),
      new THREE.Vector3(2.35, 1.55, 0.62),
      new THREE.Vector3(1.82, 1.15, 0.95),
    ]);
    const boltFork1Geo = new THREE.TubeGeometry(boltFork1, 10, 0.032, 6, false);

    const boltFork2 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(3.52, 1.32, -0.12),
      new THREE.Vector3(4.12, 0.88, -0.58),
      new THREE.Vector3(4.55, 0.52, -0.88),
    ]);
    const boltFork2Geo = new THREE.TubeGeometry(boltFork2, 10, 0.028, 6, false);

    // 4 Curved 3D Faraday Skin-Current Paths hugging the outer shell from nose -> wingtips & tail
    const makeCurrentArc = (pts: THREE.Vector3[]) => {
      const c = new THREE.CatmullRomCurve3(pts);
      return {
        curve: c,
        tube: new THREE.TubeGeometry(c, 32, 0.024, 6, false),
      };
    };

    const faradayArcs = [
      // Top crown arc to vertical tail static wick
      makeCurrentArc([
        new THREE.Vector3(3.22, 0.06, 0.0),
        new THREE.Vector3(2.15, 0.68, 0.0),
        new THREE.Vector3(0.4, 0.72, 0.0),
        new THREE.Vector3(-1.45, 0.72, 0.0),
        new THREE.Vector3(-3.35, 1.55, 0.0),
      ]),
      // Port side arc sweeping out across left wing to left static wicks
      makeCurrentArc([
        new THREE.Vector3(3.22, 0.02, -0.05),
        new THREE.Vector3(1.85, 0.25, -0.68),
        new THREE.Vector3(0.45, 0.05, -1.45),
        new THREE.Vector3(-0.35, 0.08, -2.75),
        new THREE.Vector3(-1.12, 0.55, -3.92),
      ]),
      // Starboard side arc sweeping out across right wing to right static wicks
      makeCurrentArc([
        new THREE.Vector3(3.22, 0.02, 0.05),
        new THREE.Vector3(1.85, 0.25, 0.68),
        new THREE.Vector3(0.45, 0.05, 1.45),
        new THREE.Vector3(-0.35, 0.08, 2.75),
        new THREE.Vector3(-1.12, 0.55, 3.92),
      ]),
      // Lower fuselage arc to tail cone
      makeCurrentArc([
        new THREE.Vector3(3.22, -0.06, 0.0),
        new THREE.Vector3(1.75, -0.66, 0.0),
        new THREE.Vector3(-0.2, -0.70, 0.0),
        new THREE.Vector3(-2.1, -0.58, 0.0),
        new THREE.Vector3(-3.55, -0.05, 0.0),
      ]),
    ];

    // Static Wick Discharge Arcs shooting off wingtips & tail trailing edge
    const dischargeCurves = [
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.12, -0.1, -3.88),
        new THREE.Vector3(-1.72, -0.02, -4.35),
        new THREE.Vector3(-2.35, 0.14, -4.72),
      ]),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.12, -0.1, 3.88),
        new THREE.Vector3(-1.72, -0.02, 4.35),
        new THREE.Vector3(-2.35, 0.14, 4.72),
      ]),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-3.45, 1.45, 0.0),
        new THREE.Vector3(-4.15, 1.65, 0.18),
        new THREE.Vector3(-4.75, 1.52, -0.14),
      ]),
    ];
    const dischargeGeos = dischargeCurves.map(
      (c) => new THREE.TubeGeometry(c, 12, 0.024, 6, false)
    );

    return {
      noseGeo,
      tailGeo,
      lowerShellGeo,
      upperShellGeo,
      faradayMeshGeo,
      leftWingGeo,
      rightWingGeo,
      wingletGeo,
      vTailGeo,
      leftHTailGeo,
      rightHTailGeo,
      nacelleGeo,
      fuelTankGeo,
      boltMainGeo,
      boltFork1Geo,
      boltFork2Geo,
      faradayArcs,
      dischargeGeos,
    };
  }, []);

  // Stylized high-altitude thundercloud banks strictly above the horizon (never occluding foreground!)
  const clouds = useMemo(() => {
    const rand = mulberry32(808);
    return [
      { pos: [2.8, 4.15, -1.2], scale: 1.15, dark: true },
      { pos: [-3.8, 4.35, -3.6], scale: 1.1, dark: true },
      { pos: [-6.5, 3.4, -7.2], scale: 1.35, dark: false },
    ].map((c) => ({
      ...c,
      puffs: Array.from({ length: 7 }, () => ({
        ox: (rand() - 0.5) * 2.2,
        oy: (rand() - 0.5) * 0.35,
        oz: (rand() - 0.5) * 1.1,
        r: 0.42 + rand() * 0.28,
      })),
    }));
  }, []);

  const t = frame60 / 60;
  const cut = easeInOutCubic(cutaway);
  const fanSpin = t * 24;
  // Subtle organic flight micro-motion (pitch + bank + wing flex) so never frozen/stiff
  const bank = Math.sin(t * 1.15) * 0.065 * (1 - cut * 0.55);
  const pitch = Math.cos(t * 0.85) * 0.028;
  const hoverY = Math.sin(t * 1.4) * 0.09;

  // Lightning strike activity: bright strike pulses during Hook, Conflict, and Resolution
  const strikeActive = frame60 > 75 && (sceneIndex === 0 || sceneIndex === 1 || sceneIndex === 2 || sceneIndex === 3 || sceneIndex === 4);
  const boltPulse = strikeActive
    ? 0.45 + 0.55 * Math.pow(Math.max(0, Math.sin(t * 11.5)), 2)
    : 0;
  const dischargePulse = sceneIndex >= 3 ? 0.55 + 0.45 * Math.abs(Math.sin(t * 15)) : boltPulse * 0.6;

  // Structural fuselage bulkhead X coordinates
  const ribPositions = [-1.75, -1.38, -1.0, -0.62, -0.24, 0.14, 0.52, 0.9, 1.28, 1.62];

  return (
    <group position={[0, 1.15 + hoverY, 0]} rotation={[pitch, 0.18, bank]}>
      {/* === PART 0: INTERNAL STRUCTURAL FLOOR DECK & KEEL BEAM === */}
      <AnimatedPart
        frame60={frame60}
        order={0}
        enterFrom={[0, -2.8, 0]}
        enterRot={[0, 0, 0]}
      >
        <mesh position={[-0.1, -0.14, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.62, 0.055, 1.06]} />
          <meshStandardMaterial
            color="#475569"
            roughness={0.55}
            metalness={0.45}
            transparent={cut > 0.15}
            opacity={1 - cut * 0.58}
          />
        </mesh>
        {/* Center aisle strip */}
        <mesh position={[-0.1, -0.105, 0]}>
          <boxGeometry args={[3.5, 0.015, 0.24]} />
          <meshStandardMaterial color="#1e3a5f" roughness={0.8} />
        </mesh>
        {/* Twin under-floor keel I-beams */}
        {[-0.24, 0.24].map((z) => (
          <mesh key={z} position={[-0.1, -0.34, z]}>
            <boxGeometry args={[3.4, 0.26, 0.06]} />
            <meshStandardMaterial color="#64748b" roughness={0.4} metalness={0.6} />
          </mesh>
        ))}
      </AnimatedPart>

      {/* === PART 1: 10 CURVED ALUMINUM STRUCTURAL BULKHEAD RIBS === */}
      <AnimatedPart
        frame60={frame60}
        order={1}
        enterFrom={[0, 2.4, 0]}
        enterRot={[0, 0.15, 0]}
      >
        {ribPositions.map((rx, idx) => (
          <mesh key={idx} position={[rx, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.565, 0.022, 8, 28]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.35} metalness={0.65} />
          </mesh>
        ))}
      </AnimatedPart>

      {/* === PART 2: CENTRAL WING-BOX FUEL TANK (SAFELY UNDER CABIN FLOOR — ZERO CLIPPING) === */}
      <AnimatedPart
        frame60={frame60}
        order={2}
        enterFrom={[0, -2.5, 1.6]}
        enterRot={[0.2, 0, 0]}
        explodeOffset={[0, -0.08, 0]}
        cutaway={cut}
      >
        <group position={[0.08, -0.52, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <mesh geometry={geometries.fuelTankGeo}>
            <meshStandardMaterial
              color="#f59e0b"
              emissive={sceneIndex === 3 ? "#fbbf24" : "#d97706"}
              emissiveIntensity={sceneIndex === 3 ? 1.1 : 0.45}
              roughness={0.28}
              metalness={0.32}
            />
            <TechOutline geometry={geometries.fuelTankGeo} color="#78350f" opacity={0.75} />
          </mesh>
        </group>
        {/* Wing-root auxiliary fuel cells + metallic fuel pipes (revealed cleanly during cutaway) */}
        {cut > 0.12 &&
          [-1, 1].map((side) => (
            <group key={side}>
              <mesh position={[0.04, -0.17, side * 1.05]} rotation={[0, side * -0.22, 0]}>
                <boxGeometry args={[0.68, 0.08, 0.88]} />
                <meshStandardMaterial
                  color="#fbbf24"
                  emissive="#f59e0b"
                  emissiveIntensity={0.75 * cut}
                  roughness={0.3}
                  metalness={0.25}
                />
              </mesh>
              <mesh position={[0.28, -0.24, side * 0.72]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.025, 0.025, 0.7, 10]} />
                <meshStandardMaterial color="#cbd5e1" roughness={0.25} metalness={0.78} />
              </mesh>
            </group>
          ))}
        {/* Protective Emerald "ZERO SPARK" Safety Aura during Conflict Beat */}
        {cut > 0.25 && (
          <mesh position={[0.08, -0.34, 0]}>
            <boxGeometry args={[1.5, 0.42, 1.12]} />
            <meshBasicMaterial
              color="#10b981"
              transparent
              opacity={0.22 * cut * (0.7 + 0.3 * Math.sin(t * 6))}
              wireframe
            />
          </mesh>
        )}
      </AnimatedPart>

      {/* === PART 3: PASSENGER CABIN SEATS & COCKPIT INSTRUMENT CONSOLE === */}
      <AnimatedPart
        frame60={frame60}
        order={3}
        enterFrom={[0, 2.2, 0]}
        enterRot={[0, 0, 0]}
      >
        {/* 8 Rows of Sculpted Passenger Seat Pairs (Left + Right of Aisle) */}
        {[-1.45, -1.05, -0.65, -0.25, 0.15, 0.55, 0.95, 1.35].map((sx, rIdx) => (
          <group key={rIdx}>
            {[-0.29, 0.29].map((sz, sIdx) => (
              <group key={sIdx} position={[sx, 0.02, sz]}>
                {/* Seat cushion */}
                <mesh position={[0.05, -0.04, 0]}>
                  <boxGeometry args={[0.2, 0.06, 0.26]} />
                  <meshStandardMaterial color="#1e40af" roughness={0.75} />
                </mesh>
                {/* Reclined seat backrest + yellow headrest cap */}
                <mesh position={[-0.04, 0.09, 0]} rotation={[0, 0, 0.16]}>
                  <boxGeometry args={[0.06, 0.24, 0.26]} />
                  <meshStandardMaterial color="#1d4ed8" roughness={0.72} />
                </mesh>
                <mesh position={[-0.06, 0.21, 0]}>
                  <boxGeometry args={[0.065, 0.05, 0.22]} />
                  <meshStandardMaterial color="#facc15" roughness={0.6} />
                </mesh>
              </group>
            ))}
          </group>
        ))}
        {/* Cockpit Glare Shield + Glowing Avionics Screens */}
        <group position={[2.02, 0.02, 0]}>
          <mesh>
            <boxGeometry args={[0.38, 0.18, 0.68]} />
            <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.35} />
          </mesh>
          <mesh position={[-0.19, 0.02, 0]}>
            <boxGeometry args={[0.02, 0.11, 0.56]} />
            <meshStandardMaterial
              color="#38bdf8"
              emissive="#0ea5e9"
              emissiveIntensity={1.2}
            />
          </mesh>
        </group>
      </AnimatedPart>

      {/* === PART 4: LOWER ALUMINUM BELLY SHELL & WING-ROOT FAIRING === */}
      <AnimatedPart
        frame60={frame60}
        order={4}
        enterFrom={[0, -2.6, 0]}
        enterRot={[0, 0, 0]}
      >
        <mesh
          geometry={geometries.lowerShellGeo}
          position={[-0.1, 0, 0]}
          rotation={[0, 0, -Math.PI / 2]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            map={wingMetalTex}
            color="#cbd5e1"
            roughness={0.34}
            metalness={0.44}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Sculpted Aerodynamic Belly Wing-Box Fairing */}
        <mesh position={[0.08, -0.56, 0]} scale={[1.3, 0.35, 0.72]} castShadow>
          <sphereGeometry args={[0.85, 24, 16]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.35} metalness={0.4} />
        </mesh>
        {/* Twin Belly Blade Antennas */}
        {[-0.85, 0.95].map((ax) => (
          <mesh key={ax} position={[ax, -0.72, 0]} rotation={[0, 0, -0.3]}>
            <boxGeometry args={[0.16, 0.18, 0.02]} />
            <meshStandardMaterial color="#334155" roughness={0.4} metalness={0.6} />
          </mesh>
        ))}
      </AnimatedPart>

      {/* === PART 5: WOVEN COPPER FARADAY MESH CAGE (REVEALED IN CUTAWAY!) === */}
      <AnimatedPart
        frame60={frame60}
        order={5}
        enterFrom={[0, 2.5, 0]}
        enterRot={[0, 0, 0]}
        explodeOffset={[0, 0.42, 0]}
        cutaway={cut}
      >
        <mesh
          geometry={geometries.faradayMeshGeo}
          position={[-0.1, 0, 0]}
          rotation={[0, 0, -Math.PI / 2]}
        >
          <meshStandardMaterial
            map={copperTex}
            color="#f59e0b"
            emissive="#f59e0b"
            emissiveIntensity={0.35 + cut * 0.65 + boltPulse * 0.7}
            roughness={0.28}
            metalness={0.72}
            transparent
            opacity={0.35 + cut * 0.55}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        {/* Copper longitudinal conductive bus bars along Faraday crown */}
        {[-0.36, 0, 0.36].map((zOff, i) => (
          <mesh
            key={i}
            position={[-0.1, Math.sqrt(0.36 - zOff * zOff) + 0.02, zOff]}
            rotation={[0, 0, Math.PI / 2]}
          >
            <cylinderGeometry args={[0.014, 0.014, 3.65, 8]} />
            <meshStandardMaterial
              color="#fbbf24"
              emissive="#f59e0b"
              emissiveIntensity={0.6 + boltPulse * 1.4}
              metalness={0.85}
              roughness={0.2}
            />
          </mesh>
        ))}
      </AnimatedPart>

      {/* === PART 6: SCULPTED RADAR NOSECONE + MULTI-PANE COCKPIT WINDSHIELD === */}
      <AnimatedPart
        frame60={frame60}
        order={6}
        enterFrom={[3.8, 0.4, 0]}
        enterRot={[0, 0, -0.15]}
      >
        {/* Tapered Aerodynamic Nosecone */}
        <mesh
          geometry={geometries.noseGeo}
          position={[1.75, 0, 0]}
          rotation={[0, 0, -Math.PI / 2]}
          castShadow
        >
          <meshStandardMaterial
            map={wingMetalTex}
            color="#f1f5f9"
            roughness={0.28}
            metalness={0.38}
          />
          <TechOutline geometry={geometries.noseGeo} thresholdAngle={35} opacity={0.35} />
        </mesh>
        {/* Dark Weather-Radar Radome Tip Ring (flush on radome seam) */}
        <mesh position={[2.92, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.315, 0.014, 8, 24]} />
          <meshStandardMaterial color="#334155" roughness={0.4} metalness={0.5} />
        </mesh>
        {/* 6-Pane Wrapped Cockpit Windshield sitting cleanly flush on nosecone forehead */}
        {[
          { p: [2.46, 0.31, 0.14], r: [0.16, 0.32, -0.52], w: 0.25, h: 0.17 },
          { p: [2.46, 0.31, -0.14], r: [-0.16, -0.32, -0.52], w: 0.25, h: 0.17 },
          { p: [2.27, 0.31, 0.39], r: [0.22, 0.92, -0.34], w: 0.24, h: 0.16 },
          { p: [2.27, 0.31, -0.39], r: [-0.22, -0.92, -0.34], w: 0.24, h: 0.16 },
          { p: [2.04, 0.31, 0.51], r: [0.16, 1.32, -0.18], w: 0.22, h: 0.15 },
          { p: [2.04, 0.31, -0.51], r: [-0.16, -1.32, -0.18], w: 0.22, h: 0.15 },
        ].map((pane, idx) => (
          <mesh
            key={idx}
            position={pane.p as [number, number, number]}
            rotation={pane.r as [number, number, number]}
          >
            <boxGeometry args={[pane.w, pane.h, 0.06]} />
            <meshPhysicalMaterial
              color="#0f172a"
              roughness={0.08}
              metalness={0.25}
              clearcoat={1}
              clearcoatRoughness={0.05}
            />
          </mesh>
        ))}
      </AnimatedPart>

      {/* === PART 7: SCULPTED TAILCONE & VERTICAL + HORIZONTAL STABILIZERS === */}
      <AnimatedPart
        frame60={frame60}
        order={7}
        enterFrom={[-3.8, 0.5, 0]}
        enterRot={[0, 0, 0.12]}
      >
        {/* Tapered Tailcone */}
        <mesh
          geometry={geometries.tailGeo}
          position={[-1.95, 0, 0]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
        >
          <meshStandardMaterial
            map={wingMetalTex}
            color="#e2e8f0"
            roughness={0.32}
            metalness={0.42}
          />
          <TechOutline geometry={geometries.tailGeo} thresholdAngle={35} opacity={0.35} />
        </mesh>
        {/* APU Exhaust Metallic Nozzle */}
        <mesh position={[-3.53, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.075, 0.09, 0.16, 16]} />
          <meshStandardMaterial color="#334155" roughness={0.3} metalness={0.85} />
        </mesh>
        {/* Swept Vertical Tail Fin with Livery & Edge Contour */}
        <mesh geometry={geometries.vTailGeo} position={[-2.05, 0.32, -0.04]} castShadow>
          <meshStandardMaterial color={accent} roughness={0.28} metalness={0.35} />
          <TechOutline geometry={geometries.vTailGeo} color="#0f172a" opacity={0.65} />
        </mesh>
        {/* Vertical Tail Yellow Livery Accent Stripe (zero z-fighting) */}
        <mesh position={[-2.62, 1.15, 0]} rotation={[0, 0, 0.42]}>
          <boxGeometry args={[0.78, 0.12, 0.155]} />
          <meshStandardMaterial color="#facc15" roughness={0.35} metalness={0.2} />
        </mesh>
        {/* Left & Right Swept Horizontal Tail Stabilizers */}
        <mesh
          geometry={geometries.leftHTailGeo}
          position={[-2.62, 0.08, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          castShadow
        >
          <meshStandardMaterial map={wingMetalTex} color="#cbd5e1" roughness={0.32} metalness={0.48} />
          <TechOutline geometry={geometries.leftHTailGeo} opacity={0.5} />
        </mesh>
        <mesh
          geometry={geometries.rightHTailGeo}
          position={[-2.62, 0.08, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          castShadow
        >
          <meshStandardMaterial map={wingMetalTex} color="#cbd5e1" roughness={0.32} metalness={0.48} />
          <TechOutline geometry={geometries.rightHTailGeo} opacity={0.5} />
        </mesh>
      </AnimatedPart>

      {/* === PART 8 & 9: SCULPTED SWEPT AIRFOIL WINGS + FLAP FAIRINGS + SCIMITAR WINGLETS === */}
      {([-1, 1] as const).map((side, idx) => (
        <AnimatedPart
          key={side}
          frame60={frame60}
          order={8 + idx}
          enterFrom={[0, -0.4, side * 4.5]}
          enterRot={[side * 0.22, 0, 0]}
        >
          <group rotation={[side * (0.045 + Math.sin(t * 2.2) * 0.015), 0, 0]}>
            {/* Main Beveled Swept Wing */}
            <mesh
              geometry={side === -1 ? geometries.leftWingGeo : geometries.rightWingGeo}
              position={[0.1, -0.22, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial
                map={wingMetalTex}
                color="#e2e8f0"
                roughness={0.3}
                metalness={0.48}
              />
              <TechOutline
                geometry={side === -1 ? geometries.leftWingGeo : geometries.rightWingGeo}
                opacity={0.5}
              />
            </mesh>
            {/* 3 Sculpted Under-Wing Flap Track Fairings (Canoe Pods) */}
            {[1.25, 2.15, 3.05].map((zSpan, fIdx) => (
              <mesh
                key={fIdx}
                position={[-0.68 - fIdx * 0.14, -0.27, side * zSpan]}
                rotation={[0, 0, Math.PI / 2]}
              >
                <capsuleGeometry args={[0.045, 0.42, 6, 10]} />
                <meshStandardMaterial color="#94a3b8" roughness={0.35} metalness={0.55} />
              </mesh>
            ))}
            {/* Curved Swept Scimitar Winglet */}
            <mesh
              geometry={geometries.wingletGeo}
              position={[-0.36, -0.18, side * 3.85]}
              rotation={[side * -0.22, 0, 0]}
              castShadow
            >
              <meshStandardMaterial color={accent} roughness={0.28} metalness={0.35} />
              <TechOutline geometry={geometries.wingletGeo} opacity={0.65} />
            </mesh>
            {/* Wingtip Navigation Light (Port=Red, Starboard=Green) */}
            <mesh position={[-0.4, -0.16, side * 3.88]}>
              <sphereGeometry args={[0.055, 10, 10]} />
              <meshStandardMaterial
                color={side === -1 ? "#ef4444" : "#22c55e"}
                emissive={side === -1 ? "#ef4444" : "#22c55e"}
                emissiveIntensity={2.2}
                toneMapped={false}
              />
            </mesh>
            {/* === STATIC WICK NEEDLE ARRAYS ON WINGTIP TRAILING EDGE === */}
            {[3.15, 3.42, 3.68, 3.86].map((zWick, wIdx) => (
              <group key={wIdx} position={[-1.08, -0.17 + wIdx * 0.02, side * zWick]}>
                <mesh rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.012, 0.018, 0.34, 8]} />
                  <meshStandardMaterial
                    color="#facc15"
                    emissive={sceneIndex >= 4 ? "#38bdf8" : "#f59e0b"}
                    emissiveIntensity={sceneIndex >= 4 ? 1.8 : 0.4}
                    metalness={0.85}
                    roughness={0.2}
                  />
                </mesh>
                {/* Glowing Corona Discharge Spark at Needle Tip */}
                {dischargePulse > 0.1 && (
                  <mesh position={[-0.2, 0, 0]} scale={0.7 + dischargePulse * 0.7}>
                    <octahedronGeometry args={[0.055, 0]} />
                    <meshStandardMaterial
                      color="#e0f2fe"
                      emissive="#38bdf8"
                      emissiveIntensity={3.0 * dischargePulse}
                      toneMapped={false}
                    />
                  </mesh>
                )}
              </group>
            ))}
          </group>
        </AnimatedPart>
      ))}

      {/* === PART 10 & 11: TWIN HIGH-DETAIL SCULPTED TURBOFAN ENGINES === */}
      {([-1, 1] as const).map((side, idx) => (
        <AnimatedPart
          key={side}
          frame60={frame60}
          order={10 + idx}
          enterFrom={[0.8, -2.4, side * 2.2]}
          enterRot={[0, 0, 0.18]}
        >
          <group position={[0.45, -0.58, side * 1.58]}>
            {/* Aerodynamic Wing Pylon Mount Strut (100% flush under wing) */}
            <mesh position={[-0.18, 0.2, 0]} rotation={[0, 0, -0.1]} castShadow>
              <boxGeometry args={[0.8, 0.16, 0.12]} />
              <meshStandardMaterial color="#94a3b8" roughness={0.35} metalness={0.55} />
            </mesh>
            {/* Sculpted LatheGeometry Nacelle Inlet Cowling */}
            <mesh
              geometry={geometries.nacelleGeo}
              position={[0.62, 0, 0]}
              rotation={[0, 0, Math.PI / 2]}
              castShadow
            >
              <meshStandardMaterial
                map={darkMetalTex}
                color="#e2e8f0"
                roughness={0.28}
                metalness={0.52}
              />
              <TechOutline geometry={geometries.nacelleGeo} thresholdAngle={35} opacity={0.4} />
            </mesh>
            {/* Metallic Polished Chrome Intake Lip Ring */}
            <mesh position={[0.56, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.31, 0.042, 10, 24]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.14} metalness={0.9} />
            </mesh>
            {/* Engine Livery Accent Collar */}
            <mesh position={[0.12, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.372, 0.372, 0.16, 24, 1, true]} />
              <meshStandardMaterial color={accent} roughness={0.3} metalness={0.35} />
            </mesh>
            {/* Dark Intake Cavity Backplate */}
            <mesh position={[0.36, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.29, 0.29, 0.06, 20]} />
              <meshStandardMaterial color="#0f172a" roughness={0.8} />
            </mesh>
            {/* Spinning 14-Blade Titanium Fan + Conical Spinner */}
            <group position={[0.45, 0, 0]} rotation={[fanSpin * side, 0, 0]}>
              <mesh position={[0.08, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
                <coneGeometry args={[0.095, 0.22, 16]} />
                <meshStandardMaterial color="#1e293b" roughness={0.25} metalness={0.6} />
              </mesh>
              <mesh position={[0.14, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
                <coneGeometry args={[0.045, 0.09, 12]} />
                <meshStandardMaterial color="#f8fafc" roughness={0.2} />
              </mesh>
              {Array.from({ length: 14 }, (_, b) => (
                <mesh key={b} rotation={[(b * Math.PI * 2) / 14, 0.35, 0]}>
                  <boxGeometry args={[0.025, 0.54, 0.065]} />
                  <meshStandardMaterial color="#cbd5e1" roughness={0.24} metalness={0.82} />
                </mesh>
              ))}
            </group>
            {/* Inner Hot Core Exhaust Nozzle + Warm Combustor Glow */}
            <mesh position={[-0.72, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.17, 0.22, 0.36, 18]} />
              <meshStandardMaterial color="#475569" roughness={0.32} metalness={0.78} />
            </mesh>
            <mesh position={[-0.86, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <coneGeometry args={[0.13, 0.3, 16]} />
              <meshStandardMaterial
                color="#334155"
                emissive="#f97316"
                emissiveIntensity={0.45}
                roughness={0.35}
                metalness={0.8}
              />
            </mesh>
          </group>
        </AnimatedPart>
      ))}

      {/* === PART 12: UPPER LIFT-OPEN CUTAWAY FUSELAGE HATCH (KITA BEDAH DISSECTION!) === */}
      <AnimatedPart
        frame60={frame60}
        order={12}
        enterFrom={[0, 3.6, 0]}
        enterRot={[0.18, 0, 0]}
        explodeOffset={[0, 1.55, 0]}
        explodeRot={[0.24, 0, 0]}
        cutaway={cut}
      >
        <mesh
          geometry={geometries.upperShellGeo}
          position={[-0.1, 0, 0]}
          rotation={[0, 0, -Math.PI / 2]}
          castShadow
        >
          <meshStandardMaterial
            map={skinTex}
            color="#f8fafc"
            roughness={0.28}
            metalness={0.38}
            side={THREE.DoubleSide}
          />
          <TechOutline geometry={geometries.upperShellGeo} thresholdAngle={35} opacity={0.55} />
        </mesh>
        {/* Crisp Cutaway Rim Seams along Left & Right Hatch Edges */}
        {[-0.625, 0.625].map((rz) => (
          <mesh key={rz} position={[-0.1, 0.01, rz]}>
            <boxGeometry args={[3.7, 0.04, 0.04]} />
            <meshStandardMaterial color="#facc15" roughness={0.35} metalness={0.4} />
          </mesh>
        ))}
        {/* Roof Satcom Wi-Fi Dome */}
        <mesh position={[-0.45, 0.65, 0]} scale={[1.6, 0.55, 0.7]}>
          <sphereGeometry args={[0.22, 16, 12]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.3} metalness={0.3} />
        </mesh>
      </AnimatedPart>

      {/* === VOLUMETRIC 3D STORM CLOUDS AROUND AIRLINER === */}
      {clouds.map((cl, idx) => (
        <group
          key={idx}
          position={[
            cl.pos[0] - ((t * 0.45 + idx * 1.2) % 10) + 4,
            cl.pos[1],
            cl.pos[2],
          ]}
          scale={cl.scale}
        >
          {cl.puffs.map((p, pIdx) => (
            <mesh key={pIdx} position={[p.ox, p.oy, p.oz]}>
              <sphereGeometry args={[p.r, 14, 12]} />
              <meshStandardMaterial
                color={cl.dark ? "#475569" : "#e2e8f0"}
                emissive={cl.dark ? "#38bdf8" : "#000000"}
                emissiveIntensity={cl.dark ? boltPulse * 0.42 : 0}
                roughness={0.92}
                metalness={0.0}
              />
            </mesh>
          ))}
        </group>
      ))}

      {/* === 3D BRANCHING JAGGED LIGHTNING BOLT + FARADAY SURFACE CURRENT FLOW === */}
      {boltPulse > 0.05 && (
        <group>
          {/* Main Jagged Lightning Bolt + 2 Branch Forks */}
          <mesh geometry={geometries.boltMainGeo}>
            <meshStandardMaterial
              color="#ffffff"
              emissive="#7dd3fc"
              emissiveIntensity={3.6 * boltPulse}
              toneMapped={false}
            />
          </mesh>
          <mesh geometry={geometries.boltFork1Geo}>
            <meshStandardMaterial
              color="#e0f2fe"
              emissive="#38bdf8"
              emissiveIntensity={2.8 * boltPulse}
              toneMapped={false}
            />
          </mesh>
          <mesh geometry={geometries.boltFork2Geo}>
            <meshStandardMaterial
              color="#e0f2fe"
              emissive="#38bdf8"
              emissiveIntensity={2.8 * boltPulse}
              toneMapped={false}
            />
          </mesh>

          {/* Bright Contact Flash Halo on Nose Radome */}
          <mesh position={[3.25, 0.05, 0]} scale={0.7 + boltPulse * 0.65}>
            <sphereGeometry args={[0.22, 12, 12]} />
            <meshStandardMaterial
              color="#ffffff"
              emissive="#38bdf8"
              emissiveIntensity={3.5 * boltPulse}
              transparent
              opacity={0.85}
              toneMapped={false}
            />
          </mesh>

          {/* 4 Curved Faraday Cage Surface Current Arcs + Animated 3D Directional Arrows */}
          {geometries.faradayArcs.map((arc, aIdx) => (
            <group key={aIdx}>
              <mesh geometry={arc.tube}>
                <meshStandardMaterial
                  color="#bae6fd"
                  emissive={accent}
                  emissiveIntensity={2.2 * boltPulse}
                  transparent
                  opacity={0.75}
                  toneMapped={false}
                />
              </mesh>
              {[0.18, 0.52, 0.84].map((offset, k) => {
                const u = (t * 0.95 + offset + aIdx * 0.13) % 1;
                const pt = arc.curve.getPointAt(u);
                const tan = arc.curve.getTangentAt(u);
                return (
                  <FlowArrow3D
                    key={k}
                    position={[pt.x, pt.y, pt.z]}
                    direction={[tan.x, tan.y, tan.z]}
                    length={0.46}
                    color="#38bdf8"
                    emissiveIntensity={2.2}
                    opacity={0.92}
                  />
                );
              })}
            </group>
          ))}
        </group>
      )}

      {/* === STATIC WICK DISCHARGE ARCS (RESOLUTION BEAT) === */}
      {dischargePulse > 0.15 &&
        geometries.dischargeGeos.map((dGeo, dIdx) => (
          <mesh key={dIdx} geometry={dGeo}>
            <meshStandardMaterial
              color="#e0f2fe"
              emissive="#38bdf8"
              emissiveIntensity={2.8 * dischargePulse}
              transparent
              opacity={0.88}
              toneMapped={false}
            />
          </mesh>
        ))}
    </group>
  );
};
