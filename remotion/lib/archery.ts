import type { ActorAction, Scene3dSpec } from "../../src/script/scriptJson.js";
import { facingToYaw, type Actor3dState } from "./actor3d.ts";

/**
 * Archers shoot like archers: side-on to the target, bow arm out and string at the cheek (`draw_bow`)
 * while they aim, the release (`loose_arrow`) on the frame their arrows leave, then a fresh nock and draw.
 * Pure: a function of the scene clock, so any frame can be drawn on its own.
 */

/** Standing actions that mean "this character is shooting a bow". */
export const ARCHERY_ACTIONS: ReadonlySet<ActorAction> = new Set<ActorAction>(["draw_bow", "loose_arrow"]);

/** Seconds the release and follow-through last before the archer nocks again. */
export const LOOSE_SEC = 0.42;
/** Seconds the string hand takes to fly back at the release. */
const RELEASE_BLEND_SEC = 0.08;
/** Seconds to blend from the follow-through back into a new draw. */
const REDRAW_BLEND_SEC = 0.3;
/** How often an archer with no scripted volley shoots (`loose_arrow` only; `draw_bow` holds its aim). */
export const SOLO_SHOT_PERIOD_SEC = 2.6;
/** An arrow volley launched within this distance (x/z) of an archer is theirs. */
export const VOLLEY_REACH = 6;

const SHOT_KINDS = new Set(["arrow", "bolt"]);

type Shot = { launchPct: number; spreadPct: number; toX: number };

/** Arrow and bolt volleys an archer at (x, z) is shooting, earliest first. */
export function archerVolleys(scene3d: Pick<Scene3dSpec, "projectiles">, x: number, z: number): Shot[] {
  const shots: Shot[] = [];
  for (const p of scene3d.projectiles ?? []) {
    if (!SHOT_KINDS.has(p.kind)) continue;
    if (Math.hypot(p.from[0] - x, p.from[2] - z) > VOLLEY_REACH) continue;
    const count = Math.max(1, p.count ?? 1);
    const durationPct = Math.max(0.05, p.durationPct ?? 0.35);
    // Same stagger window as evaluateProjectile, so each archer's release lines up with an arrow leaving.
    const spreadPct = count > 1 ? Math.min(0.18, durationPct * 0.6) : 0;
    shots.push({ launchPct: p.atPct ?? 0.15, spreadPct, toX: p.to[0] });
  }
  return shots.sort((a, b) => a.launchPct - b.launchPct);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

/**
 * Re-times every standing archer (`draw_bow` / `loose_arrow`) in the cast to the scene's arrow volleys,
 * and turns them side-on toward where the arrows land. Archers in one volley release a beat apart, in
 * cast order, across the volley's own stagger. Everyone else is returned untouched.
 */
export function syncArchers<T extends Actor3dState>(
  states: ReadonlyArray<T>,
  scene3d: Pick<Scene3dSpec, "projectiles">,
  scenePct: number,
  durationFrames: number,
  fps: number,
): T[] {
  const sceneSec = (Math.max(1, durationFrames - 1)) / Math.max(1, fps);
  const archers = states.map((s, i) => (ARCHERY_ACTIONS.has(s.action) && !s.mounted ? i : -1)).filter(i => i >= 0);
  if (archers.length === 0) return [...states];
  const out = [...states];
  archers.forEach((idx, rank) => {
    const st = states[idx]!;
    const volleys = archerVolleys(scene3d, st.x, st.z);
    const t = scenePct * sceneSec;
    const lane = archers.length > 1 ? rank / (archers.length - 1) : 0;
    let releases: number[];
    if (volleys.length) {
      releases = volleys.map(v => (v.launchPct + v.spreadPct * lane * 0.6) * sceneSec);
    } else if (st.action === "loose_arrow") {
      // No volley scripted: shoot on a steady rhythm, archers offset so a line doesn't fire as one.
      const offset = 0.9 + lane * 0.5;
      releases = [];
      for (let r = offset; r < sceneSec + SOLO_SHOT_PERIOD_SEC; r += SOLO_SHOT_PERIOD_SEC) releases.push(r);
    } else {
      releases = [];
    }

    // Side-on toward the target (the volley's landing point), else toward the way they already face.
    const target = volleys[0];
    const faceRight = target ? target.toX >= st.x : !String(st.facing).includes("left");
    const facing = faceRight ? "right" : "left";

    let last: number | undefined;
    for (const r of releases) if (r <= t) last = r;
    let next: T;
    if (last !== undefined && t - last < LOOSE_SEC) {
      // The release: string hand snaps back past the shoulder, bow arm follows through.
      const since = t - last;
      next = {
        ...st,
        action: "loose_arrow",
        actionElapsedSec: since,
        prevAction: "draw_bow",
        prevActionElapsedSec: 1,
        actionBlend: smooth(since / RELEASE_BLEND_SEC),
        bodyBlend: smooth(since / RELEASE_BLEND_SEC),
      };
    } else if (last !== undefined) {
      // Nock and draw again, aiming for the next shot.
      const since = t - last - LOOSE_SEC;
      next = {
        ...st,
        action: "draw_bow",
        actionElapsedSec: since,
        prevAction: "loose_arrow",
        prevActionElapsedSec: LOOSE_SEC + since,
        actionBlend: smooth(since / REDRAW_BLEND_SEC),
        bodyBlend: smooth(since / REDRAW_BLEND_SEC),
      };
    } else {
      // Before the first shot: at full draw, aiming.
      next = { ...st, action: "draw_bow", actionElapsedSec: Math.max(st.actionElapsedSec, 1), prevAction: "draw_bow", actionBlend: 1, bodyBlend: 1 };
    }
    out[idx] = { ...next, facing, facingYaw: facingToYaw(facing) } as T;
  });
  return out;
}
