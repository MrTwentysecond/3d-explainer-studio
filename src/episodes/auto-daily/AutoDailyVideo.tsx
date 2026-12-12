import React, { useLayoutEffect } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { LightingRig } from "../../shared/LightingRig";
import { WordCaptions } from "../../shared/WordCaptions";
import { ArchetypeHeroSwitch, AutoWorldFloor } from "./ArchetypeModels";
import { ActiveEpisodeConfig } from "./types";
import activeEpisodeRaw from "./activeEpisode.json";

export const ACTIVE_EPISODE = activeEpisodeRaw as unknown as ActiveEpisodeConfig;

const AutoCameraController: React.FC<{
  frame: number;
  beatFrames: number[];
  isVertical: boolean;
}> = ({ frame, beatFrames, isVertical }) => {
  const { camera } = useThree();

  useLayoutEffect(() => {
    const poses: Array<{ pos: [number, number, number]; target: [number, number, number] }> = [
      { pos: [5.4, 2.6, 6.2], target: [0, 1.1, 0] }, // Hook
      { pos: [4.2, 3.4, 5.8], target: [0, 1.1, 0] }, // Scale
      { pos: [0.8, 2.2, 5.6], target: [0, 1.1, 0] }, // Cutaway front-side
      { pos: [-3.8, 2.1, 4.8], target: [0, 1.1, 0] }, // Conflict macro
      { pos: [3.6, 2.0, 4.9], target: [0, 1.1, 0] }, // Resolution reveal
      { pos: [7.6, 3.6, 8.2], target: [0, 1.1, 0] }, // Closing pull-back
    ];

    let seg = 0;
    for (let i = 0; i < 5; i++) {
      if (frame >= beatFrames[i] && frame <= beatFrames[i + 1]) {
        seg = i;
        break;
      }
      if (frame > beatFrames[5]) seg = 5;
    }

    const f0 = beatFrames[seg] ?? 0;
    const f1 = beatFrames[seg + 1] ?? f0 + 180;
    const a = poses[seg];
    const b = poses[Math.min(seg + 1, poses.length - 1)];

    const t = interpolate(frame, [f0, f1], [0, 1], {
      easing: Easing.inOut(Easing.cubic),
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

    const target = new THREE.Vector3(
      THREE.MathUtils.lerp(a.target[0], b.target[0], t),
      THREE.MathUtils.lerp(a.target[1], b.target[1], t),
      THREE.MathUtils.lerp(a.target[2], b.target[2], t)
    );
    const pos = new THREE.Vector3(
      THREE.MathUtils.lerp(a.pos[0], b.pos[0], t),
      THREE.MathUtils.lerp(a.pos[1], b.pos[1], t),
      THREE.MathUtils.lerp(a.pos[2], b.pos[2], t)
    );

    if (isVertical) {
      const offset = pos.clone().sub(target).multiplyScalar(1.58);
      pos.copy(target).add(offset);
    }
    pos.y = Math.max(pos.y, -1.6);

    camera.position.copy(pos);
    camera.lookAt(target);
    camera.updateMatrixWorld();
  }, [camera, frame, beatFrames, isVertical]);

  return null;
};

export const AutoDailyExplainerVideo: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps, durationInFrames } = useVideoConfig();
  const isVertical = height > width;
  const uiScale = isVertical ? width / 1080 : width / 1920;
  const frame60 = (frame / fps) * 60;

  const ep = ACTIVE_EPISODE;
  const bf = ep.beatFrames;

  let sceneIndex = 0;
  for (let i = 0; i < 6; i++) {
    if (frame >= bf[i]) sceneIndex = i;
  }

  const hudKeys = ["hook", "scale", "cutaway", "conflict", "resolution", "closing"] as const;
  const [hudLabel, hudValue] = ep.hud[hudKeys[sceneIndex]];
  const beatStart = bf[sceneIndex] ?? 0;

  const hudEnter = spring({
    frame: Math.max(0, frame - beatStart),
    fps,
    config: { damping: 16, stiffness: 180 },
  });

  // Smooth X-Ray Cutaway active across Scenes 3, 4, and start of 5
  const cutaway = interpolate(
    frame,
    [bf[2], bf[2] + 24, bf[4] + 45, bf[5] + 20],
    [0, 1, 0.9, 0],
    {
      easing: Easing.inOut(Easing.cubic),
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }
  );

  // Peak mechanical / physics action intensity during Scenes 4 & 5
  const actionIntensity = interpolate(
    frame,
    [bf[0], bf[1], bf[3], bf[4], bf[5]],
    [0.4, 0.25, 1.0, 0.85, 0.2],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const masterOpacity = interpolate(
    frame,
    [0, 12, durationInFrames - 15, durationInFrames],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  return (
    <AbsoluteFill style={{ backgroundColor: "#061320" }}>
      <AbsoluteFill style={{ opacity: masterOpacity }}>
        <ThreeCanvas
          width={width}
          height={height}
          shadows
          dpr={1}
          gl={{ antialias: false, preserveDrawingBuffer: true }}
          camera={{ fov: isVertical ? 46 : 38, near: 0.1, far: 300 }}
        >
          <LightingRig preset={ep.lightingPreset} />
          <AutoCameraController frame={frame} beatFrames={bf} isVertical={isVertical} />
          <AutoWorldFloor accentColor={ep.accentColor} frame60={frame60} />
          <ArchetypeHeroSwitch
            archetype={ep.archetype}
            frame60={frame60}
            sceneIndex={sceneIndex}
            cutaway={cutaway}
            actionIntensity={actionIntensity}
            accentColor={ep.accentColor}
          />
        </ThreeCanvas>

        {/* Subtle Cinematic Vignette */}
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(circle at 50% 48%, rgba(0,0,0,0) 48%, rgba(2,10,20,0.68) 100%)",
            pointerEvents: "none",
          }}
        />

        {/* Top Engineering HUD Pill */}
        <div
          style={{
            position: "absolute",
            top: isVertical ? "9%" : "6%",
            left: "50%",
            transform: `translateX(-50%) translateY(${(1 - hudEnter) * -18 * uiScale}px) scale(${0.92 + hudEnter * 0.08})`,
            opacity: hudEnter,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: Math.round(6 * uiScale),
            padding: `${Math.round(14 * uiScale)}px ${Math.round(28 * uiScale)}px`,
            borderRadius: Math.round(18 * uiScale),
            background: "rgba(4, 15, 28, 0.82)",
            border: `1.5px solid ${ep.accentColor}99`,
            boxShadow: `0 10px 30px rgba(0,0,0,0.5), 0 0 22px ${ep.accentColor}33`,
            fontFamily: "Inter, system-ui, sans-serif",
            pointerEvents: "none",
            whiteSpace: "nowrap",
          }}
        >
          <span
            style={{
              fontSize: Math.round((isVertical ? 22 : 18) * uiScale),
              fontWeight: 700,
              letterSpacing: "0.14em",
              color: "#94a3b8",
            }}
          >
            {hudLabel}
          </span>
          <span
            style={{
              fontSize: Math.round((isVertical ? 33 : 28) * uiScale),
              fontWeight: 900,
              color: ep.accentColor,
              textShadow: "0 2px 10px rgba(0,0,0,0.7)",
            }}
          >
            {hudValue}
          </span>
        </div>

        {/* Word-Synced High-Contrast Captions */}
        <WordCaptions words={ep.words} accentColor={ep.accentColor} />
      </AbsoluteFill>

      {/* Audio Mix (VO + Ducked BGM + Transition SFX) */}
      {ep.hasVoAudio && ep.voAudioRelPath && (
        <Audio src={staticFile(ep.voAudioRelPath)} volume={1.0} />
      )}
      {ep.bgmAudioRelPath && (
        <Audio
          src={staticFile(ep.bgmAudioRelPath)}
          volume={(f) =>
            interpolate(f, [0, 20, durationInFrames - 25, durationInFrames], [0, 0.22, 0.22, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })
          }
        />
      )}
      <Sequence from={0} durationInFrames={75}>
        <Audio
          src={staticFile("episodes/submarine-implosion/audio/sfx/sfx-hook-boom.wav")}
          volume={0.38}
        />
      </Sequence>
      <Sequence from={Math.max(1, bf[2])} durationInFrames={55}>
        <Audio
          src={staticFile("episodes/submarine-implosion/audio/sfx/sfx-xray-whoosh.wav")}
          volume={0.34}
        />
      </Sequence>
      <Sequence from={Math.max(1, bf[4])} durationInFrames={70}>
        <Audio
          src={staticFile("episodes/submarine-implosion/audio/sfx/sfx-titanium-chime.wav")}
          volume={0.34}
        />
      </Sequence>
    </AbsoluteFill>
  );
};
