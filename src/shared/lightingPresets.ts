export type LightingPresetName =
  | "golden-hour"
  | "studio-crisp"
  | "overcast-industrial"
  | "deep-ocean"
  | "night-neon"
  | "high-altitude"
  | "warm-heritage";

export interface LightingPreset {
  bg: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  keyColor: string;
  keyIntensity: number;
  keyPos: [number, number, number];
  rimColor: string;
  rimIntensity: number;
  rimPos: [number, number, number];
}

export const LIGHTING_PRESETS: Record<LightingPresetName, LightingPreset> = {
  "golden-hour": {
    bg: "#e9b98a",
    fogColor: "#dfb088",
    fogNear: 28,
    fogFar: 130,
    hemiSky: "#8cb8e8",
    hemiGround: "#593e2e",
    hemiIntensity: 0.75,
    keyColor: "#ffbe7b",
    keyIntensity: 2.8,
    keyPos: [18, 12, 14],
    rimColor: "#89b7f5",
    rimIntensity: 0.9,
    rimPos: [-14, 8, -12],
  },
  "studio-crisp": {
    bg: "#151922",
    fogColor: "#151922",
    fogNear: 25,
    fogFar: 95,
    hemiSky: "#dce8f7",
    hemiGround: "#2c3340",
    hemiIntensity: 0.85,
    keyColor: "#ffffff",
    keyIntensity: 2.4,
    keyPos: [10, 14, 12],
    rimColor: "#66c2ff",
    rimIntensity: 1.35,
    rimPos: [-12, 7, -10],
  },
  "overcast-industrial": {
    bg: "#b9c6d4",
    fogColor: "#aebcc9",
    fogNear: 26,
    fogFar: 120,
    hemiSky: "#e4edf5",
    hemiGround: "#4b5560",
    hemiIntensity: 1.1,
    keyColor: "#f2f6fa",
    keyIntensity: 1.7,
    keyPos: [12, 18, 10],
    rimColor: "#b8d0e8",
    rimIntensity: 0.8,
    rimPos: [-14, 10, -14],
  },
  "deep-ocean": {
    bg: "#052236",
    fogColor: "#06283d",
    fogNear: 12,
    fogFar: 68,
    hemiSky: "#4dd0e1",
    hemiGround: "#03131f",
    hemiIntensity: 0.9,
    keyColor: "#7be3f0",
    keyIntensity: 2.1,
    keyPos: [4, 22, 6],
    rimColor: "#188fa7",
    rimIntensity: 1.2,
    rimPos: [-10, 4, -10],
  },
  "night-neon": {
    bg: "#090d1a",
    fogColor: "#0b1122",
    fogNear: 20,
    fogFar: 95,
    hemiSky: "#395296",
    hemiGround: "#121521",
    hemiIntensity: 0.55,
    keyColor: "#85a6ff",
    keyIntensity: 1.2,
    keyPos: [12, 16, 10],
    rimColor: "#ff6b4a",
    rimIntensity: 1.5,
    rimPos: [-12, 6, -8],
  },
  "high-altitude": {
    bg: "#5b9be0",
    fogColor: "#b8d9fa",
    fogNear: 40,
    fogFar: 180,
    hemiSky: "#cfe6ff",
    hemiGround: "#68829e",
    hemiIntensity: 0.9,
    keyColor: "#fff8eb",
    keyIntensity: 3.1,
    keyPos: [20, 22, 12],
    rimColor: "#a8d4ff",
    rimIntensity: 0.9,
    rimPos: [-16, 8, -14],
  },
  "warm-heritage": {
    bg: "#d8cdb8",
    fogColor: "#d9cfc1",
    fogNear: 30,
    fogFar: 140,
    hemiSky: "#fff3db",
    hemiGround: "#594c3a",
    hemiIntensity: 0.95,
    keyColor: "#fff0d1",
    keyIntensity: 2.6,
    keyPos: [16, 18, 12],
    rimColor: "#e6c38c",
    rimIntensity: 0.85,
    rimPos: [-14, 9, -12],
  },
};
