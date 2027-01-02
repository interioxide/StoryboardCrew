/**
 * Outlines of a jewelled tiara worn on top of the hair, in headwear units (y = 0 at the brow, +x is the face side
 * in the side view). Fine openwork: a slim arched band, curved wire arches and set stones.
 */
import { outline, type Pt } from "./profileShapes.ts";

export type TiaraView = "front" | "side" | "rear";
export type TiaraRole = "metal" | "metalDark" | "metalLight" | "gem" | "diamond" | "glint";
export type TiaraLayer = { pts: Pt[]; role: TiaraRole; z: number; ink: number };

export const TIARA_HALF_WIDTH = 0.42;
const INK = 0.01;

/** The band follows the dome of the head: highest in the middle, coming down toward the ears. */
export const tiaraBase = (x: number): number => 0.17 * Math.sqrt(Math.max(0, 1 - (x / 0.44) ** 2)) - 0.015;

/** A ribbon of the given width along a smooth open path, tapering to `end` times that width. */
export function ribbon(path: Pt[], width: number, end = 1): Pt[] {
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i < path.length; i++) {
    const [x, y] = path[i]!;
    const [ax, ay] = path[Math.max(0, i - 1)]!;
    const [bx, by] = path[Math.min(path.length - 1, i + 1)]!;
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const half = (width / 2) * (1 + (end - 1) * (i / (path.length - 1)));
    const nx = (-(by - ay) / len) * half;
    const ny = ((bx - ax) / len) * half;
    left.push([x + nx, y + ny]);
    right.push([x - nx, y - ny]);
  }
  return [...left, ...right.reverse()];
}

const bez = (a: Pt, c: Pt, b: Pt, n = 12): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
  });

const oval = (cx: number, cy: number, rx: number, ry: number, n = 14): Pt[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  });

export function tiaraLayers(view: TiaraView): TiaraLayer[] {
  const layers: TiaraLayer[] = [];
  const add = (role: TiaraRole, z: number, pts: Pt[], ink = 0) => layers.push({ pts, role, z, ink });
  const diamond = (x: number, y: number, r: number) => {
    add("metalLight", 0.03, oval(x, y, r * 1.35, r * 1.35), INK);
    add("diamond", 0.033, oval(x, y, r, r));
    add("glint", 0.035, oval(x - r * 0.3, y + r * 0.3, r * 0.35, r * 0.35, 8));
  };
  const band = (from: number, to: number) => {
    const path: Pt[] = Array.from({ length: 25 }, (_, i) => {
      const x = from + ((to - from) * i) / 24;
      return [x, tiaraBase(x)];
    });
    add("metal", 0.022, ribbon(path, 0.038), INK);
    add("metalDark", 0.024, ribbon(path.map(([x, y]) => [x, y - 0.009]), 0.012));
    add("metalLight", 0.025, ribbon(path.map(([x, y]) => [x, y + 0.009]), 0.008));
  };

  if (view === "rear") {
    // From behind the band wraps over the sides of the head and sinks into the hair.
    for (const side of [-1, 1]) {
      const path = bez([side * 0.445, 0], [side * 0.43, 0.13], [side * 0.27, 0.19]);
      add("metal", 0.022, ribbon(path, 0.036, 0.25), INK);
      add("metalLight", 0.025, ribbon(path, 0.008, 0.25));
      diamond(side * 0.425, 0.075, 0.012);
    }
    return layers;
  }

  if (view === "side") {
    // Seen edge-on: the band climbs from behind the ear to the front of the head, where the centre peak stands.
    const path = bez([-0.08, -0.02], [-0.04, 0.2], [0.24, 0.2], 24);
    add("metal", 0.022, ribbon(path, 0.02, 1.9), INK);
    add("metalLight", 0.025, ribbon(path.map(([x, y]) => [x, y + 0.006]), 0.007));
    for (const [foot, tip, lean] of [[[0.02, 0.13], [0.04, 0.22], 0], [[0.13, 0.18], [0.17, 0.31], 0.01], [[0.22, 0.19], [0.29, 0.39], 0.03]] as [Pt, Pt, number][]) {
      add("metal", 0.027, ribbon(bez(foot, [foot[0] + lean, (foot[1] + tip[1]) / 2 + 0.02], tip), 0.026, 0.35), INK);
      diamond(tip[0], tip[1], 0.016);
    }
    diamond(0.21, 0.23, 0.026);
    return layers;
  }

  // Wire arches over each other, tallest in the middle.
  for (const [x, half, height] of [[-0.27, 0.07, 0.06], [0.27, 0.07, 0.06], [-0.17, 0.08, 0.11], [0.17, 0.08, 0.11], [0, 0.11, 0.21]] as const) {
    const top: Pt = [x * 1.06, tiaraBase(x) + height];
    for (const side of [-1, 1] as const) {
      const foot: Pt = [x + side * half, tiaraBase(x + side * half) + 0.008];
      const arm = bez(foot, [x + side * half * 0.95, foot[1] + height * 0.75], top);
      add("metal", 0.027, ribbon(arm, 0.022, 0.55), INK);
      add("metalLight", 0.028, ribbon(arm, 0.006));
    }
    diamond(top[0], top[1] + 0.008, x === 0 ? 0.03 : 0.019);
  }
  band(-0.39, 0.39);
  for (const x of [-0.32, -0.215, -0.11, 0.11, 0.215, 0.32]) diamond(x, tiaraBase(x), 0.011);

  // The centre drop stone and its setting.
  const y = tiaraBase(0) + 0.085;
  const drop = (rx: number, ry: number): Pt[] => outline([[0, y + ry], [rx * 0.6, y + ry * 0.35], [rx, y - ry * 0.3], [0, y - ry], [-rx, y - ry * 0.3], [-rx * 0.6, y + ry * 0.35]]);
  add("metalLight", 0.03, drop(0.05, 0.078), INK);
  add("gem", 0.033, drop(0.033, 0.058));
  add("glint", 0.035, oval(-0.012, y - 0.004, 0.008, 0.018, 8));
  return layers;
}
