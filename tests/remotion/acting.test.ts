import { test, expect } from "vitest";
import { IllustrationActorActionSchema, type IllustrationActorAction } from "../../src/script/scriptJson.js";
import { actorAnimationCss, applyPoseToSvg, evaluateActorPose, evaluateStoryActorPose, extractActorPivots } from "../../remotion/lib/acting.js";

const ALL_ACTIONS = IllustrationActorActionSchema.options;

test("every action preset generates valid scene-scoped CSS with anatomical origins", () => {
  for (const action of ALL_ACTIONS) {
    const css = actorAnimationCss("s4", [{ id: "char-1", action, facing: "right" }], 24, 30, 3, false);
    expect(css).toContain("#s4-char-1-body");
    expect(css).toContain("#s4-char-1-torso");
    expect(css).toContain("#s4-char-1-head");
    expect(css).toContain("#s4-char-1-eyes");
    expect(css).toContain("#s4-char-1-arm-l");
    expect(css).toContain("#s4-char-1-arm-r");
    expect(css).toContain("transform-box: fill-box;");
    expect(css).toContain("transform-origin: 82% 18%;");
    expect(css).toContain("transform-origin: 18% 18%;");
  }
});

test("haul_pull mirrors horizontal pull direction based on facing", () => {
  const right = evaluateActorPose({ id: "char-1", action: "haul_pull", facing: "right" }, 18, 30, 3);
  const left = evaluateActorPose({ id: "char-1", action: "haul_pull", facing: "left" }, 18, 30, 3);
  expect(right.bodyX).toBeLessThan(0);
  expect(left.bodyX).toBeGreaterThan(0);
  expect(Math.sign(right.bodyRot)).toBe(-Math.sign(left.bodyRot));
});

test("frozen suppresses all actor motion and blinking", () => {
  const pose = evaluateActorPose({ id: "char-1", action: "cheer_pump" }, 40, 30, 3, true);
  expect(pose.bodyY).toBe(0);
  expect(pose.armLRot).toBe(0);
  expect(pose.armRRot).toBe(0);
  expect(pose.eyeScaleY).toBe(1);
});

test("deterministic eye blink closes briefly and reopens", () => {
  const fps = 30;
  const blinkCycle = Math.round(fps * 3.2); // 96
  const open = evaluateActorPose({ id: "char-1", action: "idle_alive" }, 10, fps, 0);
  const closed = evaluateActorPose({ id: "char-1", action: "idle_alive" }, blinkCycle - 2, fps, 0);
  expect(open.eyeScaleY).toBe(1);
  expect(closed.eyeScaleY).toBeLessThan(0.2);
});

test("non-idle story actions produce measurable limb or body movement over time", () => {
  const storyActions: IllustrationActorAction[] = ALL_ACTIONS.filter(a => a !== "idle_alive");
  for (const action of storyActions) {
    const p1 = evaluateActorPose({ id: "char-1", action, facing: "right" }, 12, 30, 3);
    const p2 = evaluateActorPose({ id: "char-1", action, facing: "right" }, 26, 30, 3);
    const delta =
      Math.abs(p1.bodyX - p2.bodyX) +
      Math.abs(p1.bodyY - p2.bodyY) +
      Math.abs(p1.bodyRot - p2.bodyRot) +
      Math.abs(p1.armLRot - p2.armLRot) +
      Math.abs(p1.armRRot - p2.armRRot) +
      Math.abs(p1.headRot - p2.headRot);
    expect(delta, `action "${action}" should animate over time`).toBeGreaterThan(2);
  }
});

test("data-pivot emits exact view-box transform-origin and arms rotate without translating off shoulders", () => {
  const svg = `<svg viewBox="0 0 1080 1920"><g id="s9-char-1-body"><g id="s9-char-1-arm-l" data-pivot="210 1012"></g></g></svg>`;
  const pivots = extractActorPivots(svg);
  expect(pivots.get("s9-char-1-arm-l")).toEqual({ x: 210, y: 1012 });

  const css = actorAnimationCss("s9", [{ id: "char-1", action: "cheer_pump" }], 20, 30, 3, false, svg);
  expect(css).toContain("transform-box: view-box;");
  expect(css).toContain("transform-origin: 210.00px 1012.00px;");
  // Arms and head must only rotate (no translate off shoulders/neck), and torso must stay locked to body
  const armBlock = css.match(/#s9-char-1-arm-l\s*\{[^}]+\}/)?.[0] ?? "";
  expect(armBlock).toContain("transform: rotate(");
  expect(armBlock).not.toContain("translate(");
  const headBlock = css.match(/#s9-char-1-head\s*\{[^}]+\}/)?.[0] ?? "";
  expect(headBlock).toContain("transform: rotate(");
  expect(headBlock).not.toContain("translate(");
  const torsoBlock = css.match(/#s9-char-1-torso\s*\{[^}]+\}/)?.[0] ?? "";
  expect(torsoBlock).toContain("transform: none;");
});

test("extreme intensity stays anatomically clamped with finite values and smooth bounds", () => {
  for (const action of ALL_ACTIONS) {
    const p = evaluateActorPose({ id: "char-1", action, intensity: 1.4, facing: "right" }, 22, 30, 0);
    for (const [k, v] of Object.entries(p)) {
      expect(Number.isFinite(v), `${action}.${k} must be finite`).toBe(true);
    }
    expect(Math.abs(p.bodyRot)).toBeLessThanOrEqual(5.5);
    expect(p.bodyScaleY).toBeGreaterThanOrEqual(0.97);
    expect(p.bodyScaleY).toBeLessThanOrEqual(1.03);
    expect(p.torsoRot).toBe(0);
    expect(p.torsoScaleY).toBe(1);
    expect(p.headX).toBe(0);
    expect(p.headY).toBe(0);
    expect(Math.abs(p.headRot)).toBeLessThanOrEqual(8);
    expect(Math.abs(p.armLRot)).toBeLessThanOrEqual(12);
    expect(Math.abs(p.armRRot)).toBeLessThanOrEqual(12);
    expect(Math.abs(p.bodyY)).toBeLessThanOrEqual(6.5);
  }
});

test("facial expressions drive brows, mouth, and comic fx and blend across mid-scene storyline reactions", () => {
  const actor = {
    id: "char-1" as const,
    action: "point_present" as const,
    expression: "smug" as const,
    reactions: [{ atPct: 0.5, action: "shock_recoil" as const, expression: "shocked" as const }],
  };
  const before = evaluateStoryActorPose(actor, 15, 30, 0, 90, false);
  const after = evaluateStoryActorPose(actor, 65, 30, 0, 90, false);
  // Smug has asymmetric brows and no fx; shocked raises brows high, widens mouth, and shows comic fx
  expect(before.fxOpacity).toBe(0);
  expect(after.browY).toBeLessThan(before.browY);
  expect(after.mouthScaleY).toBeGreaterThan(before.mouthScaleY);
  expect(after.fxOpacity).toBeGreaterThan(0.5);

  const css = actorAnimationCss("s2", [actor], 65, 30, 0, false, "", 90);
  expect(css).toContain("#s2-char-1-brow-l");
  expect(css).toContain("#s2-char-1-mouth");
  expect(css).toContain("#s2-char-1-fx");

  const riggedSvg = `<svg viewBox="0 0 360 560"><g id="char-1-body" data-pivot="180 540"><g id="char-1-head" data-pivot="180 240"><g id="char-1-brow-l" data-pivot="150 130"></g><g id="char-1-mouth" data-pivot="180 200"></g><g id="char-1-fx" data-pivot="260 100"></g></g><g id="char-1-arm-r" data-pivot="240 290"></g></g></svg>`;
  const posed = applyPoseToSvg(riggedSvg, after, "char-1");
  expect(posed).toContain('id="char-1-arm-r"');
  expect(posed).toContain("rotate(");
  expect(posed).toContain('opacity="');
});

test("12fps blink is crisp (1 frame), reaction transition never dips to neutral, silence stops mouth, and nested brows never double-shift", () => {
  // 12fps blink should last 1 frame (~83ms), not 3 frames (250ms)
  const fps12 = 12;
  const cycle12 = Math.round(fps12 * 3.2); // 38
  expect(evaluateActorPose({ id: "char-1", action: "idle_alive" }, cycle12 - 2, fps12, 0).eyeScaleY).toBe(1);
  expect(evaluateActorPose({ id: "char-1", action: "idle_alive" }, cycle12 - 1, fps12, 0).eyeScaleY).toBeLessThan(0.2);

  // Mid-scene reaction must not dip to neutral (browY stays raised/expressive at the transition start)
  const actor = {
    id: "char-1" as const,
    action: "point_present" as const,
    expression: "happy" as const,
    reactions: [{ atPct: 0.5, action: "shock_recoil" as const, expression: "shocked" as const }],
  };
  const atReactionStart = evaluateStoryActorPose(actor, 45, 30, 0, 90, false, true);
  expect(atReactionStart.browY).toBeLessThan(-2);

  // Silence (talking = false) keeps neutral mouth at rest (scaleY = 1)
  const silent = evaluateActorPose({ id: "char-1", action: "idle_alive", expression: "neutral" }, 14, 30, 0, false, false);
  expect(silent.mouthScaleY).toBe(1);

  // Nested brow-l inside brows must not double-apply translateY
  const nestedSvg = `<svg viewBox="0 0 360 560"><g id="s2-char-1-brows"><g id="s2-char-1-brow-l"></g></g></svg>`;
  const nestedCss = actorAnimationCss("s2", [actor], 65, 30, 0, false, nestedSvg, 90);
  const browLBlock = nestedCss.match(/#s2-char-1-brow-l\s*\{[^}]+\}/)?.[0] ?? "";
  expect(browLBlock).not.toContain("translateY(");
});

test("2D stage choreography moves, flips, scales, and hops characters across story waypoints", () => {
  const actor = {
    id: "char-1" as const,
    action: "walk_stride" as const,
    expression: "smug" as const,
    choreography: [
      { atPct: 0, dx: 0, dy: 0, scale: 1, flipX: false, mode: "stand" as const },
      { atPct: 1, dx: -240, dy: -40, scale: 0.75, flipX: true, mode: "retreat" as const },
    ],
  };
  const start = evaluateStoryActorPose(actor, 0, 30, 0, 90, false, true);
  const mid = evaluateStoryActorPose(actor, 45, 30, 0, 90, false, true);
  const end = evaluateStoryActorPose(actor, 89, 30, 0, 90, false, true);

  expect(start.stageX).toBeCloseTo(0, 1);
  expect(start.stageScaleX).toBeCloseTo(1, 2);
  expect(mid.stageX).toBeLessThan(-100);
  expect(mid.stageScaleX).toBeLessThan(0); // flipped 180 deg to retreat
  expect(end.stageX).toBeCloseTo(-240, 1);
  expect(end.stageScaleY).toBeCloseTo(0.75, 2);
  expect(end.stageScaleX).toBeCloseTo(-0.75, 2);
});
