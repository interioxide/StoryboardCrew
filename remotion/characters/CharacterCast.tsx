import React from "react";
import type { CharacterSpec } from "../../src/script/scriptJson.js";
import type { MouthShape, Region } from "../../src/render/types.js";
import { Character } from "./Character";
import { shouldCharacterLipSync } from "../lib/actor3d";

/** 9:16: left edge of each 340 px slot in the strip. */
const POSITION_LEFT: Record<CharacterSpec["position"], number> = {
  left: 64,
  center: 345,
  right: 620,
};

/** 16:9: where each position's centre sits across the region's width. */
const POSITION_X: Record<CharacterSpec["position"], number> = { left: 1 / 6, center: 1 / 2, right: 5 / 6 };

export type CharacterCastProps = {
  characters: CharacterSpec[];
  /** Where the cast stands (`castRegion(template, layout)`): the 9:16 strip, or a 16:9 region. */
  region: Region;
  orientation: "portrait" | "landscape";
  /** Global frame (for smooth blinking/bobbing across scenes). */
  frame: number;
  /** Scene-local frame (for staggered spring entrances after revealAt). */
  sceneFrame: number;
  revealAt: number;
  mouthShape?: MouthShape;
  headAccentBob?: number;
  frozen?: boolean;
};

/** Positions 1–3 modular 2D characters across the lower-mid visual stage above captions (feet on the region's bottom edge). */
export const CharacterCast: React.FC<CharacterCastProps> = ({
  characters, region, orientation, frame, sceneFrame, revealAt, mouthShape, headAccentBob = 0, frozen = false,
}) => {
  if (!characters.length) return null;
  const base = characters.length >= 3 ? 270 : characters.length === 2 ? 310 : 340;
  const wide = orientation === "landscape";
  // 16:9: grow with the region's height (540 is the 9:16 strip), but stay inside it.
  const size = wide
    ? Math.round(Math.min((base * region.height) / 540, (region.height / 1.28) * 0.9, (region.width / characters.length) * 0.9))
    : base;
  const leftOf = (spec: CharacterSpec) => {
    if (!wide) return POSITION_LEFT[spec.position] + (340 - size) / 2;
    const cx = Math.min(Math.max(POSITION_X[spec.position] * region.width, size / 2), region.width - size / 2);
    return cx - size / 2;
  };
  return (
    <div style={{ position: "absolute", top: region.top, left: region.left, width: region.width, height: region.height, pointerEvents: "none" }}>
      {characters.map((spec, i) => (
        <div
          key={`${spec.role}-${spec.position}-${i}`}
          style={{
            position: "absolute",
            left: leftOf(spec),
            bottom: 0,
          }}
        >
          <Character
            spec={spec}
            frame={frame}
            sceneFrame={sceneFrame}
            enterAt={revealAt + i * 7}
            size={size}
            mouthShape={shouldCharacterLipSync(spec) ? mouthShape : undefined}
            headAccentBob={shouldCharacterLipSync(spec) ? headAccentBob : 0}
            frozen={frozen}
          />
        </div>
      ))}
    </div>
  );
};
