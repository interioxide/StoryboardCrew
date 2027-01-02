import { expect, test } from "vitest";
import { heroShot, reviewShots } from "../../remotion/lib/world/review.js";
import type { WorldPlan } from "../../remotion/lib/world/types.js";

const plan = {
  fps: 30, durationFrames: 900,
  events: [
    { do: "drop", scene: "s1", from: 0, to: 24, thing: "log" },
    { do: "bend", scene: "s2", from: 100, to: 130, thing: "log" },
    { do: "collapse", scene: "s2", from: 200, to: 230, thing: "log" },
    { do: "rain", scene: "s3", from: 300, to: 330 },
    { do: "work", scene: "s3", from: 400, to: 460, thing: "man" },
  ],
  stops: [
    { scene: "s1", frame: 10, look: "log", view: "act", side: 1 },
    { scene: "s2", frame: 219, look: "log", view: "detail", side: 1, cut: true },
    { scene: "s3", frame: 310, look: "river", view: "act", side: 1 },
    { scene: "s4", frame: 1200, look: "site", view: "reveal", side: 1 },
  ],
} as unknown as WorldPlan;

test("the review sees every stop, every failure as it starts and at its worst, and people at work, once", () => {
  expect(reviewShots(plan)).toEqual([
    { frame: 10, scene: "s1", shows: "act of log" },
    { frame: 111, scene: "s2", shows: "bend log (starting)" },
    { frame: 121, scene: "s2", shows: "bend log" },
    { frame: 211, scene: "s2", shows: "collapse log (starting)" },
    { frame: 219, scene: "s2", shows: "detail of log (cut), collapse log" },
    { frame: 310, scene: "s3", shows: "act of river" },
    { frame: 430, scene: "s3", shows: "man at work" },
    { frame: 899, scene: "s4", shows: "reveal of site" },
  ]);
});
test("the thumbnail shows the big moment of the chosen scene", () => {
  const s2 = heroShot(plan, "s2");
  expect(s2.frame).toBe(211);
  expect(s2.plan.stops).toEqual([{ scene: "s2", frame: 211, look: "log", view: "act", side: 1 }]);
  expect(heroShot(plan, "s1").frame).toBe(24);
  expect(heroShot(plan, "s3")).toEqual({ plan, frame: 310 });
  for (const s of [undefined, "s9"]) expect(heroShot(plan, s)).toEqual({ plan, frame: 899 });
});
