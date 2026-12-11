export const EPISODE_SLUG = "submarine-implosion";
export const EPISODE_FPS = 60;
export const EPISODE_DURATION_FRAMES = 3452; // 57.03s VO + 0.5s outro tail

// Exact beat boundaries derived from voTiming.json
export const BEATS = {
  HOOK_START: 0,
  HOOK_END: 498,
  SCALE_START: 498,
  SCALE_END: 1101,
  CUTAWAY_START: 1101,
  CUTAWAY_END: 1725,
  CONFLICT_START: 1725,
  IMPLOSION_PEAK: 2080,
  CONFLICT_END: 2443,
  RESOLUTION_START: 2443,
  RESOLUTION_END: 3038,
  CLOSING_START: 3038,
  CLOSING_END: 3452,
} as const;
