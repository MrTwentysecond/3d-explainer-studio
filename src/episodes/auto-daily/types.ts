import { LightingPresetName } from "../../shared/lightingPresets";
import { CaptionWord } from "../../shared/WordCaptions";

export type ArchetypeId =
  | "aerospace-lightning"
  | "skyscraper-mechanics"
  | "maritime-pressure"
  | "automotive-impact"
  | "rail-infrastructure"
  | "everyday-physics";

import { CalloutPinSpec } from "./CalloutPins";

export interface EpisodeCoverConfig {
  episodeNumber?: number;
  badge?: string;
  headlineTop: string;
  headlineAccent: string;
  footerLeft?: string;
  footerRight?: string;
  coverBgRelPath?: string;
  coverTimestampRatio?: number;
}

export interface ActiveEpisodeConfig {
  slug: string;
  title: string;
  archetype: ArchetypeId;
  lightingPreset: LightingPresetName;
  accentColor: string;
  fps: number;
  durationInFrames: number;
  hasVoAudio: boolean;
  voAudioRelPath: string;
  bgmAudioRelPath: string;
  blenderVideoRelPath?: string; // When set, composites native Blender 4.0 rendered 3D MP4 instead of Three.js WebGL!
  sfxProfile?: "aerospace" | "elevator-brake" | "cruise-ship" | "default";
  customCalloutPins?: Record<string, CalloutPinSpec[]>;
  cover?: EpisodeCoverConfig;
  beatFrames: [number, number, number, number, number, number, number]; // 7 boundaries for 6 beats at comp fps
  hud: {
    hook: [string, string];
    scale: [string, string];
    cutaway: [string, string];
    conflict: [string, string];
    resolution: [string, string];
    closing: [string, string];
  };
  words: CaptionWord[]; // startFrame/endFrame at 60 FPS reference timeline
}
