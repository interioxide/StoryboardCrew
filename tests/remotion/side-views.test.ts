import { expect, test } from "vitest";
import { bodyProportions, evaluateActor3d, evaluateActorPose, profileShoulderY, resolveCharacterProfileLayout, resolveHandFacing, viewWhileTurning, type Actor3dState } from "../../remotion/lib/actor3d.js";
import { earPlacement, edgesAt, farSideHairPlacement, fitToTorso, FRONT_HEAD_OUTLINE, hairTransformForProfile, HEAD_OUTLINES, SIDE_FACE, sideHair, sideLipContours, sideMouthX, sideTorso, THREE_QUARTER_HAIR_OUTLINES, type Pt } from "../../remotion/lib/profileShapes.js";
import { meetPartners } from "../../remotion/lib/storyActions.js";

const inside = (pts: Pt[], [x, y]: Pt) => {
  const e = edgesAt(pts, y);
  return e !== undefined && x > e[0] && x < e[1];
};
const leading = (pts: Pt[], lo: number, hi: number) => Math.max(...pts.filter(p => p[1] >= lo && p[1] <= hi).map(p => p[0]));

test("the side-view face sits inside the head, with nose and chin on the leading edge", () => {
  const head = HEAD_OUTLINES.side;
  for (const p of [SIDE_FACE.eye, SIDE_FACE.ear]) expect(inside(head, p)).toBe(true);
  for (const w of [0.08, 0.12, 0.16, 0.2]) {
    const x = sideMouthX(w);
    expect(inside(head, [x - w / 2, 0.21])).toBe(true);
    expect(inside(head, [x + w / 2, 0.21])).toBe(true);
    expect(x + w / 2).toBeCloseTo(SIDE_FACE.mouthFront[0], 5);
  }
  // Side-view mouth front corner must sit flush at the lip-parting edge (within 0.005u), never floating back on the cheek
  const lipEdgeX = edgesAt(head, SIDE_FACE.mouthFront[1])![1];
  expect(lipEdgeX - SIDE_FACE.mouthFront[0]).toBeLessThanOrEqual(0.005);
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

test("side-view shoulder sockets sit centered inside the upper torso deltoid and mirror cleanly left vs right", () => {
  const sy = profileShoulderY(true);
  expect(sy).toBeLessThan(profileShoulderY(false));
  const torsoLocalY = sy - 0.5;
  const pRight = resolveCharacterProfileLayout("right", "walk", "standing");
  const pLeft = resolveCharacterProfileLayout("left", "walk", "standing");
  expect(pRight.leftShoulderXScale).toBeCloseTo(-pLeft.rightShoulderXScale, 5);
  expect(pRight.rightShoulderXScale).toBeCloseTo(-pLeft.leftShoulderXScale, 5);

  for (const variant of ["athletic", "feminine", "stocky"] as const) {
    const body = bodyProportions(variant === "stocky" ? "stocky" : variant === "feminine" ? "slim" : "average", "test");
    const pts = sideTorso(body.torsoW, variant);
    const [backEdge, chestEdge] = edgesAt(pts, torsoLocalY)!;
    const shoulderEdge = variant === "feminine" ? 0.49 : variant === "stocky" ? 0.56 : 0.54;
    const sx = body.torsoW * shoulderEdge * pRight.torsoScaleX;
    const nearX = sx * pRight.leftShoulderXScale;
    const farX = sx * pRight.rightShoulderXScale;
    // Both shoulder sockets must sit comfortably inside the upper torso (never off the rear spine or front chest)
    expect(nearX, `${variant} nearX`).toBeGreaterThan(backEdge + 0.12);
    expect(nearX, `${variant} nearX`).toBeLessThan(chestEdge - 0.12);
    expect(farX, `${variant} farX`).toBeGreaterThan(backEdge + 0.12);
    expect(farX, `${variant} farX`).toBeLessThan(chestEdge - 0.12);
  }
});

test("side-view walking/sprinting always keeps the far arm behind the torso even during two-handed reactions", () => {
  for (const mode of ["walk", "sprint"] as const) {
    for (const action of ["beg_plead", "gasp", "pray", "cradle_baby"] as const) {
      const right = resolveCharacterProfileLayout("right", mode, action);
      expect(right.isSide).toBe(true);
      expect(right.leftArmZ, `right ${mode} ${action}`).toBeGreaterThan(0);
      expect(right.rightArmZ, `right ${mode} ${action}`).toBeLessThan(0);

      const left = resolveCharacterProfileLayout("left", mode, action);
      expect(left.isSide).toBe(true);
      expect(left.rightArmZ, `left ${mode} ${action}`).toBeGreaterThan(0);
      expect(left.leftArmZ, `left ${mode} ${action}`).toBeLessThan(0);
    }
  }
});

test("side and three-quarter profiles resolve hands to side view while front and back views keep front/back hands", () => {
  const sideProfile = resolveCharacterProfileLayout("right", "walk");
  const threeQuarterProfile = resolveCharacterProfileLayout("right", "stand");
  const frontProfile = resolveCharacterProfileLayout("front", "stand");
  const backProfile = resolveCharacterProfileLayout("back", "stand");

  expect(sideProfile.isSide).toBe(true);
  expect(threeQuarterProfile.mode).toBe("three-quarter");
  expect(resolveHandFacing(sideProfile, "front", false)).toBe("side");
  expect(resolveHandFacing(sideProfile, "back", false)).toBe("side");
  expect(resolveHandFacing(sideProfile, "front", true)).toBe("front");
  expect(resolveHandFacing(threeQuarterProfile, "front", false)).toBe("three-quarter");
  expect(resolveHandFacing(threeQuarterProfile, "front", true)).toBe("front");
  expect(resolveHandFacing(frontProfile, "front", false)).toBe("front");
  expect(resolveHandFacing(frontProfile, "back", false)).toBe("back");
  expect(resolveHandFacing(backProfile, "front", false)).toBe("back");
});

test("earPlacement keeps ears visible past the head silhouette in front, three-quarter, and side views", () => {
  const tqEdge = edgesAt(HEAD_OUTLINES["three-quarter"], 0.41)![0];
  const tqEar = earPlacement("three-quarter", false);
  // Outer helix extends ~0.072 left of anchor; must clear the head edge + 0.025 ink border cleanly.
  expect(tqEar.x - 0.072).toBeLessThan(tqEdge - 0.045);
  expect(tqEar.z).toBeGreaterThan(0);
  expect(earPlacement("three-quarter", true).z).toBeLessThan(0);

  const frontEdge = edgesAt(FRONT_HEAD_OUTLINE, 0.41)![0];
  const frontEar = earPlacement("front", false);
  expect(frontEar.x - 0.072).toBeLessThan(frontEdge - 0.045);

  const sideEar = earPlacement("side", false);
  expect(inside(HEAD_OUTLINES.side, [sideEar.x, sideEar.y])).toBe(true);
  expect(sideEar.z).toBeGreaterThan(0);
});

test("three-quarter hair fits the turned cranium without dangling over the far eye", () => {
  const farHeadEdge = edgesAt(HEAD_OUTLINES["three-quarter"], 0.68)![1];
  for (const pts of [THREE_QUARTER_HAIR_OUTLINES.short, THREE_QUARTER_HAIR_OUTLINES.slick]) {
    // Near side (-X) retains the tapered sideburn down to the ear
    const nearMinY = Math.min(...pts.filter(p => p[0] < -0.28).map(p => p[1]));
    expect(nearMinY).toBeLessThanOrEqual(-0.25);
    // Far side (+X) stays above the far eyebrow and never overhangs the far forehead edge
    const farMinY = Math.min(...pts.filter(p => p[0] > 0.28).map(p => p[1]));
    expect(farMinY).toBeGreaterThanOrEqual(-0.1);
    const farMaxX = Math.max(...pts.map(p => p[0]));
    expect(farMaxX).toBeLessThanOrEqual(farHeadEdge + 0.045);
  }
  const fit = hairTransformForProfile("three-quarter");
  expect(fit.offsetX).toBeLessThan(0);
  expect(fit.scaleX).toBeLessThan(1);

  // Permanent 3/4 sidehair rule: no hairstyle may place a foreground (+X) sideburn/lock over the far eye in 3/4 view.
  const allStyles = [
    "short", "slick", "topknot", "bun", "ponytail", "pixie", "curly", "tonsure", "spiky",
    "pompadour", "side-part", "afro", "curtains", "long", "long-layered", "half-up", "wavy", "bob", "side-swept",
  ];
  for (const style of allStyles) {
    expect(farSideHairPlacement(style, false), `${style} front`).toBe("front");
    expect(farSideHairPlacement(style, true), `${style} 3/4`).not.toBe("front");
  }
  expect(farSideHairPlacement("topknot", true)).toBe("hide");
  expect(farSideHairPlacement("long", true)).toBe("behind");
});

test("sideLipContours builds asymmetric side-profile lips protruding toward the leading edge (+X)", () => {
  const neutral = sideLipContours(0.18, 0);
  const smile = sideLipContours(0.18, -0.048);
  const frown = sideLipContours(0.18, 0.042);

  // Leading upper/lower lip peak protrudes past +w/2 (+X) while inner corner stays at -w/2
  const maxUpperX = Math.max(...neutral.upper.map(p => p[0]));
  const minUpperX = Math.min(...neutral.upper.map(p => p[0]));
  expect(maxUpperX).toBeGreaterThan(0.09);
  expect(minUpperX).toBeCloseTo(-0.09);
  expect(neutral.highlight[0]).toBeGreaterThan(0);

  // Smile lifts the inner mouth corner; frown drops it
  expect(smile.upper[0]![1]).toBeGreaterThan(neutral.upper[0]![1]);
  expect(frown.upper[0]![1]).toBeLessThan(neutral.upper[0]![1]);
});

test("mounted riders always lock into side-profile straddling stirrup legs regardless of upper-body action or speed", () => {
  for (const facing of ["right", "left"] as const) {
    for (const action of ["cavalry_charge", "sword_swing", "standing", "pointing"] as const) {
      const spec = {
        role: "soldier",
        expression: "determined",
        action,
        prop: "none",
        position: "center",
        facing,
        mount: { species: "horse", color: "#E8E2D5" },
      } as never;
      const st = evaluateActor3d(spec, 18, 90, 30);
      expect(st.mounted).toBe(true);
      const pv = viewWhileTurning(st);
      expect(pv.mode).toBe("side");
      expect(pv.hideFarLeg).toBe(true);
      // Near leg must sit well outside the horse's barrel (+Z), far leg behind (-Z)
      const nearZ = facing === "right" ? pv.leftLegZ : pv.rightLegZ;
      expect(nearZ).toBeGreaterThanOrEqual(0.35);

      const pose = evaluateActorPose(st, 0.6, false, "rider-test");
      const dir = facing === "right" ? 1 : -1;
      expect(pose.legLRot * dir).toBeGreaterThan(0.65);
      expect(pose.kneeLRot * dir).toBeLessThan(-0.9);
    }
  }
});
