#!/usr/bin/env node
/**
 * 100% Hands-Free Daily 3D Explainer Factory & TikTok Publisher.
 *
 * Runs every day on GitHub Actions (18:00 WIB / 11:00 UTC):
 *   1. Picks the next "pending" episode from automation/tiktok/topics.json
 *   2. Synthesizes natural Indonesian VO via ElevenLabs (if ELEVENLABS_API_KEY is set)
 *      with automatic 100% FREE fallback to Microsoft Edge Neural TTS (id-ID-ArdiNeural)
 *   3. Trims silence & normalizes VO via ffmpeg, computes exact 30 FPS beat & word timings
 *   4. Writes src/episodes/auto-daily/activeEpisode.json
 *   5. Renders the 720x1280 @ 30 FPS Three.js + Remotion MP4 into /tmp/daily-out/<slug>.mp4
 *   6. Uploads directly to Official TikTok Content Posting API v2 (inbox or direct)
 *   7. Marks episode "published" in topics.json + appends audit log in history.json
 *
 * Flags:
 *   --dry-run        Generate VO + activeEpisode.json + render 1 QA still only (no full render, no upload)
 *   --render-only    Generate VO + render full MP4 to /tmp/daily-out/<slug>.mp4 without uploading
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { publishVideoToTikTok, refreshTikTokAccessToken } from "./tiktok_api_v2.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STUDIO_ROOT = path.resolve(__dirname, "../..");
const TOPICS_PATH = path.join(__dirname, "topics.json");
const HISTORY_PATH = path.join(__dirname, "history.json");
const ACTIVE_EP_PATH = path.join(STUDIO_ROOT, "src/episodes/auto-daily/activeEpisode.json");
const AUTO_AUDIO_DIR = path.join(STUDIO_ROOT, "public/episodes/auto-daily");
const OUT_DIR = "/tmp/daily-out";

const dryRun = process.argv.includes("--dry-run");
const renderOnly = process.argv.includes("--render-only");

function loadJson(p, fallback) {
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : fallback;
}

async function generateElevenLabsVo(text, outMp3) {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) return false;
  const voiceId = process.env.ELEVENLABS_VOICE_ID || "CwhRBWXzGAHq8TQ4Fs17"; // Roger resonant narrator
  try {
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text,
          model_id: "eleven_multilingual_v2",
          voice_settings: {
            stability: 0.40,
            similarity_boost: 0.80,
            style: 0.45,
            use_speaker_boost: true,
          },
        }),
      }
    );
    if (!res.ok) {
      console.warn(`ElevenLabs HTTP ${res.status} — falling back to free Edge Neural TTS.`);
      return false;
    }
    fs.writeFileSync(outMp3, Buffer.from(await res.arrayBuffer()));
    console.log("VO generated via ElevenLabs (eleven_multilingual_v2, conversational preset).");
    return true;
  } catch (err) {
    console.warn(`ElevenLabs error (${err.message}) — falling back to free Edge Neural TTS.`);
    return false;
  }
}

function generateEdgeTtsVo(text, outMp3) {
  const voice = process.env.EDGE_TTS_VOICE || "id-ID-ArdiNeural";
  const rate = process.env.EDGE_TTS_RATE || "+10%";
  const pitch = process.env.EDGE_TTS_PITCH || "+1Hz";
  const tmpTxt = path.join(os.tmpdir(), "daily-vo-script.txt");
  fs.writeFileSync(tmpTxt, text, "utf8");
  try {
    execFileSync(
      "edge-tts",
      ["--voice", voice, `--rate=${rate}`, `--pitch=${pitch}`, "--file", tmpTxt, "--write-media", outMp3],
      { stdio: "inherit" }
    );
    console.log(`VO generated via free Edge Neural TTS (${voice}, rate=${rate}, pitch=${pitch}).`);
    return true;
  } catch (err) {
    console.warn(`edge-tts unavailable (${err.message}).`);
    return false;
  } finally {
    fs.rmSync(tmpTxt, { force: true });
  }
}

function trimVoAudio(rawPath, cleanWavPath, speedMultiplier = 1.0) {
  const filters = [
    "silenceremove=start_periods=1:start_duration=0.04:start_threshold=-38dB:stop_periods=-1:stop_duration=0.22:stop_threshold=-38dB",
  ];
  if (speedMultiplier !== 1.0) {
    filters.push(`atempo=${speedMultiplier}`);
  }
  filters.push("loudnorm=I=-16:TP=-1.5:LRA=11");
  const filter = filters.join(",");
  execFileSync(
    "ffmpeg",
    ["-y", "-v", "error", "-i", rawPath, "-af", filter, "-ar", "48000", "-ac", "1", cleanWavPath],
    { stdio: "inherit" }
  );
  const durRaw = execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      cleanWavPath,
    ],
    { encoding: "utf8" }
  ).trim();
  return Number(durRaw);
}

function computeTimings(beats, durationSec, fps) {
  const allWords = beats
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);

  const weights = allWords.map((w) => {
    const base = Math.max(2, w.replace(/[^a-zA-Z0-9]/g, "").length);
    const pause = /[.!?]$/.test(w) ? 4 : /[,;:]$/.test(w) ? 2 : 0;
    return base + pause;
  });
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  let cursor = 0;
  // Caption words always indexed at 60 FPS reference timeline (for WordCaptions.tsx)
  const words = allWords.map((word, idx) => {
    const dur = (weights[idx] / totalWeight) * durationSec;
    const startSec = cursor;
    const endSec = Math.min(durationSec, cursor + dur);
    cursor = endSec;
    return {
      word,
      startFrame: Math.round(startSec * 60),
      endFrame: Math.max(Math.round(startSec * 60) + 1, Math.round(endSec * 60)),
    };
  });

  // Compute exact 6 beat boundaries in composition FPS (30 FPS)
  const beatFrames = [0];
  let wordCursor = 0;
  for (let b = 0; b < beats.length; b++) {
    const wc = beats[b].trim().split(/\s+/).filter(Boolean).length;
    wordCursor += wc;
    const lastWord = words[Math.min(words.length - 1, Math.max(0, wordCursor - 1))];
    const sec = lastWord ? lastWord.endFrame / 60 : durationSec;
    beatFrames.push(Math.round(sec * fps));
  }
  const durationInFrames = Math.ceil(durationSec * fps) + Math.round(fps * 0.5);
  beatFrames[beatFrames.length - 1] = durationInFrames;

  return { words, beatFrames, durationInFrames };
}

async function main() {
  const bank = loadJson(TOPICS_PATH, { episodes: [] });
  const history = loadJson(HISTORY_PATH, []);

  const ep = bank.episodes.find((item) => item.status === "pending");
  if (!ep) {
    console.log("All episodes in automation/tiktok/topics.json have already been published!");
    return;
  }

  console.log("=== 3D Explainer Autopilot Daily Factory ===");
  console.log(`Selected Episode : ${ep.slug}`);
  console.log(`Title            : ${ep.title}`);
  console.log(`3D Archetype     : ${ep.archetype} (${ep.lightingPreset})`);

  fs.mkdirSync(AUTO_AUDIO_DIR, { recursive: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const fullScript = ep.beats.join("\n");
  const rawMp3 = path.join(OUT_DIR, `${ep.slug}-vo-raw.mp3`);
  const cleanWav = path.join(AUTO_AUDIO_DIR, "vo-clean.wav");

  let voSource = "";
  let hasVo = await generateElevenLabsVo(fullScript, rawMp3);
  if (hasVo) {
    voSource = "elevenlabs";
  } else {
    hasVo = generateEdgeTtsVo(fullScript, rawMp3);
    if (hasVo) voSource = "edge-tts";
  }

  let durationSec = 48;
  if (hasVo && fs.existsSync(rawMp3)) {
    const speedMultiplier = voSource === "elevenlabs" ? 1.06 : 1.0;
    durationSec = trimVoAudio(rawMp3, cleanWav, speedMultiplier);
    console.log(`Trimmed VO duration (${voSource}): ${durationSec.toFixed(2)}s`);
  } else {
    const wc = fullScript.split(/\s+/).filter(Boolean).length;
    durationSec = Math.max(36, Math.round(wc / 2.4));
    console.warn(`No TTS engine available; using estimated duration ${durationSec}s (visual + BGM/SFX).`);
  }

  const fps = 30;
  const { words, beatFrames, durationInFrames } = computeTimings(ep.beats, durationSec, fps);

  const activeConfig = {
    slug: ep.slug,
    title: ep.title,
    archetype: ep.archetype,
    lightingPreset: ep.lightingPreset,
    accentColor: ep.accentColor,
    fps,
    durationInFrames,
    hasVoAudio: hasVo,
    voAudioRelPath: hasVo ? "episodes/auto-daily/vo-clean.wav" : "",
    bgmAudioRelPath: "episodes/submarine-implosion/audio/sfx/bgm-abyssal.wav",
    beatFrames,
    hud: ep.hud,
    words,
  };

  fs.writeFileSync(ACTIVE_EP_PATH, JSON.stringify(activeConfig, null, 2) + "\n", "utf8");
  console.log(`Wrote ${ACTIVE_EP_PATH} (${durationInFrames} frames @ ${fps} FPS).`);

  if (dryRun) {
    const qaStill = path.join(OUT_DIR, `${ep.slug}-qa.png`);
    const sampleFrame = Math.min(durationInFrames - 10, beatFrames[2] + 30);
    console.log(`[DRY RUN] Rendering QA verification still at frame ${sampleFrame}...`);
    execFileSync(
      "npx",
      [
        "remotion",
        "still",
        "src/index.ts",
        "AutoDailyExplainerHD30",
        qaStill,
        `--frame=${sampleFrame}`,
        "--gl=swangle",
        "--overwrite",
      ],
      { cwd: STUDIO_ROOT, stdio: "inherit" }
    );
    console.log(`[DRY RUN] Success! QA still saved to ${qaStill}. Skipping full render & TikTok upload.`);
    return;
  }

  // Render full 720x1280 @ 30 FPS 3D MP4 directly on GitHub Actions Ubuntu runner
  const mp4Out = path.join(OUT_DIR, `${ep.slug}-720p-30fps.mp4`);
  const cpus = Math.max(2, Math.min(4, os.cpus().length));
  console.log(`Rendering ${durationInFrames} frames @ 30 FPS (720x1280) with concurrency=${cpus}...`);
  execFileSync(
    "npx",
    [
      "remotion",
      "render",
      "src/index.ts",
      "AutoDailyExplainerHD30",
      mp4Out,
      "--codec=h264",
      "--crf=18",
      "--pixel-format=yuv420p",
      "--gl=swangle",
      `--concurrency=${cpus}`,
      "--overwrite",
    ],
    { cwd: STUDIO_ROOT, stdio: "inherit" }
  );

  if (renderOnly) {
    console.log(`[RENDER ONLY] Saved MP4 at ${mp4Out}`);
    return;
  }

  // Upload straight to Official TikTok Content Posting API v2
  const clientKey = process.env.TIKTOK_CLIENT_KEY;
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET;
  const refreshToken = process.env.TIKTOK_REFRESH_TOKEN;
  if (!clientKey || !clientSecret || !refreshToken) {
    throw new Error("Missing TIKTOK_CLIENT_KEY / TIKTOK_CLIENT_SECRET / TIKTOK_REFRESH_TOKEN secrets.");
  }

  console.log("Refreshing TikTok OAuth2 token...");
  const tok = await refreshTikTokAccessToken({ clientKey, clientSecret, refreshToken });

  const publishTarget = process.env.TIKTOK_PUBLISH_TARGET || "inbox";
  const privacyLevel = process.env.TIKTOK_PRIVACY_LEVEL || "SELF_ONLY";
  const fullCaption = `${ep.caption}\n\n${(ep.hashtags || []).join(" ")}`.trim();

  console.log(`Uploading ${mp4Out} to TikTok (target=${publishTarget}, privacy=${privacyLevel})...`);
  const pubRes = await publishVideoToTikTok({
    accessToken: tok.accessToken,
    videoPath: mp4Out,
    caption: fullCaption,
    publishTarget,
    privacyLevel,
  });
  console.log("TikTok API result:", JSON.stringify(pubRes));

  // Mark published & persist lightweight state (no giant MP4 committed to git!)
  ep.status = "published";
  ep.publishedAt = new Date().toISOString();
  ep.publishResult = pubRes;

  history.push({
    slug: ep.slug,
    title: ep.title,
    publishedAt: ep.publishedAt,
    archetype: ep.archetype,
    result: pubRes,
  });

  fs.writeFileSync(TOPICS_PATH, JSON.stringify(bank, null, 2) + "\n", "utf8");
  fs.writeFileSync(HISTORY_PATH, JSON.stringify(history, null, 2) + "\n", "utf8");
  // Clean temporary VO wav so repo stays clean
  fs.rmSync(cleanWav, { force: true });
  console.log(`DONE! Episode "${ep.slug}" rendered & published to TikTok automatically.`);
}

main().catch((err) => {
  console.error("AUTOPILOT ERROR:", err.message);
  process.exit(1);
});
