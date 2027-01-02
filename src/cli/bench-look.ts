/**
 * npm run bench:look [-- looks|finishes|characters] — renders the same scenes in the illustrated and the realistic look (fails over
 * 2×), then in the standard and the cinematic finish (fails over 1.5×), then with 2D and 3D
 * characters (fails over `people_3d.max_render_ratio`), and compares the time per frame. The two of a pair
 * are timed in turn, twice each, so drift in machine load cancels out. Run it with nothing else rendering. Offline.
 */
import { resolve } from "node:path";
import { DEFAULT_PEOPLE_3D } from "../../remotion/lib/people/settings.js";
import { loadVideoChannel } from "../config/channels.js";
import { createFrameBench } from "../render/benchFrames.js";

const LOOKS = ["realistic-look", "realistic-interiors", "realistic-vehicles", "realistic-ships", "realistic-cabins", "realistic-machines", "realistic-rest", "realistic-cosmos", "bench-set-pieces", "bench-model", "mech-turbofan"];
/** Each with the scenes to time: mirrors in the wet, beams indoors, detail on the ground, and living worlds. */
const FINISHES: [fixture: string, scene?: string][] = [
  ["realistic-look"], ["realistic-interiors"], ["realistic-rest"], ["cinematic-finish", "street"], ["cinematic-finish", "lake"], ["cinematic-finish", "room"], ["cinematic-finish", "forest"], ["cinematic-finish", "classroom"],
  ["world-finish"], ["living-world"], ["fireworks-view"],
];

/** The last is the largest crowd that a script allows. */
const PEOPLE: [fixture: string, scene: string][] = [["people-3d", "road"], ["people-3d", "face"], ["people-3d", "home"], ["people-crowd", "audience"], ["people-crowd", "army"], ["people-crowd", "largest"], ["living-world-crew", "s3"]];

async function main(only?: string): Promise<number> {
  const time = await createFrameBench();
  let over = 0;
  const compare = async (name: string, limit: number, [aName, a]: [string, () => Promise<number>], [bName, b]: [string, () => Promise<number>]) => {
    const [as, bs] = [[], []] as [number[], number[]];
    for (let i = 0; i < 2; i++) { as.push(await a()); bs.push(await b()); }
    const ratio = (bs[0]! + bs[1]!) / (as[0]! + as[1]!), ms = (all: number[]) => all.map(v => v.toFixed(0)).join(" / ");
    if (ratio > limit) over++;
    console.log(`bench: ${name} ${aName} ${ms(as)}, ${bName} ${ms(bs)} ms/frame, ${ratio.toFixed(2)}× (limit ${limit}×)${ratio > limit ? " TOO SLOW" : ""}`);
  };
  if (!only || only === "looks") for (const f of LOOKS) {
    const dir = `tests/fixtures/${f}`;
    await compare(f, 2, ["illustrated", () => time(dir, "illustrated", "standard")], ["realistic", () => time(dir, "realistic", "standard")]);
  }
  if (!only || only === "finishes") for (const [f, scene] of FINISHES) {
    const dir = `tests/fixtures/${f}`;
    await compare(`${f}${scene ? ` ${scene}` : ""}`, 1.5, ["standard", () => time(dir, "realistic", "standard", scene)], ["cinematic", () => time(dir, "realistic", "cinematic", scene)]);
  }
  if (!only || only === "characters") for (const [f, scene] of PEOPLE) {
    const dir = `tests/fixtures/${f}`, limit = { ...DEFAULT_PEOPLE_3D, ...loadVideoChannel(resolve(dir)).styleBible?.people_3d }.max_render_ratio;
    await compare(`${f} ${scene}`, limit, ["2D", () => time(dir, "realistic", "cinematic", scene, "2d")], ["3D", () => time(dir, "realistic", "cinematic", scene, "3d")]);
  }
  return over ? 1 : 0;
}

main(process.argv[2]).then(code => process.exit(code), e => { console.error(e); process.exit(1); });
