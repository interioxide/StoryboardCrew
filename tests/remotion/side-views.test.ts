import { expect, test } from "vitest";
import { evaluateActor3d, evaluateActorPose, viewWhileTurning, type Actor3dState } from "../../remotion/lib/actor3d.js";
import { edgesAt, fitToTorso, HEAD_OUTLINES, SIDE_FACE, sideHair, sideMouthX, sideTorso, type Pt } from "../../remotion/lib/profileShapes.js";
import { meetPartners } from "../../remotion/lib/storyActions.js";

const inside = (pts: Pt[], [x, y]: Pt) => {
  const e = edgesAt(pts, y);
  return e !== undefined && x > e[0] && x < e[1];
};
const leading = (pts: Pt[], lo: number, hi: number) => Math.max(...pts.filter(p => p[1] >= lo && p[1] <= hi).map(p => p[0]));

test("the side-view face sits inside the head, with nose and chin on the leading edge", () => {
  const head = HEAD_OUTLINES.side;
  for (const p of [SIDE_FACE.eye, SIDE_FACE.ear]) expect(inside(head, p)).toBe(true);
  for (const w of [0.12, 0.16, 0.2]) {
    const x = sideMouthX(w);
    expect(inside(head, [x - w / 2, 0.21])).toBe(true);
    expect(inside(head, [x + w / 2, 0.21])).toBe(true);
  }
  expect(SIDE_FACE.ear[0]).toBeLessThan(0);
  const nose = leading(head, 0.3, 0.36);
  expect(nose).toBe(Math.max(...head.map(p => p[0])));
  expect(nose).toBeGreaterThan(leading(head, 0.45, 0.49) + 0.08); // sticks out past the bridge
  expect(leading(head, 0.04, 0.09)).toBeGreaterThan(0.34); // chin
});

test("both three-quarter eyes sit inside the head", () => {
  for (const x of [0.1 - 0.17, 0.1 + 0.17]) expect(inside(HEAD_OUTLINES["three-quarter"], [x, 0.46])).toBe(true);
});

test("side hair leaves the eye, nose and mouth clear", () => {
  const styles = ["short", "long", "topknot", "braid", "curly", "bob", "slick", "tonsure", "ponytail", "wavy", "spiky", "bun", "pigtails", "long-layered", "half-up", "pixie", "side-braid", "pompadour", "side-part", "buzz", "afro", "side-swept", "curtains"];
  for (const style of styles) {
    const hair = sideHair(style)!;
    for (const piece of [hair.back, hair.cap, hair.fringe]) {
      if (!piece) continue;
      for (const p of [[0.2, 0.46], [0.15, 0.46], [0.3, 0.21], [0.45, 0.32]] as Pt[]) expect(inPoly(piece, p), `${style} covers ${p}`).toBe(false);
    }
  }
  expect(sideHair("bald")).toBeUndefined();
});
function inPoly(pts: Pt[], [x, y]: Pt): boolean {
  let hit = false;
  pts.forEach(([x1, y1], i) => {
    const [x2, y2] = pts[(i + 1) % pts.length]!;
    if (y1 > y !== y2 > y && x < x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)) hit = !hit;
  });
  return hit;
}

test("clothes wrap onto the turned torso, with the front toward the leading edge", () => {
  for (const variant of ["athletic", "feminine", "stocky"] as const) {
    const fit = { mode: "side" as const, pts: sideTorso(0.88, variant), frontW: 0.88 };
    for (const y of [-0.43, 0, 0.3]) {
      const [l, r] = edgesAt(fit.pts, y)!;
      expect(fitToTorso(fit, -0.42, y)[0]).toBeGreaterThanOrEqual(l - 1e-9);
      expect(fitToTorso(fit, 0.42, y)[0]).toBeLessThanOrEqual(r + 1e-9);
      expect(fitToTorso(fit, 0, y)[0]).toBeGreaterThan((l + r) / 2);
    }
  }
});

test("knees bend backward when walking or running either way", () => {
  for (const mode of ["walk", "sprint"] as const) {
    for (const [facing, dir] of [["right", 1], ["left", -1]] as const) {
      const from = -dir * 2;
      const spec = { role: "citizen", expression: "neutral", action: "standing", prop: "none", position: "center", choreography: [{ atPct: 0, x: from, z: 1 }, { atPct: 1, x: -from, z: 1, mode }] } as never;
      let bent = 0;
      for (let f = 10; f < 80; f++) {
        const st = evaluateActor3d(spec, f, 90, 30);
        expect(st.facing).toBe(facing);
        const pose = evaluateActorPose(st, f / 30, false, undefined, 1);
        for (const knee of [pose.kneeLRot, pose.kneeRRot]) {
          expect(knee * dir).toBeLessThanOrEqual(1e-9);
          bent = Math.max(bent, Math.abs(knee));
        }
      }
      expect(bent).toBeGreaterThan(0.1);
    }
  }
});

test("turning to walk passes through the three-quarter view, whatever order frames are drawn in", () => {
  const spec = { role: "citizen", expression: "neutral", action: "standing", prop: "none", position: "center", choreography: [{ atPct: 0, x: 0, z: 1, facing: "front" }, { atPct: 0.3, x: 0, z: 1, facing: "front" }, { atPct: 0.8, x: 2, z: 1, mode: "walk" }] } as never;
  const view = (f: number) => viewWhileTurning(evaluateActor3d(spec, f, 100, 30)).mode;
  const frames = Array.from({ length: 60 }, (_, i) => i + 20);
  const modes = frames.map(view);
  const side = modes.indexOf("side");
  expect(side).toBeGreaterThan(0);
  expect(modes[side - 1]).toBe("three-quarter");
  expect(modes[0]).toBe("front");
  expect([...frames].reverse().map(view).reverse()).toEqual(modes);
});

test("back views switch at once, and people in a two-person action face each other", () => {
  expect(viewWhileTurning({ facing: "back", moveMode: "stand", action: "standing", turn: 0.5 }).isBack).toBe(true);
  const at = (x: number) => ({ x, y: 0, z: 0, action: "hug" as const, prevAction: "hug" as const, actionElapsedSec: 2, facing: "front" as Actor3dState["facing"], moveMode: "stand" as const, turn: 0 });
  const [a, b] = meetPartners([at(-1), at(1)]);
  expect([viewWhileTurning(a!).dir, viewWhileTurning(b!).dir]).toEqual([1, -1]);
});
