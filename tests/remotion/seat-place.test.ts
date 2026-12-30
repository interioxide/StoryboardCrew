import { describe, expect, test } from "vitest";
import { stageCast, withResolvedDressing } from "../../remotion/lib/stageCast.js";
import { carryOverCharacters, type PlannedCharacter } from "../../src/script/carryOver.js";
import { CharacterSpecSchema, Scene3dSchema, type Scene3dSpec } from "../../src/script/scriptJson.js";

const FRAMES = 150, FPS = 30;
const room = (over: object = {}): Scene3dSpec => Scene3dSchema.parse({ camera: "static",
  ground: { kind: "wood" }, enclosure: { type: "room" },
  setPieces: [{ name: "gov_desk", pos: [0, 0, -0.58], parts: [{ shape: "rounded-box", size: [2.4, 0.1, 1.1], pos: [0, 0.82, 0], color: "#4E301D" }] }],
  dressing: [{ kind: "chair", pos: [0, 0, -1.35] }],
  ...over,
}) as Scene3dSpec;
const person = (over: object): PlannedCharacter => CharacterSpecSchema.parse({ id: "ann", role: "leader", x: 0, z: -1.14, facing: "front", ...over }) as PlannedCharacter;

/** The one character's drawn position on every frame, and the furniture as laid out. */
function walk(scene: Scene3dSpec, c: PlannedCharacter, frames = FRAMES) {
  const set = withResolvedDressing(scene, [c]);
  const at = Array.from({ length: frames }, (_, f) => stageCast(set.scene3d, set.characters, f, f / (frames - 1), frames, FPS)[0]!);
  return { at, chair: set.scene3d.dressing!.find(d => d.kind === "chair")!, seat: set.characters[0]! };
}
const travel = (at: { x: number; z: number }[]) => Math.max(...at.map(p => Math.hypot(p.x - at[0]!.x, p.z - at[0]!.z)));

describe("people keep their place at a seat", () => {
  test("standing up at a desk steps in front of the chair, never behind or through it", () => {
    const { at, chair } = walk(room(), person({ action: "sit_write", reactions: [{ atPct: 0.4, action: "slam_desk" }] }));
    expect(travel(at)).toBeLessThan(0.35);
    for (const p of at) expect(p.z).toBeGreaterThan(chair.pos[2]);
    // Between the chair's front edge and the desk.
    expect(at.at(-1)!.z).toBeGreaterThan(chair.pos[2] + 0.35);
    expect(at.at(-1)!.z).toBeLessThan(-1.13);
  });
  test("sitting down again returns to the same spot", () => {
    const { at } = walk(room(), person({ action: "sit_talk", reactions: [{ atPct: 0.2, action: "slam_desk" }, { atPct: 0.6, action: "sit_talk" }] }));
    expect(at.at(-1)!.z).toBeCloseTo(at[0]!.z, 5);
    expect(travel(at)).toBeLessThan(0.35);
  });
  test("standing first and sitting later starts at the seat", () => {
    const { at, chair } = walk(room({ setPieces: [] }), person({ action: "standing", reactions: [{ atPct: 0.4, action: "sit_idle" }] }));
    expect(at[0]!.z).toBeGreaterThan(chair.pos[2] + 0.35);
    expect(travel(at)).toBeLessThan(0.35);
  });
  test("a turned chair is left on the side its sitter faces", () => {
    const { at } = walk(room({ setPieces: [], dressing: [{ kind: "chair", pos: [0, 0, 0], rotY: Math.PI / 2 }] }), person({ x: 0.21, z: 0, action: "sit_idle", reactions: [{ atPct: 0.4, action: "standing" }] }));
    expect(at.at(-1)!.x).toBeGreaterThan(0.4);
    expect(Math.abs(at.at(-1)!.z)).toBeLessThan(0.05);
  });
  test("someone who never sits is still kept off the furniture", () => {
    const { at, chair } = walk(room({ setPieces: [] }), person({ action: "standing" }));
    expect(Math.abs(at[0]!.z - chair.pos[2])).toBeGreaterThan(0.9);
  });
  test("other solid things still push a standing sitter aside", () => {
    const crate = { kind: "crate", pos: [0.55, 0, -0.85] };
    const { at } = walk(room({ setPieces: [], dressing: [{ kind: "chair", pos: [0, 0, -1.35] }, crate] }), person({ action: "sit_idle", reactions: [{ atPct: 0.4, action: "standing" }] }));
    expect(Math.hypot(at.at(-1)!.x - 0.55, at.at(-1)!.z + 0.85)).toBeGreaterThan(0.5);
  });
  test("no slide or jump across the cut, whether the next scene sits, stands or sets no position", () => {
    const first = person({ action: "sit_write", reactions: [{ atPct: 0.5, action: "slam_desk" }] });
    const next = [
      person({ action: "sit_read", continues: true }),
      person({ action: "slam_desk", continues: true }),
      CharacterSpecSchema.parse({ id: "ann", role: "leader", continues: true, action: "sit_read" }) as PlannedCharacter,
      CharacterSpecSchema.parse({ id: "ann", role: "leader", continues: true }) as PlannedCharacter,
    ];
    for (const second of next) {
      const scene3d = room();
      const cast = carryOverCharacters([{ characters: [first], durationSec: 5, scene3d }, { characters: [second], durationSec: 5, scene3d }]);
      const a = walk(scene3d, cast[0]![0]!), b = walk(scene3d, cast[1]![0]!);
      const end = a.at.at(-1)!, start = b.at[0]!;
      expect(Math.hypot(end.x - start.x, end.z - start.z)).toBeLessThan(0.05);
      expect(travel(b.at)).toBeLessThan(0.35);
      for (const p of b.at) expect(p.z).toBeGreaterThan(b.chair.pos[2]);
    }
  });
});
