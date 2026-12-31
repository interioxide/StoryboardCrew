import { expect, test } from "vitest";
import { groundAt } from "../../remotion/lib/world/terrain.js";
import { topAt, worldAt } from "../../remotion/lib/world/state.js";
import type { ThingPlan, WorldPlan } from "../../remotion/lib/world/types.js";
import { ev, RIVER, world } from "./world-fixture.js";

const thing = (p: WorldPlan, f: number, id: string) => worldAt(p, f).things.find(t => t.id === id);
/** Largest move of any point of a thing between neighbouring frames. */
const jump = (p: WorldPlan, f: number, id: string) => {
  const spots = (g: number) => { const t = thing(p, g, id)!; return t.pieces?.map(x => x.at) ?? [t.at]; };
  const [a, b] = [spots(f), spots(f + 1)];
  if (a.length !== b.length) return Math.min(...b.map(q => Math.hypot(q[2] - a[0]![2]))); // it has just come apart
  return Math.max(...a.map((q, i) => Math.hypot(q[0] - b[i]![0], q[1] - b[i]![1], q[2] - b[i]![2])));
};

test.each(["drop", "crane-in", "stack", "pour"] as const)("%s: absent before its word, in place after it, and still there 1,000 frames later", action => {
  const p = world([ev({ do: action, thing: "log", from: 30, to: 60 })]);
  expect(thing(p, 29, "log")).toBeUndefined();
  expect(thing(p, 31, "log")).toBeDefined();
  for (const f of [60, 1060]) expect(thing(p, f, "log")).toMatchObject({ at: [0, 0, 0], built: 1, scale: 1, hanging: false });
});
test("frames do not depend on the order they are asked for", () => {
  const p = world([ev({ do: "drop", thing: "log", from: 0, to: 20 }), ev({ do: "collapse", thing: "log", from: 40, to: 80 }), ev({ do: "rain", from: 10, to: 90 })]);
  const frames = [0, 15, 45, 79, 200];
  const forward = frames.map(f => JSON.stringify(worldAt(p, f)));
  expect([...frames].reverse().map(f => JSON.stringify(worldAt(p, f))).reverse()).toEqual(forward);
});
test("remove takes away and fill closes a hole", () => {
  const p = world([ev({ do: "remove", thing: "cart", from: 0, to: 10 }), ev({ do: "dig", at: [0, 0, 0], radius: 3, depth: 2, from: 0, to: 10 }), ev({ do: "fill", at: [0, 0, 0], from: 20, to: 30 })]);
  expect(thing(p, 10, "cart")).toBeUndefined();
  expect(groundAt(RIVER, worldAt(p, 15).pits, 0, 0)).toBeCloseTo(-5);
  expect(groundAt(RIVER, worldAt(p, 30).pits, 0, 0)).toBeCloseTo(-3);
});
test("daylight and rain stay as they were set", () => {
  const p = world([ev({ do: "daylight", hour: 18, from: 0, to: 10 }), ev({ do: "rain", amount: 0.5, from: 0, to: 10 })]);
  expect(worldAt(p, 500)).toMatchObject({ hour: 18, rain: 0.5 });
});
test("a box empties while the river stays", () => {
  const p = world([ev({ do: "drop", thing: "box", from: 0, to: 10 }), ev({ do: "pump-out", thing: "box", from: 20, to: 40 })]);
  expect(worldAt(p, 40).water).toEqual(worldAt(p, 0).water);
  expect(worldAt(p, 30).pumped.box).toBeCloseTo(0.5);
  expect(worldAt(p, 40).pumped.box).toBe(1);
});
test("a second change of water starts from the first", () => {
  const p = world([ev({ do: "water", level: 1.5, speed: 3, from: 0, to: 30 }), ev({ do: "water", level: 0, from: 60, to: 90 })]);
  expect(worldAt(p, 60).water.y).toBeCloseTo(worldAt(p, 59).water.y);
  expect(worldAt(p, 90).water).toEqual({ y: -0.75, speed: 3 }) // speed was not mentioned, so it stays;
});
test("broken pieces come to rest on the ground, not under it", () => {
  const p = world([ev({ do: "drop", thing: "pier", from: 0, to: 10 }), ev({ do: "drop", thing: "log", from: 0, to: 10 }), ev({ do: "collapse", thing: "log", from: 20, to: 50 }), ev({ do: "collapse", thing: "pier", from: 20, to: 50 })]);
  for (const id of ["log", "pier"]) for (const piece of thing(p, 200, id)!.pieces!) {
    const ground = groundAt(RIVER, [], piece.at[0], piece.at[2]);
    expect(piece.at[1]).toBeGreaterThan(ground);
    expect(piece.at[1] - ground).toBeLessThan(Math.max(...piece.size) / 2 + 0.5);
  }
});
test("what is washed away goes downstream and is gone", () => {
  const p = world([ev({ do: "drop", thing: "log", from: 0, to: 10 }), ev({ do: "collapse", thing: "log", from: 20, to: 50 }), ev({ do: "wash-away", thing: "log", from: 60, to: 120 })]);
  expect(thing(p, 100, "log")!.pieces![0]!.at[2]).toBeGreaterThan(thing(p, 60, "log")!.pieces![0]!.at[2] + 5);
  expect(thing(p, 120, "log")).toBeUndefined();
});
test("something crossing stands on what it crosses, and sinks with its sag", () => {
  const p = world([
    ev({ do: "drop", thing: "log", from: 0, to: 10 }),
    ev({ do: "cross", thing: "cart", over: ["log"], end: [0, 0, 0], from: 20, to: 60 }),
    ev({ do: "bend", thing: "log", amount: 0.8, from: 65, to: 90 }),
  ]);
  const log = thing(p, 60, "log")!;
  expect(thing(p, 60, "cart")!.at[1]).toBeCloseTo(topAt(log, 0));
  expect(thing(p, 90, "cart")!.at[1]).toBeCloseTo(0.6 - 0.8);
});
test("one event taking over from another causes no jump", () => {
  const p = world([
    ev({ do: "drop", thing: "log", from: 0, to: 10 }),
    ev({ do: "cross", thing: "cart", over: ["log"], end: [0, 0, 0], from: 20, to: 80 }),
    ev({ do: "bend", thing: "log", amount: 0.8, from: 60, to: 90 }),
    ev({ do: "collapse", thing: "log", from: 75, to: 110 }),
    ev({ do: "collapse", thing: "cart", from: 75, to: 110 }),
    ev({ do: "wash-away", thing: "cart", from: 100, to: 160 }),
  ]);
  for (const [f, id] of [[59, "log"], [74, "cart"], [74, "log"], [99, "cart"]] as const) {
    // Pieces hold their middle, whole things their underside, so compare heights only once it is in pieces.
    if (f === 74) expect(Math.abs(thing(p, 75, id)!.pieces!.at(id === "log" ? 1 : 0)!.at[2] - thing(p, 74, id)!.at[2])).toBeLessThan(0.2);
    else expect(jump(p, f, id)).toBeLessThan(0.2);
  }
  const before = thing(p, 74, "cart")!, after = thing(p, 75, "cart")!.pieces![0]!;
  expect(Math.abs(after.at[1] - before.size[1] / 2 - before.at[1])).toBeLessThan(0.2);
});
test("arrows and gauges show only during their event", () => {
  const p = world([ev({ do: "arrow", at: [0, 0, 0], end: [0, 2, 0], from: 10, to: 40 })]);
  expect(worldAt(p, 25).marks).toHaveLength(1);
  expect([9, 40].map(f => worldAt(p, f).marks.length)).toEqual([0, 0]);
});
test("removing or breaking a pumped box lets the river back in, and a new one arrives full", () => {
  const start = [ev({ do: "drop", thing: "box", from: 0, to: 10 }), ev({ do: "pump-out", thing: "box", from: 20, to: 40 })];
  const p = world([...start, ev({ do: "remove", thing: "box", from: 50, to: 70 }), ev({ do: "drop", thing: "box", from: 80, to: 90 })]);
  expect(worldAt(p, 60).pumped.box).toBeCloseTo(0.5);
  expect(worldAt(p, 95).pumped.box ?? 0).toBe(0);
});
test("nobody stands on a deck that has been taken away", () => {
  const p = world([ev({ do: "drop", thing: "log", from: 0, to: 10 }), ev({ do: "cross", thing: "cart", over: ["log"], end: [0, 0, 0], from: 20, to: 60 }), ev({ do: "remove", thing: "log", from: 80, to: 90 })]);
  expect(thing(p, 100, "cart")!.at[1]).toBeCloseTo(-3);
});
test("a vehicle faces the way it goes and its wheels roll that way", () => {
  const p = world([ev({ do: "cross", thing: "cart", end: [14, 0, 0], from: 0, to: 30 }), ev({ do: "cross", thing: "cart", end: [-14, 0, 0], from: 40, to: 70 })]);
  expect(thing(p, 30, "cart")!.facing).toBeCloseTo(0);
  expect(Math.abs(thing(p, 70, "cart")!.facing)).toBeCloseTo(Math.PI);
  expect(thing(p, 70, "cart")!.travelled).toBeCloseTo(56);
});

const ANA = { id: "ana", kind: "person", size: [0.6, 1.75, 0.6], at: [-11, 0, 0], standing: true } as const;
const DECK = { id: "deck", kind: "deck", size: [18, 0.6, 3], at: [0, -0.2, 0], standing: true } as const;
const people = (events: Parameters<typeof world>[0]) => world(events, [], [{ ...ANA, size: [...ANA.size], at: [...ANA.at] }, { ...DECK, size: [...DECK.size], at: [...DECK.at] }]);
const feetHeights = (p: ReturnType<typeof world>, f: number) => {
  const ana = thing(p, f, "ana")!;
  return ana.posed!.pose.feet.map((a, i) => ({ y: ana.at[1] + a[1] - 0.085, ...ana.feet![i]! }));
};
test("walking from the bank onto a deck, planted feet rest on whichever is under them", () => {
  const p = people([ev({ do: "cross", thing: "ana", over: ["deck"], end: [0, 0, 0], from: 0, to: 180 })]);
  for (let f = 0; f <= 180; f++) for (const foot of feetHeights(p, f)) if (foot.lift < 0.0005) {
    const top = foot.x > -9 ? 0.4 : 0;
    expect(foot.y, `frame ${f}`).toBeGreaterThan(top - 0.01);
    expect(foot.y).toBeLessThan(top + 0.15); // the heel rises as the foot pushes off
  }
});
test("feet stay on a deck that sags", () => {
  const p = people([ev({ do: "cross", thing: "ana", over: ["deck"], end: [0, 0, 0], from: 0, to: 180 }), ev({ do: "bend", thing: "deck", amount: 1, from: 200, to: 230 })]);
  for (const foot of feetHeights(p, 260)) expect(foot.y).toBeCloseTo(-0.6, 1);
});
test("sent back half way, nobody's feet jump", () => {
  const p = people([ev({ do: "cross", thing: "ana", over: ["deck"], end: [0, 0, 0], from: 0, to: 180 }), ev({ do: "cross", thing: "ana", over: ["deck"], end: [-11, 0, 0], from: 90, to: 260 })]);
  for (let f = 1; f < 300; f++) thing(p, f, "ana")!.feet!.forEach((foot, i) => { const b = thing(p, f - 1, "ana")!.feet![i]!; expect(Math.hypot(foot.x - b.x, foot.z - b.z), `frame ${f}`).toBeLessThan(0.3); });
  expect(thing(p, 300, "ana")!.at[0]).toBeCloseTo(-11);
});
test("a walker looks the same in any order", () => {
  const p = people([ev({ do: "cross", thing: "ana", over: ["deck"], end: [0, 0, 0], from: 0, to: 180 })]);
  const alone = thing(p, 90, "ana");
  for (const f of [170, 10, 90]) thing(p, f, "ana");
  expect(thing(p, 90, "ana")).toEqual(alone);
});

test("only a hole dug by a person leaves a pile, to the digger's left and clear of the hole", () => {
  const people: ThingPlan[] = [{ id: "ben", kind: "person", size: [0.6, 1.75, 0.6], at: [-22, 0, 4.5], standing: true }];
  const hole = ev({ do: "dig", from: 10, to: 90, at: [-20.9, 0, 4.5], radius: 0.75, depth: 0.5 });
  const byHand = worldAt(world([ev({ do: "work", job: "dig", thing: "ben", at: [-21, 0, 4.5], from: 0, to: 120 }), hole], [], people), 200).pits[0]!;
  expect(byHand.pile!.z).toBeLessThan(4.5 - 0.75);
  expect(worldAt(world([hole], [], people), 200).pits[0]!.pile).toBeUndefined();
});
