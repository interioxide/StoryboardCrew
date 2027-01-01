/** Every garment in poses that pull it hardest: what it may show of what is under it. */
import { describe, expect, it } from "vitest";
import { ACTIONS } from "../../remotion/lib/people/actions/index.js";
import { done } from "../../remotion/lib/people/actions/core.js";
import { poseRig } from "../../remotion/lib/people/rig.js";
import { dress, type Dressed, type Wear } from "../../remotion/lib/people/wardrobe/dress.js";
import { ITEMS, type Slot } from "../../remotion/lib/people/wardrobe/items.js";
import { ctx } from "./contact.js";
import { pokes, shaped, type Poke } from "./worn.js";

export const BODIES = [["a man", shaped("male", "young", "average")], ["a stocky woman", shaped("female", "middle", "stocky")], ["a girl", shaped("female", "child", "average")]] as const;
/** Square centimetres in the worst of six views. On the feet, next to nothing; folded up on the ground, where cloth bunches and lifts, no more than a hand. */
export const UPRIGHT = { running: 6, celebrating: 6, sword_swing: 6, work_tool: 13 } as const, FOLDED = { crouch_inspect: 45, kneel: 45, sit_talk: 45 } as const;
const COLOUR = { color: "#336699" };
export const wearing = (slot: Slot, name: string): Wear => {
  const w = { upperClothing: { style: "shirt", ...COLOUR }, lowerClothing: { style: "trousers", ...COLOUR }, footwear: { style: "shoes", ...COLOUR }, age: "modern" } as Record<string, unknown>; w[slot] = { style: name, ...COLOUR };
  if (slot === "upperClothing" && ITEMS.find(i => i.slot === slot && i.name === name)!.form === "hanging") delete w.lowerClothing;
  return w as Wear;
};
export function worst(s: (typeof BODIES)[number][1], d: Dressed, poses: Partial<Record<keyof typeof UPRIGHT | keyof typeof FOLDED, number>>): (Poke & { pose: string; over: number })[] {
  return Object.entries(poses).flatMap(([a, most]) => pokes(s, d, poseRig(s.rig, done(ctx(s.rig, 1.1), ACTIONS[a as keyof typeof UPRIGHT], false))).filter(p => p.area > most!).map(p => ({ ...p, pose: a, over: p.area / most! })));
}
export const checkSlots = (slots: readonly Slot[]) => describe(`${slots.join(" and ")} in hard poses`, () => {
  ITEMS.filter(i => slots.includes(i.slot) && i.name !== "none" && i.name !== "barefoot").forEach((i, n) => {
    const [who, s] = BODIES[n % BODIES.length]!;
    it(`${i.name} on ${who}`, () => expect(worst(s, dress(s, wearing(i.slot, i.name)), { ...UPRIGHT, ...FOLDED }).map(p => `${p.what} through ${p.cloth}, ${p.pose}: ${p.area.toFixed(0)} cm²`)).toEqual([]), 30_000);
  });
});
