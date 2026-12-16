#!/usr/bin/env node
/**
 * 100% Hands-Free Daily 3D Explainer Factory & TikTok Publisher.
 *
 * Runs every day on GitHub Actions (18:00 WIB / 11:00 UTC):
 *   1. Picks the next "pending" episode from automation/tiktok/topics.json
 *   2. Synthesizes natural conversational Indonesian VO with EXACT millisecond word timestamps:
 *      - Primary: ElevenLabs /with-timestamps (character-level acoustic alignment)
 *      - Fallback (100% free): Microsoft Edge Neural TTS (--write-subtitles WebVTT alignment)
 *   3. Normalizes VO loudness via ffmpeg WITHOUT destructive middle silence-cutting
 *      (scaling timestamps mathematically by 1/atempo so audio & text stay 100% locked in sync)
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
import { execFileSync, spawn } from "node:child_process";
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
const slugArg = process.argv.find((a) => a.startsWith("--slug="));
const targetSlug = slugArg ? slugArg.slice("--slug=".length).trim() : (process.env.TARGET_EPISODE_SLUG || "").trim();

function loadJson(p, fallback) {
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : fallback;
}

/**
 * Render native Blender 4.0 EEVEE animation MP4 (Option A), splitting across parallel
 * workers on multi-core runners (e.g. GitHub Actions 4-vCPU -> 4 workers = ~8-10 min total!).
 */
async function renderBlenderSceneVideo({ scriptRelPath, configPath, outMp4, fps, durationInFrames, samples = 1 }) {
  const scriptAbs = path.join(STUDIO_ROOT, scriptRelPath);
  if (!fs.existsSync(scriptAbs)) {
    throw new Error(`Blender episode script not found: ${scriptAbs}`);
  }
  const cpus = os.cpus().length;
  const workers = Math.min(4, Math.max(1, cpus >= 4 ? 4 : cpus >= 2 ? 2 : 1));
  const lpThreads = String(Math.max(1, Math.floor(cpus / workers)));

  const runChunk = (workerIdx, startF, endF, chunkOut) =>
    new Promise((resolve, reject) => {
      const displayNum = 120 + workerIdx * 5;
      const authFile = path.join(os.tmpdir(), `xvfb-auth-${process.pid}-${workerIdx}`);
      const args = [
        "-a",
        "-n",
        String(displayNum),
        "-f",
        authFile,
        "-s",
        "-screen 0 1280x1280x24",
        "blender",
        "--background",
        "--python-exit-code",
        "1",
        "--python",
        scriptAbs,
        "--",
        "--config",
        configPath,
        "--fps",
        String(fps),
        "--samples",
        String(samples),
        "--start",
        String(startF),
        "--end",
        String(endF),
        "--out",
        chunkOut,
      ];
      const child = spawn("xvfb-run", args, {
        cwd: STUDIO_ROOT,
        stdio: "inherit",
        env: { ...process.env, LIBGL_ALWAYS_SOFTWARE: "1", LP_NUM_THREADS: lpThreads },
      });
      child.on("close", (code) => {
        fs.rmSync(authFile, { force: true });
        if (code === 0 && fs.existsSync(chunkOut)) resolve(chunkOut);
        else reject(new Error(`Blender worker #${workerIdx} (${startF}-${endF}) failed with exit code ${code}`));
      });
    });

  if (workers === 1) {
    console.log(`[Blender Option A] Rendering ${durationInFrames} frames @ ${fps} FPS (samples=${samples})...`);
    await runChunk(0, 1, durationInFrames, outMp4);
    return;
  }

  const chunkSize = Math.ceil(durationInFrames / workers);
  const chunks = [];
  for (let w = 0; w < workers; w++) {
    const s = w * chunkSize + 1;
    const e = Math.min(durationInFrames, (w + 1) * chunkSize);
    if (s <= e) {
      chunks.push({ w, s, e, file: path.join(OUT_DIR, `blender-chunk-${w}.mp4`) });
    }
  }
  console.log(
    `[Blender Option A] Rendering ${durationInFrames} frames @ ${fps} FPS across ${chunks.length} parallel workers (samples=${samples}, LP_NUM_THREADS=${lpThreads})...`
  );
  await Promise.all(chunks.map((c) => runChunk(c.w, c.s, c.e, c.file)));

  const concatTxt = path.join(OUT_DIR, "blender-concat.txt");
  fs.writeFileSync(concatTxt, chunks.map((c) => `file '${c.file}'`).join("\n") + "\n", "utf8");
  execFileSync("ffmpeg", ["-y", "-f", "concat", "-safe", "0", "-i", concatTxt, "-c", "copy", outMp4], {
    stdio: "inherit",
  });
  for (const c of chunks) fs.rmSync(c.file, { force: true });
  fs.rmSync(concatTxt, { force: true });
}

/**
 * Reconstruct exact word-level timestamps from ElevenLabs character alignment.
 * Beats are joined by "\n", allowing exact beatIndex tracking for 3D scene cues.
 */
function parseElevenLabsAlignment(alignment) {
  if (
    !alignment ||
    !Array.isArray(alignment.characters) ||
    !Array.isArray(alignment.character_start_times_seconds) ||
    !Array.isArray(alignment.character_end_times_seconds)
  ) {
    return null;
  }

  const chars = alignment.characters;
  const starts = alignment.character_start_times_seconds;
  const ends = alignment.character_end_times_seconds;
  const words = [];

  let curWord = "";
  let curStart = -1;
  let curEnd = -1;
  let beatIndex = 0;

  const flush = () => {
    if (curWord.length > 0 && curStart >= 0) {
      words.push({
        word: curWord,
        startSec: curStart,
        endSec: Math.max(curStart + 0.04, curEnd),
        beatIndex,
      });
    }
    curWord = "";
    curStart = -1;
    curEnd = -1;
  };

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === "\n") {
      flush();
      beatIndex++;
      continue;
    }
    if (/\s/.test(ch)) {
      flush();
      continue;
    }
    if (curWord.length === 0) {
      curStart = starts[i];
    }
    curWord += ch;
    curEnd = ends[i];
  }
  flush();

  return words.length > 0 ? words : null;
}

async function generateElevenLabsVo(text, outMp3) {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey || process.env.TTS_ENGINE === "edge-tts") return { ok: false, exactWords: null };

  // Default: Revan — Native Casual Indonesian Narrator (matches @kalbotau / @kitabedah.idn tone)
  const primaryVoiceId = process.env.ELEVENLABS_VOICE_ID || "toWytqkL4Tt9Zea5MVqE";
  const allowEnglishFallback = process.env.ELEVENLABS_ALLOW_ENGLISH_FALLBACK === "true";
  const candidateIds = allowEnglishFallback ? [primaryVoiceId, "CwhRBWXzGAHq8TQ4Fs17"] : [primaryVoiceId];

  for (const voiceId of candidateIds) {
    try {
      const res = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/with-timestamps?output_format=mp3_44100_128`,
        {
          method: "POST",
          headers: {
            "xi-api-key": apiKey,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            text,
            model_id: "eleven_multilingual_v2",
            voice_settings: {
              stability: 0.42,
              similarity_boost: 0.82,
              style: 0.48,
              use_speaker_boost: true,
            },
          }),
        }
      );
      if (!res.ok) {
        const errSnippet = (await res.text()).slice(0, 140);
        console.warn(
          `ElevenLabs voice ${voiceId} HTTP ${res.status} (${errSnippet}) — switching to native Indonesian Edge Neural TTS.`
        );
        continue;
      }
      const payload = await res.json();
      if (!payload.audio_base64) {
        console.warn("ElevenLabs response missing audio_base64 — trying fallback.");
        continue;
      }
      fs.writeFileSync(outMp3, Buffer.from(payload.audio_base64, "base64"));
      const alignment = payload.alignment || payload.normalized_alignment;
      const exactWords = parseElevenLabsAlignment(alignment);
      console.log(
        `VO generated via ElevenLabs voice=${voiceId} /with-timestamps (${exactWords ? exactWords.length + " exact word timestamps" : "no alignment"}).`
      );
      return { ok: true, exactWords, voiceId };
    } catch (err) {
      console.warn(`ElevenLabs error (${err.message}) — trying fallback.`);
    }
  }
  return { ok: false, exactWords: null };
}

function parseVttTimestamp(ts) {
  const clean = ts.trim().replace(",", ".");
  const parts = clean.split(":").map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return Number(clean) || 0;
}

/**
 * Parse WebVTT/SRT subtitle cues generated by edge-tts into exact word timings.
 * Supports both 1-word-per-cue and multi-word phrase cues.
 */
function parseSubtitleFile(subPath, beats) {
  if (!fs.existsSync(subPath)) return null;
  const raw = fs.readFileSync(subPath, "utf8").replace(/\r\n/g, "\n");
  const blocks = raw.split(/\n{2,}/);
  const rawWords = [];

  for (const block of blocks) {
    const lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const timeIdx = lines.findIndex((l) => l.includes("-->"));
    if (timeIdx === -1) continue;
    const [startStr, endStr] = lines[timeIdx].split("-->");
    const cueStart = parseVttTimestamp(startStr);
    const cueEnd = Math.max(cueStart + 0.05, parseVttTimestamp(endStr.split(" ")[0]));
    const cueText = lines
      .slice(timeIdx + 1)
      .join(" ")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!cueText) continue;

    const cueWords = cueText.split(" ").filter(Boolean);
    if (cueWords.length === 1) {
      rawWords.push({ word: cueWords[0], startSec: cueStart, endSec: cueEnd });
    } else {
      const weights = cueWords.map((w) => Math.max(2, w.replace(/[^a-zA-Z0-9]/g, "").length));
      const total = weights.reduce((a, b) => a + b, 0);
      let cursor = cueStart;
      for (let i = 0; i < cueWords.length; i++) {
        const dur = (weights[i] / total) * (cueEnd - cueStart);
        rawWords.push({
          word: cueWords[i],
          startSec: cursor,
          endSec: Math.min(cueEnd, cursor + dur),
        });
        cursor += dur;
      }
    }
  }

  if (rawWords.length === 0) return null;

  // Map words to beatIndex proportionally by beat word count so 3D scene cues match spoken beats
  const beatCounts = beats.map((b) => b.trim().split(/\s+/).filter(Boolean).length);
  const totalExpected = beatCounts.reduce((a, b) => a + b, 0) || 1;
  let runningExpected = 0;
  const beatThresholds = beatCounts.map((c) => {
    runningExpected += c;
    return (runningExpected / totalExpected) * rawWords.length;
  });

  return rawWords.map((item, idx) => {
    let beatIndex = beatThresholds.findIndex((th) => idx < th);
    if (beatIndex === -1) beatIndex = beats.length - 1;
    return { ...item, beatIndex };
  });
}

function generateEdgeTtsVo(text, beats, outMp3) {
  const voice = process.env.EDGE_TTS_VOICE || "id-ID-ArdiNeural";
  const rate = process.env.EDGE_TTS_RATE || "+11%";
  const pitch = process.env.EDGE_TTS_PITCH || "+2Hz";
  const tmpTxt = path.join(os.tmpdir(), "daily-vo-script.txt");
  const tmpWordsJson = path.join(os.tmpdir(), "daily-vo-words.json");
  const tmpSub = path.join(os.tmpdir(), "daily-vo-subs.srt");
  const pyHelper = path.join(STUDIO_ROOT, "automation/audio/edge_tts_words.py");

  fs.writeFileSync(tmpTxt, text, "utf8");
  fs.rmSync(tmpWordsJson, { force: true });
  fs.rmSync(tmpSub, { force: true });

  try {
    if (fs.existsSync(pyHelper)) {
      execFileSync(
        "python3",
        [pyHelper, tmpTxt, outMp3, tmpWordsJson, voice, rate, pitch],
        { stdio: "inherit" }
      );
      if (fs.existsSync(tmpWordsJson)) {
        const exactWords = JSON.parse(fs.readFileSync(tmpWordsJson, "utf8"));
        if (Array.isArray(exactWords) && exactWords.length > 0) {
          console.log(
            `VO generated via Native Indonesian Edge Neural TTS (${voice}, ${exactWords.length} exact WordBoundary timestamps).`
          );
          return { ok: true, exactWords };
        }
      }
    }

    // CLI fallback if python helper didn't produce JSON
    execFileSync(
      "edge-tts",
      ["--voice", voice, `--rate=${rate}`, `--pitch=${pitch}`, "--file", tmpTxt, "--write-media", outMp3, "--write-subtitles", tmpSub],
      { stdio: "inherit" }
    );
    const exactWords = parseSubtitleFile(tmpSub, beats);
    console.log(
      `VO generated via Edge Neural TTS CLI (${voice}, rate=${rate}, ${exactWords ? exactWords.length + " synced subtitle words" : "no subtitles"}).`
    );
    return { ok: true, exactWords };
  } catch (err) {
    console.warn(`edge-tts unavailable (${err.message}).`);
    return { ok: false, exactWords: null };
  } finally {
    fs.rmSync(tmpTxt, { force: true });
    fs.rmSync(tmpWordsJson, { force: true });
    fs.rmSync(tmpSub, { force: true });
  }
}

function normalizeVoAudio(rawPath, cleanWavPath, { speedMultiplier = 1.0, trimSilence = false } = {}) {
  const filters = [];
  if (trimSilence) {
    filters.push(
      "silenceremove=start_periods=1:start_duration=0.04:start_threshold=-38dB:stop_periods=-1:stop_duration=0.22:stop_threshold=-38dB"
    );
  }
  if (speedMultiplier !== 1.0) {
    filters.push(`atempo=${speedMultiplier}`);
  }
  filters.push("loudnorm=I=-16:TP=-1.5:LRA=11");

  execFileSync(
    "ffmpeg",
    ["-y", "-v", "error", "-i", rawPath, "-af", filters.join(","), "-ar", "48000", "-ac", "1", cleanWavPath],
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

function computeTimings(beats, durationSec, fps, exactWords = null, speedMultiplier = 1.0) {
  const durationInFrames = Math.ceil(durationSec * fps) + Math.round(fps * 0.45);

  // Path A: True acoustic millisecond-synced timestamps (ElevenLabs alignment or Edge TTS subtitles)
  if (Array.isArray(exactWords) && exactWords.length > 0) {
    const words = exactWords.map((item) => {
      const startSec = Math.max(0, item.startSec / speedMultiplier);
      const endSec = Math.min(durationSec, Math.max(startSec + 0.04, item.endSec / speedMultiplier));
      const startFrame = Math.round(startSec * 60);
      const endFrame = Math.max(startFrame + 2, Math.round(endSec * 60));
      return {
        word: item.word,
        startFrame,
        endFrame,
        beatIndex: item.beatIndex,
      };
    });

    // Derive exact 6 beat scene boundaries directly from spoken beat transitions
    const beatFrames = [0];
    for (let b = 0; b < beats.length; b++) {
      const beatWords = words.filter((w) => w.beatIndex === b);
      if (beatWords.length > 0) {
        const last = beatWords[beatWords.length - 1];
        beatFrames.push(Math.max(beatFrames[beatFrames.length - 1] + 15, Math.round((last.endFrame / 60) * fps)));
      } else {
        const fallbackSec = ((b + 1) / beats.length) * durationSec;
        beatFrames.push(Math.round(fallbackSec * fps));
      }
    }
    beatFrames[beatFrames.length - 1] = durationInFrames;

    const cleanWords = words.map(({ word, startFrame, endFrame }) => ({ word, startFrame, endFrame }));
    return { words: cleanWords, beatFrames, durationInFrames, syncMode: "acoustic-exact" };
  }

  // Path B: Weighted fallback estimator (used only if no TTS engine is available)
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

  const beatFrames = [0];
  let wordCursor = 0;
  for (let b = 0; b < beats.length; b++) {
    const wc = beats[b].trim().split(/\s+/).filter(Boolean).length;
    wordCursor += wc;
    const lastWord = words[Math.min(words.length - 1, Math.max(0, wordCursor - 1))];
    const sec = lastWord ? lastWord.endFrame / 60 : durationSec;
    beatFrames.push(Math.round(sec * fps));
  }
  beatFrames[beatFrames.length - 1] = durationInFrames;

  return { words, beatFrames, durationInFrames, syncMode: "estimated" };
}

async function main() {
  const bank = loadJson(TOPICS_PATH, { episodes: [] });
  const history = loadJson(HISTORY_PATH, []);

  const ep = targetSlug
    ? bank.episodes.find((item) => item.slug === targetSlug)
    : bank.episodes.find((item) => item.status === "pending");
  if (!ep) {
    console.log(
      targetSlug
        ? `Episode slug "${targetSlug}" not found in automation/tiktok/topics.json!`
        : "All episodes in automation/tiktok/topics.json have already been published!"
    );
    return;
  }

  const isBlenderOptionA = Boolean(ep.blenderScript);
  console.log("=== 3D Explainer Autopilot Daily Factory ===");
  console.log(`Selected Episode : ${ep.slug}`);
  console.log(`Title            : ${ep.title}`);
  console.log(`Render Engine    : ${isBlenderOptionA ? `Native Blender 4.0 EEVEE (${ep.blenderScript})` : `Three.js (${ep.archetype})`}`);

  // Pre-flight TikTok OAuth2 refresh BEFORE rendering:
  // 1) Fails fast in 2s if refresh_token is invalid/expired (zero wasted render time)
  // 2) Immediately captures TikTok's rotated refresh_token so GitHub Actions persists it even if later steps fail
  let preflightToken = null;
  if (!dryRun && !renderOnly) {
    const clientKey = process.env.TIKTOK_CLIENT_KEY;
    const clientSecret = process.env.TIKTOK_CLIENT_SECRET;
    const refreshToken = process.env.TIKTOK_REFRESH_TOKEN;
    if (!clientKey || !clientSecret || !refreshToken) {
      throw new Error("Missing TIKTOK_CLIENT_KEY / TIKTOK_CLIENT_SECRET / TIKTOK_REFRESH_TOKEN secrets.");
    }
    console.log("Pre-flight: Refreshing TikTok OAuth2 token before rendering...");
    preflightToken = await refreshTikTokAccessToken({ clientKey, clientSecret, refreshToken });
    console.log(`TikTok OAuth2 ready (access_token valid ~${Math.round((preflightToken.expiresIn || 7200) / 60)} min).`);
  }

  fs.mkdirSync(AUTO_AUDIO_DIR, { recursive: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const fullScript = ep.beats.join("\n");
  const rawMp3 = path.join(OUT_DIR, `${ep.slug}-vo-raw.mp3`);
  const cleanWav = path.join(AUTO_AUDIO_DIR, "vo-clean.wav");
  const blenderMp4 = path.join(AUTO_AUDIO_DIR, "blender-3d.mp4");

  let voSource = "";
  let exactWords = null;
  let hasVo = false;

  const elRes = await generateElevenLabsVo(fullScript, rawMp3);
  if (elRes.ok) {
    hasVo = true;
    voSource = "elevenlabs";
    exactWords = elRes.exactWords;
  } else {
    const edgeRes = generateEdgeTtsVo(fullScript, ep.beats, rawMp3);
    if (edgeRes.ok) {
      hasVo = true;
      voSource = "edge-tts";
      exactWords = edgeRes.exactWords;
    }
  }

  const speedMultiplier = voSource === "elevenlabs" ? 1.06 : 1.0;
  let durationSec = 44;
  if (hasVo && fs.existsSync(rawMp3)) {
    // Never run destructive middle silence-trimming when we have exact acoustic word timestamps
    const trimSilence = !exactWords;
    durationSec = normalizeVoAudio(rawMp3, cleanWav, { speedMultiplier, trimSilence });
    console.log(`Normalized VO duration (${voSource}, trimSilence=${trimSilence}): ${durationSec.toFixed(2)}s`);
  } else {
    const wc = fullScript.split(/\s+/).filter(Boolean).length;
    durationSec = Math.max(36, Math.round(wc / 2.4));
    console.warn(`No TTS engine available; using estimated duration ${durationSec}s (visual + BGM/SFX).`);
  }

  const fps = ep.renderFps || 30;
  const { words, beatFrames, durationInFrames, syncMode } = computeTimings(
    ep.beats,
    durationSec,
    fps,
    exactWords,
    speedMultiplier
  );
  console.log(`Caption Sync Mode: ${syncMode} (${words.length} words, beatFrames=${JSON.stringify(beatFrames)})`);

  const epIdx = bank.episodes.findIndex((item) => item.slug === ep.slug);
  const defaultEpNum = epIdx >= 0 ? epIdx + 2 : undefined; // Ep 1 = submarine-implosion (separate), topics.json starts at Ep 2
  const coverConfig = (() => {
    const base = ep.cover || {};
    const cleanTitle = String(ep.title || "").replace(/\s+/g, " ").trim().toUpperCase();
    const commaIdx = cleanTitle.indexOf(",");
    const autoTop =
      commaIdx > 4 && commaIdx < cleanTitle.length - 4
        ? cleanTitle.slice(0, commaIdx + 1).trim()
        : cleanTitle.split(" ").slice(0, Math.ceil(cleanTitle.split(" ").length / 2)).join(" ");
    const autoAccent =
      commaIdx > 4 && commaIdx < cleanTitle.length - 4
        ? cleanTitle.slice(commaIdx + 1).trim()
        : cleanTitle.split(" ").slice(Math.ceil(cleanTitle.split(" ").length / 2)).join(" ");
    return {
      episodeNumber: base.episodeNumber ?? defaultEpNum,
      badge: base.badge || ep.hud?.hook?.[0] || "BEDAH 3D X-RAY",
      headlineTop: base.headlineTop || autoTop,
      headlineAccent: base.headlineAccent || autoAccent,
      footerLeft: base.footerLeft || ep.hud?.closing?.[0] || "ANIMASI 3D TEKNIK",
      footerRight: base.footerRight || "3D X-RAY",
      coverBgRelPath: "episodes/auto-daily/cover-bg.png",
      coverTimestampRatio: base.coverTimestampRatio ?? 0.72,
    };
  })();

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
    ...(isBlenderOptionA ? { blenderVideoRelPath: "episodes/auto-daily/blender-3d.mp4" } : {}),
    ...(ep.sfxProfile ? { sfxProfile: ep.sfxProfile } : {}),
    ...(ep.customCalloutPins ? { customCalloutPins: ep.customCalloutPins } : {}),
    cover: coverConfig,
    beatFrames,
    hud: ep.hud,
    words,
  };

  const coverBgPng = path.join(AUTO_AUDIO_DIR, "cover-bg.png");
  const coverOutPng = path.join(OUT_DIR, `${ep.slug}-pratinjau-cover.png`);

  const renderCoverPreview = (sourceMediaPath, isImageSource = false) => {
    try {
      if (isImageSource) {
        fs.copyFileSync(sourceMediaPath, coverBgPng);
      } else {
        const seekSec = Math.max(0.5, durationSec * (coverConfig.coverTimestampRatio || 0.72));
        execFileSync(
          "ffmpeg",
          ["-y", "-v", "error", "-ss", seekSec.toFixed(2), "-i", sourceMediaPath, "-vframes", "1", coverBgPng],
          { stdio: "inherit" }
        );
      }
      execFileSync(
        "npx",
        [
          "remotion",
          "still",
          "src/index.ts",
          "AutoDailyCover",
          coverOutPng,
          "--gl=swangle",
          "--overwrite",
        ],
        { cwd: STUDIO_ROOT, stdio: "inherit" }
      );
      console.log(`Generated 1080x1920 Video Cover Preview -> ${coverOutPng}`);
    } catch (err) {
      console.warn(`Warning: failed to generate video cover preview: ${err.message}`);
    } finally {
      fs.rmSync(coverBgPng, { force: true });
    }
  };

  fs.writeFileSync(ACTIVE_EP_PATH, JSON.stringify(activeConfig, null, 2) + "\n", "utf8");
  console.log(`Wrote ${ACTIVE_EP_PATH} (${durationInFrames} frames @ ${fps} FPS).`);

  if (dryRun) {
    if (isBlenderOptionA) {
      const qaDir = path.join(OUT_DIR, `${ep.slug}-blender-qa`);
      const scriptAbs = path.join(STUDIO_ROOT, ep.blenderScript);
      console.log(`[DRY RUN] Rendering native Blender 4.0 QA stills -> ${qaDir}...`);
      execFileSync(
        "xvfb-run",
        [
          "-a",
          "-s",
          "-screen 0 1280x1280x24",
          "blender",
          "--background",
          "--python-exit-code",
          "1",
          "--python",
          scriptAbs,
          "--",
          "--config",
          ACTIVE_EP_PATH,
          "--fps",
          String(fps),
          "--samples",
          "2",
          "--qa-stills",
          qaDir,
        ],
        { cwd: STUDIO_ROOT, stdio: "inherit", env: { ...process.env, LIBGL_ALWAYS_SOFTWARE: "1" } }
      );
      const qaFiles = fs.existsSync(qaDir) ? fs.readdirSync(qaDir).filter((f) => f.endsWith(".png")).sort() : [];
      const targetIdx = Math.max(0, Math.min(qaFiles.length - 1, Math.round((coverConfig.coverTimestampRatio || 0.72) * (qaFiles.length - 1))));
      const heroStill = qaFiles[targetIdx] || qaFiles[qaFiles.length - 1];
      if (heroStill) {
        renderCoverPreview(path.join(qaDir, heroStill), true);
      }
      console.log(`[DRY RUN] Success! Native Blender QA stills + cover preview saved to ${OUT_DIR}. Skipping full render & TikTok upload.`);
      return;
    }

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
    renderCoverPreview(qaStill, true);
    console.log(`[DRY RUN] Success! QA still + cover preview saved to ${OUT_DIR}. Skipping full render & TikTok upload.`);
    return;
  }

  // Option A: Render native Blender 4.0 3D scene MP4 BEFORE fast Remotion UI/Caption/SFX compositing!
  if (isBlenderOptionA) {
    if (process.argv.includes("--skip-blender") && fs.existsSync(blenderMp4)) {
      console.log(`[Blender Option A] Reusing existing ${blenderMp4} (--skip-blender).`);
    } else {
      await renderBlenderSceneVideo({
        scriptRelPath: ep.blenderScript,
        configPath: ACTIVE_EP_PATH,
        outMp4: blenderMp4,
        fps,
        durationInFrames,
        samples: Number(process.env.BLENDER_SAMPLES || 1),
      });
    }
  }

  // Render final 720x1280 MP4 via Remotion (composites Blender 3D + Kita Bedah Header + Pins + Captions + 18 SFX)
  const mp4Out = path.join(OUT_DIR, `${ep.slug}-720p-${fps}fps.mp4`);
  const cpus = Math.max(2, Math.min(4, os.cpus().length));
  console.log(`Compositing ${durationInFrames} frames @ ${fps} FPS (720x1280) with concurrency=${cpus}...`);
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

  // Auto-generate 1080x1920 High-CTR Cover / Pratinjau PNG (included automatically in GitHub Actions Artifact!)
  const coverSourceMp4 = isBlenderOptionA && fs.existsSync(blenderMp4) ? blenderMp4 : mp4Out;
  renderCoverPreview(coverSourceMp4, false);

  if (renderOnly) {
    console.log(`[RENDER ONLY] Saved MP4 at ${mp4Out} and cover preview at ${coverOutPng}`);
    return;
  }

  // Upload straight to Official TikTok Content Posting API v2 using pre-flight accessToken
  // (never call refreshTikTokAccessToken twice because TikTok rotates & invalidates the previous refresh_token!)
  const tok = preflightToken;
  if (!tok || !tok.accessToken) {
    throw new Error("Missing pre-flight TikTok OAuth2 access token.");
  }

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
    videoCoverTimestampMs: 0,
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
    renderEngine: isBlenderOptionA ? "blender-eevee-option-a" : "threejs",
    syncMode,
    result: pubRes,
  });

  fs.writeFileSync(TOPICS_PATH, JSON.stringify(bank, null, 2) + "\n", "utf8");
  fs.writeFileSync(HISTORY_PATH, JSON.stringify(history, null, 2) + "\n", "utf8");
  // Clean temporary VO wav & Blender MP4 so repo stays clean
  fs.rmSync(cleanWav, { force: true });
  fs.rmSync(blenderMp4, { force: true });
  console.log(`DONE! Episode "${ep.slug}" rendered & published to TikTok automatically.`);
}

main().catch((err) => {
  console.error("AUTOPILOT ERROR:", err.message);
  process.exit(1);
});
