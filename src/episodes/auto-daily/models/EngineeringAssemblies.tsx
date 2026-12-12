import React, { useMemo } from "react";
import * as THREE from "three";
import { AnimatedPart, FlowArrow3D, TechOutline, easeInOutCubic } from "../assemblyUtils";
import { createPanelMetalTexture, mulberry32 } from "../studioTextures";

export interface AssemblyCommonProps {
  frame60: number;
  sceneIndex: number;
  cutaway: number;
  action: number;
  accent: string;
}

/**
 * 2. SKYSCRAPER / ELEVATOR SAFETY BRAKE / TUNED MASS DAMPER / BASE ISOLATION
 * Assembled piece-by-piece: seismic laminated rubber-steel base bearings -> core elevator shaft
 * & steel guide rails -> overspeed governor pulley -> mechanical jaw-clamp elevator cab ->
 * 8-floor structural frame -> 660-ton ribbed gold Tuned Mass Damper with 8 cables & hydraulic
 * dampers -> lift-open glass curtain facade panels -> 3D wind/seismic force arrows.
 */
export const SkyscraperAssembly: React.FC<AssemblyCommonProps> = ({
  frame60,
  cutaway,
  action,
  accent,
}) => {
  const steelTex = useMemo(() => createPanelMetalTexture(31, "#94a3b8"), []);
  const cut = easeInOutCubic(cutaway);
  const t = frame60 / 60;
  const sway = Math.sin(t * 2.3) * 0.14 * (0.25 + action * 0.75);
  const counterPendulum = -sway * 2.0;
  const carY = -0.7 + ((Math.sin(t * 1.35) + 1) / 2) * 2.9;
  const governorSpin = Math.cos(t * 1.35) * 6;

  const facadeGeo = useMemo(() => new THREE.BoxGeometry(2.62, 5.5, 0.12), []);

  return (
    <group position={[0, -0.35, 0]} rotation={[0, 0.35, 0]}>
      {/* PART 0: SEISMIC BASE ISOLATION FOUNDATION & LAMINATED RUBBER-STEEL BEARINGS */}
      <AnimatedPart frame60={frame60} order={0} enterFrom={[0, -2.5, 0]}>
        <mesh position={[0, -1.9, 0]} receiveShadow>
          <boxGeometry args={[3.5, 0.22, 3.5]} />
          <meshStandardMaterial color="#475569" roughness={0.85} />
        </mesh>
        {[-0.95, 0.95].map((bx) =>
          [-0.95, 0.95].map((bz) => (
            <group key={`${bx}-${bz}`} position={[bx, -1.55, bz]}>
              {/* Alternating black elastomer rubber & steel shim plates */}
              {[-0.18, -0.06, 0.06, 0.18].map((ly, i) => (
                <mesh key={i} position={[sway * 0.45 * ((i + 1) / 4), ly, 0]}>
                  <cylinderGeometry args={[0.34, 0.34, 0.09, 20]} />
                  <meshStandardMaterial
                    color={i % 2 === 0 ? "#1e293b" : "#cbd5e1"}
                    roughness={i % 2 === 0 ? 0.85 : 0.25}
                    metalness={i % 2 === 0 ? 0.1 : 0.75}
                  />
                </mesh>
              ))}
              {/* Lead damping core visible when cutaway */}
              <mesh position={[0, 0, 0]}>
                <cylinderGeometry args={[0.14, 0.14, 0.48, 14]} />
                <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.45} />
              </mesh>
            </group>
          ))
        )}
      </AnimatedPart>

      {/* Swaying Superstructure above Seismic Isolators */}
      <group rotation={[0, 0, sway * 0.32]}>
        {/* PART 1: STRUCTURAL STEEL H-BEAM CORNER COLUMNS & CROSS BRACING */}
        <AnimatedPart frame60={frame60} order={1} enterFrom={[0, 3.2, 0]}>
          {[
            [-1.26, -1.26],
            [1.26, -1.26],
            [-1.26, 1.26],
            [1.26, 1.26],
          ].map(([cx, cz], i) => (
            <mesh key={i} position={[cx, 1.45, cz]} castShadow>
              <boxGeometry args={[0.2, 5.65, 0.2]} />
              <meshStandardMaterial map={steelTex} color="#94a3b8" roughness={0.32} metalness={0.68} />
            </mesh>
          ))}
        </AnimatedPart>

        {/* PART 2: 7 FLOOR DECK SLABS WITH PERIMETER BEAMS */}
        <AnimatedPart frame60={frame60} order={2} enterFrom={[0, 2.4, 0]}>
          {[-1.25, -0.35, 0.55, 1.45, 2.35, 3.25, 4.15].map((y, idx) => (
            <group key={idx} position={[0, y, 0]}>
              <mesh receiveShadow>
                <boxGeometry args={[2.56, 0.11, 2.56]} />
                <meshStandardMaterial color="#e2e8f0" roughness={0.55} metalness={0.25} />
              </mesh>
              <mesh position={[0, -0.06, 1.26]}>
                <boxGeometry args={[2.56, 0.06, 0.06]} />
                <meshStandardMaterial color="#334155" roughness={0.4} metalness={0.6} />
              </mesh>
            </group>
          ))}
        </AnimatedPart>

        {/* PART 3: ELEVATOR SHAFT RAILS, OVERSPEED GOVERNOR WHEEL & BRAKE-CLAMP CAB */}
        <AnimatedPart frame60={frame60} order={3} enterFrom={[2.4, 0, 1.2]}>
          {/* Twin vertical T-guide rails */}
          {[0.32, 0.98].map((rx, idx) => (
            <mesh key={idx} position={[rx, 1.4, 0.65]}>
              <boxGeometry args={[0.07, 5.2, 0.1]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.25} metalness={0.82} />
            </mesh>
          ))}
          {/* Overspeed Governor Pulley at Shaft Crown */}
          <group position={[0.65, 3.92, 0.65]} rotation={[0, 0, governorSpin]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.26, 0.055, 10, 22]} />
              <meshStandardMaterial color="#ef4444" roughness={0.3} metalness={0.55} />
            </mesh>
            {[0, 1, 2].map((sp) => (
              <mesh key={sp} rotation={[0, 0, (sp * Math.PI) / 3]}>
                <boxGeometry args={[0.48, 0.045, 0.05]} />
                <meshStandardMaterial color="#facc15" roughness={0.3} metalness={0.6} />
              </mesh>
            ))}
          </group>
          {/* Steel hoisting cables */}
          {[-0.14, 0, 0.14].map((cx) => (
            <mesh key={cx} position={[0.65 + cx, (3.92 + carY) / 2, 0.65]}>
              <cylinderGeometry args={[0.014, 0.014, Math.max(0.2, 3.92 - carY), 8]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.3} metalness={0.8} />
            </mesh>
          ))}
          {/* Elevator Cab with Mechanical Safety Brake Jaws */}
          <group position={[0.65, carY, 0.65]}>
            <mesh castShadow>
              <boxGeometry args={[0.58, 0.88, 0.58]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.28} metalness={0.45} />
            </mesh>
            <mesh position={[0, 0.05, 0.295]}>
              <boxGeometry args={[0.42, 0.62, 0.03]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.75} />
            </mesh>
            {/* Under-cab serrated steel brake clamps */}
            {[-0.31, 0.31].map((jx) => (
              <mesh key={jx} position={[jx, -0.46, 0]}>
                <boxGeometry args={[0.14, 0.16, 0.22]} />
                <meshStandardMaterial
                  color="#f97316"
                  emissive="#f97316"
                  emissiveIntensity={action > 0.3 ? 1.2 : 0.25}
                  metalness={0.7}
                  roughness={0.25}
                />
              </mesh>
            ))}
          </group>
        </AnimatedPart>

        {/* PART 4: 660-TON RIBBED GOLDEN TUNED MASS DAMPER + 8 CABLES + HYDRAULIC PISTONS */}
        <AnimatedPart frame60={frame60} order={4} enterFrom={[0, 3.6, 0]}>
          <group position={[-0.25, 3.85, -0.25]} rotation={[0, 0, counterPendulum]}>
            {/* 4 Angled Suspension Steel Cables */}
            {[
              [-0.22, -0.22],
              [0.22, -0.22],
              [-0.22, 0.22],
              [0.22, 0.22],
            ].map(([cx, cz], i) => (
              <mesh key={i} position={[cx, -0.78, cz]}>
                <cylinderGeometry args={[0.025, 0.025, 1.56, 8]} />
                <meshStandardMaterial color="#cbd5e1" roughness={0.25} metalness={0.85} />
              </mesh>
            ))}
            {/* Sculpted Layered Steel-Plate Golden Damper Sphere */}
            <group position={[0, -1.62, 0]}>
              <mesh castShadow>
                <sphereGeometry args={[0.72, 28, 22]} />
                <meshStandardMaterial
                  color="#facc15"
                  emissive="#ca8a04"
                  emissiveIntensity={0.35}
                  roughness={0.24}
                  metalness={0.7}
                />
              </mesh>
              {/* Ribbed equatorial structural rings */}
              {[-0.35, 0, 0.35].map((ry) => (
                <mesh key={ry} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[Math.sqrt(Math.max(0.05, 0.54 - ry * ry)), 0.032, 8, 28]} />
                  <meshStandardMaterial color="#78350f" roughness={0.35} metalness={0.7} />
                </mesh>
              ))}
              {/* 4 Articulated Hydraulic Damper Cylinders underneath */}
              {[0, 1, 2, 3].map((pIdx) => {
                const ang = (pIdx * Math.PI) / 2 + Math.PI / 4;
                return (
                  <mesh
                    key={pIdx}
                    position={[Math.cos(ang) * 0.65, -0.45, Math.sin(ang) * 0.65]}
                    rotation={[Math.sin(ang) * 0.65, 0, -Math.cos(ang) * 0.65]}
                  >
                    <cylinderGeometry args={[0.065, 0.085, 0.72, 12]} />
                    <meshStandardMaterial color="#0ea5e9" roughness={0.3} metalness={0.65} />
                  </mesh>
                );
              })}
            </group>
          </group>
        </AnimatedPart>

        {/* PART 5: LIFT-OPEN CUTAWAY GLASS CURTAIN WALL PANELS */}
        <AnimatedPart
          frame60={frame60}
          order={5}
          enterFrom={[0, 0, 3.5]}
          explodeOffset={[0, 0, 1.9]}
          explodeRot={[0.14, 0, 0]}
          cutaway={cut}
        >
          <mesh geometry={facadeGeo} position={[0, 1.45, 1.32]}>
            <meshPhysicalMaterial
              color="#7dd3fc"
              roughness={0.14}
              metalness={0.25}
              transparent
              opacity={0.72 - cut * 0.22}
            />
            <TechOutline geometry={facadeGeo} color="#0f172a" opacity={0.6} />
          </mesh>
        </AnimatedPart>
        <AnimatedPart
          frame60={frame60}
          order={6}
          enterFrom={[3.5, 0, 0]}
          explodeOffset={[1.9, 0, 0]}
          cutaway={cut}
        >
          <mesh geometry={facadeGeo} position={[1.32, 1.45, 0]} rotation={[0, Math.PI / 2, 0]}>
            <meshPhysicalMaterial
              color="#7dd3fc"
              roughness={0.14}
              metalness={0.25}
              transparent
              opacity={0.72 - cut * 0.22}
            />
            <TechOutline geometry={facadeGeo} color="#0f172a" opacity={0.6} />
          </mesh>
        </AnimatedPart>
      </group>

      {/* 3D Wind / Lateral Force Vectors hitting Tower */}
      {[0.6, 1.8, 3.0].map((wy, idx) => (
        <FlowArrow3D
          key={idx}
          position={[-2.4 + ((t * 1.6 + idx * 0.3) % 1) * 0.7, wy, 0.4]}
          direction={[1, 0, 0]}
          length={0.65}
          color={accent}
        />
      ))}
    </group>
  );
};

/**
 * 3. MARITIME / CRUISE SHIP / BALLAST TANKS / ARCH DAM / SUBMARINE
 * Sculpted extruded bow-to-stern ship hull (NOT a box!), split cutaway side hull panel,
 * internal marine diesel engines + 4 glowing ballast water tanks + pipe manifold, stepped
 * multi-deck superstructure with glass balconies, smokestack funnel, lifeboat pods, active
 * hydraulic underwater stabilizer fins, and 3D buoyancy vs wave force arrows.
 */
export const MaritimeAssembly: React.FC<AssemblyCommonProps> = ({
  frame60,
  cutaway,
  action,
  accent,
}) => {
  const metalTex = useMemo(() => createPanelMetalTexture(33, "#cbd5e1"), []);
  const cut = easeInOutCubic(cutaway);
  const t = frame60 / 60;
  const roll = Math.sin(t * 1.4) * 0.13 * (0.3 + action * 0.7) * (1 - cut * 0.45);

  const hullGeo = useMemo(() => {
    const s = new THREE.Shape();
    // Pointed maritime ship planform in XY -> rotated [-PI/2, 0, 0]
    s.moveTo(2.65, 0); // Sharp bow
    s.quadraticCurveTo(1.75, 0.92, 0.4, 0.95);
    s.lineTo(-2.15, 0.88);
    s.quadraticCurveTo(-2.45, 0.72, -2.45, 0);
    s.quadraticCurveTo(-2.45, -0.72, -2.15, -0.88);
    s.lineTo(0.4, -0.95);
    s.quadraticCurveTo(1.75, -0.92, 2.65, 0);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, {
      depth: 0.96,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 3,
    });
  }, []);

  const deckGeos = useMemo(() => {
    return [0, 1, 2].map((idx) => {
      const s = new THREE.Shape();
      const fwd = 2.05 - idx * 0.38;
      const aft = -2.05 + idx * 0.15;
      const hw = 0.84 - idx * 0.1;
      s.moveTo(fwd, 0);
      s.quadraticCurveTo(fwd - 0.55, hw, fwd - 1.1, hw);
      s.lineTo(aft, hw);
      s.lineTo(aft, -hw);
      s.lineTo(fwd - 1.1, -hw);
      s.quadraticCurveTo(fwd - 0.55, -hw, fwd, 0);
      s.closePath();
      return new THREE.ExtrudeGeometry(s, {
        depth: 0.44,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.03,
        bevelSegments: 2,
      });
    });
  }, []);

  return (
    <group position={[0, 0.85, 0]}>
      {/* Translucent Layered Ocean Surface Plane with Ripple Ring */}
      <mesh position={[0, -0.25, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[9.5, 48]} />
        <meshPhysicalMaterial
          color="#0284c7"
          roughness={0.14}
          metalness={0.15}
          transparent
          opacity={0.42}
        />
      </mesh>
      <mesh position={[0, -0.24, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.8, 3.05, 48]} />
        <meshBasicMaterial color="#bae6fd" transparent opacity={0.45} />
      </mesh>

      <group rotation={[roll, 0.25, 0]}>
        {/* PART 0: LOWER SCULPTED SHIP HULL + RED ANTI-FOULING KEEL STRIPE */}
        <AnimatedPart frame60={frame60} order={0} enterFrom={[0, -2.5, 0]}>
          <mesh
            geometry={hullGeo}
            position={[0, -0.92, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            castShadow
          >
            <meshStandardMaterial
              map={metalTex}
              color="#1e3a5f"
              roughness={0.34}
              metalness={0.45}
              transparent={cut > 0.15}
              opacity={1 - cut * 0.72}
              depthWrite={cut < 0.25}
            />
            <TechOutline geometry={hullGeo} color="#0f172a" opacity={0.55} />
          </mesh>
          {/* Red Waterline Stripe */}
          <mesh position={[0, -0.68, 0]}>
            <boxGeometry args={[4.4, 0.14, 1.88]} />
            <meshStandardMaterial color="#dc2626" roughness={0.42} />
          </mesh>
        </AnimatedPart>

        {/* PART 1: INTERNAL BALLAST WATER TANKS, DIESEL ENGINES & MANIFOLD PIPES */}
        <AnimatedPart frame60={frame60} order={1} enterFrom={[0, 2.2, 0]}>
          {[-1.35, -0.45, 0.45, 1.25].map((x, idx) => (
            <group key={idx} position={[x, -0.58, 0]}>
              <mesh>
                <boxGeometry args={[0.72, 0.56, 1.28]} />
                <meshStandardMaterial
                  color={idx === 1 ? "#f59e0b" : accent}
                  emissive={idx === 1 ? "#d97706" : accent}
                  emissiveIntensity={0.4 + cut * 0.7}
                  roughness={0.28}
                  metalness={0.35}
                />
              </mesh>
            </group>
          ))}
          {/* Connecting Brass Ballast Manifold Pipe */}
          <mesh position={[0, -0.25, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.07, 0.07, 3.2, 12]} />
            <meshStandardMaterial color="#facc15" roughness={0.25} metalness={0.78} />
          </mesh>
        </AnimatedPart>

        {/* PART 2: ACTIVE UNDERWATER HYDRAULIC STABILIZER FINS & TWIN PROPELLERS */}
        <AnimatedPart frame60={frame60} order={2} enterFrom={[0, -1.6, 2.2]}>
          {[-1, 1].map((side) => (
            <group
              key={side}
              position={[0.15, -0.78, side * 1.05]}
              rotation={[side * Math.sin(t * 2.6) * 0.34, 0, 0]}
            >
              <mesh position={[0, 0, side * 0.42]}>
                <boxGeometry args={[0.78, 0.08, 0.92]} />
                <meshStandardMaterial color="#f59e0b" roughness={0.28} metalness={0.62} />
              </mesh>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.09, 0.09, 0.25, 12]} />
                <meshStandardMaterial color="#cbd5e1" roughness={0.25} metalness={0.85} />
              </mesh>
            </group>
          ))}
          {/* Twin Brass Stern Propellers */}
          {[-0.42, 0.42].map((pz) => (
            <group key={pz} position={[-2.52, -0.68, pz]} rotation={[t * 14, 0, 0]}>
              {[0, 1, 2, 3].map((b) => (
                <mesh key={b} rotation={[(b * Math.PI) / 2, 0.3, 0]}>
                  <boxGeometry args={[0.04, 0.34, 0.09]} />
                  <meshStandardMaterial color="#facc15" roughness={0.25} metalness={0.82} />
                </mesh>
              ))}
            </group>
          ))}
        </AnimatedPart>

        {/* PART 3..5: STEPPED MULTI-DECK SUPERSTRUCTURE (LIFTS UP IN CUTAWAY!) */}
        {deckGeos.map((dGeo, idx) => (
          <AnimatedPart
            key={idx}
            frame60={frame60}
            order={3 + idx}
            enterFrom={[0, 2.6 + idx * 0.8, 0]}
            explodeOffset={[0, 0.55 + idx * 0.48, 0]}
            cutaway={cut}
          >
            <mesh
              geometry={dGeo}
              position={[0, 0.08 + idx * 0.48, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              castShadow
            >
              <meshStandardMaterial color="#f8fafc" roughness={0.32} metalness={0.18} />
              <TechOutline geometry={dGeo} color="#0f172a" opacity={0.5} />
            </mesh>
            {/* Dark panoramic cabin window ribbon */}
            <mesh position={[-0.25 - idx * 0.15, 0.3 + idx * 0.48, 0]}>
              <boxGeometry args={[2.9 - idx * 0.55, 0.14, 1.72 - idx * 0.2]} />
              <meshStandardMaterial color="#1e293b" roughness={0.18} metalness={0.5} />
            </mesh>
          </AnimatedPart>
        ))}

        {/* PART 6: SMOKESTACK FUNNEL, RADAR MAST & ORANGE LIFEBOAT PODS */}
        <AnimatedPart
          frame60={frame60}
          order={6}
          enterFrom={[0, 4.2, 0]}
          explodeOffset={[0, 1.9, 0]}
          cutaway={cut}
        >
          {/* Sculpted Funnel Stack */}
          <mesh position={[-0.75, 1.88, 0]} rotation={[0, 0, 0.2]} castShadow>
            <cylinderGeometry args={[0.24, 0.34, 0.72, 18]} />
            <meshStandardMaterial color={accent} roughness={0.3} metalness={0.35} />
          </mesh>
          <mesh position={[-0.82, 2.22, 0]} rotation={[0, 0, 0.2]}>
            <cylinderGeometry args={[0.26, 0.24, 0.14, 18]} />
            <meshStandardMaterial color="#1e293b" roughness={0.4} />
          </mesh>
          {/* Row of Orange Lifeboats */}
          {[-1, 1].map((side) =>
            [-0.95, -0.25, 0.45].map((lx) => (
              <mesh
                key={`${side}-${lx}`}
                position={[lx, 0.22, side * 0.92]}
                rotation={[0, 0, Math.PI / 2]}
              >
                <capsuleGeometry args={[0.075, 0.28, 6, 10]} />
                <meshStandardMaterial color="#f97316" roughness={0.38} />
              </mesh>
            ))
          )}
        </AnimatedPart>
      </group>

      {/* 3D Upward Buoyancy & Restoring Force Arrows */}
      {[-1.2, 0, 1.2].map((x, idx) => (
        <FlowArrow3D
          key={idx}
          position={[x, -1.65 + ((t * 0.8 + idx * 0.3) % 1) * 0.5, 0.95]}
          direction={[0, 1, 0]}
          length={0.62}
          color={accent}
        />
      ))}
    </group>
  );
};

/**
 * 4. AUTOMOTIVE / AIRBAG 30MS / ABS BRAKES / TURBOCHARGER / CRUMPLE ZONE / EV REGEN
 * Sculpted aerodynamic car silhouette (ExtrudeGeometry side profile — NOT two boxes!) with
 * lift-open body shell, internal tubular steel cabin cage, accordion crumple rails, engine +
 * spiral turbocharger, steering wheel + pleated inflating airbag cushion, and 4 alloy wheels
 * with glowing drilled brake rotors & red ABS calipers!
 */
export const AutomotiveAssembly: React.FC<AssemblyCommonProps> = ({
  frame60,
  cutaway,
  action,
  accent,
}) => {
  const metalTex = useMemo(() => createPanelMetalTexture(44, "#94a3b8"), []);
  const cut = easeInOutCubic(cutaway);
  const t = frame60 / 60;
  const wheelSpin = t * 14 * (1 - action * 0.55);
  const inflate = Math.min(1, Math.max(0, (action - 0.15) * 1.45));

  const bodyGeo = useMemo(() => {
    const s = new THREE.Shape();
    // Sleek side-profile sedan/coupe contour in XY extruded along Z
    s.moveTo(-2.1, -0.15);
    s.lineTo(2.15, -0.15);
    s.quadraticCurveTo(2.3, 0.15, 2.05, 0.35);
    s.lineTo(1.15, 0.52); // Sculpted hood
    s.lineTo(0.45, 1.12); // Windshield slope
    s.lineTo(-0.85, 1.14); // Roofline
    s.lineTo(-1.68, 0.56); // Fastback rear glass
    s.lineTo(-2.15, 0.42); // Trunk lip
    s.quadraticCurveTo(-2.25, 0.12, -2.1, -0.15);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, {
      depth: 1.72,
      bevelEnabled: true,
      bevelThickness: 0.1,
      bevelSize: 0.08,
      bevelSegments: 3,
    });
  }, []);

  return (
    <group position={[0, 0.65, 0]} rotation={[0, 0.42, 0]}>
      {/* PART 0: RIGID FLOOR CHASSIS, EV BATTERY PACK & ACCORDION CRUMPLE ZONE RAILS */}
      <AnimatedPart frame60={frame60} order={0} enterFrom={[0, -2.2, 0]}>
        <mesh position={[0, -0.18, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.9, 0.16, 1.56]} />
          <meshStandardMaterial color="#334155" roughness={0.5} metalness={0.55} />
        </mesh>
        {/* Under-floor Battery Pack Cells */}
        {[-0.75, -0.25, 0.25, 0.75].map((bx) => (
          <mesh key={bx} position={[bx, -0.06, 0]}>
            <boxGeometry args={[0.42, 0.14, 1.24]} />
            <meshStandardMaterial
              color="#22c55e"
              emissive="#16a34a"
              emissiveIntensity={0.35 + cut * 0.5}
              roughness={0.3}
            />
          </mesh>
        ))}
        {/* Accordion Front Crumple Zone Rails */}
        {[-0.48, 0.48].map((rz) => (
          <group key={rz} position={[1.65, 0.08, rz]}>
            {[0, 0.18, 0.36].map((ox, i) => (
              <mesh key={i} position={[ox, 0, 0]}>
                <boxGeometry args={[0.14, 0.24 - i * 0.02, 0.18]} />
                <meshStandardMaterial color="#f59e0b" roughness={0.32} metalness={0.62} />
              </mesh>
            ))}
          </group>
        ))}
      </AnimatedPart>

      {/* PART 1: INTERNAL STEEL SAFETY CAGE & ENGINE / TURBOCHARGER UNIT */}
      <AnimatedPart frame60={frame60} order={1} enterFrom={[0, 2.4, 0]}>
        {/* Cabin A/B/C Pillars Safety Roll Cage */}
        {[-0.68, 0.68].map((cz) => (
          <group key={cz}>
            <mesh position={[-0.2, 1.02, cz]}>
              <boxGeometry args={[1.3, 0.07, 0.07]} />
              <meshStandardMaterial color="#facc15" roughness={0.3} metalness={0.7} />
            </mesh>
            <mesh position={[0.72, 0.55, cz]} rotation={[0, 0, 0.58]}>
              <boxGeometry args={[0.07, 1.08, 0.07]} />
              <meshStandardMaterial color="#facc15" roughness={0.3} metalness={0.7} />
            </mesh>
            <mesh position={[-1.12, 0.55, cz]} rotation={[0, 0, -0.52]}>
              <boxGeometry args={[0.07, 1.08, 0.07]} />
              <meshStandardMaterial color="#facc15" roughness={0.3} metalness={0.7} />
            </mesh>
          </group>
        ))}
        {/* Sculpted Engine Block + Spiral Twin-Scroll Turbocharger */}
        <group position={[1.28, 0.24, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.78, 0.52, 0.72]} />
            <meshStandardMaterial map={metalTex} color="#cbd5e1" roughness={0.28} metalness={0.72} />
          </mesh>
          {/* Turbocharger snail housing (torus) + glowing turbine */}
          <mesh position={[0.42, 0.16, 0.25]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.16, 0.075, 12, 22]} />
            <meshStandardMaterial
              color="#f97316"
              emissive="#ea580c"
              emissiveIntensity={0.65}
              metalness={0.75}
              roughness={0.25}
            />
          </mesh>
          <mesh position={[0.42, 0.16, -0.25]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.16, 0.075, 12, 22]} />
            <meshStandardMaterial color="#38bdf8" metalness={0.8} roughness={0.22} />
          </mesh>
        </group>
      </AnimatedPart>

      {/* PART 2: STEERING COLUMN, BUCKET SEATS & INFLATING AIRBAG CUSHION */}
      <AnimatedPart frame60={frame60} order={2} enterFrom={[0, 2.2, 0]}>
        {[-0.36, 0.36].map((sz) => (
          <group key={sz} position={[-0.25, 0.28, sz]}>
            <mesh>
              <boxGeometry args={[0.48, 0.12, 0.44]} />
              <meshStandardMaterial color="#1e293b" roughness={0.75} />
            </mesh>
            <mesh position={[-0.2, 0.34, 0]} rotation={[0, 0, 0.22]}>
              <boxGeometry args={[0.12, 0.62, 0.42]} />
              <meshStandardMaterial color="#1e293b" roughness={0.75} />
            </mesh>
          </group>
        ))}
        {/* Steering Wheel & Column */}
        <group position={[0.48, 0.55, 0.36]} rotation={[0, 0, -0.45]}>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.2, 0.032, 8, 22]} />
            <meshStandardMaterial color="#0f172a" roughness={0.5} />
          </mesh>
        </group>
        {/* Expanding Pleated Airbag Cushion */}
        {inflate > 0.05 && (
          <mesh position={[0.22, 0.65, 0.36]} scale={[0.25 + inflate * 0.72, 0.25 + inflate * 0.72, 0.25 + inflate * 0.68]}>
            <sphereGeometry args={[0.46, 20, 18]} />
            <meshStandardMaterial
              color="#f8fafc"
              emissive={accent}
              emissiveIntensity={0.45}
              roughness={0.45}
            />
          </mesh>
        )}
      </AnimatedPart>

      {/* PART 3..6: 4 SCULPTED MULTI-SPOKE WHEELS WITH DRILLED BRAKE ROTORS & RED ABS CALIPERS */}
      {[
        [-1.32, -0.34, 0.96],
        [1.32, -0.34, 0.96],
        [-1.32, -0.34, -0.96],
        [1.32, -0.34, -0.96],
      ].map(([wx, wy, wz], idx) => (
        <AnimatedPart
          key={idx}
          frame60={frame60}
          order={3 + Math.floor(idx / 2)}
          enterFrom={[0, -0.6, Math.sign(wz) * 2.5]}
          explodeOffset={[0, 0, Math.sign(wz) * 0.45]}
          cutaway={cut}
        >
          <group position={[wx, wy, wz]}>
            {/* Rubber Tire */}
            <mesh rotation={[Math.PI / 2, wheelSpin, 0]} castShadow>
              <cylinderGeometry args={[0.46, 0.46, 0.28, 24]} />
              <meshStandardMaterial color="#1e293b" roughness={0.86} />
            </mesh>
            {/* 5-Spoke Alloy Rim */}
            <group rotation={[0, 0, -wheelSpin]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.31, 0.31, 0.3, 18]} />
                <meshStandardMaterial color="#cbd5e1" roughness={0.22} metalness={0.82} />
              </mesh>
              {[0, 1, 2, 3, 4].map((sp) => (
                <mesh key={sp} position={[0, 0, Math.sign(wz) * 0.155]} rotation={[0, 0, (sp * Math.PI * 2) / 5]}>
                  <boxGeometry args={[0.52, 0.06, 0.025]} />
                  <meshStandardMaterial color="#475569" roughness={0.3} metalness={0.75} />
                </mesh>
              ))}
            </group>
            {/* Glowing Vent Brake Rotor + Red ABS Caliper */}
            <mesh position={[0, 0, -Math.sign(wz) * 0.16]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.26, 0.26, 0.05, 18]} />
              <meshStandardMaterial
                color="#e2e8f0"
                emissive={action > 0.3 ? "#f97316" : "#000000"}
                emissiveIntensity={action * 1.4}
                metalness={0.8}
                roughness={0.28}
              />
            </mesh>
            <mesh position={[0.18, 0.12, -Math.sign(wz) * 0.16]}>
              <boxGeometry args={[0.16, 0.22, 0.14]} />
              <meshStandardMaterial color="#ef4444" roughness={0.3} metalness={0.4} />
            </mesh>
          </group>
        </AnimatedPart>
      ))}

      {/* PART 7: SCULPTED LIFT-OPEN AERODYNAMIC CAR BODY SHELL */}
      <AnimatedPart
        frame60={frame60}
        order={5}
        enterFrom={[0, 3.2, 0]}
        explodeOffset={[0, 1.75, 0]}
        explodeRot={[0.12, 0, 0]}
        cutaway={cut}
      >
        <mesh geometry={bodyGeo} position={[0, 0.02, -0.86]} castShadow>
          <meshPhysicalMaterial
            color="#dc2626"
            roughness={0.22}
            metalness={0.35}
            clearcoat={0.85}
            clearcoatRoughness={0.14}
          />
          <TechOutline geometry={bodyGeo} color="#0f172a" opacity={0.55} />
        </mesh>
        {/* Headlight & Taillight LED Strips */}
        <mesh position={[2.22, 0.16, 0]}>
          <boxGeometry args={[0.08, 0.14, 1.56]} />
          <meshStandardMaterial color="#fef08a" emissive="#fef08a" emissiveIntensity={1.6} />
        </mesh>
        <mesh position={[-2.22, 0.22, 0]}>
          <boxGeometry args={[0.08, 0.12, 1.56]} />
          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.8} />
        </mesh>
      </AnimatedPart>
    </group>
  );
};

/**
 * 5. RAIL / SHINKANSEN KINGFISHER NOSE / MAGLEV / SUN KINK BALLAST / SUSPENSION BRIDGE / TBM
 * Sculpted LatheGeometry Kingfisher-beak Shinkansen nose, lift-open cutaway passenger coach,
 * twin I-beam steel rails with rail clips, concrete sleepers, angular interlocking ballast gravel
 * stones, U-guideway alternating North/South electromagnetic coils, & 3D aerodynamic flow arrows.
 */
export const RailAssembly: React.FC<AssemblyCommonProps> = ({
  frame60,
  cutaway,
  action,
  accent,
}) => {
  const metalTex = useMemo(() => createPanelMetalTexture(55, "#e2e8f0"), []);
  const cut = easeInOutCubic(cutaway);
  const t = frame60 / 60;
  const hover = 0.24 + Math.sin(t * 3.4) * 0.045;

  const noseGeo = useMemo(() => {
    // Sleek elongated kingfisher-beak Shinkansen nose profile
    const pts = [
      new THREE.Vector2(0.68, 0.0),
      new THREE.Vector2(0.66, 0.45),
      new THREE.Vector2(0.56, 1.05),
      new THREE.Vector2(0.39, 1.65),
      new THREE.Vector2(0.22, 2.2),
      new THREE.Vector2(0.08, 2.55),
      new THREE.Vector2(0.0, 2.68),
    ];
    return new THREE.LatheGeometry(pts, 28);
  }, []);

  const upperCoachGeo = useMemo(
    () => new THREE.CylinderGeometry(0.685, 0.685, 3.2, 28, 1, true, Math.PI, Math.PI),
    []
  );
  const lowerCoachGeo = useMemo(
    () => new THREE.CylinderGeometry(0.68, 0.68, 3.2, 28, 1, true, 0, Math.PI),
    []
  );

  // Angular sharp interlocking ballast stones under sleepers
  const stones = useMemo(() => {
    const rand = mulberry32(911);
    return Array.from({ length: 64 }, () => ({
      x: (rand() - 0.5) * 8.6,
      z: (rand() - 0.5) * 2.5,
      s: 0.1 + rand() * 0.1,
      ry: rand() * Math.PI,
    }));
  }, []);

  return (
    <group position={[0, 0.42, 0]} rotation={[0, 0.32, 0]}>
      {/* PART 0: ANGULAR BALLAST GRAVEL BED & CONCRETE SLEEPERS */}
      <AnimatedPart frame60={frame60} order={0} enterFrom={[0, -2.4, 0]}>
        <mesh position={[0, -0.82, 0]} receiveShadow>
          <boxGeometry args={[9.2, 0.24, 2.85]} />
          <meshStandardMaterial color="#64748b" roughness={0.92} />
        </mesh>
        {stones.map((st, idx) => (
          <mesh key={idx} position={[st.x, -0.68, st.z]} rotation={[0.4, st.ry, 0.3]}>
            <dodecahedronGeometry args={[st.s, 0]} />
            <meshStandardMaterial color={idx % 2 === 0 ? "#475569" : "#94a3b8"} roughness={0.9} />
          </mesh>
        ))}
        {Array.from({ length: 11 }, (_, i) => (
          <mesh key={i} position={[-4.0 + i * 0.8, -0.58, 0]} receiveShadow>
            <boxGeometry args={[0.26, 0.14, 2.25]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.8} />
          </mesh>
        ))}
      </AnimatedPart>

      {/* PART 1: TWIN STEEL I-BEAM RAILS & ELECTROMAGNETIC PROPULSION COILS */}
      <AnimatedPart frame60={frame60} order={1} enterFrom={[0, -1.5, 0]}>
        {[-0.74, 0.74].map((rz) => (
          <group key={rz}>
            <mesh position={[0, -0.44, rz]} castShadow>
              <boxGeometry args={[9.2, 0.16, 0.12]} />
              <meshStandardMaterial
                color={action > 0.4 && cut < 0.4 ? "#f97316" : "#94a3b8"}
                emissive={action > 0.4 ? "#ea580c" : "#000000"}
                emissiveIntensity={action * 0.9}
                roughness={0.3}
                metalness={0.75}
              />
            </mesh>
            {/* Alternating North (Red) & South (Blue) Electromagnetic Coils */}
            {Array.from({ length: 9 }, (_, c) => {
              const isNorth = (c + Math.floor(t * 6)) % 2 === 0;
              return (
                <mesh key={c} position={[-3.4 + c * 0.85, -0.22, rz * 1.48]}>
                  <boxGeometry args={[0.52, 0.34, 0.14]} />
                  <meshStandardMaterial
                    color={isNorth ? "#ef4444" : "#3b82f6"}
                    emissive={isNorth ? "#ef4444" : "#3b82f6"}
                    emissiveIntensity={0.45 + action * 0.6}
                    roughness={0.35}
                  />
                </mesh>
              );
            })}
          </group>
        ))}
      </AnimatedPart>

      {/* Levitating / High-Speed Bullet Train Assembly */}
      <group position={[0, hover, 0]}>
        {/* PART 2: LOWER BOGIE, SUPERCONDUCTING MAGNET PODS & CABIN FLOOR */}
        <AnimatedPart frame60={frame60} order={2} enterFrom={[0, 1.8, 0]}>
          <mesh
            geometry={lowerCoachGeo}
            position={[-0.7, 0.25, 0]}
            rotation={[0, 0, -Math.PI / 2]}
            castShadow
          >
            <meshStandardMaterial map={metalTex} color="#cbd5e1" roughness={0.32} metalness={0.5} side={THREE.DoubleSide} />
          </mesh>
          {/* Glowing Superconducting Cryo-Magnet Pods underneath */}
          {[-1.55, 0.15].map((mx) => (
            <mesh key={mx} position={[mx, -0.34, 0]}>
              <boxGeometry args={[0.95, 0.24, 1.18]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.75} roughness={0.25} />
            </mesh>
          ))}
        </AnimatedPart>

        {/* PART 3: SCULPTED KINGFISHER-BEAK AERODYNAMIC NOSE */}
        <AnimatedPart frame60={frame60} order={3} enterFrom={[3.8, 0.4, 0]}>
          <mesh
            geometry={noseGeo}
            position={[0.9, 0.25, 0]}
            rotation={[0, 0, -Math.PI / 2]}
            castShadow
          >
            <meshStandardMaterial map={metalTex} color="#f8fafc" roughness={0.2} metalness={0.38} />
            <TechOutline geometry={noseGeo} thresholdAngle={35} opacity={0.45} />
          </mesh>
          {/* Cockpit Canopy Strip */}
          <mesh position={[1.52, 0.66, 0]} rotation={[0, 0, -0.36]}>
            <boxGeometry args={[0.68, 0.18, 0.66]} />
            <meshPhysicalMaterial color="#0f172a" roughness={0.08} clearcoat={1} />
          </mesh>
        </AnimatedPart>

        {/* PART 4: LIFT-OPEN CUTAWAY UPPER COACH SHELL */}
        <AnimatedPart
          frame60={frame60}
          order={4}
          enterFrom={[0, 3.2, 0]}
          explodeOffset={[0, 1.4, 0]}
          cutaway={cut}
        >
          <mesh
            geometry={upperCoachGeo}
            position={[-0.7, 0.25, 0]}
            rotation={[0, 0, -Math.PI / 2]}
            castShadow
          >
            <meshStandardMaterial map={metalTex} color="#f8fafc" roughness={0.22} metalness={0.38} side={THREE.DoubleSide} />
            <TechOutline geometry={upperCoachGeo} thresholdAngle={35} opacity={0.5} />
          </mesh>
          {/* Accent Speed Stripe */}
          <mesh position={[-0.7, 0.28, 0]}>
            <boxGeometry args={[3.22, 0.14, 1.4]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.5} />
          </mesh>
        </AnimatedPart>
      </group>

      {/* 3D Aerodynamic Streamline Flow Arrows */}
      {[0, 1, 2, 3].map((i) => {
        const u = (t * 1.15 + i * 0.25) % 1;
        const x = 3.5 - u * 7.0;
        const y = 0.75 + Math.sin(u * Math.PI) * 0.65;
        return (
          <FlowArrow3D
            key={i}
            position={[x, y, i % 2 === 0 ? 0.95 : -0.95]}
            direction={[-1, 0, 0]}
            length={0.58}
            color={accent}
          />
        );
      })}
    </group>
  );
};

/**
 * 6. EVERYDAY PHYSICS / PIN-TUMBLER LOCK / P-TRAP / LITHIUM BATTERY / FIBER OPTIC / MICROWAVE
 * Directly inspired by Kita Bedah's iconic cutaway brass meter & lock anatomies:
 * Satin brass cutaway housing with split lid, hex flange nuts, 5 precision brass key-pins +
 * color-coded driver-pins + 5 coiled helical steel springs (TubeGeometry!), sliding serrated
 * brass key unlocking along the glowing shear line, and directional 3D energy/flow arrows!
 */
export const EverydayPhysicsAssembly: React.FC<AssemblyCommonProps> = ({
  frame60,
  cutaway,
  action,
  accent,
}) => {
  const brassTex = useMemo(() => createPanelMetalTexture(66, "#e5b84b"), []);
  const cut = easeInOutCubic(cutaway);
  const t = frame60 / 60;

  // Coiled helical spring TubeGeometry (true spiral coil!)
  const springGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const turns = 5.5;
    for (let i = 0; i <= 44; i++) {
      const f = i / 44;
      const ang = f * turns * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(ang) * 0.1, f * 0.62, Math.sin(ang) * 0.1));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 44, 0.022, 6, false);
  }, []);

  // Serrated Brass Key Silhouette
  const keyGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-2.1, -0.14);
    s.lineTo(1.55, -0.14);
    s.lineTo(1.75, 0.02);
    // 5 authentic bitting notches matching the 5 pin heights!
    s.lineTo(1.38, 0.22);
    s.lineTo(1.18, 0.08);
    s.lineTo(0.85, 0.28);
    s.lineTo(0.55, 0.12);
    s.lineTo(0.18, 0.26);
    s.lineTo(-0.12, 0.06);
    s.lineTo(-0.48, 0.24);
    s.lineTo(-0.78, 0.1);
    s.lineTo(-1.15, 0.22);
    s.lineTo(-1.55, 0.22);
    s.lineTo(-1.55, 0.45);
    s.lineTo(-2.35, 0.45);
    s.lineTo(-2.35, -0.35);
    s.lineTo(-1.55, -0.35);
    s.lineTo(-1.55, -0.14);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
  }, []);

  const bodyHalfGeo = useMemo(() => new THREE.BoxGeometry(3.6, 2.3, 0.56), []);
  const pinHeights = [0.68, 0.54, 0.72, 0.58, 0.66];
  const keySlide = -1.6 + Math.min(1, action * 1.35) * 1.6;

  return (
    <group position={[0, 1.1, 0]} rotation={[0, 0.28, 0]}>
      {/* PART 0: SATIN BRASS REAR HOUSING SHELL + HEX MOUNTING NUTS */}
      <AnimatedPart frame60={frame60} order={0} enterFrom={[0, -2.2, -1.5]}>
        <mesh geometry={bodyHalfGeo} position={[0, 0.25, -0.34]} castShadow receiveShadow>
          <meshStandardMaterial map={brassTex} color="#eab308" roughness={0.32} metalness={0.62} />
          <TechOutline geometry={bodyHalfGeo} color="#422006" opacity={0.65} />
        </mesh>
        {/* Left & Right Hex Collar Flanges (Kita Bedah meter/lock detail) */}
        {[-2.05, 2.05].map((hx) => (
          <mesh key={hx} position={[hx, -0.15, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.48, 0.48, 0.45, 6]} />
            <meshStandardMaterial map={brassTex} color="#d97706" roughness={0.34} metalness={0.65} />
          </mesh>
        ))}
      </AnimatedPart>

      {/* PART 1: INNER STEEL ROTATING PLUG CYLINDER */}
      <AnimatedPart frame60={frame60} order={1} enterFrom={[-2.8, 0, 0]}>
        <mesh position={[0, -0.18, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.52, 0.52, 3.35, 24]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.28} metalness={0.75} transparent opacity={0.45} />
        </mesh>
      </AnimatedPart>

      {/* PART 2: 5 PRECISION KEY PINS + COLOR-CODED DRIVER PINS + 5 HELICAL STEEL SPRINGS */}
      <AnimatedPart frame60={frame60} order={2} enterFrom={[0, 2.8, 0]}>
        {[-1.2, -0.6, 0, 0.6, 1.2].map((x, idx) => {
          const h = pinHeights[idx];
          const aligned = Math.min(1, action * 1.35);
          const bounce = (1 - aligned) * Math.sin(t * 2.8 + idx * 0.9) * 0.16;
          const pinBaseY = -0.12 + aligned * (0.42 - h * 0.45) + bounce;
          return (
            <group key={idx} position={[x, 0, 0]}>
              {/* Brass Key Pin (lower) */}
              <mesh position={[0, pinBaseY, 0]} castShadow>
                <cylinderGeometry args={[0.13, 0.13, h, 18]} />
                <meshStandardMaterial color="#facc15" roughness={0.22} metalness={0.78} />
              </mesh>
              {/* Color-Coded Driver Pin (upper — cobalt blue vs red active lock!) */}
              <mesh position={[0, pinBaseY + h / 2 + 0.25, 0]} castShadow>
                <cylinderGeometry args={[0.13, 0.13, 0.46, 18]} />
                <meshStandardMaterial
                  color={aligned > 0.85 ? "#10b981" : "#ef4444"}
                  emissive={aligned > 0.85 ? "#10b981" : "#dc2626"}
                  emissiveIntensity={0.45}
                  roughness={0.28}
                  metalness={0.55}
                />
              </mesh>
              {/* Coiled Helical Steel Spring */}
              <mesh geometry={springGeo} position={[0, pinBaseY + h / 2 + 0.48, 0]}>
                <meshStandardMaterial color="#e2e8f0" roughness={0.22} metalness={0.85} />
              </mesh>
            </group>
          );
        })}
      </AnimatedPart>

      {/* PART 3: SLIDING SERRATED BRASS KEY + GLOWING SHEAR LINE PLANE */}
      <AnimatedPart frame60={frame60} order={3} enterFrom={[-3.4, 0, 0]}>
        <mesh geometry={keyGeo} position={[keySlide - 0.1, -0.45, -0.04]} castShadow>
          <meshStandardMaterial color="#f59e0b" roughness={0.24} metalness={0.82} />
          <TechOutline geometry={keyGeo} color="#451a03" opacity={0.7} />
        </mesh>
        {/* Glowing Shear Line Plane */}
        <mesh position={[0, 0.34, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[3.5, 0.9]} />
          <meshBasicMaterial
            color={action > 0.65 ? "#10b981" : accent}
            transparent
            opacity={0.28 + cut * 0.22}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      </AnimatedPart>

      {/* PART 4: LIFT-OPEN FRONT BRASS CUTAWAY COVER LID */}
      <AnimatedPart
        frame60={frame60}
        order={4}
        enterFrom={[0, 0, 3.2]}
        explodeOffset={[0, 0.45, 1.65]}
        explodeRot={[0.16, 0, 0]}
        cutaway={cut}
      >
        <mesh geometry={bodyHalfGeo} position={[0, 0.25, 0.34]} castShadow>
          <meshStandardMaterial
            map={brassTex}
            color="#eab308"
            roughness={0.3}
            metalness={0.62}
            transparent={cut > 0.35}
            opacity={1 - cut * 0.42}
          />
          <TechOutline geometry={bodyHalfGeo} color="#422006" opacity={0.7} />
        </mesh>
      </AnimatedPart>

      {/* 3D Directional Mechanism Flow Arrows */}
      {[-0.9, 0.9].map((ax, i) => (
        <FlowArrow3D
          key={i}
          position={[ax, -0.82, 0.55]}
          direction={[1, 0, 0]}
          length={0.55}
          color={accent}
        />
      ))}
    </group>
  );
};
