import React from "react";
import { Easing, interpolate } from "remotion";
import { BEATS, EPISODE_FPS } from "./config";
import { DeepOceanEnvironment } from "./Environment";
import {
  CylindricalSubmarine,
  ScaleSuvTowerDiorama,
  TitaniumSphereSub,
} from "./HeroModels";
import { SubmarineCameraController } from "./cameraPath";

export interface SubmarineWorldProps {
  frame: number;
  isVertical?: boolean;
  useCameraRig?: boolean;
}

/**
 * Full 6-scene 3D assembly for "Kenapa Kapal Selam Hancur dalam 20 Milidetik?"
 * Guarantees clean state isolation between Before (flawed cylinder), Scale Diorama,
 * and After (Titanium Sphere).
 */
export const SubmarineImplosionWorld: React.FC<SubmarineWorldProps> = ({
  frame,
  isVertical = true,
  useCameraRig = true,
}) => {
  const inHook = frame < BEATS.HOOK_END;
  const inScale = frame >= BEATS.SCALE_START && frame < BEATS.SCALE_END;
  const inCutaway = frame >= BEATS.CUTAWAY_START && frame < BEATS.CUTAWAY_END;
  const inConflict = frame >= BEATS.CONFLICT_START && frame < BEATS.CONFLICT_END;
  const inResolution = frame >= BEATS.RESOLUTION_START && frame < BEATS.RESOLUTION_END;
  const inClosing = frame >= BEATS.CLOSING_START;

  // Scene 1 (Hook): Crack lights up bright + brief eerie preview flicker near end of hook
  const hookCrackGlow = interpolate(frame, [60, 220, 440, 498], [0.15, 1.0, 1.0, 1.2], {
    easing: Easing.inOut(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Scene 2 (Scale): 0..1 progress for stacking 12 SUVs on 1 ATM card
  const scaleProgress = interpolate(frame, [BEATS.SCALE_START, BEATS.SCALE_END - 40], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Scene 3 (Cutaway): Smooth X-ray shell fade revealing 1 ATM warm interior
  const cutawayAmount = inCutaway
    ? interpolate(frame, [BEATS.CUTAWAY_START + 25, BEATS.CUTAWAY_START + 95], [0, 1], {
        easing: Easing.inOut(Easing.cubic),
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : inConflict
      ? interpolate(frame, [BEATS.CONFLICT_START, BEATS.CONFLICT_START + 45], [0.85, 0.25], {
          easing: Easing.inOut(Easing.cubic),
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

  // Scene 4 (Conflict & Implosion): Micro-crack intensifies -> wall buckles -> 20ms implosion
  const conflictCrackGlow = inConflict
    ? interpolate(frame, [BEATS.CONFLICT_START, 2040], [0.55, 1.6], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 0;

  const buckleAmount = inConflict
    ? interpolate(frame, [1860, 2050], [0, 1], {
        easing: Easing.in(Easing.quad),
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 0;

  const implosionProgress = inConflict
    ? interpolate(frame, [2050, BEATS.CONFLICT_END], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 0;

  // Environmental flash light pulse right at adiabatic implosion peak
  const flashIntensity =
    inConflict && implosionProgress > 0.1 && implosionProgress < 0.36
      ? Math.sin(((implosionProgress - 0.1) / 0.26) * Math.PI)
      : 0;

  // Scene 5 & +1 (Resolution & Closing): Titanium Sphere -> solid fairing closing cruise
  const titaniumFairingXray = inResolution
    ? interpolate(frame, [BEATS.RESOLUTION_START, BEATS.RESOLUTION_START + 45], [0.2, 0.96], {
        easing: Easing.inOut(Easing.cubic),
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : inClosing
      ? interpolate(frame, [BEATS.CLOSING_START, BEATS.CLOSING_START + 75], [0.96, 0], {
          easing: Easing.inOut(Easing.cubic),
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

  const closingDrift = inClosing
    ? interpolate(frame, [BEATS.CLOSING_START, BEATS.CLOSING_END], [0, 1], {
        easing: Easing.inOut(Easing.quad),
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 0;

  return (
    <>
      <DeepOceanEnvironment
        frame={frame}
        fps={EPISODE_FPS}
        flashIntensity={flashIntensity}
      />

      {useCameraRig && <SubmarineCameraController frame={frame} isVertical={isVertical} />}

      {/* Cleanly Isolated State Mounts — ZERO Z-Fighting Between States */}
      {(inHook || inCutaway || inConflict) && (
        <CylindricalSubmarine
          frame={frame}
          fps={EPISODE_FPS}
          cutawayAmount={cutawayAmount}
          crackGlow={inHook ? hookCrackGlow : inConflict ? conflictCrackGlow : 0.18}
          buckleAmount={buckleAmount}
          implosionProgress={implosionProgress}
          showPressureArrows={inCutaway || inConflict}
          concentrateArrows={inConflict}
        />
      )}

      {inScale && <ScaleSuvTowerDiorama frame={frame} localProgress={scaleProgress} />}

      {(inResolution || inClosing) && (
        <TitaniumSphereSub
          frame={frame}
          fps={EPISODE_FPS}
          fairingXray={titaniumFairingXray}
          showEvenPressure={inResolution}
          driftForward={closingDrift}
        />
      )}
    </>
  );
};
