import React from "react";
import { AbsoluteFill, Composition, Still, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import {
  DEMO_DURATION_FRAMES,
  DEMO_FPS,
  DemoHydraulicValveWorld,
} from "./episodes/demo-hydraulic-valve/EpisodeScene";
import { WordCaptions } from "./shared/WordCaptions";
import {
  EPISODE_DURATION_FRAMES,
  EPISODE_FPS,
} from "./episodes/submarine-implosion/config";
import { SubmarineImplosionVideo } from "./episodes/submarine-implosion/SubmarineVideo";
import { SubmarineThumbnail } from "./episodes/submarine-implosion/Thumbnail";

import {
  ACTIVE_EPISODE,
  AutoDailyExplainerVideo,
} from "./episodes/auto-daily/AutoDailyVideo";
import { AutoDailyCover } from "./episodes/auto-daily/AutoDailyCover";

const DEMO_WORDS = [
  { word: "Tekanan", startFrame: 15, endFrame: 50 },
  { word: "hidrolik", startFrame: 51, endFrame: 95 },
  { word: "mengangkat", startFrame: 96, endFrame: 145 },
  { word: "katup", startFrame: 146, endFrame: 195 },
  { word: "secara", startFrame: 196, endFrame: 245 },
  { word: "otomatis!", startFrame: 246, endFrame: 320 },
];

const DemoValveComp: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const isVertical = height > width;

  return (
    <AbsoluteFill>
      <ThreeCanvas
        width={width}
        height={height}
        shadows
        dpr={1}
        gl={{ antialias: true, preserveDrawingBuffer: true, localClippingEnabled: true }}
        camera={{ fov: isVertical ? 46 : 38, near: 0.1, far: 400 }}
      >
        <DemoHydraulicValveWorld frame={frame} isVertical={isVertical} />
      </ThreeCanvas>
      <WordCaptions words={DEMO_WORDS} />
    </AbsoluteFill>
  );
};

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="AutoDailyExplainerHD30"
      component={AutoDailyExplainerVideo}
      durationInFrames={ACTIVE_EPISODE.durationInFrames}
      fps={ACTIVE_EPISODE.fps || 30}
      width={720}
      height={1280}
    />
    <Still
      id="AutoDailyCover"
      component={AutoDailyCover}
      width={1080}
      height={1920}
    />
    <Composition
      id="SubmarineImplosionVertical"
      component={SubmarineImplosionVideo}
      durationInFrames={EPISODE_DURATION_FRAMES}
      fps={EPISODE_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="SubmarineImplosionVerticalHD30"
      component={SubmarineImplosionVideo}
      durationInFrames={Math.ceil(EPISODE_DURATION_FRAMES / 2)}
      fps={30}
      width={720}
      height={1280}
    />
    <Still
      id="SubmarineImplosionThumbnail"
      component={SubmarineThumbnail}
      width={1080}
      height={1920}
    />
    <Composition
      id="DemoValveVertical"
      component={DemoValveComp}
      durationInFrames={DEMO_DURATION_FRAMES}
      fps={DEMO_FPS}
      width={1080}
      height={1920}
    />
  </>
);
