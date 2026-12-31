import { expect, test } from "vitest";
import { project } from "../../remotion/lib/model/aim.js";
import { autoStops, fillStops } from "../../remotion/lib/world/autoStops.js";
import { cameraPath, pathHits } from "../../remotion/lib/world/path.js";
import { frontEdge, groundAt } from "../../remotion/lib/world/terrain.js";
import { worldAt } from "../../remotion/lib/world/state.js";
import { heroShot } from "../../remotion/lib/world/review.js";
import { WORLD_VIEWS } from "../../remotion/lib/world/actions.js";
import { ev, LENS, RIVER, stop, world } from "./world-fixture.js";

const move = (a: readonly number[], b: readonly number[]) => Math.hypot(...a.map((v, i) => v - b[i]!));
const DROP = [ev({ do: "drop", thing: "log", from: 0, to: 20 }), ev({ do: "drop", thing: "pier", from: 100, to: 120 })];

test.each(WORLD_VIEWS)("%s puts what it looks at in the clear part of the frame", view => {
  for (const look of ["log", "cart", "pier"]) {
    const p = world(DROP, [stop({ frame: 0, look, view })]);
    const t = p.things.find(x => x.id === look)!;
    const at = view === "slice" ? [t.at[0], -2, 0] as const : [t.at[0], t.at[1] + t.size[1] / 2, t.at[2]] as const;
    const [x, y] = project(cameraPath(p, LENS)(0), LENS, [...at]);
    expect(x).toBeGreaterThan(LENS.clear.left);
    expect(x).toBeLessThan(LENS.clear.right);
    expect(y).toBeGreaterThan(LENS.clear.top);
    expect(y).toBeLessThan(LENS.clear.bottom);
  }
});
test("position and speed never jump, and the camera never stops", () => {
  const p = world(DROP, [stop({ frame: 0, look: "log", view: "act" }), stop({ frame: 60, look: "site", view: "result", side: -1 }), stop({ frame: 110, look: "pier", view: "detail" }), stop({ frame: 400, look: "site", view: "reveal" })]);
  const at = cameraPath(p, LENS);
  const seen = Array.from({ length: 800 }, (_, f) => at(f));
  const eyes = seen.map(s => s.pos);
  const speed = eyes.slice(1).map((e, i) => move(e, eyes[i]!));
  const jerk = speed.slice(1).map((v, i) => Math.abs(v - speed[i]!) / move(seen[i]!.pos, seen[i]!.lookAt));
  // A jump is a change of speed that is large for how far away the subject is.
  expect(Math.max(...jerk)).toBeLessThan(0.02);
  expect(Math.min(...speed.slice(1, 780))).toBeGreaterThan(0.0005);
});
test("turns the short way round", () => {
  const p = world([], [stop({ frame: 0, look: "site", view: "result" }), stop({ frame: 60, look: "site", view: "result", side: -1 })]);
  const at = cameraPath(p, LENS);
  for (let f = 0; f <= 60; f++) expect(at(f).pos[2]).toBeGreaterThan(0);
});
test("a cut lands on its frame", () => {
  const p = world([], [stop({ frame: 0, look: "log", view: "act" }), stop({ frame: 60, look: "site", view: "reveal", cut: true })]);
  const at = cameraPath(p, LENS);
  expect(move(at(59).pos, at(60).pos)).toBeGreaterThan(5);
  expect(move(at(58).pos, at(59).pos)).toBeLessThan(0.3);
});
test("stays above the ground and says what it would pass through", () => {
  const low = world([], [stop({ frame: 0, look: "bed", view: "detail" })]);
  const eye = cameraPath(low, LENS)(0).pos;
  expect(eye[1]).toBeGreaterThan(groundAt(RIVER, [], eye[0], eye[2]) + 1);
  const spot = cameraPath(world([], [stop({ frame: 0, look: "log", view: "act" })]), LENS)(0).pos;
  const blocked = world([], [stop({ frame: 0, look: "log", view: "act" })], [
    { id: "log", kind: "log", size: [18, 0.6, 0.6], at: [0, 0, 0] },
    { id: "wall", kind: "pier", size: [4, 20, 4], at: [spot[0], -5, spot[2]], standing: true },
  ]);
  expect(pathHits(blocked, LENS).map(h => h.thing)).toEqual(["wall"]);
});
test("missing stops: action close, then the result, then a reveal", () => {
  const { stops: _none, ...p } = world([ev({ do: "drop", thing: "log", from: 0, to: 45 }), ev({ do: "collapse", thing: "log", from: 200, to: 245 }), ev({ do: "drop", thing: "pier", from: 200, to: 230 }), ev({ do: "rain", from: 400, to: 480 })]);
  const s = autoStops(p);
  expect(s.slice(0, 3).map(x => [x.frame, x.view, x.look])).toEqual([[0, "act", "log"], [45, "result", "log"], [200, "act", "log"]]);
  expect(s.every(x => x.reason)).toBe(true);
  for (let i = 1; i < s.length; i++) expect(s[i]!.frame - s[i - 1]!.frame).toBeGreaterThanOrEqual(36);
});
test("written stops are kept and nothing is added over them", () => {
  const { stops: _none, ...p } = world([ev({ do: "drop", thing: "log", from: 100, to: 130 })]);
  const mine = stop({ frame: 95, look: "site", view: "reveal", side: -1 });
  expect(autoStops(p, [mine])).toEqual([mine]);
});
test("is not under the ground while a slice opens or closes", () => {
  const p = world([ev({ do: "slice", from: 60, to: 100 }), ev({ do: "close-slice", from: 200, to: 240 })],
    [stop({ frame: 0, look: "log", view: "act" }), stop({ frame: 70, look: "site", view: "slice" }), stop({ frame: 230, look: "site", view: "result" })]);
  const at = cameraPath(p, LENS);
  for (let f = 0; f < 300; f++) {
    const [x, y, z] = at(f).pos;
    if (z < frontEdge(worldAt(p, f).slice)) expect(y).toBeGreaterThan(groundAt(RIVER, [], x, z));
  }
});
test("stops that speech brings together never break the path", () => {
  for (const cut of [false, true]) for (const frame of [60, 61, 64]) {
    const p = world(DROP, [stop({ frame: 0, look: "log", view: "act" }), stop({ frame: 60, look: "log", view: "act" }), stop({ frame, look: "pier", view: "act", ...(cut ? { cut } : {}) }), stop({ frame: 300, look: "site", view: "reveal" })]);
    const at = cameraPath(p, LENS);
    for (let f = 0; f < 900; f++) expect(at(f).pos.every(Number.isFinite), `frame ${f}`).toBe(true);
    if (!cut) for (let f = 1; f < 900; f++) expect(move(at(f).pos, at(f - 1).pos)).toBeLessThan(6);
  }
});
test("a very long hold neither swings round nor sinks into the ground", () => {
  const p = { ...world([ev({ do: "slice", from: 0, to: 30 })], [stop({ frame: 0, look: "site", view: "slice" })]), durationFrames: 1800 };
  const at = cameraPath(p, LENS);
  for (let f = 30; f < 1800; f += 10) expect(at(f).pos[2]).toBeGreaterThan(5);
});
test("keeps watching where a vehicle was when it is taken away", () => {
  const p = world([ev({ do: "cross", thing: "cart", end: [14, 0, 0], from: 0, to: 60 }), ev({ do: "remove", thing: "cart", from: 100, to: 120 })], [stop({ frame: 0, look: "cart", view: "act" })]);
  const at = cameraPath(p, LENS);
  expect(Math.abs(at(200).lookAt[0] - at(95).lookAt[0])).toBeLessThan(2);
});
test("every event gets a stop or is reported", () => {
  const { stops: _none, ...p } = world([
    ev({ do: "drop", thing: "log", from: 0, to: 20 }), ev({ do: "gauge", at: [30, 0, 0], text: "x", from: 200, to: 260 }),
    ev({ do: "collapse", thing: "log", from: 400, to: 430 }), ev({ do: "remove", thing: "cart", from: 402, to: 420 }),
  ]);
  const { stops, missed } = fillStops(p);
  expect(stops).toContainEqual(expect.objectContaining({ frame: 200, view: "act", at: [30, 0, 0] }));
  expect(missed.map(e => e.do)).toEqual(["remove"]);
});
test("the thumbnail is the last reveal, or the last frame without one", () => {
  expect(heroShot(world([], [stop({ frame: 40, look: "site", view: "reveal" }), stop({ frame: 90, look: "log", view: "act" })])).frame).toBe(40);
  expect(heroShot(world([], [stop({ frame: 90, look: "log", view: "act" })])).frame).toBe(899);
});
