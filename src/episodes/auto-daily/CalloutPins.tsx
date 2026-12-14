import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";

export interface CalloutPinSpec {
  num: number;
  label: string;
  sub?: string;
  xPct: number; // 0..100 screen %
  yPct: number; // 0..100 screen %
  delayFrames: number;
  endFrames?: number; // Optional local beat frame when pin cleanly hides (for mid-beat sub-scene cuts)
  align?: "left" | "right";
}

/**
 * Kita Bedah signature numbered anatomy callout pins:
 * Solid black circle + bold white digit + pulsing translucent yellow-gold outer halo
 * connected to a crisp technical callout pill pointing directly to the 3D mechanism.
 */
export const KitaBedahCalloutPins: React.FC<{
  pins: CalloutPinSpec[];
  beatStartFrame: number;
}> = ({ pins, beatStartFrame }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const isVertical = height > width;
  const uiScale = isVertical ? width / 1080 : width / 1920;

  return (
    <>
      {pins.map((pin) => {
        const beatRelF = frame - beatStartFrame;
        if (pin.endFrames !== undefined && beatRelF >= pin.endFrames) return null;
        const localF = frame - (beatStartFrame + pin.delayFrames);
        if (localF < 0) return null;

        const pop = spring({
          frame: localF,
          fps,
          config: { damping: 12, stiffness: 260 },
        });
        const pulse = 1 + Math.sin(localF * 0.22) * 0.14;
        const alignRight = pin.align === "right";

        return (
          <div
            key={`${beatStartFrame}-${pin.num}`}
            style={{
              position: "absolute",
              left: `${pin.xPct}%`,
              top: `${pin.yPct}%`,
              transform: `translate(-50%, -50%) scale(${pop})`,
              opacity: Math.min(1, localF / 5),
              display: "flex",
              flexDirection: alignRight ? "row-reverse" : "row",
              alignItems: "center",
              gap: Math.round(12 * uiScale),
              pointerEvents: "none",
              zIndex: 20,
            }}
          >
            {/* Pulsing Yellow-Gold Halo + Solid Black Numbered Pin */}
            <div
              style={{
                position: "relative",
                width: Math.round(54 * uiScale),
                height: Math.round(54 * uiScale),
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <div
                style={{
                  position: "absolute",
                  inset: -Math.round(9 * uiScale),
                  borderRadius: "50%",
                  background: "rgba(250, 204, 21, 0.36)",
                  border: `${Math.max(2, Math.round(2.5 * uiScale))}px solid rgba(250, 204, 21, 0.85)`,
                  transform: `scale(${pulse})`,
                }}
              />
              <div
                style={{
                  position: "relative",
                  width: Math.round(46 * uiScale),
                  height: Math.round(46 * uiScale),
                  borderRadius: "50%",
                  background: "#0f172a",
                  color: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: "Inter, system-ui, sans-serif",
                  fontWeight: 900,
                  fontSize: Math.round(24 * uiScale),
                  boxShadow: "0 6px 18px rgba(15,23,42,0.45)",
                }}
              >
                {pin.num}
              </div>
            </div>

            {/* Crisp Editorial Callout Card */}
            <div
              style={{
                background: "rgba(255, 255, 255, 0.94)",
                color: "#0f172a",
                padding: `${Math.round(9 * uiScale)}px ${Math.round(16 * uiScale)}px`,
                borderRadius: Math.round(12 * uiScale),
                borderLeft: `${Math.round(5 * uiScale)}px solid #facc15`,
                boxShadow: "0 8px 22px rgba(15, 23, 42, 0.25)",
                fontFamily: "Inter, system-ui, sans-serif",
                whiteSpace: "nowrap",
              }}
            >
              <div
                style={{
                  fontWeight: 900,
                  fontSize: Math.round(22 * uiScale),
                  lineHeight: 1.15,
                  color: "#0f172a",
                }}
              >
                {pin.label}
              </div>
              {pin.sub && (
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: Math.round(17 * uiScale),
                    color: "#475569",
                    marginTop: Math.round(2 * uiScale),
                  }}
                >
                  {pin.sub}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </>
  );
};
