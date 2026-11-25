import React from "react";
import type { CharacterSpec } from "../../src/script/scriptJson.js";
import { Character } from "./Character";

const POSITION_LEFT: Record<CharacterSpec["position"], number> = {
  left: 60,
  center: 370,
  right: 680,
};

export type CharacterCastProps = {
  characters: CharacterSpec[];
  /** Global frame (for smooth blinking/bobbing across scenes). */
  frame: number;
  /** Scene-local frame (for staggered spring entrances after revealAt). */
  sceneFrame: number;
  revealAt: number;
};

/** Positions 1–3 modular 2D characters across the lower-mid visual stage above captions. */
export const CharacterCast: React.FC<CharacterCastProps> = ({ characters, frame, sceneFrame, revealAt }) => {
  if (!characters.length) return null;
  const size = characters.length >= 3 ? 270 : characters.length === 2 ? 310 : 340;
  return (
    <div style={{ position: "absolute", top: 760, left: 0, width: 1080, height: 540, pointerEvents: "none" }}>
      {characters.map((spec, i) => (
        <div
          key={`${spec.role}-${spec.position}-${i}`}
          style={{
            position: "absolute",
            left: POSITION_LEFT[spec.position] + (340 - size) / 2,
            bottom: 0,
          }}
        >
          <Character spec={spec} frame={frame} sceneFrame={sceneFrame} enterAt={revealAt + i * 7} size={size} />
        </div>
      ))}
    </div>
  );
};
