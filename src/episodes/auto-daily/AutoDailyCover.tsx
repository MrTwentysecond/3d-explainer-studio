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
    headlineTop,
    headlineAccent,
    coverBgRelPath: "episodes/auto-daily/cover-bg.png",
  };
}

/**
 * Clean High-CTR 9:16 Kita Bedah Cover / Pratinjau Video Still (1080x1920).
 * Minimalist viral cover: bold white + yellow headline over full-bleed 3D cutaway hero
 * (no top badge pill, no bottom footer bar).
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

      {/* Clean Top Readability Scrim Only (3D hero stays 100% clear across middle & bottom!) */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(180deg, rgba(9,15,28,0.88) 0%, rgba(9,15,28,0.62) 19%, rgba(9,15,28,0.0) 35%, rgba(9,15,28,0.0) 84%, rgba(9,15,28,0.28) 100%)",
        }}
      />

      {/* Main Layout Container (TikTok-safe top margin, bold 2-line headline only) */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-start",
          alignItems: "center",
          textAlign: "center",
          padding: "110px 64px 0",
        }}
      >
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
              fontSize: 82,
              fontWeight: 900,
              lineHeight: 1.05,
              color: "#ffffff",
              letterSpacing: "-0.025em",
              textShadow: "0 6px 24px rgba(0,0,0,0.92), 0 2px 5px rgba(0,0,0,0.95)",
            }}
          >
            {cover.headlineTop}
          </div>
          <div
            style={{
              fontSize: 86,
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
    </AbsoluteFill>
  );
};
