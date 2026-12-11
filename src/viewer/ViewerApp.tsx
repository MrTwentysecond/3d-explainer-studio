import React, { useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { LightingPresetName, LIGHTING_PRESETS } from "../shared/lightingPresets";
import {
  DEMO_DURATION_FRAMES,
  DemoHydraulicValveWorld,
} from "../episodes/demo-hydraulic-valve/EpisodeScene";
import { EPISODE_DURATION_FRAMES } from "../episodes/submarine-implosion/config";
import { SubmarineImplosionWorld } from "../episodes/submarine-implosion/EpisodeScene";

const CameraReadoutReporter: React.FC<{ onUpdate: (txt: string) => void }> = ({ onUpdate }) => {
  useFrame(({ camera }) => {
    const p = camera.position;
    onUpdate(`[${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)}]`);
  });
  return null;
};

export const ViewerApp: React.FC = () => {
  const [episode, setEpisode] = useState<"submarine-implosion" | "demo-hydraulic-valve">(
    "submarine-implosion"
  );
  const [dark, setDark] = useState(true);
  const [frame, setFrame] = useState(1400);
  const [preset, setPreset] = useState<LightingPresetName>("deep-ocean");
  const [freeOrbit, setFreeOrbit] = useState(true);
  const [camCoord, setCamCoord] = useState("[5.20, 2.30, 5.20]");

  const maxFrames =
    episode === "submarine-implosion" ? EPISODE_DURATION_FRAMES : DEMO_DURATION_FRAMES;
  const panelBg = dark ? "#0e121b" : "#f8fafc";
  const panelFg = dark ? "#e2e8f0" : "#0f172a";
  const border = dark ? "#1e293b" : "#cbd5e1";

  return (
    <div style={{ display: "flex", width: "100vw", height: "100vh", background: panelBg }}>
      <aside
        style={{
          width: 280,
          padding: 16,
          background: panelBg,
          color: panelFg,
          borderRight: `1px solid ${border}`,
          display: "flex",
          flexDirection: "column",
          gap: 14,
          fontSize: 13,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <strong>3D Studio Viewer</strong>
          <button onClick={() => setDark((d) => !d)} style={{ cursor: "pointer" }}>
            {dark ? "Obsidian" : "Light"}
          </button>
        </div>

        <label>
          Episode
          <select
            value={episode}
            onChange={(e) => {
              setEpisode(e.target.value as "submarine-implosion" | "demo-hydraulic-valve");
              setFrame(0);
            }}
            style={{ width: "100%", marginTop: 4, padding: 6 }}
          >
            <option value="submarine-implosion">Submarine Implosion (9:16)</option>
            <option value="demo-hydraulic-valve">Demo Hydraulic Valve</option>
          </select>
        </label>

        <label>
          Frame: <strong>{frame}</strong> / {maxFrames}
          <input
            type="range"
            min={0}
            max={maxFrames}
            value={Math.min(frame, maxFrames)}
            onChange={(e) => setFrame(Number(e.target.value))}
            style={{ width: "100%" }}
          />
        </label>

        {episode === "demo-hydraulic-valve" && (
          <label>
            Lighting Preset
            <select
              value={preset}
              onChange={(e) => setPreset(e.target.value as LightingPresetName)}
              style={{ width: "100%", marginTop: 4, padding: 6 }}
            >
              {Object.keys(LIGHTING_PRESETS).map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}

        <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input
            type="checkbox"
            checked={freeOrbit}
            onChange={(e) => setFreeOrbit(e.target.checked)}
          />
          Free 360° Orbit Inspection
        </label>

        <div style={{ marginTop: "auto", opacity: 0.8 }}>
          <div>Camera Position:</div>
          <code>{camCoord}</code>
        </div>
      </aside>

      <main style={{ flex: 1 }}>
        <Canvas shadows camera={{ position: [5.2, 2.3, 5.2], fov: 44 }}>
          {episode === "submarine-implosion" ? (
            <SubmarineImplosionWorld frame={frame} isVertical useCameraRig={!freeOrbit} />
          ) : (
            <DemoHydraulicValveWorld
              frame={frame}
              lightingPreset={preset}
              useCameraRig={!freeOrbit}
            />
          )}
          {freeOrbit && <OrbitControls makeDefault target={[0, 1.35, 0]} />}
          <CameraReadoutReporter onUpdate={setCamCoord} />
        </Canvas>
      </main>
    </div>
  );
};
