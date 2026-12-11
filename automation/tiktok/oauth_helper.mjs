#!/usr/bin/env node
/**
 * One-time OAuth 2.0 helper to authorize your TikTok account and obtain
 * TIKTOK_REFRESH_TOKEN for 24/7 GitHub Actions / cloud automation.
 *
 * Usage:
 *   1. Print auth URL:
 *      TIKTOK_CLIENT_KEY=xxx TIKTOK_REDIRECT_URI=https://your-site.com/callback node oauth_helper.mjs url
 *   2. Exchange authorization code for refresh_token:
 *      TIKTOK_CLIENT_KEY=xxx TIKTOK_CLIENT_SECRET=yyy TIKTOK_REDIRECT_URI=https://your-site.com/callback node oauth_helper.mjs exchange <CODE>
 */
import crypto from "node:crypto";

const cmd = process.argv[2] || "url";
const clientKey = process.env.TIKTOK_CLIENT_KEY || "";
const clientSecret = process.env.TIKTOK_CLIENT_SECRET || "";
const redirectUri = process.env.TIKTOK_REDIRECT_URI || "";
const scopes = process.env.TIKTOK_SCOPES || "user.info.basic,video.upload,video.publish";

if (!clientKey || !redirectUri) {
  console.error(
    "Set TIKTOK_CLIENT_KEY and TIKTOK_REDIRECT_URI first.\nExample:\n  TIKTOK_CLIENT_KEY=... TIKTOK_REDIRECT_URI=https://yourdomain.com/callback node oauth_helper.mjs url"
  );
  process.exit(1);
}

if (cmd === "url") {
  const state = crypto.randomBytes(12).toString("hex");
  const authUrl = new URL("https://www.tiktok.com/v2/auth/authorize/");
  authUrl.searchParams.set("client_key", clientKey);
  authUrl.searchParams.set("scope", scopes);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("state", state);

  console.log("Open this URL in your browser and approve access:\n");
  console.log(authUrl.toString());
  console.log("\nAfter TikTok redirects you with ?code=..., run:");
  console.log("  node oauth_helper.mjs exchange <CODE>");
} else if (cmd === "exchange") {
  const code = process.argv[3];
  if (!code || !clientSecret) {
    console.error("Provide authorization <CODE> and set TIKTOK_CLIENT_SECRET.");
    process.exit(1);
  }
  const body = new URLSearchParams({
    client_key: clientKey,
    client_secret: clientSecret,
    code,
    grant_type: "authorization_code",
    redirect_uri: redirectUri,
  });
  const res = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = await res.json();
  if (!res.ok || data.error) {
    console.error("OAuth exchange failed:", data);
    process.exit(1);
  }
  console.log("SUCCESS! Save these securely into GitHub Actions Secrets:");
  console.log("  TIKTOK_REFRESH_TOKEN =", data.refresh_token);
  console.log("  Expires in (sec)     =", data.expires_in);
  console.log("  Granted scopes       =", data.scope);
}
