/** What the finished look needs to know about a world: its sky at an hour and in rain, and what stands in its water. Pure. */
import * as THREE from "three";
import { REALISTIC_SKY, type RealisticSky } from "../realisticLight.ts";
import { smooth } from "./terrain.ts";
import type { ThingKind } from "./actions.ts";
import type { P3, ThingState, WorldState } from "./types.ts";

/** How each kind of thing is drawn when finished. A new kind has to be given a drawing here before it compiles. */
export const FINISHED = {
  log: "solid", beam: "solid", stones: "solid", "wall-box": "solid", footing: "solid", pier: "solid", deck: "solid", girder: "solid",
  cart: "cart", truck: "truck", bench: "bench", crane: "crane", person: "worker", house: "house", boat: "boat",
} as const satisfies Record<ThingKind, string>;

const blend = (a: string, b: string, k: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;
function between(a: RealisticSky, b: RealisticSky, k: number): RealisticSky {
  const n = (x: number, y: number) => x + (y - x) * k;
  return {
    zenith: blend(a.zenith, b.zenith, k), horizon: blend(a.horizon, b.horizon, k), haze: blend(a.haze, b.haze, k), cloudLit: blend(a.cloudLit, b.cloudLit, k),
    cloudDim: blend(a.cloudDim, b.cloudDim, k), ground: blend(a.ground, b.ground, k), cover: n(a.cover, b.cover), dark: n(a.dark, b.dark), sun: n(a.sun, b.sun),
  };
}

export type Daylight = { sky: RealisticSky; /** Towards the sun. */ sun: P3; /** 0 high sun to 1 sunset. */ low: number; wet: number };
export function daylight(state: Pick<WorldState, "hour" | "rain">): Daylight {
  const turn = ((state.hour - 6) / 12) * Math.PI;
  const high = Math.max(0.12, Math.sin(turn));
  const low = 1 - smooth(0.1, 0.65, high);
  const sun = new THREE.Vector3(-Math.cos(turn) * 45, 8 + high * 45, 26).normalize();
  const storm = { ...REALISTIC_SKY.storm, dark: 0 };
  return { sky: between(between(REALISTIC_SKY.day, REALISTIC_SKY.golden, low * 0.5), storm, state.rain * 0.75), sun: [sun.x, sun.y, sun.z], low, wet: state.rain };
}

/** Most outlines the water shader takes. */
export const MOST = 12;
/** Outlines, seen from above, of whatever breaks the surface: middle and half size. */
export function wading(things: readonly ThingState[], y: number): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  const add = (at: P3, l: number, low: number, high: number, w: number) => { if (low < y && high > y && out.length < MOST) out.push([at[0], at[2], l / 2, w / 2]); };
  for (const t of things) {
    if (t.scale < 0.5 || t.kind === "person") continue;
    if (t.pieces) for (const p of t.pieces) {
      if (t.kind === "stones") continue;
      const [c, s] = [Math.cos(p.turn[2]), Math.sin(p.turn[2])], tall = p.size[0] * Math.abs(s) + p.size[1] * Math.abs(c);
      // Something leaning goes through the surface part way along, in a patch about as long as it is thick.
      const leans = Math.abs(s) > 0.1, x = leans ? p.at[0] + ((y - p.at[1]) * c) / s : p.at[0];
      const long = leans ? Math.min(p.size[0], p.size[1] / Math.abs(s)) : p.size[0] * Math.abs(c);
      // Broken things have no square outline: a small patch, which goes as they are taken away.
      const small = 0.4 * smooth(0.5, 1, t.scale);
      if (small > 0.02) add([x, p.at[1], p.at[2]], Math.min(long, 1.6) * small, p.at[1] - tall / 2, p.at[1] + tall / 2, Math.min(p.size[2], 1.6) * small);
    } else add(t.at, t.size[0] * (t.kind === "stones" ? 0.7 : 1), t.at[1], t.at[1] + t.size[1] * t.built, t.size[2] * (t.kind === "stones" ? 0.7 : 1));
  }
  return out;
}
