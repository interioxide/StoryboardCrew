import * as THREE from "three";
import { expect, test } from "vitest";
import { realisticSurface } from "../../remotion/three/realistic/surface.js";
import { THING_KINDS } from "../../remotion/lib/world/actions.js";
import { daylight, FINISHED, wading } from "../../remotion/lib/world/look.js";
import { worldAt } from "../../remotion/lib/world/state.js";
import { ev, world } from "./world-fixture.js";

/** The seed a surface hands to its shader when drawn on a mesh that is the nth child of its parent. */
const seedDrawn = (nth: number, seed?: number): number => {
  const parent = new THREE.Group();
  for (let i = 0; i <= nth; i++) parent.add(new THREE.Mesh(new THREE.BoxGeometry()));
  const mesh = parent.children[nth] as THREE.Mesh;
  const s = realisticSurface("wood", false, 0.5, seed);
  const shader = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: "", fragmentShader: "" };
  s.onBeforeCompile.call(undefined as never, shader as never, undefined as never);
  s.onBeforeRender.call(undefined as never, undefined as never, undefined as never, undefined as never, mesh.geometry, mesh, undefined as never);
  return shader.uniforms.uSeed!.value as number;
};

test("a thing with its own seed keeps its grain when others appear or break around it", () => {
  expect(seedDrawn(0, 0.42)).toBe(0.42);
  expect(seedDrawn(5, 0.42)).toBe(0.42);
  expect(seedDrawn(0)).not.toBe(seedDrawn(5));
});

test("water foams round what breaks its surface, and round nothing above or below it", () => {
  const p = world([ev({ do: "pour", thing: "pier", from: 0, to: 30 }), ev({ do: "drop", thing: "log", from: 0, to: 30 })]);
  const s = worldAt(p, 60);
  expect(wading(s.things, s.water.y)).toEqual([[0, 0, 0.75, 1.5]]);
  expect(wading(s.things, 5)).toEqual([]);
});

test("rain greys the sky and weakens the sun, and both come back when it ends", () => {
  const [dry, wet] = [daylight({ hour: 10, rain: 0 }), daylight({ hour: 10, rain: 1 })];
  expect(wet.sky.cover).toBeGreaterThan(dry.sky.cover);
  expect(wet.sky.sun).toBeLessThan(dry.sky.sun);
  expect(daylight({ hour: 10, rain: 0 })).toEqual(dry);
  expect(daylight({ hour: 17, rain: 0 }).sun[1]).toBeLessThan(dry.sun[1]);
});

test("every kind of thing has a finished drawing", () => {
  expect(Object.keys(FINISHED).sort()).toEqual([...THING_KINDS].sort());
});

test("splinters fly while wood breaks, from where it hung, and stone gives none", () => {
  const p = world([ev({ do: "drop", thing: "log", from: 0, to: 30 }), ev({ do: "bend", thing: "log", amount: 1, from: 40, to: 60 }), ev({ do: "collapse", thing: "log", from: 60, to: 90 }), ev({ do: "pour", thing: "pier", from: 0, to: 30 }), ev({ do: "collapse", thing: "pier", from: 60, to: 90 })]);
  const chips = (f: number) => worldAt(p, f).puffs.filter(b => b.kind === "chips");
  expect(chips(59)).toEqual([]);
  expect(chips(70)).toHaveLength(1);
  expect(chips(70)[0]!.at[1]).toBeLessThan(0);
  expect(chips(95)).toEqual([]);
});

test("foam gathers where a leaning piece goes through the surface, not over its middle", () => {
  const lean = { id: "log", kind: "log", size: [8, 0.6, 0.6], at: [0, 0, 0], built: 1, scale: 1, bend: 0, crack: 0, travelled: 0, facing: 0, hanging: false, pieces: [{ at: [2, -2, 0], size: [8, 0.6, 0.6], turn: [0, 0, 0.5] }] } as Parameters<typeof wading>[0][number];
  const [[x, , half]] = wading([lean], -1) as [[number, number, number, number]];
  expect(x).toBeCloseTo(2 + 1 / Math.tan(0.5), 1);
  expect(half).toBeLessThan(1);
  expect(wading([lean], 1)).toEqual([]);
});
