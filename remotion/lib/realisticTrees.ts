/** Where trees stand in the realistic outdoors. Pure; the same scene always gets the same trees. */
import { hash2i } from "./noise.ts";

const at = (n: number, seed: number) => hash2i(n, seed, 977);
export type Tree = { x: number; z: number; tall: number; kind: "broad" | "round" | "coconut" };
/** A stand of trees: a few near the edges of the frame and a belt of them behind, never in front of the middle. */
export function treesFor(near: Tree["kind"], count: number, clear: (z: number) => boolean): Tree[] {
  const spots = [[-6.4, -7.5], [6.8, -8.2], [-9.5, -12], [10.2, -13.5], [-4.6, -16], [5.4, -17.5]] as const;
  const out: Tree[] = spots.map(([x, z], i) => ({ x, z, tall: (near === "coconut" ? 7 : 6) + 2.6 * at(i, 21), kind: near }));
  for (let i = 0; i < count; i++) out.push({ x: (at(i, 22) - 0.5) * 120, z: -24 - 44 * at(i, 23), tall: 5 + 5 * at(i, 24), kind: near === "coconut" && at(i, 25) < 0.6 ? "coconut" : at(i, 26) < 0.5 ? "broad" : "round" });
  return out.filter(p => !clear(p.z)).sort((a, b) => a.z - b.z);
}
