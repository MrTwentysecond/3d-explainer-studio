import React from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { DeepOceanEnvironment } from "./Environment";
import { CylindricalSubmarine } from "./HeroModels";

/**
 * High-CTR 3D Thumbnail Still Composition:
 * Dramatic X-Ray cutaway + crimson micro-crack + converging 380 ATM pressure arrows
 */
export const SubmarineThumbnail: React.FC = () => {
  const { width, height } = useVideoConfig();

  return (
    <AbsoluteFill style={{ background: "#031726" }}>
      <ThreeCanvas
        width={width}
        height={height}
        shadows
        dpr={1}
        gl={{ antialias: true, preserveDrawingBuffer: true }}
        camera={{ position: [5.4, 2.4, 7.2], fov: 44, near: 0.1, far: 300 }}
      >
        <DeepOceanEnvironment frame={150} fps={60} flashIntensity={0.25} />
        <group position={[-0.2, -0.35, 0]} rotation={[0.08, -0.45, 0.1]}>
          <CylindricalSubmarine
            frame={180}
            fps={60}
            cutawayAmount={0.78}
            crackGlow={1.55}
            buckleAmount={0.3}
            implosionProgress={0}
            showPressureArrows
            concentrateArrows
          />
        </group>
      </ThreeCanvas>

      {/* Clean Vignette + Bold High-CTR Title Overlay */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(180deg, rgba(3,20,34,0.85) 0%, rgba(3,20,34,0) 34%, rgba(3,20,34,0) 64%, rgba(3,20,34,0.9) 100%)",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "96px 64px 120px",
          fontFamily: "Inter, system-ui, sans-serif",
          pointerEvents: "none",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div
            style={{
              alignSelf: "flex-start",
              padding: "10px 22px",
              borderRadius: 999,
              background: "rgba(239, 68, 68, 0.25)",
              border: "2px solid #ef4444",
              color: "#fca5a5",
              fontSize: 30,
              fontWeight: 800,
              letterSpacing: "0.08em",
            }}
          >
            3.800 METER • 380 ATM
          </div>
          <div
            style={{
              fontSize: 92,
              fontWeight: 900,
              lineHeight: 1.02,
              color: "#ffffff",
              textShadow: "0 8px 28px rgba(0,0,0,0.85)",
              letterSpacing: "-0.03em",
            }}
          >
            HANCUR DALAM
            <br />
            <span style={{ color: "#ff4d2e" }}>20 MILIDETIK</span>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "2px solid rgba(56,189,248,0.35)",
            paddingTop: 26,
          }}
        >
          <span style={{ color: "#7dd3fc", fontSize: 34, fontWeight: 700 }}>
            FISIKA IMPLOSI LAUT DALAM
          </span>
          <span
            style={{
              color: "#f8fafc",
              background: "rgba(14,165,233,0.28)",
              border: "1.5px solid #38bdf8",
              padding: "8px 20px",
              borderRadius: 12,
              fontSize: 28,
              fontWeight: 800,
            }}
          >
            3D X-RAY
          </span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
