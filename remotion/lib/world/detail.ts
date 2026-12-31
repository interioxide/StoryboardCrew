/** Small things on the ground of a living world: laid out once for the whole video, and hidden where the story changes the ground. Pure. */
import { apart, blocked, groundDetail, underLens, type Block, type Ground, type Lying } from "../groundDetail.ts";
import { surfaceAtSpot } from "./land.ts";
import { groundAt, riverMiddle, smooth, usualWater, wildGround } from "./terrain.ts";
import { worldAt } from "./state.ts";
import type { P3, Pit, Place, WorldPlan, WorldState } from "./types.ts";

/** Metres from the eye at which the last of it has shrunk away. */
export const DETAIL_REACH = 15;
type WaterNow = Pick<WorldState, "water" | "waters">;
const levelsAt = (p: Place, now: WaterNow, x: number, z: number): number => p.kind === "river" ? (Math.abs(x - riverMiddle(z)) < p.width * 2 ? now.water.y : -Infinity)
  : Math.max(-Infinity, ...p.water.filter(b => !b.area || (Math.abs(x - b.area.at[0]) < b.area.size[0] / 2 && Math.abs(z - b.area.at[1]) < b.area.size[1] / 2)).map(b => now.waters.find(w => w.id === b.id)?.y ?? b.level));

/** What the untouched ground is made of at a spot, or null where nothing lies. */
export function worldSoil(p: Place, x: number, z: number): Ground | null {
  const y = wildGround(p, x, z);
  if (p.kind === "river") {
    // The dirt track over the bridge stays bare.
    if (Math.abs(z - 0.2) < 2.9 && Math.abs(x - riverMiddle(z)) < 50) return null;
    return y < usualWater(p) + 0.15 ? null : { soil: y < -0.25 ? "dirt" : "grass", trees: 0.5 };
  }
  if (p.water.some(b => y < b.level + 0.1 && (!b.area || (Math.abs(x - b.area.at[0]) < b.area.size[0] / 2 && Math.abs(z - b.area.at[1]) < b.area.size[1] / 2)))) return null;
  const on = surfaceAtSpot(p, x, y, z);
  if (on.asphalt + on.concrete + on.snow > 0.05) return null;
  const trees = p.around.some(a => (a.kind === "trees" || a.kind === "pines") && a.density > 0) ? 0.5 : p.around.some(a => a.kind === "palms" && a.density > 0) ? 0.3 : 0;
  const best = (["grass", "dry-grass", "sand", "rock", "mud"] as const).reduce((a, b) => (on[b] > on[a] ? b : a));
  const soil = best === "dry-grass" ? "grass" : best === "mud" ? "dirt" : best === "sand" ? (p.water.some(b => b.kind === "sea") ? "shore" : "sand") : best;
  return { soil, trees };
}

/** Everything a planned step puts down or moves over the ground, over the whole video. */
function steps(plan: WorldPlan): Block[] {
  const out: Block[] = [], seen = new Set<string>();
  const put = (x: number, z: number, size: P3) => {
    const key = `${Math.round(x * 2)},${Math.round(z * 2)},${size.join()}`;
    if (seen.has(key)) return;
    seen.add(key);
    // A thing may turn while it moves, so its longer side counts both ways unless it is long and thin.
    const w = size[0] + 0.6, d = size[2] + 0.6;
    out.push({ x, z, w, d });
  };
  for (const t of plan.things) { put(t.at[0], t.at[2], t.size); if (t.from) put(t.from[0], t.from[2], t.size); }
  for (let f = 0; f <= plan.durationFrames; f += 12) for (const t of worldAt(plan, f).things) if (t.scale > 0) put(t.at[0], t.at[2], t.size);
  return out;
}

/** `eyes` are camera places along the whole video. */
export function worldDetail(plan: WorldPlan, eyes: readonly P3[], amount: number): Lying[] {
  const { place } = plan, blocks = steps(plan);
  // Only ground that the camera ever comes near can show anything this small.
  const near = apart(eyes.filter(e => e[1] - wildGround(place, e[0], e[2]) < DETAIL_REACH), 1);
  return groundDetail({
    round: apart(near.map(e => [e[0], e[2]] as const), 3), reach: DETAIL_REACH + 1, amount,
    ground: (x, z) => worldSoil(place, x, z),
    keepClear: (x, z) => blocked(blocks, x, z) || underLens(near, x, z, wildGround(place, x, z)),
  });
}

/** How each thing lies at one moment. It goes under with dug ground and water, and shrinks away with distance, so none pops in. */
export function detailNow(place: Place, state: Pick<WorldState, "pits" | "water" | "waters" | "waves" | "soaked">, eye: P3, edge: number): (b: Lying) => { y: number; show: number } {
  const under = (pits: readonly Pit[], x: number, z: number) => pits.some(p => !p.rise && p.amount > 0.02 && (Math.hypot(x - p.x, z - p.z) < p.radius || (p.pile && Math.hypot(x - p.pile.x, z - p.pile.z) < p.radius)));
  return ({ x, z, size }) => {
    if (z > edge - size) return { y: 0, show: 0 };
    const y = state.pits.length ? groundAt(place, state.pits, x, z) : wildGround(place, x, z);
    const gone = under(state.pits, x, z) || y < levelsAt(place, state, x, z) + 0.02 || state.soaked.some(s => (x - s.from[0]) * s.way[0] + (z - s.from[1]) * s.way[1] < s.to && y < s.high);
    return { y, show: gone ? 0 : 1 - smooth(DETAIL_REACH * 0.6, DETAIL_REACH, Math.hypot(x - eye[0], y - eye[1], z - eye[2])) };
  };
}
