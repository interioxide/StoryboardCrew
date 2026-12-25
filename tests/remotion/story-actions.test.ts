import { expect, test } from "vitest";
import { evaluateActor3d, evaluateActorPose, FACE_SKIN_FX_Z, FRONT_OF_FACE_ARM_ACTIONS, HEAD_GROUP_Z, resolveCharacterProfileLayout } from "../../remotion/lib/actor3d.js";
import { meetPartners, PARTNER_REACTION, reactToPartners, STORY_ACTIONS, storyHands, storyPose } from "../../remotion/lib/storyActions.js";
import { type ActorAction, ActorActionSchema, CharacterSpecSchema } from "../../src/script/scriptJson.js";

const ACTIONS = Object.keys(STORY_ACTIONS) as ActorAction[];
const FPS = 30;

type Arms = { armLRot: number; elbowLRot: number; armRRot: number; elbowRRot: number };
const hand = (x: number, a: number, e: number): [number, number] => [x + 0.34 * Math.sin(a) + 0.38 * Math.sin(a + e), 0.82 - 0.34 * Math.cos(a) - 0.38 * Math.cos(a + e)];
const hands = (p: Arms) => [hand(-0.38, p.armLRot, p.elbowLRot), hand(0.38, p.armRRot, p.elbowRRot)];
const moved = (a: Arms, b: Arms) => Math.max(...hands(a).map((h, i) => Math.hypot(h[0] - hands(b)[i]![0], h[1] - hands(b)[i]![1])));

test("every story action is a valid action", () => {
  expect(ACTIONS).toHaveLength(42);
  for (const a of ACTIONS) expect(ActorActionSchema.safeParse(a).success, a).toBe(true);
});

test.each(ACTIONS)("%s moves smoothly from standing, through its loop, into another action and back", action => {
  const start = STORY_ACTIONS[action]!.seated ? "sit_type" : "standing";
  const spec = CharacterSpecSchema.parse({ role: "citizen", action: start, expression: "neutral", reactions: [{ atPct: 0.1, action }, { atPct: 0.8, action: start }] });
  const total = 10 * FPS;
  for (const dir of [1, -1] as const) {
    let prev: ReturnType<typeof evaluateActorPose> | undefined;
    for (let f = 0; f < total; f++) {
      const pose = evaluateActorPose(evaluateActor3d(spec, f, total, FPS), f / FPS, false, undefined, dir, undefined, { actorId: "a" });
      for (const v of Object.values(pose)) if (typeof v === "number") expect(Number.isFinite(v)).toBe(true);
      if (prev) {
        const at = `${action} frame ${f} dir ${dir}`;
        // Per frame: a hand under 0.3 units, legs, torso and head well under a visible snap.
        expect(moved(prev, pose), `${at} hands`).toBeLessThan(0.3);
        for (const k of ["legLRot", "legRRot", "kneeLRot", "kneeRRot"] as const) expect(Math.abs(pose[k] - prev[k]), `${at} ${k}`).toBeLessThan(0.36);
        expect(Math.abs(pose.torsoTiltZ - prev.torsoTiltZ), `${at} torso`).toBeLessThan(0.17);
        expect(Math.abs(pose.headTiltZ - prev.headTiltZ), `${at} head`).toBeLessThan(0.16);
        expect(Math.abs(pose.rootRotZ - prev.rootRotZ), `${at} fall`).toBeLessThan(0.16);
        expect(Math.abs(pose.bodyOffsetY - prev.bodyOffsetY), `${at} body`).toBeLessThan(0.05);
      }
      prev = pose;
    }
  }
});

test("a looping story action ends where it starts", () => {
  for (const a of ACTIONS) {
    const loop = STORY_ACTIONS[a]!.loop;
    if (loop === undefined) continue;
    const end = storyPose(a, loop - 1e-4, 1)!;
    const start = storyPose(a, loop + 1e-4, 1)!;
    for (const k of ["armL", "armR", "elbowL", "elbowR", "torsoTiltZ", "bodyOffsetY", "rootRotZ"] as const) expect(Math.abs(end[k] - start[k]), `${a} ${k}`).toBeLessThan(0.02);
  }
});

test("a story action mirrors for a character acting toward the left", () => {
  const right = storyPose("trip_fall", 1.4, 1)!;
  const left = storyPose("trip_fall", 1.4, -1)!;
  expect(right.rootRotZ).toBeLessThan(-1.2);
  expect(left.rootRotZ).toBeCloseTo(-right.rootRotZ);
  expect(left.armL).toBeCloseTo(-right.armR);
  // The sign of the cross always uses the figure's own right hand.
  expect(storyPose("sign_of_cross", 1, -1)).toEqual(storyPose("sign_of_cross", 1, 1));
});

test("huggers meet in the middle without jumping, and a lone hugger stays put", () => {
  const st = (x: number, sec: number) => ({ x, y: 0, z: 1, action: "hug" as ActorAction, prevAction: "standing" as ActorAction, actionElapsedSec: sec, facing: "front" });
  const at = (sec: number) => meetPartners([st(-1, sec), st(1, sec)]);
  expect(at(0)[0]!.x).toBeCloseTo(-1);
  let prev = -1;
  for (let f = 1; f <= 30; f++) {
    const x = at(f / FPS)[0]!.x;
    expect(Math.abs(x - prev)).toBeLessThan(0.08);
    prev = x;
  }
  const [a, b] = at(2);
  expect(b!.x - a!.x).toBeCloseTo(0.72);
  expect([a!.facing, b!.facing]).toEqual(["right", "left"]);
  expect(meetPartners([st(0, 2)])[0]!.x).toBe(0);
});

test("crawling is drawn from the side", () => {
  expect(resolveCharacterProfileLayout("right", "stand", "crawl").mode).toBe("side");
});

const cast = (a: object, b: object) => [{ x: -1, ...a }, { x: 0.7, ...b }].map(c => CharacterSpecSchema.parse({ role: "citizen", z: 1, ...c }));
const at = (c: ReturnType<typeof cast>, f: number) => reactToPartners(c.map(s => evaluateActor3d(s, f, 300, FPS)), c);

test("each two-person action sets off its reaction in a free character, toward the actor", () => {
  for (const [action, { reaction }] of Object.entries(PARTNER_REACTION)) {
    expect(at(cast({ action }, {}), 60)[1], action).toMatchObject({ action: reaction, partnerDir: -1 });
    expect(at(cast({}, { action }), 60)[0], action).toMatchObject({ action: reaction, partnerDir: 1 });
  }
});

test("scripted, busy, distant and opted-out characters don't react", () => {
  const same = (a: object, b: object) => expect(at(cast(a, b), 60)[1]!.action).toBe(evaluateActor3d(cast(a, b)[1]!, 60, 300, FPS).action);
  same({ action: "punch" }, { action: "dodge" });
  same({ action: "punch" }, { react: false });
  same({ action: "punch" }, { action: "sit_idle" });
  same({ action: "punch" }, { action: "lying" });
  same({ action: "punch" }, { expression: "dead" });
  same({ action: "punch" }, { x: 5 });
  same({ action: "punch" }, { choreography: [{ atPct: 0, x: 0.7, z: 1 }, { atPct: 1, x: 2.5, z: 1 }] });
  // Only the nearest one reacts, and a reaction doesn't set off another.
  const three = [...cast({ action: "hug" }, {}), CharacterSpecSchema.parse({ role: "citizen", x: 2, z: 1 })];
  expect(reactToPartners(three.map(s => evaluateActor3d(s, 60, 300, FPS)), three).map(s => s.action)).toEqual(["hug", "hug", "standing"]);
});

test.each(["punch", "shove"])("the recoil follows a %s landing within 0.1 s", action => {
  const lean = (sec: number) => {
    const st = at(cast({ action }, {}), Math.round(sec * FPS))[1]!;
    return Math.abs(evaluateActorPose(st, sec, false, undefined, -1).torsoTiltZ);
  };
  expect(lean(0.6)).toBeLessThan(0.1);
  expect(lean(0.9)).toBeGreaterThan(0.2);
});

test.each(Object.keys(PARTNER_REACTION))("reacting to %s starts, stops and gives way smoothly", action => {
  const actor = { action: "standing", reactions: [{ atPct: 0.1, action }, { atPct: 0.6, action: "standing" }, { atPct: 0.75, action }] };
  const c = cast(actor, { reactions: [{ atPct: 0.9, action: "wave" }] });
  let prev: ReturnType<typeof evaluateActorPose> | undefined;
  const seen = new Set<string>();
  for (let f = 0; f < 300; f++) {
    const st = at(c, f)[1]!;
    seen.add(st.action);
    const pose = evaluateActorPose(st, f / FPS, false, undefined, -1, undefined, { actorId: "a" });
    if (prev) expect(moved(prev, pose), `frame ${f}`).toBeLessThan(0.3);
    prev = pose;
  }
  expect(seen).toEqual(new Set(["standing", PARTNER_REACTION[action as ActorAction]!.reaction, "wave"]));
});

test("walk and sprint cycles produce opposite shoe pitch rotation and vertical stride bob", () => {
  const walkState = {
    ...at(cast({ action: "standing" }, {}), 15)[0]!,
    moveMode: "walk" as const,
    stridePhase: Math.PI / 2,
    facing: "right" as const,
  };
  const pWalk = evaluateActorPose(walkState, 0.5, false, undefined, 1, undefined, { actorId: "w" });
  expect(pWalk.shoeLRotZ).toBeGreaterThan(0.1);
  expect(pWalk.shoeRRotZ).toBeLessThan(-0.1);

  const midStance = evaluateActorPose({ ...walkState, stridePhase: 0 }, 0.5, false, undefined, 1, undefined, { actorId: "w" });
  expect(midStance.bodyOffsetY).toBeGreaterThan(pWalk.bodyOffsetY);
});

test("high-energy snappy actions (shrug, point_viewer) use anticipation and overshoot blending", () => {
  const spec = { role: "citizen" as const, expression: "neutral" as const, action: "standing" as const, prop: "none" as const, position: "center" as const, reactions: [{ atPct: 0.3, action: "shrug" as const }] };
  const early = evaluateActor3d(spec, 181, 600, 60);
  const mid = evaluateActor3d(spec, 185, 600, 60);
  expect(early.actionBlend).toBeLessThan(0);
  expect(mid.actionBlend).toBeGreaterThan(1);
});

test("cradle_baby_guard holds the baby at the chest with the right arm and raises a guarding left fist", () => {
  const p = storyPose("cradle_baby_guard", 0.5, 1)!;
  const [left, right] = hands({ armLRot: p.armL, elbowLRot: p.elbowL, armRRot: p.armR, elbowRRot: p.elbowR });
  // Right (cradling) hand stays in front of the chest, below the chin.
  expect(right![1]).toBeGreaterThan(0.3);
  expect(right![1]).toBeLessThan(0.75);
  // Left (weapon) hand is held out to the side, above the hip: a guard between the baby and the enemy.
  expect(left![0]).toBeLessThan(-0.7);
  expect(left![1]).toBeGreaterThan(0.3);
  expect(storyHands("cradle_baby_guard", 1)?.left).toBe("fist");
});

test("appearance.weaponHand accepts left and right only", () => {
  const base = { id: "hero", role: "soldier", action: "cradle_baby_guard", appearance: { weaponOrProp: { style: "spear" } } };
  expect(CharacterSpecSchema.safeParse({ ...base, appearance: { ...base.appearance, weaponHand: "left" } }).success).toBe(true);
  expect(CharacterSpecSchema.safeParse({ ...base, appearance: { ...base.appearance, weaponHand: "both" } }).success).toBe(false);
});

test("cradle_baby_guard with a right-hand weapon holds the baby in the left arm and guards forward with the right", () => {
  for (const dir of [1, -1] as const) {
    const p = storyPose("cradle_baby_guard", 0.5, dir, true)!;
    const [left, right] = hands({ armLRot: p.armL, elbowLRot: p.elbowL, armRRot: p.armR, elbowRRot: p.elbowR });
    // Left (cradling) hand stays at the chest, below the chin.
    expect(Math.abs(left![0])).toBeLessThan(0.3);
    expect(left![1]).toBeGreaterThan(0.3);
    expect(left![1]).toBeLessThan(0.75);
    // Right (weapon) hand reaches out toward the threat at about chest height.
    expect((right![0] - 0.38) * dir).toBeGreaterThan(0.5);
    expect(right![1]).toBeGreaterThan(0.55);
    expect(storyHands("cradle_baby_guard", dir, true)?.right).toBe("fist");
  }
});

test("dragged_away stays grounded without excessive root roll, connects within arm reach, and pulling reaches toward the partner", () => {
  for (let sec = 0; sec <= 2.5; sec += 0.25) {
    for (const dir of [1, -1] as const) {
      const p = storyPose("dragged_away", sec, dir)!;
      expect(Math.abs(p.rootRotZ), `sec=${sec} dir=${dir}`).toBeLessThanOrEqual(0.14);
      expect(p.bodyOffsetY).toBeGreaterThanOrEqual(-0.14);
      expect(p.bodyOffsetY).toBeLessThanOrEqual(-0.06);
    }
  }

  const [dragged, puller] = meetPartners([
    { x: -0.45, y: 0, z: 0.65, action: "dragged_away", prevAction: "dragged_away", actionElapsedSec: 1, facing: "front-right" },
    { x: 0.55, y: 0, z: 0.65, action: "pulling", prevAction: "pulling", actionElapsedSec: 1, facing: "right" },
  ]);
  expect(Math.hypot(puller!.x - dragged!.x, puller!.z - dragged!.z)).toBeLessThanOrEqual(0.92);
  expect(dragged!.z).toBeLessThan(puller!.z);
  expect((puller! as { partnerDir?: -1 | 1 }).partnerDir).toBe(-1);

  const pullRight = evaluateActorPose(evaluateActor3d(CharacterSpecSchema.parse({ role: "soldier", action: "pulling", facing: "right" }), 15, 60, FPS), 0.5, false, undefined, 1);
  expect(pullRight.armLRot).toBeGreaterThan(0);
  expect(pullRight.armRRot).toBeGreaterThan(0);
  expect(pullRight.torsoTiltZ).toBeGreaterThan(0.12);

  const pullLeft = evaluateActorPose(evaluateActor3d(CharacterSpecSchema.parse({ role: "soldier", action: "pulling", facing: "left" }), 15, 60, FPS), 0.5, false, undefined, -1);
  expect(pullLeft.armLRot).toBeLessThan(0);
  expect(pullLeft.armRRot).toBeLessThan(0);
  expect(pullLeft.torsoTiltZ).toBeLessThan(-0.12);

  // Forward-walking puller (facing right, partnerDir: -1 on left) leans forward and reaches arms backward toward victim
  const walkDragPuller = evaluateActorPose(
    { ...evaluateActor3d(CharacterSpecSchema.parse({ role: "soldier", action: "pulling", facing: "right" }), 15, 60, FPS), moveMode: "walk", partnerDir: -1 },
    0.5,
    false,
    undefined,
    1,
    { gapL: 0.15, gapR: 0.15 },
  );
  expect(walkDragPuller.torsoTiltZ).toBeLessThan(0);
  expect(walkDragPuller.armLRot).toBeLessThan(-0.8);
  expect(walkDragPuller.armRRot).toBeLessThan(-0.8);

  // Verify world-space grip height alignment between puller and dragged character
  const dragPose = evaluateActorPose(evaluateActor3d(CharacterSpecSchema.parse({ role: "citizen", action: "dragged_away", facing: "right" }), 15, 60, FPS), 0.5, false, undefined, 1);
  const [, dragRightHand] = hands(dragPose);
  const [, pullRightHand] = hands(walkDragPuller);
  const dragWorldY = dragRightHand![1] + dragPose.bodyOffsetY;
  const pullWorldY = pullRightHand![1] + walkDragPuller.bodyOffsetY;
  expect(Math.abs(pullWorldY - dragWorldY)).toBeLessThanOrEqual(0.25);
});

test("front-of-face actions render both arms strictly in front of skin-level tears and facial features", () => {
  expect(FACE_SKIN_FX_Z).toBeGreaterThan(0.02);
  const tearWorldZ = HEAD_GROUP_Z + FACE_SKIN_FX_Z;
  for (const action of FRONT_OF_FACE_ARM_ACTIONS) {
    for (const facing of ["front", "front-left", "front-right"] as const) {
      const layout = resolveCharacterProfileLayout(facing, "stand", action);
      expect(layout.leftArmZ, `${action} ${facing} leftArmZ`).toBeGreaterThan(tearWorldZ);
      expect(layout.rightArmZ, `${action} ${facing} rightArmZ`).toBeGreaterThan(tearWorldZ);
    }
  }
});
