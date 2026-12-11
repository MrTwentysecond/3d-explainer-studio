#!/usr/bin/env node
/**
 * Master Daily TikTok Upload Orchestrator (Dual-Mode: Official TikTok API v2 + Webhook/Drive).
 * Designed to run 24/7 via GitHub Actions cron (18:00 WIB / 11:00 UTC), local cron, or n8n.
 *
 * Environment Variables:
 *   UPLOAD_MODE              "auto" (default) | "tiktok_api" | "webhook" | "both"
 *   TIKTOK_CLIENT_KEY        TikTok Developer App Client Key
 *   TIKTOK_CLIENT_SECRET     TikTok Developer App Client Secret
 *   TIKTOK_REFRESH_TOKEN     TikTok OAuth2 Refresh Token
 *   TIKTOK_PUBLISH_TARGET    "inbox" (Drafts, default) | "direct" (Feed post)
 *   AUTOMATION_WEBHOOK_URL   n8n / Make.com webhook URL
 *   AUTOMATION_WEBHOOK_SECRET Optional HMAC-SHA256 signing secret
 *
 * CLI Flags:
 *   --dry-run        Validate next queued item & print payloads without uploading
 *   --force-next     Ignore publishDate check and process the next pending item now
 *   --mode <mode>    Override UPLOAD_MODE
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { publishVideoToTikTok, refreshTikTokAccessToken } from "./tiktok_api_v2.mjs";
import { triggerAutomationWebhook } from "./webhook_publisher.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STUDIO_ROOT = path.resolve(__dirname, "../..");
const QUEUE_PATH = path.join(__dirname, "queue.json");
const HISTORY_PATH = path.join(__dirname, "history.json");

function parseArgs(argv) {
  const opts = {
    dryRun: false,
    forceNext: false,
    mode: process.env.UPLOAD_MODE || "auto",
  };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === "--dry-run") opts.dryRun = true;
    else if (argv[i] === "--force-next") opts.forceNext = true;
    else if (argv[i] === "--mode") opts.mode = argv[++i] || "auto";
  }
  return opts;
}

function getTodayWibDate() {
  // Format YYYY-MM-DD in Asia/Jakarta (WIB, UTC+7)
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function loadJson(filePath, fallback) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

async function main() {
  const opts = parseArgs(process.argv);
  const todayWib = getTodayWibDate();
  const queue = loadJson(QUEUE_PATH, { timezone: "Asia/Jakarta", scheduleTime: "18:00", items: [] });
  const history = loadJson(HISTORY_PATH, []);

  const item = queue.items.find((entry) => {
    if (entry.status !== "pending") return false;
    if (opts.forceNext) return true;
    return !entry.publishDate || entry.publishDate <= todayWib;
  });

  if (!item) {
    console.log(`[${todayWib} WIB] No pending TikTok video due for upload today.`);
    return;
  }

  const fullCaption = `${item.caption}\n\n${(item.hashtags || []).join(" ")}`.trim();
  const absVideoPath = path.resolve(STUDIO_ROOT, item.videoPath);
  const hasLocalVideo = fs.existsSync(absVideoPath);
  const videoSizeBytes = hasLocalVideo ? fs.statSync(absVideoPath).size : 0;

  const hasTikTokCreds = Boolean(
    process.env.TIKTOK_CLIENT_KEY &&
      process.env.TIKTOK_CLIENT_SECRET &&
      process.env.TIKTOK_REFRESH_TOKEN
  );
  const hasWebhook = Boolean(process.env.AUTOMATION_WEBHOOK_URL);

  const runTikTokApi =
    opts.mode === "tiktok_api" ||
    opts.mode === "both" ||
    (opts.mode === "auto" && hasTikTokCreds);
  const runWebhook =
    opts.mode === "webhook" ||
    opts.mode === "both" ||
    (opts.mode === "auto" && hasWebhook);

  console.log("=== Daily TikTok Publisher ===");
  console.log(`Date (WIB)    : ${todayWib}`);
  console.log(`Episode Slug  : ${item.slug}`);
  console.log(`Title         : ${item.title}`);
  console.log(`Local MP4     : ${hasLocalVideo ? `${absVideoPath} (${(videoSizeBytes / 1048576).toFixed(2)} MB)` : "MISSING (Drive/URL only)"}`);
  console.log(`Drive Video ID: ${item.driveVideoFileId || "(not set)"}`);
  console.log(`Caption Len   : ${fullCaption.length} / 2200 chars`);
  console.log(`Mode Selected : ${opts.mode} (TikTokAPI=${runTikTokApi}, Webhook=${runWebhook})`);

  if (opts.dryRun) {
    console.log("\n[DRY RUN] Caption preview:\n---");
    console.log(fullCaption);
    console.log("---\n[DRY RUN] Passed all validations. No external request sent.");
    return;
  }

  if (!runTikTokApi && !runWebhook) {
    throw new Error(
      "No upload channel configured! Set TIKTOK_CLIENT_KEY/SECRET/REFRESH_TOKEN or AUTOMATION_WEBHOOK_URL (see automation/tiktok/SETUP_GUIDE.md)."
    );
  }

  const results = {};

  if (runTikTokApi) {
    if (!hasLocalVideo) {
      throw new Error(`TikTok FILE_UPLOAD requires local MP4 at ${absVideoPath}`);
    }
    console.log("Refreshing TikTok OAuth2 access token...");
    const tokenInfo = await refreshTikTokAccessToken({
      clientKey: process.env.TIKTOK_CLIENT_KEY,
      clientSecret: process.env.TIKTOK_CLIENT_SECRET,
      refreshToken: process.env.TIKTOK_REFRESH_TOKEN,
    });

    const target = process.env.TIKTOK_PUBLISH_TARGET || item.publishTarget || "inbox";
    console.log(`Uploading MP4 to Official TikTok Content Posting API v2 (target=${target})...`);
    results.tiktokApi = await publishVideoToTikTok({
      accessToken: tokenInfo.accessToken,
      videoPath: absVideoPath,
      caption: fullCaption,
      publishTarget: target,
      privacyLevel: item.privacyLevel || "SELF_ONLY",
    });
    console.log("TikTok API result:", JSON.stringify(results.tiktokApi));
  }

  if (runWebhook) {
    console.log("Triggering n8n / Make.com automation webhook...");
    results.webhook = await triggerAutomationWebhook({
      webhookUrl: process.env.AUTOMATION_WEBHOOK_URL,
      webhookSecret: process.env.AUTOMATION_WEBHOOK_SECRET || "",
      item,
      videoSizeBytes,
    });
    console.log("Webhook result:", JSON.stringify(results.webhook));
  }

  // Mark published to prevent any duplicate posting
  item.status = "published";
  item.publishedAt = new Date().toISOString();
  item.results = results;

  history.push({
    slug: item.slug,
    title: item.title,
    publishedAt: item.publishedAt,
    publishDate: item.publishDate,
    results,
  });

  fs.writeFileSync(QUEUE_PATH, JSON.stringify(queue, null, 2) + "\n", "utf8");
  fs.writeFileSync(HISTORY_PATH, JSON.stringify(history, null, 2) + "\n", "utf8");
  console.log(`Updated queue.json & history.json — episode "${item.slug}" marked as published.`);
}

main().catch((err) => {
  console.error("PUBLISH ERROR:", err.message);
  process.exit(1);
});
