/** Ash, steam and thrown rock from the crater, each worked out from the time alone, so any frame can be drawn first. Metres. Pure. */
import { hash2i } from "../noise.ts";
import type { P3 } from "./damSection.ts";
import { pipeBend, type VolcanoPlan } from "./volcanoSection.ts";

export type Puff = { at: P3; size: number; turn: number; alpha: number; lit: number; kind: number };
const at = (n: number, seed: number) => hash2i(n, seed, 303);
const clamp = (n: number) => Math.min(1, Math.max(0, n));

type Plume = { perSecond: number; life: number; tall: number; quick: number; size: number; widen: number; wind: number; alpha: number };
/** The column is drawn no taller than a shot can hold. */
export const ashPlume = (p: VolcanoPlan): Plume => ({ perSecond: 34, life: 13, tall: Math.min(p.column, p.height * 2.15), quick: 1.35, size: p.crater * 0.42, widen: 0.19, wind: 0.05, alpha: 0.96 });
export const steamPlume = (p: VolcanoPlan): Plume => ({ perSecond: 7, life: 10, tall: p.height * 0.42, quick: 5, size: p.crater * 0.11, widen: 0.24, wind: 0.5, alpha: 0.3 });

/** Every puff in the air `since` seconds after the first left the vent. */
export function puffs(p: VolcanoPlan, plume: Plume, since: number): Puff[] {
  if (since <= 0) return [];
  const out: Puff[] = [];
  const last = Math.floor(since * plume.perSecond);
  for (let i = Math.max(0, last - Math.ceil(plume.life * plume.perSecond)); i <= last; i++) {
    const age = since - i / plume.perSecond;
    if (age < 0 || age > plume.life) continue;
    // Early puffs lead; each climbs fast, then slows as it mixes with air.
    const climb = 1 - Math.exp(-age / (plume.quick * (0.8 + 0.4 * at(i, 1))));
    const up = plume.tall * climb * (0.82 + 0.18 * at(i, 2));
    const spread = clamp((climb - 0.72) / 0.28) ** 1.5;
    const size = (plume.size + plume.widen * up) * (0.5 + 0.95 * at(i, 3) ** 1.6);
    const turn = at(i, 4) * Math.PI * 2;
    // Heaped round the column's middle, and out sideways where it stops rising.
    const out2 = Math.sqrt(at(i, 5)) * (plume.size * 0.8 + plume.widen * up * 0.95) * (1 + 1.5 * spread);
    const drift = plume.wind * up * (0.5 + up / plume.tall);
    const [dx, dz] = [Math.cos(turn) * out2, Math.sin(turn) * out2 * 0.8];
    out.push({
      at: [pipeBend(p, p.floor) + dx + drift, p.floor + up, dz],
      size, turn: at(i, 6) * 6.28 + age * (at(i, 7) - 0.5) * 0.5,
      alpha: plume.alpha * clamp(age * 5) * clamp((plume.life - age) / (plume.life * 0.35)),
      // The left of the column faces the sun; deep inside it is dark.
      lit: clamp(0.5 - 0.5 * (dx / Math.max(1, plume.size + plume.widen * up)) + 0.18 * (at(i, 8) - 0.5)), kind: i % 4,
    });
  }
  return out;
}

/** Rocks thrown out by the blast, falling back in long arcs. */
export function bombs(p: VolcanoPlan, since: number): { at: P3; size: number; heat: number; turn: number }[] {
  if (since <= 0) return [];
  return Array.from({ length: 90 }, (_, i) => {
    const age = since - at(i, 11) * 0.7;
    const [round, out, up] = [at(i, 12) * Math.PI * 2, (60 + at(i, 13) * 420), 620 + at(i, 14) * 900];
    return {
      at: [Math.cos(round) * out * age, p.height * 0.97 + up * age - 330 * age * age, Math.sin(round) * out * age] as P3,
      size: age < 0 ? 0 : 7 + at(i, 15) ** 2 * 19, heat: clamp(1 - age / 2.4), turn: age * (2 + at(i, 16) * 5) + i,
    };
  }).filter(b => b.size > 0 && b.at[1] > p.height * 0.2);
}
