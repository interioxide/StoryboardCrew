import React from "react";
import type { CharacterSpec } from "../../src/script/scriptJson.js";
import type { MouthShape } from "../../src/render/types.js";
import { Character } from "./Character";

const POSITION_LEFT: Record<CharacterSpec["position"], number> = {
  left: 64,
  center: 345,
  right: 620,
};

export type CharacterCastProps = {
  characters: CharacterSpec[];
  /** The plan's frame width in px. */
  frameWidth: number;
  /** Global frame (for smooth blinking/bobbing across scenes). */
  frame: number;
  /** Scene-local frame (for staggered spring entrances after revealAt). */
  sceneFrame: number;
  revealAt: number;
  mouthShape?: MouthShape;
  headAccentBob?: number;
  frozen?: boolean;
};

/** Positions 1–3 modular 2D characters across the lower-mid visual stage above captions. */
export const CharacterCast: React.FC<CharacterCastProps> = ({
  characters, frameWidth, frame, sceneFrame, revealAt, mouthShape, headAccentBob = 0, frozen = false,
}) => {
  if (!characters.length) return null;
  const size = characters.length >= 3 ? 270 : characters.length === 2 ? 310 : 340;
  return (
    <div style={{ position: "absolute", top: 760, left: 0, width: frameWidth, height: 540, pointerEvents: "none" }}>
      {characters.map((spec, i) => (
        <div
          key={`${spec.role}-${spec.position}-${i}`}
          style={{
            position: "absolute",
            left: POSITION_LEFT[spec.position] + (340 - size) / 2,
            bottom: 0,
          }}
        >
          <Character
            spec={spec}
            frame={frame}
            sceneFrame={sceneFrame}
            enterAt={revealAt + i * 7}
            size={size}
            mouthShape={i === 0 ? mouthShape : undefined}
            headAccentBob={i === 0 ? headAccentBob : 0}
            frozen={frozen}
          />
        </div>
      ))}
    </div>
  );
};
