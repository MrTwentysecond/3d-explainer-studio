import { LightingPresetName } from "../../shared/lightingPresets";
import { CaptionWord } from "../../shared/WordCaptions";

export type ArchetypeId =
  | "aerospace-lightning"
  | "skyscraper-mechanics"
  | "maritime-pressure"
  | "automotive-impact"
  | "rail-infrastructure"
  | "everyday-physics";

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
  beatFrames: [number, number, number, number, number, number, number]; // 7 boundaries for 6 beats (in 60fps ref or comp fps -> stored at comp fps!)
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
