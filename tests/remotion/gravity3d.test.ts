import { describe, expect, test } from "vitest";
import { restSetPieces } from "../../remotion/lib/gravity3d.js";
import { SetPieceSchema, type SetPieceSpec } from "../../src/script/scriptJson.js";

const box = (name: string, pos: [number, number, number], size: [number, number, number], extra: Record<string, unknown> = {}, shape = "box"): SetPieceSpec =>
  SetPieceSchema.parse({ name, pos, parts: [{ shape, size, pos: [0, size[1] / 2, 0], color: "#888888" }], ...extra });
const table = box("table", [0, 0, 0], [2, 0.8, 1]);

describe("set-piece gravity", () => {
  test("a floating jar drops onto the table under it", () => {
    const [, jar] = restSetPieces([table, box("jar", [0, 1.05, 0], [0.3, 0.3, 0.3])]);
    expect(jar!.dy).toBeCloseTo(-0.25, 3);
    expect(jar!.supportY).toBeCloseTo(0.8, 3);
  });

  test("with nothing beneath, a floating piece drops to the floor and a sunken one is raised", () => {
    const [up, down] = restSetPieces([box("crate", [0, 0.5, 0], [0.5, 0.5, 0.5]), box("barrel", [3, -0.3, 0], [0.5, 0.8, 0.5])]);
    expect(up!.dy).toBeCloseTo(-0.5, 3);
    expect(down!.dy).toBeCloseTo(0.3, 3);
    expect(down!.raised).toBeCloseTo(0.3, 3);
  });

  test("a chimney overlapping a sloped roof stays", () => {
    const house = box("house", [0, 0, 0], [3, 2, 2]);
    const roof = box("gable", [0, 2, 0], [3.2, 1, 2.2], {}, "gable-roof");
    const chimney = box("chimney", [0.8, 2.3, 0], [0.4, 0.8, 0.4]);
    expect(restSetPieces([house, roof, chimney]).map(r => r.dy)).toEqual([0, 0, 0]);
  });

  test("pieces touching each other in mid-air fall together", () => {
    const rests = restSetPieces([box("block-a", [0, 1, 0], [0.5, 0.5, 0.5]), box("block-b", [0, 1.5, 0], [0.5, 0.5, 0.5])]);
    expect(rests.map(r => r.dy)).toEqual([-1, -1]);
    expect(rests[1]!.supportY).toBeCloseTo(0.5, 3);
  });

  test("held, hanging, animated, scripted and free pieces are left alone", () => {
    const at: [number, number, number] = [5, 2, 0];
    const size: [number, number, number] = [0.3, 0.3, 0.3];
    const pieces = [
      box("cup", at, size, { attachTo: "maria" }),
      box("hanging lantern", at, size),
      box("thing", at, size, { anim: { kind: "bob" } }),
      box("thing", at, size, { revealAtPct: 0.5 }),
      box("thing", at, size, { placement: "free" }),
    ];
    for (const p of pieces) expect(restSetPieces([p])[0]!.dy).toBe(0);
    expect(restSetPieces([box("thing", at, size)], { placement: "free" })[0]!.dy).toBe(0);
    expect(restSetPieces([box("thing", at, size)], { water: {} })[0]!.dy).toBe(0);
    expect(restSetPieces([box("thing", at, size)], { enclosure: { type: "room" } })[0]!.dy).toBe(0);
    expect(restSetPieces([box("thing", at, size)], { holders: [{ x: 5, z: 0, reach: 0.6 }] })[0]!.dy).toBe(0);
  });

  test("a crate stacked mostly past the edge of the one below is reported unstable", () => {
    const rests = restSetPieces([box("crate", [0, 0, 0], [1, 1, 1]), box("top crate", [0.8, 1, 0], [1, 1, 1])]);
    expect(rests[1]!.unstableOn).toBe("crate");
  });
});
