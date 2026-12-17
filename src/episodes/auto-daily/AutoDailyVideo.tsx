import React, { useLayoutEffect } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { EffectComposer, Bloom, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import {
  AbsoluteFill,
  Audio,
  Easing,
  OffthreadVideo,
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
import { CalloutPinSpec, KitaBedahCalloutPins } from "./CalloutPins";
import { ActiveEpisodeConfig, ArchetypeId } from "./types";
import activeEpisodeRaw from "./activeEpisode.json";

export const ACTIVE_EPISODE = activeEpisodeRaw as unknown as ActiveEpisodeConfig;

/**
 * Hard-Cut Multi-Scene Camera Director:
 * Each beat snaps cleanly to its own tailored camera shot (with snappy whip-zoom-in settle
 * and kinetic micro-recoil on lightning impact) instead of dull linear orbiting!
 */
const MultiSceneCameraDirector: React.FC<{
  frame: number;
  fps: number;
  sceneIndex: number;
  beatStart: number;
  beatEnd: number;
  isVertical: boolean;
  archetype: ArchetypeId;
}> = ({ frame, fps, sceneIndex, beatStart, beatEnd, isVertical, archetype }) => {
  const { camera } = useThree();

  useLayoutEffect(() => {
    const isAero = archetype === "aerospace-lightning";
    // Each scene has an ENTRY pose (snappy whip-zoom start) -> SETTLE/DRIFT pose (kinetic finish)
    const shots: Array<{
      startPos: [number, number, number];
      endPos: [number, number, number];
      target: [number, number, number];
      vertPull: number;
    }> = isAero
      ? [
          // Scene 0: Staggered Blender Airliner Assembly + Lightning Hit
          {
            startPos: [6.8, 3.6, 8.0],
            endPos: [5.4, 2.7, 6.2],
            target: [0.35, 1.35, 0],
            vertPull: 1.48,
          },
          // Scene 1: 3D Thermal Scale Showdown (Sun 5.500°C vs Lightning 30.000°C)
          {
            startPos: [0.0, 2.4, 8.4],
            endPos: [0.5, 2.15, 6.9],
            target: [0.0, 1.25, 0],
            vertPull: 1.42,
          },
          // Scene 2: Kita Bedah 3-Layer Faraday Material Cross-Section Macro (Blender GLB)
          {
            startPos: [4.2, 4.1, 4.9],
            endPos: [3.2, 3.3, 4.0],
            target: [0.0, 1.05, 0],
            vertPull: 1.38,
          },
          // Scene 3: Blender Airliner Thick-Walled Cutaway + Protected Fuel Tank
          {
            startPos: [3.2, 4.0, 5.8],
            endPos: [1.4, 3.1, 4.9],
            target: [0.05, 1.35, 0],
            vertPull: 1.44,
          },
          // Scene 4: Tight Wingtip Macro — Static Wicks Discharging into Sky
          {
            startPos: [-2.4, 2.1, 6.8],
            endPos: [-3.1, 1.85, 5.5],
            target: [-0.95, 1.15, 3.25],
            vertPull: 1.28,
          },
          // Scene 5: Heroic Re-Assembly Click-Shut & Clear-Sky Orbit
          {
            startPos: [5.0, 2.8, 5.8],
            endPos: [6.8, 3.4, 7.4],
            target: [0.1, 1.25, 0],
            vertPull: 1.48,
          },
        ]
      : [
          { startPos: [6.4, 3.4, 7.2], endPos: [5.2, 2.8, 6.0], target: [0, 1.1, 0], vertPull: 1.45 },
          { startPos: [4.8, 3.8, 6.0], endPos: [3.8, 3.2, 5.2], target: [0, 1.15, 0], vertPull: 1.42 },
          { startPos: [2.8, 3.6, 5.4], endPos: [1.6, 3.0, 4.6], target: [0, 1.25, 0], vertPull: 1.38 },
          { startPos: [-3.2, 2.6, 5.0], endPos: [-2.2, 2.2, 4.2], target: [0, 1.05, 0], vertPull: 1.38 },
          { startPos: [3.8, 2.4, 5.0], endPos: [2.8, 2.0, 4.3], target: [0, 1.05, 0], vertPull: 1.38 },
          { startPos: [5.2, 2.9, 5.8], endPos: [6.6, 3.5, 7.0], target: [0, 1.1, 0], vertPull: 1.48 },
        ];

    const shot = shots[Math.min(sceneIndex, shots.length - 1)];
    const localF = Math.max(0, frame - beatStart);
    const beatDur = Math.max(30, beatEnd - beatStart);

    // Snappy whip-ease-out in first 0.55s followed by smooth kinetic drift (never stiff/linear!)
    const whip = interpolate(localF, [0, Math.round(fps * 0.55)], [0, 0.52], {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    const drift = interpolate(localF, [Math.round(fps * 0.55), beatDur], [0, 0.48], {
      easing: Easing.inOut(Easing.quad),
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    const progress = whip + drift;

    // Impact micro-recoil right when lightning bolt strikes in Scene 0 (frame ~40..68 @30fps)
    const strikeRecoil =
      isAero && sceneIndex === 0 && localF > 38 && localF < 64
        ? Math.sin(localF * 2.6) * Math.exp(-(localF - 38) * 0.12) * 0.14
        : 0;

    const target = new THREE.Vector3(...shot.target);
    const pos = new THREE.Vector3(
      THREE.MathUtils.lerp(shot.startPos[0], shot.endPos[0], progress) + strikeRecoil,
      THREE.MathUtils.lerp(shot.startPos[1], shot.endPos[1], progress) + Math.abs(strikeRecoil) * 0.5,
      THREE.MathUtils.lerp(shot.startPos[2], shot.endPos[2], progress)
    );

    if (isVertical) {
      const offset = pos.clone().sub(target).multiplyScalar(shot.vertPull);
      pos.copy(target).add(offset);
    }
    pos.y = Math.max(pos.y, -1.0);

    camera.position.copy(pos);
    camera.lookAt(target);
    camera.updateMatrixWorld();
  }, [camera, frame, fps, sceneIndex, beatStart, beatEnd, isVertical, archetype]);

  return null;
};

/**
 * Kita Bedah Numbered Anatomy Callout Pin Configurations for ALL 6 Archetypes & ALL 30 Episodes!
 * Dynamically incorporates the active episode's HUD labels so every daily video gets crisp 1-2-3 pins.
 */
function getSceneCalloutPins(
  archetype: ArchetypeId,
  sceneIndex: number,
  hud: ActiveEpisodeConfig["hud"]
): CalloutPinSpec[] {
  if (archetype === "aerospace-lightning") {
    switch (sceneIndex) {
      case 0:
        return [
          { num: 1, label: "Sambaran Hidung", sub: hud.hook[1], xPct: 72, yPct: 43, delayFrames: 42, align: "right" },
        ];
      case 1:
        return [
          { num: 1, label: "Matahari", sub: "5.500°C", xPct: 26, yPct: 58, delayFrames: 14, align: "left" },
          { num: 2, label: hud.scale[0], sub: hud.scale[1], xPct: 74, yPct: 33, delayFrames: 26, align: "right" },
        ];
      case 2:
        return [
          { num: 1, label: "Kulit Aluminium", sub: "Penghantar Luar", xPct: 68, yPct: 34, delayFrames: 14, align: "right" },
          { num: 2, label: "Jaring Tembaga", sub: "Sangkar Faraday", xPct: 26, yPct: 48, delayFrames: 26, align: "left" },
          { num: 3, label: "Kabin Dalam", sub: "0 Volt • Aman", xPct: 68, yPct: 62, delayFrames: 38, align: "right" },
        ];
      case 3:
        return [
          { num: 1, label: "Arus di Kulit Luar", sub: "Mengelilingi Kabin", xPct: 30, yPct: 35, delayFrames: 16, align: "left" },
          { num: 2, label: hud.conflict[0], sub: hud.conflict[1], xPct: 68, yPct: 57, delayFrames: 30, align: "right" },
        ];
      case 4:
        return [
          { num: 1, label: hud.resolution[0], sub: hud.resolution[1], xPct: 32, yPct: 56, delayFrames: 14, align: "left" },
        ];
      default:
        return [];
    }
  }

  // Dynamic Kita Bedah 1-2-3 Pins for ALL other 5 Archetypes (Episodes 3 through 30!)
  switch (sceneIndex) {
    case 0:
      return [
        { num: 1, label: hud.hook[0], sub: hud.hook[1], xPct: 70, yPct: 40, delayFrames: 38, align: "right" },
      ];
    case 1:
      return [
        { num: 1, label: "Kondisi Biasa", sub: "Beban Dasar 1×", xPct: 26, yPct: 58, delayFrames: 14, align: "left" },
        { num: 2, label: hud.scale[0], sub: hud.scale[1], xPct: 74, yPct: 34, delayFrames: 26, align: "right" },
      ];
    case 2:
      return [
        { num: 1, label: hud.cutaway[0], sub: hud.cutaway[1], xPct: 68, yPct: 36, delayFrames: 14, align: "right" },
        { num: 2, label: "Struktur Inti", sub: "Lapisan Pelindung", xPct: 28, yPct: 56, delayFrames: 28, align: "left" },
      ];
    case 3:
      return [
        { num: 1, label: hud.conflict[0], sub: hud.conflict[1], xPct: 30, yPct: 36, delayFrames: 16, align: "left" },
        { num: 2, label: "Mekanisme Aktif", sub: "Bekerja Otomatis", xPct: 68, yPct: 56, delayFrames: 30, align: "right" },
      ];
    case 4:
      return [
        { num: 1, label: hud.resolution[0], sub: hud.resolution[1], xPct: 32, yPct: 54, delayFrames: 14, align: "left" },
      ];
    default:
      return [];
  }
}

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

  const beatStart = bf[sceneIndex] ?? 0;
  const beatEnd = bf[sceneIndex + 1] ?? durationInFrames;
  const beatLocalFrame = Math.max(0, frame - beatStart);
  const beatLocalFrame60 = (beatLocalFrame / fps) * 60;

  const hudKeys = ["hook", "scale", "cutaway", "conflict", "resolution", "closing"] as const;
  const [hudLabel, hudValue] = ep.hud[hudKeys[sceneIndex]];

  const hudEnter = spring({
    frame: beatLocalFrame,
    fps,
    config: { damping: 13, stiffness: 230 },
  });

  // Subtle snappy 3-frame hard-cut flash pulse on scene transitions (Beats 1..5)
  const cutFlashOpacity =
    sceneIndex > 0 && beatLocalFrame < 5
      ? interpolate(beatLocalFrame, [0, 4], [0.22, 0], { extrapolateRight: "clamp" })
      : 0;

  // Smooth Cutaway for non-aerospace archetypes
  const cutaway = interpolate(
    frame,
    [bf[2] - 8, bf[2] + 22, bf[5] - 12, bf[5] + 18],
    [0, 1, 1, 0],
    {
      easing: Easing.inOut(Easing.cubic),
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }
  );

  const actionIntensity = interpolate(
    frame,
    [bf[0], bf[1], bf[2], bf[3], bf[4], bf[5]],
    [0.6, 0.75, 0.85, 1.0, 0.92, 0.3],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // Keep Frame 0 at full 1.0 opacity so TikTok's default Frame-0 preview always shows the crisp 3D hero + Cover Hook Banner!
  const masterOpacity = interpolate(
    frame,
    [0, durationInFrames - 10, durationInFrames],
    [1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // Use crisp Kita Bedah bright studio lighting on Scene 1 (Comparison) & Scene 2 (Macro Anatomy) for ALL episodes!
  const activeLightingPreset =
    sceneIndex === 1 || sceneIndex === 2 ? "overcast-industrial" : ep.lightingPreset;

  const activePins =
    ep.customCalloutPins && Array.isArray(ep.customCalloutPins[String(sceneIndex)])
      ? ep.customCalloutPins[String(sceneIndex)]
      : getSceneCalloutPins(ep.archetype, sceneIndex, ep.hud);

  const bracketSize = Math.round(28 * uiScale);
  const bracketPadX = Math.round(42 * uiScale);
  const bracketTop = Math.round(height * (isVertical ? 0.175 : 0.14));
  const bracketBottom = Math.round(height * (isVertical ? 0.285 : 0.15));
  const bracketStroke = `${Math.max(2, Math.round(3 * uiScale))}px solid rgba(15, 23, 42, 0.38)`;

  return (
    <AbsoluteFill style={{ backgroundColor: "#dce8f5" }}>
      <AbsoluteFill style={{ opacity: masterOpacity }}>
        {ep.blenderVideoRelPath ? (
          <OffthreadVideo
            src={staticFile(ep.blenderVideoRelPath)}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
            muted
          />
        ) : (
          <ThreeCanvas
            width={width}
            height={height}
            shadows
            dpr={1}
            gl={{ antialias: true, preserveDrawingBuffer: true }}
            camera={{ fov: isVertical ? 45 : 37, near: 0.1, far: 260 }}
          >
            <LightingRig preset={activeLightingPreset} shadowMapSize={1024} />
            <MultiSceneCameraDirector
              frame={frame}
              fps={fps}
              sceneIndex={sceneIndex}
              beatStart={beatStart}
              beatEnd={beatEnd}
              isVertical={isVertical}
              archetype={ep.archetype}
            />
            <AutoWorldFloor
              accentColor={ep.accentColor}
              frame60={frame60}
              archetype={ep.archetype}
              sceneIndex={sceneIndex}
            />
            <ArchetypeHeroSwitch
              archetype={ep.archetype}
              frame60={frame60}
              sceneIndex={sceneIndex}
              beatLocalFrame60={beatLocalFrame60}
              cutaway={cutaway}
              actionIntensity={actionIntensity}
              accentColor={ep.accentColor}
            />
            {/* Three.js Pro Postprocessing: Selective HDR Bloom on lightning/sparks + ACES Filmic ToneMapping */}
            <EffectComposer multisampling={0}>
              <Bloom
                intensity={0.55}
                luminanceThreshold={1.15}
                luminanceSmoothing={0.25}
                mipmapBlur
              />
              <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
            </EffectComposer>
          </ThreeCanvas>
        )}

        {/* Subtle Editorial Edge Vignette */}
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(circle at 50% 48%, rgba(0,0,0,0) 62%, rgba(15,23,42,0.2) 100%)",
            pointerEvents: "none",
          }}
        />

        {/* Snappy Hard-Cut White Flash Pulse */}
        {cutFlashOpacity > 0.01 && (
          <AbsoluteFill
            style={{
              backgroundColor: "#ffffff",
              opacity: cutFlashOpacity,
              pointerEvents: "none",
            }}
          />
        )}

        {/* Kita Bedah Lab Viewfinder Corner Brackets */}
        <div style={{ position: "absolute", top: bracketTop, left: bracketPadX, width: bracketSize, height: bracketSize, borderTop: bracketStroke, borderLeft: bracketStroke, pointerEvents: "none" }} />
        <div style={{ position: "absolute", top: bracketTop, right: bracketPadX, width: bracketSize, height: bracketSize, borderTop: bracketStroke, borderRight: bracketStroke, pointerEvents: "none" }} />
        <div style={{ position: "absolute", bottom: bracketBottom, left: bracketPadX, width: bracketSize, height: bracketSize, borderBottom: bracketStroke, borderLeft: bracketStroke, pointerEvents: "none" }} />
        <div style={{ position: "absolute", bottom: bracketBottom, right: bracketPadX, width: bracketSize, height: bracketSize, borderBottom: bracketStroke, borderRight: bracketStroke, pointerEvents: "none" }} />

        {/* Kita Bedah Interactive-Style Numbered Callout Pins (1, 2, 3) */}
        <KitaBedahCalloutPins pins={activePins} beatStartFrame={beatStart} />

        {/* Opening Frame-0 Cover Hook Banner (auto-serves as crisp TikTok profile/drafts cover preview!) */}
        {(() => {
          const cover = ep.cover;
          if (!cover) return null;
          const holdEnd = Math.round(fps * 1.2);
          const fadeEnd = Math.round(fps * 1.65);
          if (frame > fadeEnd) return null;
          const coverOpacity = interpolate(frame, [0, holdEnd, fadeEnd], [1, 1, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const coverSlide = interpolate(frame, [holdEnd, fadeEnd], [0, -16 * uiScale], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const epTag = cover.episodeNumber ? `EP ${String(cover.episodeNumber).padStart(2, "0")}` : "3D X-RAY";
          return (
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                paddingTop: isVertical ? "7.2%" : "4.5%",
                paddingBottom: Math.round(72 * uiScale),
                paddingLeft: Math.round(40 * uiScale),
                paddingRight: Math.round(40 * uiScale),
                background:
                  "linear-gradient(180deg, rgba(9,15,28,0.92) 0%, rgba(9,15,28,0.74) 68%, rgba(9,15,28,0) 100%)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                textAlign: "center",
                gap: Math.round(14 * uiScale),
                opacity: coverOpacity,
                transform: `translateY(${coverSlide}px)`,
                fontFamily: "Inter, system-ui, sans-serif",
                pointerEvents: "none",
              }}
            >
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: Math.round(10 * uiScale),
                  padding: `${Math.round(7 * uiScale)}px ${Math.round(18 * uiScale)}px ${Math.round(7 * uiScale)}px ${Math.round(9 * uiScale)}px`,
                  borderRadius: 999,
                  background: "rgba(15, 23, 42, 0.92)",
                  border: `2px solid ${ep.accentColor || "#facc15"}`,
                }}
              >
                <span
                  style={{
                    padding: `${Math.round(4 * uiScale)}px ${Math.round(12 * uiScale)}px`,
                    borderRadius: 999,
                    background: ep.accentColor || "#facc15",
                    color: "#0f172a",
                    fontSize: Math.round(20 * uiScale),
                    fontWeight: 900,
                    letterSpacing: "0.06em",
                  }}
                >
                  {epTag}
                </span>
                <span
                  style={{
                    color: "#f8fafc",
                    fontSize: Math.round(20 * uiScale),
                    fontWeight: 800,
                    letterSpacing: "0.08em",
                  }}
                >
                  {cover.badge || hudLabel}
                </span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: Math.round(4 * uiScale), textTransform: "uppercase" }}>
                <span
                  style={{
                    fontSize: Math.round((isVertical ? 54 : 44) * uiScale),
                    fontWeight: 900,
                    lineHeight: 1.04,
                    color: "#ffffff",
                    letterSpacing: "-0.02em",
                    textShadow: "0 4px 18px rgba(0,0,0,0.92)",
                  }}
                >
                  {cover.headlineTop}
                </span>
                <span
                  style={{
                    fontSize: Math.round((isVertical ? 58 : 46) * uiScale),
                    fontWeight: 900,
                    lineHeight: 1.04,
                    color: "#facc15",
                    letterSpacing: "-0.02em",
                    textShadow: "0 4px 20px rgba(0,0,0,0.95)",
                  }}
                >
                  {cover.headlineAccent}
                </span>
              </div>
            </div>
          );
        })()}

        {/* Top Kita Bedah Numbered Anatomy Header Pill (waits cleanly until Opening Cover Banner dissolves) */}
        <div
          style={{
            position: "absolute",
            top: isVertical ? "8.2%" : "5.5%",
            left: "50%",
            transform: `translateX(-50%) translateY(${(1 - hudEnter) * -18 * uiScale}px) scale(${0.92 + hudEnter * 0.08})`,
            opacity:
              ep.cover && sceneIndex === 0
                ? hudEnter *
                  interpolate(frame, [Math.round(fps * 1.35), Math.round(fps * 1.75)], [0, 1], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  })
                : hudEnter,
            display: "flex",
            alignItems: "center",
            gap: Math.round(16 * uiScale),
            padding: `${Math.round(12 * uiScale)}px ${Math.round(24 * uiScale)}px ${Math.round(12 * uiScale)}px ${Math.round(14 * uiScale)}px`,
            borderRadius: Math.round(16 * uiScale),
            background: "rgba(15, 23, 42, 0.92)",
            border: "2px solid rgba(250, 204, 21, 0.78)",
            boxShadow: "0 10px 28px rgba(15, 23, 42, 0.35)",
            fontFamily: "Inter, system-ui, sans-serif",
            pointerEvents: "none",
            whiteSpace: "nowrap",
          }}
        >
          <div
            style={{
              width: Math.round(48 * uiScale),
              height: Math.round(48 * uiScale),
              borderRadius: Math.round(12 * uiScale),
              background: "#facc15",
              color: "#0f172a",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 900,
              fontSize: Math.round(24 * uiScale),
              flexShrink: 0,
            }}
          >
            {String(sceneIndex + 1).padStart(2, "0")}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: Math.round(2 * uiScale) }}>
            <span
              style={{
                fontSize: Math.round((isVertical ? 19 : 16) * uiScale),
                fontWeight: 700,
                letterSpacing: "0.12em",
                color: "#cbd5e1",
              }}
            >
              {hudLabel}
            </span>
            <span
              style={{
                fontSize: Math.round((isVertical ? 30 : 25) * uiScale),
                fontWeight: 900,
                color: "#facc15",
              }}
            >
              {hudValue}
            </span>
          </div>
        </div>

        {/* Millisecond-Synced Word Captions */}
        <WordCaptions words={ep.words} accentColor="#facc15" />
      </AbsoluteFill>

      {/* === PRO AUDIO MIX: NATIVE INDONESIAN VO + DUCKED BGM + 18 TIMED MICRO-SFX CUES === */}
      {ep.hasVoAudio && ep.voAudioRelPath && (
        <Audio src={staticFile(ep.voAudioRelPath)} volume={1.0} />
      )}
      {ep.bgmAudioRelPath && (
        <Audio
          src={staticFile(ep.bgmAudioRelPath)}
          volume={(f) =>
            interpolate(f, [0, 18, durationInFrames - 24, durationInFrames], [0, 0.17, 0.17, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })
          }
        />
      )}

      {/* === PRO MICRO-SFX CUES (TAILORED FOR ELEVATOR BRAKE BLENDER SCENES OR DEFAULT) === */}
      {ep.sfxProfile === "elevator-brake" ? (
        <>
          {/* Scene 0: Cable Snap Spark + Dramatic Drop Impact */}
          <Sequence from={Math.max(1, bf[0] + Math.round((bf[1] - bf[0]) * 0.36))} durationInFrames={22}>
            <Audio src={staticFile("audio/sfx-kit/sfx-electric-zap.wav")} volume={0.48} />
          </Sequence>
          <Sequence from={Math.max(1, bf[0] + Math.round((bf[1] - bf[0]) * 0.40))} durationInFrames={24}>
            <Audio src={staticFile("audio/sfx-kit/sfx-thermal-boom.wav")} volume={0.44} />
          </Sequence>

          {/* 5 Crisp Whip-Whoosh Cues on Every Scene Hard-Cut */}
          {[1, 2, 3, 4, 5].map((bi) => (
            <Sequence key={`whoosh-${bi}`} from={Math.max(1, bf[bi] - 2)} durationInFrames={14}>
              <Audio src={staticFile("audio/sfx-kit/sfx-cut-whoosh.wav")} volume={0.38} />
            </Sequence>
          ))}

          {/* Scene 1: 7 Cables Detaching One-by-One + 1 Cable Holds Solid Chime */}
          {[0, 1, 2, 3, 4, 5, 6].map((ci) => (
            <Sequence
              key={`cab-snap-${ci}`}
              from={Math.max(1, bf[1] + Math.round((bf[2] - bf[1]) * 0.50) + ci * 6)}
              durationInFrames={8}
            >
              <Audio src={staticFile("audio/sfx-kit/sfx-part-snap.wav")} volume={0.34} />
            </Sequence>
          ))}
          <Sequence from={Math.max(1, bf[1] + Math.round((bf[2] - bf[1]) * 0.82))} durationInFrames={24}>
            <Audio src={staticFile("audio/sfx-kit/sfx-shield-chime.wav")} volume={0.32} />
          </Sequence>

          {/* Scene 2: Machine Room Overspeed Governor Reveal */}
          <Sequence from={Math.max(1, bf[2] + 5)} durationInFrames={18}>
            <Audio src={staticFile("audio/sfx-kit/sfx-cutaway-open.wav")} volume={0.32} />
          </Sequence>

          {/* Scene 3A: Governor Flyweights SLAM-LOCK into Ratchet Teeth! */}
          <Sequence from={Math.max(1, bf[3] + Math.round((bf[4] - bf[3]) * 0.32))} durationInFrames={16}>
            <Audio src={staticFile("audio/sfx-kit/sfx-cutaway-close.wav")} volume={0.52} />
          </Sequence>
          {/* Scene 3B: Hard-cut to Under-Cabin Lever Yank */}
          <Sequence from={Math.max(1, bf[3] + Math.round((bf[4] - bf[3]) * 0.52))} durationInFrames={14}>
            <Audio src={staticFile("audio/sfx-kit/sfx-cut-whoosh.wav")} volume={0.36} />
          </Sequence>
          <Sequence from={Math.max(1, bf[3] + Math.round((bf[4] - bf[3]) * 0.64))} durationInFrames={18}>
            <Audio src={staticFile("audio/sfx-kit/sfx-cutaway-open.wav")} volume={0.40} />
          </Sequence>

          {/* Scene 4: Cutaway Cover Slides Open -> Serrated Jaws BITE T-Rail + Sparks Burst! */}
          <Sequence from={Math.max(1, bf[4] + 4)} durationInFrames={18}>
            <Audio src={staticFile("audio/sfx-kit/sfx-cutaway-open.wav")} volume={0.36} />
          </Sequence>
          <Sequence from={Math.max(1, bf[4] + Math.round((bf[5] - bf[4]) * 0.33))} durationInFrames={18}>
            <Audio src={staticFile("audio/sfx-kit/sfx-cutaway-close.wav")} volume={0.55} />
          </Sequence>
          <Sequence from={Math.max(1, bf[4] + Math.round((bf[5] - bf[4]) * 0.34))} durationInFrames={24}>
            <Audio src={staticFile("audio/sfx-kit/sfx-electric-zap.wav")} volume={0.46} />
          </Sequence>
          <Sequence from={Math.max(1, bf[4] + Math.round((bf[5] - bf[4]) * 0.36))} durationInFrames={22}>
            <Audio src={staticFile("audio/sfx-kit/sfx-thermal-boom.wav")} volume={0.40} />
          </Sequence>

          {/* Scene 5: Safe Locked Skyscraper Closing Chime */}
          <Sequence from={Math.max(1, bf[5] + 14)} durationInFrames={26}>
            <Audio src={staticFile("audio/sfx-kit/sfx-shield-chime.wav")} volume={0.38} />
          </Sequence>

          {/* Callout Pin Pops synced to active custom pins */}
          {[bf[0] + 16, bf[1] + 14, bf[1] + 95, bf[2] + 16, bf[2] + 42, bf[3] + 18, bf[3] + 95, bf[4] + 24, bf[4] + 85].map(
            (pf, idx) => (
              <Sequence key={`pin-${idx}`} from={Math.max(1, Math.min(durationInFrames - 10, pf))} durationInFrames={8}>
                <Audio src={staticFile("audio/sfx-kit/sfx-pin-pop.wav")} volume={0.30} />
              </Sequence>
            )
          )}
        </>
      ) : ep.sfxProfile === "cruise-ship" ? (
        <>
          {/* Scene 0: Massive Ocean Swell Impact on 18-Deck Cruise Ship */}
          <Sequence from={Math.max(1, bf[0] + Math.round((bf[1] - bf[0]) * 0.42))} durationInFrames={24}>
            <Audio src={staticFile("audio/sfx-kit/sfx-thermal-boom.wav")} volume={0.42} />
          </Sequence>

          {/* 5 Crisp Whip-Whoosh Cues on Every Scene Hard-Cut */}
          {[1, 2, 3, 4, 5].map((bi) => (
            <Sequence key={`whoosh-${bi}`} from={Math.max(1, bf[bi] - 2)} durationInFrames={14}>
              <Audio src={staticFile("audio/sfx-kit/sfx-cut-whoosh.wav")} volume={0.38} />
            </Sequence>
          ))}

          {/* Scene 1: Weeble Wobble Rock + Upper Hull X-Ray Peel Open */}
          <Sequence from={Math.max(1, bf[1] + 10)} durationInFrames={18}>
            <Audio src={staticFile("audio/sfx-kit/sfx-cutaway-open.wav")} volume={0.34} />
          </Sequence>
          <Sequence from={Math.max(1, bf[1] + Math.round((bf[2] - bf[1]) * 0.55))} durationInFrames={14}>
            <Audio src={staticFile("audio/sfx-kit/sfx-part-snap.wav")} volume={0.32} />
          </Sequence>

          {/* Scene 2: Deep Keel Engine & Ballast Tank Cutaway Reveal */}
          <Sequence from={Math.max(1, bf[2] + 8)} durationInFrames={20}>
            <Audio src={staticFile("audio/sfx-kit/sfx-cutaway-open.wav")} volume={0.38} />
          </Sequence>
          {[0, 1, 2].map((mi) => (
            <Sequence
              key={`ballast-${mi}`}
              from={Math.max(1, bf[2] + Math.round((bf[3] - bf[2]) * 0.35) + mi * 14)}
              durationInFrames={10}
            >
              <Audio src={staticFile("audio/sfx-kit/sfx-part-snap.wav")} volume={0.34} />
            </Sequence>
          ))}

          {/* Scene 3: Wave Impact Tilts Hull -> Buoyancy Shift & Righting Torque Snap-Back */}
          <Sequence from={Math.max(1, bf[3] + Math.round((bf[4] - bf[3]) * 0.18))} durationInFrames={22}>
            <Audio src={staticFile("audio/sfx-kit/sfx-thermal-boom.wav")} volume={0.44} />
          </Sequence>
          <Sequence from={Math.max(1, bf[3] + Math.round((bf[4] - bf[3]) * 0.52))} durationInFrames={24}>
            <Audio src={staticFile("audio/sfx-kit/sfx-shield-chime.wav")} volume={0.36} />
          </Sequence>

          {/* Scene 4A: Inside-Hull Hydraulic Rams -> 4B Hard-Cut to Outside Swept Hydrofoil Wing! */}
          <Sequence from={Math.max(1, bf[4] + 6)} durationInFrames={18}>
            <Audio src={staticFile("audio/sfx-kit/sfx-cutaway-open.wav")} volume={0.40} />
          </Sequence>
          <Sequence from={Math.max(1, bf[4] + Math.round((bf[5] - bf[4]) * 0.39))} durationInFrames={14}>
            <Audio src={staticFile("audio/sfx-kit/sfx-cut-whoosh.wav")} volume={0.42} />
          </Sequence>
          <Sequence from={Math.max(1, bf[4] + Math.round((bf[5] - bf[4]) * 0.50))} durationInFrames={18}>
            <Audio src={staticFile("audio/sfx-kit/sfx-cutaway-close.wav")} volume={0.46} />
          </Sequence>
          <Sequence from={Math.max(1, bf[4] + Math.round((bf[5] - bf[4]) * 0.68))} durationInFrames={16}>
            <Audio src={staticFile("audio/sfx-kit/sfx-cut-whoosh.wav")} volume={0.38} />
          </Sequence>

          {/* Scene 5: Calm Steady Voyage Closing Chime */}
          <Sequence from={Math.max(1, bf[5] + 14)} durationInFrames={26}>
            <Audio src={staticFile("audio/sfx-kit/sfx-shield-chime.wav")} volume={0.38} />
          </Sequence>

          {/* Callout Pin Pops synced to Ep 4 pins */}
          {[bf[0] + 44, bf[1] + 16, bf[1] + 48, bf[2] + 16, bf[2] + 46, bf[3] + 16, bf[3] + 54, bf[4] + 18, bf[4] + 62].map(
            (pf, idx) => (
              <Sequence key={`pin-${idx}`} from={Math.max(1, Math.min(durationInFrames - 10, pf))} durationInFrames={8}>
                <Audio src={staticFile("audio/sfx-kit/sfx-pin-pop.wav")} volume={0.30} />
              </Sequence>
            )
          )}
        </>
      ) : (
        <>
          {/* 5 Tactile Part-Snap Clicks during Staggered Opening Assembly */}
          {[4, 11, 18, 25, 32].map((fStart, i) => (
            <Sequence key={`snap-${i}`} from={fStart} durationInFrames={8}>
              <Audio src={staticFile("audio/sfx-kit/sfx-part-snap.wav")} volume={0.34} />
            </Sequence>
          ))}

          {/* Lightning Strike Electric Zap on Nose (Scene 0) */}
          <Sequence from={39} durationInFrames={24}>
            <Audio src={staticFile("audio/sfx-kit/sfx-electric-zap.wav")} volume={0.44} />
          </Sequence>

          {/* 5 Crisp Whip-Whoosh Cues on Every Scene Hard-Cut */}
          {[1, 2, 3, 4, 5].map((bi) => (
            <Sequence key={`whoosh-${bi}`} from={Math.max(1, bf[bi] - 2)} durationInFrames={14}>
              <Audio src={staticFile("audio/sfx-kit/sfx-cut-whoosh.wav")} volume={0.36} />
            </Sequence>
          ))}

          {/* Scene 1: Thermal Boom (200.000A vs Sun) */}
          <Sequence from={Math.max(1, bf[1] + 4)} durationInFrames={22}>
            <Audio src={staticFile("audio/sfx-kit/sfx-thermal-boom.wav")} volume={0.42} />
          </Sequence>

          {/* Scene 2 & 3: Hydraulic Cutaway Slide-Open */}
          <Sequence from={Math.max(1, bf[2] + 5)} durationInFrames={20}>
            <Audio src={staticFile("audio/sfx-kit/sfx-cutaway-open.wav")} volume={0.38} />
          </Sequence>
          <Sequence from={Math.max(1, bf[3] + 4)} durationInFrames={20}>
            <Audio src={staticFile("audio/sfx-kit/sfx-cutaway-open.wav")} volume={0.36} />
          </Sequence>

          {/* Scene 4: Static Wicks Electric Corona Discharge Zap */}
          <Sequence from={Math.max(1, bf[4] + 8)} durationInFrames={24}>
            <Audio src={staticFile("audio/sfx-kit/sfx-electric-zap.wav")} volume={0.4} />
          </Sequence>

          {/* Scene 5: Satisfying Pneumatic Lock-Close + Safe Shield Chime */}
          <Sequence from={Math.max(1, bf[5] + 4)} durationInFrames={16}>
            <Audio src={staticFile("audio/sfx-kit/sfx-cutaway-close.wav")} volume={0.4} />
          </Sequence>
          <Sequence from={Math.max(1, bf[5] + 18)} durationInFrames={25}>
            <Audio src={staticFile("audio/sfx-kit/sfx-shield-chime.wav")} volume={0.34} />
          </Sequence>

          {/* Kita Bedah Callout Pin Pop Micro-SFX */}
          {[bf[1] + 14, bf[1] + 26, bf[2] + 14, bf[2] + 26, bf[3] + 16, bf[4] + 14].map((pf, idx) => (
            <Sequence key={`pin-${idx}`} from={Math.max(1, pf)} durationInFrames={8}>
              <Audio src={staticFile("audio/sfx-kit/sfx-pin-pop.wav")} volume={0.32} />
            </Sequence>
          ))}
        </>
      )}
    </AbsoluteFill>
  );
};
