import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BITS, blocked, groundDetail, SOILS, underLens, type DetailArea, type Ground } from "../../remotion/lib/groundDetail.js";
import { sceneGround } from "../../remotion/lib/sceneGround.js";
import type { SceneCameraInput } from "../../remotion/lib/sceneCamera.js";
import { DETAIL_REACH, detailNow, worldDetail, worldSoil } from "../../remotion/lib/world/detail.js";
import { worldAt } from "../../remotion/lib/world/state.js";
import type { LandPlace } from "../../remotion/lib/world/land.js";
import type { WorldPlan } from "../../remotion/lib/world/types.js";

const on = (soil: Ground["soil"], trees = 0): DetailArea => ({ round: [[0, 0]], reach: 13, amount: 0.6, ground: () => ({ soil, trees }), keepClear: () => false });
const count = (a: DetailArea, kind: string) => groundDetail(a).filter(b => b.kind === kind).length;

describe("what lies on the ground", () => {
  it("suits its kind of ground", () => {
    for (const soil of SOILS) expect(groundDetail(on(soil)).length, soil).toBeGreaterThan(40);
    expect(count(on("grass", 1), "leaf")).toBeGreaterThan(4 * count(on("grass", 0), "leaf"));
    expect(count(on("grass", 1), "twig")).toBeGreaterThan(20);
    expect(count(on("shore"), "shell")).toBeGreaterThan(10);
    for (const soil of SOILS) if (soil !== "shore") expect(count(on(soil, 1), "shell"), soil).toBe(0);
  });
  it("is nature only, so it suits every era", () => {
    expect([...BITS].sort()).toEqual(["leaf", "pebble", "shell", "stone", "twig", "weed"]);
  });
  it("is the same every time, and the same patch of ground holds the same things wherever the eye is", () => {
    expect(groundDetail(on("dirt"))).toEqual(groundDetail(on("dirt")));
    const a = groundDetail({ ...on("dirt"), amount: 1 }), b = groundDetail({ ...on("dirt"), amount: 1, round: [[3, 0]] });
    const key = (l: { x: number; z: number }) => `${l.x},${l.z}`, there = new Map(b.map(l => [key(l), l]));
    const shared = a.filter(l => there.has(key(l)));
    expect(shared.length).toBeGreaterThan(a.length * 0.5);
  });
  it("lies in no grid, gathers in places and thins out with distance", () => {
    const all = groundDetail(on("dirt"));
    const near = all.filter(b => Math.hypot(b.x, b.z) < 5).length / 25, far = all.filter(b => Math.hypot(b.x, b.z) > 10).length / 69;
    expect(near).toBeGreaterThan(2 * far);
    expect(new Set(all.map(b => (((b.x / 0.34) % 1) + 1).toFixed(2))).size).toBeGreaterThan(50);
    expect(new Set(all.map(b => b.size.toFixed(4))).size).toBeGreaterThan(all.length * 0.5);
  });
  it("comes and goes with the setting, and where the ground has no soil there is none", () => {
    expect(groundDetail({ ...on("grass"), amount: 0 })).toEqual([]);
    expect(groundDetail({ ...on("grass"), amount: 1 }).length).toBeGreaterThan(groundDetail({ ...on("grass"), amount: 0.3 }).length * 2);
    expect(groundDetail({ ...on("grass"), ground: () => null })).toEqual([]);
  });
  it("leaves alone what is blocked, turned blocks too, and the ground right under a low lens", () => {
    const turned = { x: 0, z: 0, w: 6, d: 0.5, turn: Math.PI / 2 };
    expect([blocked([turned], 0, 2.5), blocked([turned], 2.5, 0)]).toEqual([true, false]);
    expect([underLens([[0, 0.3, 0]], 0.5, 0.5), underLens([[0, 6, 0]], 0.5, 0.5)]).toEqual([true, false]);
  });
});

describe("an ordinary scene", () => {
  const input = {
    scene3d: { lighting: "day", camera: "static", shot: "WIDE", ground: { kind: "grass" }, props: [{ type: "tree", x: 4, z: -3, scale: 1 }], dressing: [{ kind: "sofa", pos: [-4, 0, -2] }] },
    characters: [{ role: "citizen", action: "walking", x: -2, z: 1, y: 0, facing: "right", walkTo: 2, expression: "happy" }], durationFrames: 90, fps: 30, width: 1080, height: 1920,
  } as unknown as SceneCameraInput;
  it("keeps every step of a walk, the furniture and the props clear", () => {
    const { keepClear, looks } = sceneGround(input);
    expect(looks.length).toBeGreaterThan(0);
    expect(keepClear(-2, 1)).toBe(true);
    expect([keepClear(4, -3), keepClear(-4, -2), keepClear(-5.4, -2)]).toEqual([true, true, true]);
    expect(keepClear(8, -8)).toBe(false);
  });
});

describe("a one-take video", () => {
  const world = (JSON.parse(readFileSync("tests/fixtures/world-tsunami/script.json", "utf8")) as { world?: { place?: unknown } }).world;
  const coast: LandPlace = {
    kind: "land", size: [80, 60], base: 2, layers: [{ material: "sand", thick: 5 }], forms: [{ id: "bed", kind: "slope", at: [0, 24], size: [16, 200], height: -6, turn: 90 }],
    water: [{ id: "sea", kind: "sea", level: 0 }], surfaces: [{ material: "grass" }, { material: "sand", below: 1.6 }, { material: "asphalt", at: [0, -12], size: [80, 5] }, { material: "snow", at: [-30, -20], size: [10, 10] }],
    around: [{ kind: "palms", density: 0.3 }],
  };
  const plan = { place: coast, things: [{ id: "hut", kind: "house", size: [5, 4, 4], at: [4, 2, -4], standing: true }], events: [], stops: [], fps: 30, durationFrames: 60, draft: false, style: {} } as unknown as WorldPlan;
  const eyes: [number, number, number][] = [[0, 3.4, 4], [2, 3.4, 0]], bits = worldDetail(plan, eyes, 0.6);

  it("has a coast to stand on", () => expect(world).toBeDefined());
  it("knows its ground: nothing on roads, snow or under water", () => {
    expect(worldSoil(coast, 20, -4)?.soil).toBe("grass");
    expect(worldSoil(coast, 0, -12)).toBeNull();
    expect(worldSoil(coast, -30, -20)).toBeNull();
    expect(worldSoil(coast, 0, 55)).toBeNull();
    expect(worldSoil({ kind: "river", width: 14, depth: 4, soil: 3 }, 0, 0)).toBeNull();
    expect(worldSoil({ kind: "river", width: 14, depth: 4, soil: 3 }, 20, 12)?.soil).toBe("grass");
  });
  it("is laid out once, clear of things and of the camera's way", () => {
    expect(bits.length).toBeGreaterThan(40);
    expect(bits.some(b => Math.abs(b.x - 4) < 2.5 && Math.abs(b.z + 4) < 2)).toBe(false);
    for (const [x, y, z] of eyes) expect(bits.some(b => Math.hypot(b.x - x, 2 - y, b.z - z) < 1.6)).toBe(false);
    expect(worldDetail(plan, eyes, 0.6)).toEqual(bits);
    // High above the ground nothing this small can be seen.
    expect(worldDetail(plan, [[0, 60, 40]], 0.6)).toEqual([]);
  });
  it("goes when its ground is dug, flooded or cut, and shrinks away with distance", () => {
    const state = worldAt(plan, 0), b = { ...bits[0]!, x: 0, z: -6 }, show = (s: Partial<typeof state>, eye: [number, number, number] = [0, 4, -3], edge = 80) => detailNow(coast, { ...state, ...s }, eye, edge)(b).show;
    expect(show({})).toBe(1);
    expect(show({ pits: [{ x: 0, z: -6, radius: 2, depth: 1, amount: 0.5 }] })).toBe(0);
    expect(show({ waters: [{ id: "sea", y: 5, speed: 1 }] })).toBe(0);
    expect(show({ soaked: [{ from: [0, 40], way: [0, -1], to: 60, high: 5 }] })).toBe(0);
    expect(show({}, [0, 4, -3], -8)).toBe(0);
    const at = Array.from({ length: 16 }, (_, i) => show({}, [0, 2, -6 + i]));
    expect(at.every((v, i) => i === 0 || v <= at[i - 1]!)).toBe(true);
    expect(show({}, [0, 2, -6 + DETAIL_REACH])).toBe(0);
  });
});
