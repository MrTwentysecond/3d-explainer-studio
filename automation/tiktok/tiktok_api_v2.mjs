/**
 * Official TikTok Content Posting API v2 Client
 * Docs: https://developers.tiktok.com/doc/content-posting-api-get-started
 *
 * Supports:
 *   - OAuth 2.0 token refresh (/v2/oauth/token/)
 *   - Inbox / Drafts upload (/v2/post/publish/inbox/video/init/) — scope: video.upload
 *   - Direct Post (/v2/post/publish/video/init/) — scope: video.publish
 *   - Chunked FILE_UPLOAD with Content-Range & publish status polling
 */
import fs from "node:fs";

const TIKTOK_API = "https://open.tiktokapis.com";
const MAX_SINGLE_CHUNK_BYTES = 64 * 1024 * 1024; // 64 MB
const DEFAULT_CHUNK_SIZE = 10 * 1024 * 1024; // 10 MB

const ROTATED_TOKEN_FILE = process.env.TIKTOK_ROTATED_TOKEN_FILE || "/tmp/tiktok_rotated_refresh_token";

function persistRotatedRefreshToken(previousToken, nextToken) {
  if (!nextToken || nextToken === previousToken) return false;
  try {
    // Stored OUTSIDE /tmp/daily-out/ so actions/upload-artifact never packages it
    fs.writeFileSync(ROTATED_TOKEN_FILE, String(nextToken).trim(), { encoding: "utf8", mode: 0o600 });
    console.log("TikTok rotated the refresh_token — staged securely for automatic GitHub Secret update.");
    return true;
  } catch (err) {
    console.warn(`Warning: failed to stage rotated refresh token: ${err.message}`);
    return false;
  }
}

export async function refreshTikTokAccessToken({ clientKey, clientSecret, refreshToken }) {
  const body = new URLSearchParams({
    client_key: clientKey,
    client_secret: clientSecret,
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });

  const res = await fetch(`${TIKTOK_API}/v2/oauth/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  const data = await res.json();
  if (!res.ok || data.error) {
    throw new Error(
      `TikTok OAuth refresh failed (${res.status}): ${data.error_description || data.error || JSON.stringify(data)}`
    );
  }

  const nextRefreshToken = data.refresh_token || refreshToken;
  const rotated = persistRotatedRefreshToken(refreshToken, nextRefreshToken);

  return {
    accessToken: data.access_token,
    refreshToken: nextRefreshToken,
    rotated,
    expiresIn: data.expires_in,
    scope: data.scope,
  };
}

function computeChunks(fileSize) {
  if (fileSize <= MAX_SINGLE_CHUNK_BYTES) {
    return { chunkSize: fileSize, totalChunkCount: 1 };
  }
  const chunkSize = DEFAULT_CHUNK_SIZE;
  const totalChunkCount = Math.floor(fileSize / chunkSize);
  return { chunkSize, totalChunkCount: Math.max(1, totalChunkCount) };
}

export async function publishVideoToTikTok({
  accessToken,
  videoPath,
  caption,
  publishTarget = "inbox", // "inbox" (Drafts, no audit needed) | "direct" (Feed post)
  privacyLevel = "SELF_ONLY", // "PUBLIC_TO_EVERYONE" | "MUTUAL_FOLLOW_FRIENDS" | "SELF_ONLY"
  disableComment = false,
  disableDuet = false,
  disableStitch = false,
  videoCoverTimestampMs = 0,
}) {
  if (!fs.existsSync(videoPath)) {
    throw new Error(`Video file not found: ${videoPath}`);
  }
  const stat = fs.statSync(videoPath);
  const videoSize = stat.size;
  const { chunkSize, totalChunkCount } = computeChunks(videoSize);

  const isDirect = publishTarget === "direct";
  const initEndpoint = isDirect
    ? `${TIKTOK_API}/v2/post/publish/video/init/`
    : `${TIKTOK_API}/v2/post/publish/inbox/video/init/`;

  const payload = isDirect
    ? {
        post_info: {
          title: caption.slice(0, 2200),
          privacy_level: privacyLevel,
          disable_comment: disableComment,
          disable_duet: disableDuet,
          disable_stitch: disableStitch,
          video_cover_timestamp_ms: Math.max(0, Math.round(videoCoverTimestampMs)),
        },
        source_info: {
          source: "FILE_UPLOAD",
          video_size: videoSize,
          chunk_size: chunkSize,
          total_chunk_count: totalChunkCount,
        },
      }
    : {
        source_info: {
          source: "FILE_UPLOAD",
          video_size: videoSize,
          chunk_size: chunkSize,
          total_chunk_count: totalChunkCount,
        },
      };

  const initRes = await fetch(initEndpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json; charset=UTF-8",
    },
    body: JSON.stringify(payload),
  });

  const initData = await initRes.json();
  if (!initRes.ok || (initData.error && initData.error.code !== "ok")) {
    throw new Error(
      `TikTok init failed (${initRes.status}): ${initData.error?.message || JSON.stringify(initData)}`
    );
  }

  const { publish_id: publishId, upload_url: uploadUrl } = initData.data;
  if (!uploadUrl || !publishId) {
    throw new Error(`Unexpected TikTok init response: ${JSON.stringify(initData)}`);
  }

  // Upload binary chunks sequentially with exact Content-Range header
  const fileBuf = fs.readFileSync(videoPath);
  for (let i = 0; i < totalChunkCount; i++) {
    const start = i * chunkSize;
    const isLast = i === totalChunkCount - 1;
    const endExclusive = isLast ? videoSize : start + chunkSize;
    const slice = fileBuf.subarray(start, endExclusive);

    const putRes = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": "video/mp4",
        "Content-Length": String(slice.length),
        "Content-Range": `bytes ${start}-${endExclusive - 1}/${videoSize}`,
      },
      body: slice,
    });

    if (!putRes.ok) {
      throw new Error(
        `TikTok chunk ${i + 1}/${totalChunkCount} PUT failed (${putRes.status}): ${await putRes.text()}`
      );
    }
  }

  // Poll publish status up to 12 times (~60s max)
  let finalStatus = "PROCESSING_UPLOAD";
  for (let attempt = 0; attempt < 12; attempt++) {
    await new Promise((r) => setTimeout(r, 5000));
    const stRes = await fetch(`${TIKTOK_API}/v2/post/publish/status/fetch/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({ publish_id: publishId }),
    });
    const stData = await stRes.json();
    finalStatus = stData?.data?.status || finalStatus;
    if (
      finalStatus === "PUBLISH_COMPLETE" ||
      finalStatus === "SEND_TO_USER_INBOX" ||
      finalStatus === "FAILED"
    ) {
      if (finalStatus === "FAILED") {
        throw new Error(`TikTok publish FAILED: ${stData?.data?.fail_reason || JSON.stringify(stData)}`);
      }
      break;
    }
  }

  return { publishId, status: finalStatus, target: publishTarget };
}
