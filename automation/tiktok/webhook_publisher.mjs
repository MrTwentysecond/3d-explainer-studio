/**
 * Mode 2 Publisher: Webhook Bridge for n8n / Make.com / Zapier / Buffer / Upload-Post.
 * Sends structured episode metadata + Google Drive reference with optional HMAC-SHA256 signature.
 */
import crypto from "node:crypto";

export async function triggerAutomationWebhook({
  webhookUrl,
  webhookSecret = "",
  item,
  videoSizeBytes,
}) {
  const fullCaption = `${item.caption}\n\n${(item.hashtags || []).join(" ")}`.trim();

  const bodyObj = {
    event: "tiktok.daily_upload",
    timestamp: new Date().toISOString(),
    episode: {
      slug: item.slug,
      title: item.title,
      caption: item.caption,
      hashtags: item.hashtags || [],
      fullCaption,
      videoPath: item.videoPath,
      videoSizeBytes,
      thumbnailPath: item.thumbnailPath || null,
      captionsSrtPath: item.captionsSrtPath || null,
      driveFolderId: item.driveFolderId || null,
      driveVideoFileId: item.driveVideoFileId || null,
      driveVideoUrl: item.driveVideoUrl || null,
      publishDate: item.publishDate,
      privacyLevel: item.privacyLevel || "PUBLIC_TO_EVERYONE",
    },
  };

  const rawBody = JSON.stringify(bodyObj);
  const headers = {
    "Content-Type": "application/json",
    "User-Agent": "3DExplainerStudio-TikTokAutomation/1.0",
  };

  if (webhookSecret) {
    const sig = crypto.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
    headers["X-Studio-Signature-256"] = `sha256=${sig}`;
  }

  const res = await fetch(webhookUrl, {
    method: "POST",
    headers,
    body: rawBody,
  });

  const respText = await res.text();
  if (!res.ok) {
    throw new Error(`Webhook HTTP ${res.status}: ${respText.slice(0, 300)}`);
  }

  return {
    httpStatus: res.status,
    responsePreview: respText.slice(0, 200),
  };
}
