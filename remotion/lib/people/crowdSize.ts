/** How many people a crowd has and how finely they are drawn. Pure, and the same for the whole scene, so nobody changes in view. */
import type { CrowdSpec } from "../../../src/script/scriptJson.ts";
import { crowdOf, type Crowd, type CrowdScene } from "./crowd.ts";

/** Most people in all the crowds of one scene. */
export const MOST_PEOPLE = 240;
const asked = (c: CrowdSpec) => Math.max(1, (c.rows ?? 3) * (c.cols ?? 6));
/** Most people in each block, so that together they stay within the limit: small blocks are left whole. */
export function mostIn(crowds: readonly CrowdSpec[]): number {
  let limit = Infinity; const all = crowds.map(asked); while (all.reduce((n, a) => n + Math.min(a, limit), 0) > MOST_PEOPLE) limit = Math.min(limit, Math.max(...all.map(a => Math.min(a, limit)))) - 1;
  return limit;
}
/** Size of the smallest details: 1 in a large crowd, less in a small one, which is seen from nearer. */
export function detailOf(crowds: readonly CrowdSpec[]): number {
  const limit = mostIn(crowds), n = crowds.reduce((k, c) => k + Math.min(asked(c), limit), 0);
  return n <= 12 ? 0.66 : n <= 24 ? 0.85 : n <= 120 ? 1 : 1.35;
}
/** Kinds of people in each block. With five, nobody needs to be like someone beside them; a large crowd gets more, and blocks that are dressed alike share theirs. */
export function kindsFor(crowds: readonly CrowdSpec[]): number {
  const dressings = new Set(crowds.map(c => JSON.stringify([c.wardrobe, c.people]))).size, people = crowds.reduce((n, c) => n + asked(c), 0);
  return Math.max(5, Math.min(10, Math.floor((people > 60 ? 10 : 6) / dressings)));
}
/** All the crowds of one scene. Its kinds of people follow from the script and the clothes of its time and places alone. */
export const planCrowds = (crowds: readonly CrowdSpec[], scene: Omit<CrowdScene, "kinds">): Crowd[] => { const limit = mostIn(crowds), kinds = kindsFor(crowds); return crowds.map((c, i) => crowdOf(c, i, { ...scene, kinds }, limit)); };
