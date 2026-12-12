import React from "react";
import { LIGHTING_PRESETS, LightingPresetName } from "./lightingPresets";

export const LightingRig: React.FC<{
  preset: LightingPresetName;
  shadowMapSize?: number;
}> = ({ preset, shadowMapSize = 1024 }) => {
  const cfg = LIGHTING_PRESETS[preset];
  return (
    <>
      <color attach="background" args={[cfg.bg]} />
      <fog attach="fog" args={[cfg.fogColor, cfg.fogNear, cfg.fogFar]} />
      <hemisphereLight args={[cfg.hemiSky, cfg.hemiGround, cfg.hemiIntensity * 1.15]} />
      <ambientLight intensity={0.28} />
      <directionalLight
        castShadow
        position={cfg.keyPos}
        intensity={cfg.keyIntensity}
        color={cfg.keyColor}
        shadow-mapSize={[shadowMapSize, shadowMapSize]}
        shadow-camera-near={1}
        shadow-camera-far={70}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-bias={-0.0005}
      />
      <directionalLight
        position={cfg.rimPos}
        intensity={cfg.rimIntensity}
        color={cfg.rimColor}
      />
    </>
  );
};
