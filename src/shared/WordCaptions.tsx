import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";

export interface CaptionWord {
  word: string;
  startFrame: number; // Always indexed at 60 FPS reference timeline
  endFrame: number;
}

interface WordCaptionsProps {
  words: CaptionWord[];
  accentColor?: string;
}

export const WordCaptions: React.FC<WordCaptionsProps> = ({
  words,
  accentColor = "#38bdf8",
}) => {
  const rawFrame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const isVertical = height > width;
  const frame60 = (rawFrame / fps) * 60;
  const uiScale = isVertical ? width / 1080 : width / 1920;

  // Group into chunks of 3 words
  const chunks: CaptionWord[][] = [];
  for (let i = 0; i < words.length; i += 3) {
    chunks.push(words.slice(i, i + 3));
  }

  const activeChunk = chunks.find(
    (c) => frame60 >= c[0].startFrame && frame60 <= c[c.length - 1].endFrame
  );
  if (!activeChunk) return null;

  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        transform: "translateX(-50%)",
        bottom: isVertical ? "20%" : "8%",
        maxWidth: isVertical ? "86%" : "72%",
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        gap: `${Math.round(18 * uiScale)}px`,
        padding: `${Math.round(16 * uiScale)}px ${Math.round(28 * uiScale)}px`,
        borderRadius: `${Math.round(18 * uiScale)}px`,
        background: "rgba(6, 12, 22, 0.84)",
        border: "1.5px solid rgba(148, 163, 184, 0.25)",
        boxShadow: "0 12px 32px rgba(0,0,0,0.45)",
        pointerEvents: "none",
      }}
    >
      {activeChunk.map((item, idx) => {
        const isActive = frame60 >= item.startFrame && frame60 <= item.endFrame;
        const pop = isActive
          ? spring({
              frame: Math.max(0, Math.round(((frame60 - item.startFrame) / 60) * fps)),
              fps,
              config: { damping: 14, stiffness: 260 },
            })
          : 0;
        return (
          <span
            key={`${item.startFrame}-${idx}`}
            style={{
              fontFamily: "Inter, system-ui, sans-serif",
              fontWeight: 800,
              fontSize: Math.round((isVertical ? 54 : 44) * uiScale),
              lineHeight: 1.15,
              letterSpacing: "-0.02em",
              color: isActive ? accentColor : "#f8fafc",
              transform: `scale(${1 + pop * 0.07})`,
              textShadow: "0 3px 10px rgba(0,0,0,0.7)",
              display: "inline-block",
            }}
          >
            {item.word}
          </span>
        );
      })}
    </div>
  );
};
