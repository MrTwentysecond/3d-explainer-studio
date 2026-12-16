import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { ActiveEpisodeConfig, EpisodeCoverConfig } from "./types";
import activeEpisodeRaw from "./activeEpisode.json";

export interface AutoDailyCoverProps {
  cover?: EpisodeCoverConfig;
  title?: string;
  accentColor?: string;
  hud?: ActiveEpisodeConfig["hud"];
}

function buildFallbackCover(
  title: string,
  hud?: ActiveEpisodeConfig["hud"]
): EpisodeCoverConfig {
  const clean = title.replace(/\s+/g, " ").trim().toUpperCase();
  const commaIdx = clean.indexOf(",");
  let headlineTop = clean;
  let headlineAccent = hud?.hook?.[1] || "BEDAH 3D X-RAY";
  if (commaIdx > 4 && commaIdx < clean.length - 4) {
    headlineTop = clean.slice(0, commaIdx + 1).trim();
    headlineAccent = clean.slice(commaIdx + 1).trim();
  } else {
    const words = clean.split(" ");
    if (words.length >= 4) {
      const mid = Math.ceil(words.length / 2);
      headlineTop = words.slice(0, mid).join(" ");
      headlineAccent = words.slice(mid).join(" ");
    }
  }
  return {
    badge: hud?.hook?.[0] || "BEDAH TEKNIK 3D",
    headlineTop,
    headlineAccent,
    footerLeft: hud?.closing?.[0] || "3D X-RAY CUTAWAY",
    footerRight: "KITA BEDAH 3D",
    coverBgRelPath: "episodes/auto-daily/cover-bg.png",
  };
}

/**
 * High-CTR 9:16 Kita Bedah Cover / Pratinjau Video Still (1080x1920).
 * Used both as a standalone TikTok/Reels/Shorts cover PNG rendered automatically
 * on every GitHub Actions workflow run and for consistent series covers (Ep 1..N).
 */
export const AutoDailyCover: React.FC<AutoDailyCoverProps> = (props) => {
  const activeEp = activeEpisodeRaw as unknown as ActiveEpisodeConfig;
  const title = props.title || activeEp.title;
  const hud = props.hud || activeEp.hud;
  const fallback = buildFallbackCover(title, hud);
  const cover: EpisodeCoverConfig = {
    ...fallback,
    ...(activeEp.cover || {}),
    ...(props.cover || {}),
  };

  const accent = props.accentColor || activeEp.accentColor || "#facc15";
  const epTag = cover.episodeNumber
    ? `EP ${String(cover.episodeNumber).padStart(2, "0")}`
    : "3D X-RAY";
  const badgeText = cover.badge || hud?.hook?.[0] || "BEDAH MEKANISME 3D";
  const bgRelPath = cover.coverBgRelPath || "episodes/auto-daily/cover-bg.png";

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#0f172a",
        fontFamily: "Inter, system-ui, -apple-system, sans-serif",
        overflow: "hidden",
      }}
    >
      {/* Full-Bleed Crisp 3D Cutaway Hero Image */}
      <Img
        src={staticFile(bgRelPath)}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
        }}
      />

      {/* Top & Bottom Editorial Readability Scrims (Middle 34%..74% stays 100% crisp & clear!) */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(180deg, rgba(9,15,28,0.92) 0%, rgba(9,15,28,0.72) 21%, rgba(9,15,28,0.0) 37%, rgba(9,15,28,0.0) 71%, rgba(9,15,28,0.88) 90%, rgba(9,15,28,0.96) 100%)",
        }}
      />

      {/* Subtle Technical Corner Brackets */}
      <div
        style={{
          position: "absolute",
          inset: 44,
          border: "2px solid rgba(255,255,255,0.14)",
          borderRadius: 28,
          pointerEvents: "none",
        }}
      />

      {/* Main Layout Container (TikTok-safe margins) */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "86px 68px 136px",
        }}
      >
        {/* TOP HEADER: Series Pill + High-CTR 2-Line Headline */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 22 }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 14,
              padding: "10px 24px 10px 12px",
              borderRadius: 999,
              background: "rgba(15, 23, 42, 0.90)",
              border: `2.5px solid ${accent}`,
              boxShadow: "0 10px 28px rgba(0,0,0,0.45)",
            }}
          >
            <span
              style={{
                padding: "6px 16px",
                borderRadius: 999,
                background: accent,
                color: "#0f172a",
                fontSize: 28,
                fontWeight: 900,
                letterSpacing: "0.06em",
              }}
            >
              {epTag}
            </span>
            <span
              style={{
                color: "#f8fafc",
                fontSize: 27,
                fontWeight: 800,
                letterSpacing: "0.08em",
              }}
            >
              {badgeText}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 8,
              textTransform: "uppercase",
            }}
          >
            <div
              style={{
                fontSize: 78,
                fontWeight: 900,
                lineHeight: 1.05,
                color: "#ffffff",
                letterSpacing: "-0.025em",
                textShadow: "0 6px 24px rgba(0,0,0,0.9), 0 2px 4px rgba(0,0,0,0.95)",
              }}
            >
              {cover.headlineTop}
            </div>
            <div
              style={{
                fontSize: 82,
                fontWeight: 900,
                lineHeight: 1.05,
                color: "#facc15",
                letterSpacing: "-0.025em",
                textShadow: "0 6px 28px rgba(0,0,0,0.95), 0 2px 6px rgba(0,0,0,0.95)",
              }}
            >
              {cover.headlineAccent}
            </div>
          </div>
        </div>

        {/* BOTTOM FOOTER BAR: Technical Category + 3D Cutaway Stamp */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "20px 28px",
            borderRadius: 20,
            background: "rgba(15, 23, 42, 0.86)",
            border: "2px solid rgba(250, 204, 21, 0.45)",
            boxShadow: "0 12px 32px rgba(0,0,0,0.5)",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span
              style={{
                fontSize: 22,
                fontWeight: 700,
                letterSpacing: "0.14em",
                color: "#94a3b8",
              }}
            >
              PRATINJAU ANIMASI 3D
            </span>
            <span
              style={{
                fontSize: 31,
                fontWeight: 900,
                color: "#f8fafc",
                letterSpacing: "0.02em",
              }}
            >
              {cover.footerLeft || hud?.closing?.[0] || "BEDAH MEKANISME"}
            </span>
          </div>
          <span
            style={{
              padding: "12px 22px",
              borderRadius: 14,
              background: "#facc15",
              color: "#0f172a",
              fontSize: 26,
              fontWeight: 900,
              letterSpacing: "0.06em",
            }}
          >
            {cover.footerRight || "3D X-RAY"}
          </span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
