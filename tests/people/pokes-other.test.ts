import { describe, expect, it } from "vitest";
import { bone } from "../../remotion/lib/people/rig.js";
import { dress, type Dressed } from "../../remotion/lib/people/wardrobe/dress.js";
import { BODIES, checkSlots, UPRIGHT, wearing, worst } from "./pokes.js";
checkSlots(["lowerClothing", "outerwear", "footwear"]);

describe("the check itself", () => {
  const [, s] = BODIES[0], good = dress(s, wearing("upperClothing", "t-shirt")), bad = (change: (d: Dressed) => Dressed) => worst(s, change(good), UPRIGHT).map(p => p.cloth);
  it("fails a shirt that does not move with the arms", () => {
    expect(worst(s, good, UPRIGHT)).toEqual([]);
    const stiff = (d: Dressed): Dressed => ({ ...d, covers: [], pieces: d.pieces.map(p => (p.form === "fitted" && p.name === "t-shirt" ? { ...p, skin: { ...p.skin, boneIndex: new Uint8Array(p.skin.boneIndex.length).fill(bone("spine02")), boneWeight: new Float32Array(p.skin.boneWeight.length).fill(0.25) } } : p)) });
    expect(bad(stiff)).toContain("t-shirt");
  }, 30_000);
  it("fails a tail cut too narrow for what is under it", () => {
    const tight = (d: Dressed): Dressed => ({ ...d, pieces: d.pieces.map(p => (p.form === "hanging" ? { ...p, drape: { ...p.drape, room: undefined, girth: undefined, ease: -0.05, flare: -0.05 } as never } : p)) });
    expect(bad(tight)).toContain("t-shirt tail");
  }, 30_000);
});
