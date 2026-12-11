import React from "react";
import { LIGHTING_PRESETS, LightingPresetName } from "./lightingPresets";

export const LightingRig: React.FC<{ preset: LightingPresetName }> = ({ preset }) => {
  const cfg = LIGHTING_PRESETS[preset];
  return (
    <>
      <color attach="background" args={[cfg.bg]} />
      <fog attach="fog" args={[cfg.fogColor, cfg.fogNear, cfg.fogFar]} />
      <hemisphereLight args={[cfg.hemiSky, cfg.hemiGround, cfg.hemiIntensity]} />
      <directionalLight
        castShadow
        position={cfg.keyPos}
        intensity={cfg.keyIntensity}
        color={cfg.keyColor}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={1}
        shadow-camera-far={80}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-bias={-0.0004}
      />
      <directionalLight
        position={cfg.rimPos}
        intensity={cfg.rimIntensity}
        color={cfg.rimColor}
      />
    </>
  );
};
