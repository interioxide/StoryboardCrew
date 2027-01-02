import type { CharacterSpec, Scene3dSpec } from "./scriptJson.js";

/** The page that a custom set piece of this name turns, if it has one: a thin first part that flips half a turn round `z`. */
export function turningPage(scene3d: Scene3dSpec | undefined, name: string): NonNullable<NonNullable<CharacterSpec["turnsPage"]>["page"]> | undefined {
  const piece = scene3d?.setPieces?.find(p => p.name === name), part = piece?.parts?.[0], flip = part?.animate?.flip;
  if (!piece || !part || !flip || flip.axis !== "z" || flip.turns !== 0.5 || !part.pivot || part.pivot[0] >= 0) return undefined;
  const k = piece.scale ?? 1, turn = piece.rotY ?? 0, [x, y, z] = [part.pos[0] + part.pivot[0], part.pos[1] + part.pivot[1], part.pos[2]].map(v => v * k) as [number, number, number];
  return { hinge: [piece.pos[0] + x * Math.cos(turn) + z * Math.sin(turn), piece.pos[1] + y, piece.pos[2] - x * Math.sin(turn) + z * Math.cos(turn)], width: (part.size[0] / 2 - part.pivot[0]) * k, depth: part.size[2] * k, rotY: turn, atPct: flip.atPct ?? 0, durationPct: flip.durationPct ?? 0.18 };
}
