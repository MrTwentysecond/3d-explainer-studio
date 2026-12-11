#!/usr/bin/env node
/**
 * Adds a rendered episode into automation/tiktok/queue.json scheduled for the next open day.
 *
 * Usage:
 *   node enqueue_episode.mjs \
 *     --slug submarine-implosion \
 *     --title "Kenapa Kapal Selam Hancur dalam 20 Milidetik?" \
 *     --video out/submarine-implosion/submarine-implosion-720p-30fps.mp4 \
 *     --caption "Satu retakan sekecil rambut di kedalaman 3.800m..." \
 *     --hashtags "#sains,#fisika,#kapalselam,#animasi3d,#edukasi"
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const QUEUE_PATH = path.join(__dirname, "queue.json");

function parseArgs(argv) {
  const opts = {};
  for (let i = 2; i < argv.length; i += 2) {
    const key = argv[i]?.replace(/^--/, "");
    if (key) opts[key] = argv[i + 1] || "";
  }
  return opts;
}

function nextDateAfter(isoDate) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

const args = parseArgs(process.argv);
if (!args.slug || !args.video || !args.caption) {
  console.error("Required: --slug <slug> --video <relative-mp4-path> --caption <text> [--title ...] [--hashtags '#a,#b'] [--date YYYY-MM-DD]");
  process.exit(1);
}

const queue = fs.existsSync(QUEUE_PATH)
  ? JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"))
  : { timezone: "Asia/Jakarta", scheduleTime: "18:00", items: [] };

const existingDates = queue.items.map((x) => x.publishDate).filter(Boolean).sort();
const todayWib = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
const publishDate =
  args.date ||
  (existingDates.length ? nextDateAfter(existingDates[existingDates.length - 1]) : todayWib);

const entry = {
  slug: args.slug,
  title: args.title || args.slug,
  videoPath: args.video,
  thumbnailPath: args.thumbnail || "",
  captionsSrtPath: args.srt || "",
  driveFolderId: args["drive-folder-id"] || "",
  driveVideoFileId: args["drive-video-id"] || "",
  driveVideoUrl: args["drive-video-url"] || "",
  caption: args.caption,
  hashtags: (args.hashtags || "#edukasi,#sains,#animasi3d,#faktaunik")
    .split(",")
    .map((h) => h.trim())
    .filter(Boolean),
  publishDate,
  publishTarget: args.target || "inbox",
  privacyLevel: args.privacy || "PUBLIC_TO_EVERYONE",
  status: "pending",
};

const existingIdx = queue.items.findIndex((x) => x.slug === entry.slug);
if (existingIdx >= 0) queue.items[existingIdx] = { ...queue.items[existingIdx], ...entry };
else queue.items.push(entry);

fs.writeFileSync(QUEUE_PATH, JSON.stringify(queue, null, 2) + "\n", "utf8");
console.log(`Enqueued "${entry.slug}" for ${entry.publishDate} at ${queue.scheduleTime} WIB.`);
