/** The camera for the volcano view, aimed at its named places. Metres. Pure. */
import { aimAt, between, ease, eyeOf, from, type Angle, type Lens, type Pose, type Seen } from "./aim.ts";
import { landAt, placeAt, type VolcanoPlace, type VolcanoPlan } from "./volcanoSection.ts";

export { eyeOf, project, type Clear, type Lens, type Pose, type Seen } from "./aim.ts";

export const VOLCANO_MOVES = ["drift", "skim", "dive", "descend", "rise", "orbit", "push", "pull-back", "hero"] as const;
export type VolcanoMove = (typeof VOLCANO_MOVES)[number];

export type VolcanoShot = { look: VolcanoPlace; move: VolcanoMove; atPct: number; join: boolean };
/** How near the ground the camera may come. */
export const CLEARANCE = 55;

/** Where each place is best seen from. `low` stands the camera this far off the ground instead. */
const VIEW: Record<VolcanoPlace, Angle> = {
  whole: { azimuth: 9, elevation: 4 }, mountain: { azimuth: 10, elevation: 2, low: 85 }, summit: { azimuth: 14, elevation: 13 },
  crater: { azimuth: 16, elevation: 40 }, vent: { azimuth: 12, elevation: 50 }, flank: { azimuth: -6, elevation: 24 }, lava: { azimuth: 2, elevation: 30 },
  cut: { azimuth: 8, elevation: 5 }, pipe: { azimuth: 5, elevation: 2 }, gas: { azimuth: 4, elevation: 1 }, zone: { azimuth: -6, elevation: 3 },
  pocket: { azimuth: 6, elevation: 2 }, layers: { azimuth: 12, elevation: 5 }, column: { azimuth: 10, elevation: 2, low: 85 },
};

/** The pose from which a place fills the clear part of the frame. */
export const solve = (plan: VolcanoPlan, look: VolcanoPlace, lens: Lens): Pose =>
  aimAt(placeAt(plan, look), VIEW[look], lens, (x, z) => landAt(plan, x, z));

/** Where a move sets off from, to finish at `end`. */
function startOf(plan: VolcanoPlan, move: VolcanoMove, end: Pose, lens: Lens): Pose {
  switch (move) {
    case "drift": return from(end, { azimuth: -7, times: 1.08 });
    case "skim": return from(end, { azimuth: -13, times: 1.28, roll: -1.5 });
    case "dive": return from(end, { azimuth: 16, elevation: 20, times: 1.75, roll: 3, lift: 0.04 });
    /** Down the cut from the summit. */
    case "descend": return { ...solve(plan, "summit", lens), elevation: 6, azimuth: 14, roll: 1.5 };
    /** Up the pipe from the magma. */
    case "rise": return { ...solve(plan, "zone", lens), roll: -1.5 };
    case "orbit": return from(end, { azimuth: -46, elevation: 3, times: 1.06, roll: -1.2 });
    case "push": return from(end, { azimuth: -8, elevation: 2, times: 1.55 });
    case "pull-back": return from(end, { azimuth: 9, elevation: -1, times: 0.36 });
    case "hero": return from(end, { azimuth: 13, elevation: 0, times: 0.8, roll: 2 });
  }
}

/** Lifts a pose out of the ground, still looking at the same point. */
function clearOf(plan: VolcanoPlan, pose: Pose, open: number, grown: number): Seen {
  const [x, y, z] = eyeOf(pose);
  const lift = Math.max(0, landAt(plan, x, z, grown) + CLEARANCE - y);
  // In front of the cut there is no ground, so the camera settles as the front half goes.
  return { pos: [x, y + lift * (z > 0 ? 1 - open : 1), z], lookAt: pose.target, roll: pose.roll };
}

/** Where the camera is, `t` of the way through the scene, with the front half gone by `open`, 0 to 1. */
export function volcanoCamera(plan: VolcanoPlan, shots: readonly VolcanoShot[], lens: Lens, t: number, { open = 0, grown = 1 } = {}): Seen {
  let n = 0;
  while (n + 1 < shots.length && t >= shots[n + 1]!.atPct) n++;
  const shot = shots[n]!;
  const begin = n ? shot.atPct : 0;
  const u = ease((t - begin) / Math.max(1e-6, (shots[n + 1]?.atPct ?? 1) - begin));
  const end = solve(plan, shot.look, lens);
  const start = shot.join && n ? solve(plan, shots[n - 1]!.look, lens) : startOf(plan, shot.move, end, lens);
  return clearOf(plan, between(start, end, u), open, grown);
}
