import { test, expect } from "vitest";
import { IllustrationActorActionSchema, type IllustrationActorAction } from "../../src/script/scriptJson.js";
import { actorAnimationCss, evaluateActorPose, extractActorPivots } from "../../remotion/lib/acting.js";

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
