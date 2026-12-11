import React from "react";
import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { BEATS, EPISODE_DURATION_FRAMES } from "./config";
import { SubmarineImplosionWorld } from "./EpisodeScene";
import { WordCaptions, CaptionWord } from "../../shared/WordCaptions";
import voTimingData from "./voTiming.json";

const VO_WORDS: CaptionWord[] = (voTimingData.words || []).map((w) => ({
  word: w.word,
  startFrame: w.startFrame,
  endFrame: w.endFrame,
}));

interface HudState {
  label: string;
  value: string;
  accent: string;
  startFrame: number;
}

function getHudState(frame60: number): HudState {
  if (frame60 < BEATS.HOOK_END) {
    return {
      label: "LAUT DALAM • 3.800 METER",
      value: "IMPLOSI 20 MILIDETIK",
      accent: "#ff4d2e",
      startFrame: BEATS.HOOK_START,
    };
  }
  if (frame60 < BEATS.SCALE_END) {
    return {
      label: "TEKANAN HIDROSTATIS",
      value: "380 ATM ≈ 12 SUV / KARTU ATM",
      accent: "#38bdf8",
      startFrame: BEATS.SCALE_START,
    };
  }
  if (frame60 < BEATS.CUTAWAY_END) {
    return {
      label: "POTONGAN X-RAY LAMBUNG",
      value: "KABIN 1 ATM  vs  LUAR 380 ATM",
      accent: "#fbbf24",
      startFrame: BEATS.CUTAWAY_START,
    };
  }
  if (frame60 < BEATS.CONFLICT_END) {
    return {
      label: frame60 >= 2050 ? "KEGAGALAN STRUKTURAL" : "TITIK RETAK MIKRO",
      value: frame60 >= 2050 ? "IMPLOSI SEKETIKA!" : "TEGANGAN TERPUSAT",
      accent: "#ef4444",
      startFrame: BEATS.CONFLICT_START,
    };
  }
  if (frame60 < BEATS.RESOLUTION_END) {
    return {
      label: "SOLUSI REKAYASA",
      value: "BOLA TITANIUM • 360° MERATA",
      accent: "#22d3ee",
      startFrame: BEATS.RESOLUTION_START,
    };
  }
  return {
    label: "FISIKA DASAR SAMUDRA",
    value: "GEOMETRI = BATAS SELAMAT",
    accent: "#7dd3fc",
    startFrame: BEATS.CLOSING_START,
  };
}

export const SubmarineImplosionVideo: React.FC = () => {
  const rawFrame = useCurrentFrame();
  const { width, height, fps, durationInFrames } = useVideoConfig();
  const isVertical = height > width;
  const uiScale = isVertical ? width / 1080 : width / 1920;

  // Map composition frame cleanly onto 60 FPS canonical animation timeline
  const frame60 = (rawFrame / fps) * 60;
  const toCompFrames = (f60: number) => Math.round((f60 / 60) * fps);

  const hud = getHudState(frame60);
  const hudEnter = spring({
    frame: Math.max(0, rawFrame - toCompFrames(hud.startFrame)),
    fps,
    config: { damping: 16, stiffness: 180 },
  });

  const masterOpacity = interpolate(
    frame60,
    [0, 18, EPISODE_DURATION_FRAMES - 25, EPISODE_DURATION_FRAMES],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const screenFlash =
    frame60 >= 2068 && frame60 <= 2112
      ? Math.sin(((frame60 - 2068) / 44) * Math.PI) * 0.48
      : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: "#031726" }}>
      {/* Layer 1: Deterministic Three.js + R3F 3D World */}
      <AbsoluteFill style={{ opacity: masterOpacity }}>
        <ThreeCanvas
          width={width}
          height={height}
          shadows
          dpr={1}
          gl={{
            antialias: false,
            preserveDrawingBuffer: true,
            localClippingEnabled: true,
          }}
          camera={{ fov: isVertical ? 46 : 38, near: 0.1, far: 300 }}
        >
          <SubmarineImplosionWorld frame={frame60} isVertical={isVertical} />
        </ThreeCanvas>

        {/* Layer 2: Cinematic Deep-Ocean Vignette & Implosion Adiabatic Flash */}
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(circle at 50% 48%, rgba(0,0,0,0) 48%, rgba(2,12,22,0.72) 100%)",
            pointerEvents: "none",
          }}
        />
        {screenFlash > 0.01 && (
          <AbsoluteFill
            style={{
              background: `radial-gradient(circle at 50% 48%, rgba(255,244,204,${screenFlash}), rgba(255,107,26,${screenFlash * 0.45}) 55%, rgba(0,0,0,0) 80%)`,
              pointerEvents: "none",
            }}
          />
        )}

        {/* Layer 3: Resolution-Adaptive Technical Engineering HUD Pill */}
        <div
          style={{
            position: "absolute",
            top: isVertical ? "9%" : "6%",
            left: "50%",
            transform: `translateX(-50%) translateY(${(1 - hudEnter) * -20 * uiScale}px) scale(${0.92 + hudEnter * 0.08})`,
            opacity: hudEnter,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: Math.round(6 * uiScale),
            padding: `${Math.round(14 * uiScale)}px ${Math.round(28 * uiScale)}px`,
            borderRadius: Math.round(18 * uiScale),
            background: "rgba(4, 18, 30, 0.78)",
            border: `1.5px solid ${hud.accent}88`,
            boxShadow: `0 10px 30px rgba(0,0,0,0.5), 0 0 24px ${hud.accent}33`,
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
            {hud.label}
          </span>
          <span
            style={{
              fontSize: Math.round((isVertical ? 34 : 28) * uiScale),
              fontWeight: 900,
              letterSpacing: "-0.01em",
              color: hud.accent,
              textShadow: "0 2px 12px rgba(0,0,0,0.75)",
            }}
          >
            {hud.value}
          </span>
        </div>

        {/* Layer 4: Word-Synced High-Contrast Captions */}
        <WordCaptions
          words={VO_WORDS}
          accentColor={
            frame60 >= BEATS.CONFLICT_START && frame60 < BEATS.CONFLICT_END
              ? "#ff5c38"
              : "#38bdf8"
          }
        />
      </AbsoluteFill>

      {/* Layer 5: Multi-Track Audio Mix (VO + Ducked BGM + Beat-Locked SFX) */}
      <Audio
        src={staticFile("episodes/submarine-implosion/audio/vo-clean.wav")}
        volume={1.0}
      />
      <Audio
        src={staticFile("episodes/submarine-implosion/audio/sfx/bgm-abyssal.wav")}
        volume={(f) =>
          interpolate(
            f,
            [0, toCompFrames(30), durationInFrames - toCompFrames(45), durationInFrames],
            [0, 0.24, 0.24, 0],
            { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
          )
        }
      />
      <Sequence from={0} durationInFrames={toCompFrames(150)}>
        <Audio
          src={staticFile("episodes/submarine-implosion/audio/sfx/sfx-hook-boom.wav")}
          volume={0.42}
        />
      </Sequence>
      <Sequence from={toCompFrames(BEATS.SCALE_START)} durationInFrames={toCompFrames(150)}>
        <Audio
          src={staticFile("episodes/submarine-implosion/audio/sfx/sfx-sonar-ping.wav")}
          volume={0.34}
        />
      </Sequence>
      <Sequence from={toCompFrames(BEATS.CUTAWAY_START + 15)} durationInFrames={toCompFrames(110)}>
        <Audio
          src={staticFile("episodes/submarine-implosion/audio/sfx/sfx-xray-whoosh.wav")}
          volume={0.38}
        />
      </Sequence>
      <Sequence from={toCompFrames(2048)} durationInFrames={toCompFrames(210)}>
        <Audio
          src={staticFile("episodes/submarine-implosion/audio/sfx/sfx-implosion.wav")}
          volume={0.62}
        />
      </Sequence>
      <Sequence from={toCompFrames(BEATS.RESOLUTION_START)} durationInFrames={toCompFrames(150)}>
        <Audio
          src={staticFile("episodes/submarine-implosion/audio/sfx/sfx-titanium-chime.wav")}
          volume={0.38}
        />
      </Sequence>
    </AbsoluteFill>
  );
};
