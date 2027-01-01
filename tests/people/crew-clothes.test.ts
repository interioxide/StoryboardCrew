/** What the people of a one-take world wear holds together in every job they can do. */
import { describe, expect, test } from "vitest";
import { JOBS, type Job } from "../../remotion/lib/world/actions.js";
import { STANDING } from "../../remotion/lib/world/limbs.js";
import { working } from "../../remotion/lib/people/working.js";
import { poseRig } from "../../remotion/lib/people/rig.js";
import { dress, type Wear } from "../../remotion/lib/people/wardrobe/dress.js";
import { pokes, shaped } from "./worn.js";

const C = { color: "#336699" };
const OUTFITS: Record<string, Wear> = {
  "a worker of today": { upperClothing: { style: "shirt", ...C }, lowerClothing: { style: "jeans", ...C }, footwear: { style: "boots", ...C }, headwear: { style: "hard-hat", ...C }, outerwear: { style: "safety-vest", ...C }, age: "modern", tucked: true },
  "a farmer": { upperClothing: { style: "shirt", ...C }, lowerClothing: { style: "trousers", ...C }, footwear: { style: "sandals", ...C }, headwear: { style: "salakot", ...C }, age: "modern", tucked: true },
  "a doctor": { upperClothing: { style: "lab-coat", ...C }, lowerClothing: { style: "trousers", ...C }, footwear: { style: "shoes", ...C }, age: "modern" },
  "a soldier": { upperClothing: { style: "uniform-jacket", ...C }, lowerClothing: { style: "trousers", ...C }, footwear: { style: "combat-boots", ...C }, headwear: { style: "helmet", ...C }, age: "modern" },
};
const SPOT: Partial<Record<Job, [number, number, number]>> = { dig: [1, 0, 0], hammer: [0.7, 1, 0], point: [6, 2, -4] };
const BODIES = [["a man", shaped("male", "young", "average")], ["a stocky woman", shaped("female", "middle", "stocky")]] as const;
describe.each(Object.entries(OUTFITS))("%s", (_, wear) => {
  test.each(BODIES)("%s does every job", (_who, s) => {
    const d = dress(s, wear), bad: string[] = [];
    for (const job of JOBS) for (const t of job === "dig" ? [0.7, 1.4] : [1.1]) {
      const { stance } = working({ doing: { base: STANDING, jobs: [{ job, t, seconds: 5, spot: SPOT[job] ?? [1, 1, 0], w: 1 }], reacts: [] }, rig: s.rig, sole: d.sole, t });
      // Bent double, cloth bunches; otherwise next to nothing shows.
      for (const p of pokes(s, d, poseRig(s.rig, stance))) if (p.area > (job === "dig" ? 45 : 13)) bad.push(`${p.what} through ${p.cloth}, ${job} ${t}: ${p.area.toFixed(0)} cm²`);
    }
    expect(bad).toEqual([]);
  }, 30_000);
});
