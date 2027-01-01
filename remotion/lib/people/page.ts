/** A hand that turns a page: where its edge is, and how finger and thumb hold it. */
import { flipAngle } from "../setPieceAnim.ts";
import { SHEET_ANGLE, sheetOf } from "./grasp.ts";
import type { Rig } from "./rig.ts";
import { on, type Arm, type P3 } from "./stance.ts";

/** A page that lies on its back at first and turns half round its spine, in the scene. */
export type Page = { hinge: readonly [number, number, number]; width: number; depth: number; rotY: number; atPct: number; durationPct: number };
const { max, min, sin, cos, PI, hypot } = Math, smooth = (a: number, b: number, v: number) => { const t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const unit = (a: P3): P3 => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** 0..1: how much the page has this hand. It comes a little earlier, and lets go as the page lies down. */
export const pageWeight = (p: Page, pct: number): number => smooth(p.atPct - 0.1, p.atPct - 0.01, pct) * (1 - smooth(p.atPct + p.durationPct * 0.8, p.atPct + p.durationPct * 0.8 + 0.1, pct));

/** The place on the free edge that the finger holds, and the way the page lies, in the scene. `from` is where the person is. */
export function edgeAt(p: Page, pct: number, from: readonly [number, number]): { at: P3; out: P3; up: P3; away: P3; turned: number } {
  const turned = flipAngle(max(0, min(1, (pct - p.atPct) / max(0.001, p.durationPct))), 0.5), c = cos(p.rotY), s = sin(p.rotY), world = (x: number, y: number, z: number): P3 => [x * c + z * s, y, -x * s + z * c];
  const axis = world(0, 0, 1), near = axis[0] * (from[0] - p.hinge[0]) + axis[2] * (from[1] - p.hinge[2]) > 0 ? 1 : -1;
  const out = world(cos(turned), sin(turned), 0), up = world(-sin(turned), cos(turned), 0), reach = p.width * 0.94, along = near * p.depth * 0.16;
  return { at: [p.hinge[0] + out[0] * reach + axis[0] * along, p.hinge[1] + out[1] * reach, p.hinge[2] + out[2] * reach + axis[2] * along], out, up, away: [-axis[0] * near, 0, -axis[2] * near], turned };
}

/** 0..1: how far the hand has let go of the edge and lies on the page to put it down, once the page is over the top. */
export const layingDown = (turned: number): number => smooth(0.5 * PI, 0.68 * PI, turned);

/** The arm for it, twice: with the edge between finger and thumb, fingers under the page, and with flat fingers that lay the page down. */
export function pageArms(r: Rig, p: Page, pct: number, me: { x: number; y: number; z: number; size: number }, yaw: number, i: 0 | 1): { pinch: Arm; lay: Arm; laid: number } {
  const e = edgeAt(p, pct, [me.x, me.z]), n = sin(yaw), c = cos(yaw), side = i ? -1 : 1, mine = (v: P3): P3 => [v[0] * n + v[2] * c, v[1], (v[2] * n - v[0] * c) * side], on1 = (v: P3): P3 => mine([(v[0] - me.x) / me.size, (v[1] - me.y) / me.size, (v[2] - me.z) / me.size]);
  // In from the free edge at first, then along it, as the wrist can only turn so far.
  const over = smooth(0.15, 0.95, e.turned / PI), inward = -0.9 + 0.6 * over, along = 0.45 + 0.5 * over, into = mine(unit([e.out[0] * inward + e.away[0] * along, e.out[1] * inward, e.out[2] * inward + e.away[2] * along])), up = mine(e.up);
  // The tips point into the page and the hand itself is bent back from them.
  const a = cos(SHEET_ANGLE), b = sin(SHEET_ANGLE), turn = (k: number, l: number): P3 => [into[0] * k + up[0] * l, into[1] * k + up[1] * l, into[2] * k + up[2] * l], back = -0.14 * p.width;
  return {
    pinch: on("root", turn(a, -b), turn(b, a), { off: on1(e.at), tip: 1, elbow: [-0.35, -0.55, 0.85], bends: sheetOf(r, i) }),
    lay: on("root", mine(unit([e.away[0] + e.out[0] * 0.2, e.out[1] * 0.2, e.away[2] + e.out[2] * 0.2])), up, { off: on1([e.at[0] + e.out[0] * back, e.at[1] + e.out[1] * back, e.at[2] + e.out[2] * back]), with: 0.85, elbow: [-0.35, -0.55, 0.85], shape: [0.1, 0.1, 0.1, 0.12, 0.14, 0.2] }),
    laid: layingDown(e.turned),
  };
}
