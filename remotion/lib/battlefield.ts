import type { CharacterSpec, Scene3dSpec } from "../../src/script/scriptJson.js";
import { deckSupportAt, worldZonesFor } from "./worldPlacement.ts";

type Positioned = { x?: number; z?: number; faction?: "ally" | "enemy"; moveTo?: [number, number]; choreography?: { atPct: number; x: number; z: number }[] };

function slotX(c: { position?: "left" | "center" | "right"; x?: number }): number {
  if (c.x !== undefined) return c.x;
  return c.position === "left" ? -2.2 : c.position === "right" ? 2.2 : 0;
}

/**
 * Computes centroid [x, y, z] of all characters and crowds belonging to `faction`.
 * Returns undefined when no units in the scene carry that faction tag.
 */
export function factionCentroid(
  scene3d: Scene3dSpec,
  characters: readonly { x?: number; y?: number; z?: number; position?: "left" | "center" | "right"; faction?: "ally" | "enemy" }[],
  faction: "ally" | "enemy",
): [number, number, number] | undefined {
  let sx = 0, sy = 0, sz = 0, count = 0;
  for (const c of characters) {
    if (c.faction !== faction) continue;
    sx += slotX(c);
    sy += c.y ?? 0;
    sz += c.z ?? 0;
    count++;
  }
  for (const cr of scene3d.crowd ?? []) {
    if (cr.faction !== faction) continue;
    sx += cr.pos[0];
    sz += cr.pos[1];
    count++;
  }
  if (count === 0) return undefined;
  return [sx / count, sy / count, sz / count];
}

/**
 * Applies optional `scene3d.battlefield` real-world standoff distance between `"ally"` and `"enemy"`
 * clusters while preserving internal formation spacing. Pure & deterministic.
 */
export function applyBattlefieldStandoff<T extends CharacterSpec & Positioned>(
  scene3d: Scene3dSpec,
  characters: readonly T[],
): { scene3d: Scene3dSpec; characters: T[] } {
  const bf = scene3d.battlefield;
  if (!bf) return { scene3d, characters: [...characters] };

  // Naval/ship-deck battles: never detach deck-bound crews/characters from their vessels into open water.
  const zones = worldZonesFor(scene3d);
  if (zones.waterLayout === "full" && zones.decks.length > 0) {
    return { scene3d, characters: [...characters] };
  }

  const ally = factionCentroid(scene3d, characters, "ally");
  const enemy = factionCentroid(scene3d, characters, "enemy");
  if (!ally || !enemy) return { scene3d, characters: [...characters] };

  const axis = bf.axis ?? "x";
  const idx = axis === "z" ? 2 : 0;
  const currentGap = Math.abs(enemy[idx] - ally[idx]);
  if (currentGap >= bf.separation - 0.01) {
    return { scene3d, characters: [...characters] };
  }

  const sign = enemy[idx] >= ally[idx] ? 1 : -1;
  const halfShift = (bf.separation - currentGap) / 2;
  const shiftFor = (f: "ally" | "enemy" | undefined) => (f === "ally" ? -sign * halfShift : f === "enemy" ? sign * halfShift : 0);

  const clampCoord = (v: number) => Math.max(-60, Math.min(60, v));
  const nextChars = characters.map(c => {
    const delta = shiftFor(c.faction);
    if (delta === 0) return c;
    const baseX = slotX(c);
    const baseZ = c.z ?? 0;
    if (zones.decks.length > 0 && deckSupportAt(zones, baseX, baseZ) !== undefined) return c;
    return {
      ...c,
      x: axis === "x" ? clampCoord(baseX + delta) : baseX,
      z: axis === "z" ? clampCoord(baseZ + delta) : baseZ,
      ...(c.moveTo ? {
        moveTo: [
          axis === "x" ? clampCoord(c.moveTo[0] + delta) : c.moveTo[0],
          axis === "z" ? clampCoord(c.moveTo[1] + delta) : c.moveTo[1],
        ] as [number, number],
      } : {}),
      ...(c.choreography ? {
        choreography: c.choreography.map(w => ({
          ...w,
          x: axis === "x" ? clampCoord(w.x + delta) : w.x,
          z: axis === "z" ? clampCoord(w.z + delta) : w.z,
        })),
      } : {}),
    };
  });

  const nextCrowd = scene3d.crowd?.map(cr => {
    const delta = shiftFor(cr.faction);
    if (delta === 0) return cr;
    if (zones.decks.length > 0 && deckSupportAt(zones, cr.pos[0], cr.pos[1]) !== undefined) return cr;
    return {
      ...cr,
      pos: [
        axis === "x" ? clampCoord(cr.pos[0] + delta) : cr.pos[0],
        axis === "z" ? clampCoord(cr.pos[1] + delta) : cr.pos[1],
      ] as [number, number],
      ...(cr.moveTo ? {
        moveTo: [
          axis === "x" ? clampCoord(cr.moveTo[0] + delta) : cr.moveTo[0],
          axis === "z" ? clampCoord(cr.moveTo[1] + delta) : cr.moveTo[1],
        ] as [number, number],
      } : {}),
    };
  });

  // Shift ballistic projectile launch/impact points alongside their nearest faction so volleys span the true standoff gap.
  const midAxis = (ally[idx] + enemy[idx]) * 0.5;
  const shiftPoint3 = (pt: readonly [number, number, number]): [number, number, number] => {
    const v = axis === "z" ? pt[2] : pt[0];
    const side: "ally" | "enemy" = (v - midAxis) * sign >= 0 ? "enemy" : "ally";
    const d = shiftFor(side);
    return [
      axis === "x" ? clampCoord(pt[0] + d) : pt[0],
      pt[1],
      axis === "z" ? clampCoord(pt[2] + d) : pt[2],
    ];
  };
  const nextProjectiles = scene3d.projectiles?.map(p => ({
    ...p,
    from: shiftPoint3(p.from),
    to: shiftPoint3(p.to),
  }));

  return {
    scene3d: {
      ...scene3d,
      ...(nextCrowd ? { crowd: nextCrowd } : {}),
      ...(nextProjectiles ? { projectiles: nextProjectiles } : {}),
    },
    characters: nextChars,
  };
}

/** Max radial world extent across characters, crowds, and battlefield standoff so ground/fog scale safely. */
export function battlefieldExtent(scene3d: Scene3dSpec, characters: readonly { x?: number; z?: number; moveTo?: [number, number] }[]): number {
  let maxR = scene3d.battlefield ? scene3d.battlefield.separation * 0.65 : 0;
  for (const c of characters) {
    maxR = Math.max(maxR, Math.hypot(c.x ?? 0, c.z ?? 0));
    if (c.moveTo) maxR = Math.max(maxR, Math.hypot(c.moveTo[0], c.moveTo[1]));
  }
  for (const cr of scene3d.crowd ?? []) {
    maxR = Math.max(maxR, Math.hypot(cr.pos[0], cr.pos[1]));
  }
  return maxR;
}
