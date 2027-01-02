/**
 * Pure geometry for an unworn shoe (set-piece shape "shoe", prop type "shoes").
 * Units are shoe lengths: heel at z = -0.5, toe at z = +0.5, ground at y = 0.
 */
import * as THREE from "three";
import { taperedTube, type V3 } from "./sleighGeometry.ts";

export type ShoeKind = "leather" | "clog";

/** Points along the shoe (0 heel, 1 toe) → value, eased between neighbours. */
type Curve = [number, number][];
const at = (curve: Curve, u: number): number => {
  if (u <= curve[0]![0]) return curve[0]![1];
  for (let i = 1; i < curve.length; i++) {
    const [u1, v1] = curve[i]!;
    const [u0, v0] = curve[i - 1]!;
    if (u <= u1) {
      const t = (u - u0) / (u1 - u0);
      return v0 + (v1 - v0) * t * t * (3 - 2 * t);
    }
  }
  return curve[curve.length - 1]![1];
};

const SHAPES: Record<ShoeKind, {
  halfWidth: Curve; top: Curve; base: Curve; bottom: Curve;
  /** Foot opening: middle, half length and half width. */
  open: { u: number; len: number; width: number };
}> = {
  leather: {
    halfWidth: [[0, 0.02], [0.04, 0.13], [0.2, 0.175], [0.45, 0.15], [0.7, 0.2], [0.86, 0.175], [0.96, 0.11], [1, 0.015]],
    top: [[0, 0.3], [0.06, 0.37], [0.3, 0.33], [0.44, 0.35], [0.62, 0.25], [0.82, 0.19], [0.94, 0.16], [1, 0.1]],
    base: [[0, 0.1], [0.27, 0.1], [0.34, 0.07], [0.9, 0.07], [1, 0.09]],
    bottom: [[0, 0], [0.27, 0], [0.3, 0.035], [0.45, 0.02], [0.55, 0], [0.82, 0], [1, 0.05]],
    open: { u: 0.23, len: 0.18, width: 0.115 },
  },
  clog: {
    halfWidth: [[0, 0.03], [0.06, 0.15], [0.25, 0.19], [0.45, 0.18], [0.68, 0.23], [0.84, 0.2], [0.94, 0.12], [1, 0.015]],
    top: [[0, 0.26], [0.08, 0.3], [0.4, 0.29], [0.56, 0.37], [0.74, 0.32], [0.9, 0.23], [1, 0.2]],
    base: [[0, 0.04], [0.7, 0], [0.86, 0.02], [0.94, 0.07], [1, 0.17]],
    bottom: [[0, 0.04], [0.7, 0], [0.86, 0.02], [0.94, 0.07], [1, 0.17]],
    open: { u: 0.27, len: 0.22, width: 0.135 },
  },
};

/** Cross-section squareness: below 1 makes fuller, rounder-shouldered sections. */
const ROUND = 0.72;

export const openingHalfWidth = (kind: ShoeKind, u: number): number => {
  const o = SHAPES[kind].open;
  const k = (u - o.u) / o.len;
  return Math.abs(k) >= 1 ? 0 : o.width * Math.sqrt(1 - k * k);
};

/** A point on the upper: `theta` 0 at the sole edge, PI/2 on the centre line; `side` -1 or 1. */
export function upperPoint(kind: ShoeKind, u: number, theta: number, side: -1 | 1): V3 {
  const s = SHAPES[kind];
  const base = at(s.base, u);
  return [
    side * at(s.halfWidth, u) * Math.pow(Math.max(0, Math.cos(theta)), ROUND),
    base + (at(s.top, u) - base) * Math.pow(Math.sin(theta), ROUND),
    u - 0.5,
  ];
}

/** How far up each side the leather goes: all the way over, or stopping at the edge of the foot opening. */
export function upperReach(kind: ShoeKind, u: number): number {
  const open = openingHalfWidth(kind, u);
  if (open <= 0) return Math.PI / 2;
  const half = at(SHAPES[kind].halfWidth, u);
  return Math.acos(Math.pow(Math.min(0.97, open / half), 1 / ROUND));
}

function grid(rows: number, cols: number, point: (r: number, c: number) => V3, flip: boolean): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      pos.push(...point(r / rows, c / cols));
      uv.push(c / cols, r / rows);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c;
      const b = a + cols + 1;
      index.push(...(flip ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b]));
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

/** The two halves of the upper, faces pointing outward; together they leave the foot opening. */
export function upperGeometries(kind: ShoeKind): THREE.BufferGeometry[] {
  return ([-1, 1] as const).map(side =>
    grid(48, 14, (u, t) => upperPoint(kind, u, t * upperReach(kind, u), side), side === -1));
}

/** The sole: walls all the way round plus its underside and top, following the footprint. */
export function soleGeometries(kind: ShoeKind): THREE.BufferGeometry[] {
  const s = SHAPES[kind];
  const half = (u: number) => at(s.halfWidth, u) * 1.06;
  const walls = ([-1, 1] as const).map(side =>
    grid(48, 2, (u, t) => [side * half(u), at(s.bottom, u) + t * (at(s.base, u) + 0.006 - at(s.bottom, u)), u - 0.5], side === -1));
  const flat = (y: (u: number) => number, flip: boolean) => grid(48, 2, (u, t) => [(t * 2 - 1) * half(u), y(u), u - 0.5], flip);
  return [...walls, flat(u => at(s.bottom, u), false), flat(u => at(s.base, u) + 0.006, true)];
}

/** The rim around the foot opening, a closed loop. */
export function collarPoints(kind: ShoeKind): V3[] {
  const o = SHAPES[kind].open;
  const n = 16;
  return Array.from({ length: n * 2 + 1 }, (_, i) => {
    const a = (i / (n * 2)) * Math.PI * 2;
    const u = o.u - Math.cos(a) * o.len * 0.985;
    return upperPoint(kind, u, upperReach(kind, u), Math.sin(a) >= 0 ? 1 : -1);
  });
}

export const collarGeometry = (kind: ShoeKind): THREE.BufferGeometry =>
  taperedTube(collarPoints(kind), kind === "clog" ? [0.022, 0.022] : [0.017, 0.017], 64, 8);

/** A thin seam running across the upper from one side of the sole to the other at `u`. */
export function seamGeometry(kind: ShoeKind, u: number, radius: number): THREE.BufferGeometry {
  const half = ([-1, 1] as const).map(side =>
    Array.from({ length: 9 }, (_, i) => upperPoint(kind, u, (i / 8) * (Math.PI / 2), side)));
  return taperedTube([...half[0]!, ...half[1]!.reverse().slice(1)], [radius, radius], 36, 6);
}

/** Crossed laces over the instep, ending in a tied bow. */
export function laceGeometries(): THREE.BufferGeometry[] {
  const eye = (u: number, side: -1 | 1) => upperPoint("leather", u, Math.PI * 0.36, side);
  const lift = (p: V3, dy = 0.012): V3 => [p[0], p[1] + dy, p[2]];
  const rows = [0.44, 0.51, 0.58, 0.65];
  const laces = rows.slice(1).flatMap((u, i) =>
    ([-1, 1] as const).map(side => {
      const from = eye(rows[i]!, side);
      const to = eye(u, side === 1 ? -1 : 1);
      const mid = upperPoint("leather", (rows[i]! + u) / 2, Math.PI / 2, 1);
      return taperedTube([lift(from), lift(mid, 0.02), lift(to)], [0.011, 0.011], 14, 6);
    }));
  const knot = lift(upperPoint("leather", 0.43, Math.PI / 2, 1), 0.02);
  const bow = ([-1, 1] as const).flatMap(side => [
    taperedTube([knot, [side * 0.07, knot[1] + 0.035, knot[2] - 0.01], [side * 0.1, knot[1], knot[2] + 0.02], knot], [0.011, 0.011, 0.011], 20, 6),
    taperedTube([knot, [side * 0.06, knot[1] - 0.005, knot[2] + 0.06], [side * 0.13, knot[1] - 0.07, knot[2] + 0.09]], [0.011, 0.008], 14, 6),
  ]);
  return [...laces, ...bow];
}

/** Metal-rimmed holes the laces pass through. */
export const eyeletPoints = (): V3[] =>
  [0.44, 0.51, 0.58, 0.65].flatMap(u => ([-1, 1] as const).map(side => upperPoint("leather", u, Math.PI * 0.36, side)));

/**
 * How a `shoe` part of [width, height, depth] is drawn. The longer of width and depth is always the shoe's length,
 * so an authored box can't squash it. A part with no `rotY` that is wider than deep is shown side-on, toe to the right.
 */
export function shoeLayout(size: [number, number, number], rotY = 0): { size: [number, number, number]; yaw: number } {
  const [w, h, d] = size;
  const length = Math.max(w, d) * 0.88;
  const width = Math.max(length * 0.9, Math.min(length * 1.15, Math.min(w, d) * 1.6));
  return {
    size: [width, Math.max(length * 0.9, Math.min(length * 1.45, h * 2.2)), length],
    yaw: !rotY && w > d ? Math.PI / 2 - 0.45 : 0,
  };
}
