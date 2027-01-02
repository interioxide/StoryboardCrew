/** Living worlds in 16:9: the same script and camera, framed for the wide screen. */
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { project } from "../../remotion/lib/model/aim.js";
import { DEFAULT_STYLE_BIBLE as BIBLE } from "../../remotion/lib/styleBible.js";
import { cameraPath } from "../../remotion/lib/world/path.js";
import { worldAt } from "../../remotion/lib/world/state.js";
import { subject } from "../../remotion/lib/world/views.js";
import { layoutFor } from "../../src/render/layout.js";
import { endingErrors } from "../../src/script/checks.js";
import { estimateWorld, worldErrors, worldLens } from "../../src/script/worldChecks.js";
import { parseScript } from "../scriptHelpers.js";

const script = (name: string, format: "short-9x16" | "landscape-16x9") => parseScript({ ...JSON.parse(readFileSync(`tests/fixtures/${name}/script.json`, "utf8")), format, ...(format === "landscape-16x9" ? { targetDurationSeconds: 60 } : {}) });

test("a vertical world keeps the lens it always had", () => {
  for (const lens of [worldLens(BIBLE), worldLens(BIBLE, "short-9x16")])
    expect(lens).toEqual({ fovDeg: 50, aspect: 1080 / 1920, clear: { left: 40 / 1080, right: 0.88, top: 0.08, bottom: BIBLE.captions.position_y_pct - 0.045 } });
});

test("a wide world is framed above the wide caption band and inside the wide margins", () => {
  const { aspect, clear } = worldLens(BIBLE, "landscape-16x9"), { captions } = layoutFor("landscape-16x9", BIBLE);
  expect(aspect).toBeCloseTo(16 / 9);
  expect(clear.left).toBeCloseTo(0.04, 2);
  expect(clear.right).toBeCloseTo(0.96, 2);
  expect(clear.bottom * 1080).toBeLessThan(captions.top);
  // No app buttons to keep clear of, so far more of the height is free than in a vertical video.
  expect(clear.bottom).toBeGreaterThan(0.7);
});

test.each(["living-world", "world-tsunami"])("%s is valid in 16:9, and every stop shows what it names", name => {
  const d = script(name, "landscape-16x9");
  expect(worldErrors(d, BIBLE)).toEqual([]);
  const lens = worldLens(BIBLE, "landscape-16x9"), plan = estimateWorld(d, BIBLE), at = cameraPath(plan, lens), { clear } = lens;
  for (const stop of plan.stops) {
    const [x, y] = project(at(stop.frame), lens, subject(plan, stop, worldAt(plan, stop.frame)).at);
    const where = `${stop.view} of ${stop.look} at frame ${stop.frame}`;
    expect(x, where).toBeGreaterThan(clear.left);
    expect(x, where).toBeLessThan(clear.right);
    expect(y, where).toBeGreaterThan(clear.top);
    expect(y, where).toBeLessThan(clear.bottom);
  }
});

test.each(["living-world", "world-tsunami"])("%s: a wide camera never sees past the end of a cut, and never jumps", name => {
  const lens = worldLens(BIBLE, "landscape-16x9"), plan = estimateWorld(script(name, "landscape-16x9"), BIBLE), at = cameraPath(plan, lens);
  const tall = Math.tan((lens.fovDeg * Math.PI) / 360);
  // How a lower corner of the picture looks away from the viewer: the cut is in the way only while this is ahead.
  const ahead = (f: number, side: number) => {
    const { pos, lookAt } = at(f), d = lookAt.map((v, i) => v - pos[i]!), n = Math.hypot(...d), [x, y, z] = d.map(v => v / n) as [number, number, number], flat = Math.hypot(x, z);
    return -(z + side * tall * lens.aspect * (x / flat) + tall * y * (z / flat));
  };
  const cuts = new Set(plan.stops.filter(s => s.cut).map(s => s.frame));
  let open = 0;
  const way = (f: number) => { const { pos, lookAt } = at(f); return Math.atan2(pos[0] - lookAt[0], pos[2] - lookAt[2]); };
  for (let f = 0; f < plan.durationFrames; f++) {
    if (worldAt(plan, f).slice > 0.999) { open++; for (const side of [-1, 1]) expect(ahead(f, side), `frame ${f}`).toBeGreaterThan(0.04); }
    if (f > 0 && !cuts.has(f)) expect(Math.abs(Math.sin(way(f) - way(f - 1))), `frame ${f}`).toBeLessThan(0.09);
  }
  expect(open).toBeGreaterThan(30);
});

test("a wide frame shows more around a subject than a vertical one does", () => {
  const wide = worldLens(BIBLE, "landscape-16x9"), plan = estimateWorld(script("world-tsunami", "landscape-16x9"), BIBLE), at = cameraPath(plan, wide), last = plan.stops.at(-1)!;
  const { pos, lookAt } = at(last.frame), far = Math.hypot(...pos.map((v, i) => v - lookAt[i]!));
  const across = 2 * far * Math.tan((wide.fovDeg * Math.PI) / 360) * wide.aspect;
  expect(across).toBeGreaterThan(1.6 * last.across!);
});

test("a 16:9 video may end on its last picture only as a one-take", () => {
  expect(endingErrors("payoff", { format: "landscape-16x9", oneTake: true })).toEqual([]);
  expect(endingErrors("payoff", { format: "landscape-16x9", oneTake: true, jsonHasOutro: true })).toEqual([expect.stringMatching(/remove the outro scene/)]);
  expect(endingErrors("payoff", { format: "landscape-16x9" })).toEqual([expect.stringMatching(/16:9 videos with separate scenes end on an outro scene/)]);
});
