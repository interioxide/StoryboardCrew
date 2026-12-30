import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Vfx3dSchema } from "../../src/script/scriptJson.js";

const ROOT = "remotion/three";
const files = [...readdirSync(ROOT).map(f => f), ...readdirSync(join(ROOT, "dressing")).map(f => `dressing/${f}`)].filter(f => f.endsWith(".tsx")).map(f => f.slice(0, -4));
const text = (f: string) => readFileSync(join(ROOT, `${f}.tsx`), "utf8");
const count = (f: string, tag: RegExp) => text(f).match(tag)?.length ?? 0;

/** Drawn on purpose in every look: people and what they wear or hold, and flat effects over the picture. */
const PEOPLE = ["Character2D3D", "CharacterAppearanceLayers", "ProfileParts", "PhotoHead2D", "FaceFx3D", "HeldGift2D", "ColaBottle2D"];
/** These draw something else in the realistic look. */
const SWITCHED = ["Vfx3D", "Water3D", "Environments", "materials"];
/**
 * Unlit materials keep their colour in any light, so on an ordinary object they look like a sticker. How many each file
 * has, all looked at: lamps, screens, windows, sky, eyes, glow, documents (tinted by the scene) and lines.
 */
const UNLIT: Record<string, number> = {
  AnatomyProps3D: 2,
  Animals3D: 17,
  ContactShadow: 1,
  Crocodile3D: 8,
  Desk3D: 3,
  Document3D: 19,
  DrawnPart: 1,
  ExtraProps3D: 18,
  Grain3D: 3,
  InteriorWindows3D: 11,
  LibraryObject3D: 1,
  LightShafts3D: 1,
  Practicals: 4,
  Projectiles3D: 5,
  Props3D: 10,
  Scene3D: 3,
  SetPieces: 3,
  SpaceProps3D: 3,
  UnderwaterProps3D: 4,
  VehicleInteriors3D: 21,
  Vehicles3D: 1,
  Watercraft3D: 1,
  "dressing/furniture": 1,
  "dressing/outdoor": 3,
  "dressing/wall": 2,
};

describe("every object follows the realistic look", () => {
  it("has no unlit or cartoon material that was not looked at", () => {
    const found = Object.fromEntries(files.filter(f => ![...PEOPLE, ...SWITCHED].includes(f))
      .map(f => [f, count(f, /<mesh(Basic|Toon|Lambert)Material/g)]).filter(([, n]) => n));
    expect(found, "use SurfaceMaterial or meshStandardMaterial; if it really gives its own light, raise the count here").toEqual(UNLIT);
  });
  it("draws every kind of effect, or keeps it drawn on purpose", () => {
    const src = text("realistic/Effects");
    const drawn = /DRAWN = new Set[^(]*\(\[([^\]]*)\]/.exec(src)![1]!;
    const own = src.slice(src.indexOf("const EFFECT"));
    const missing = Vfx3dSchema.shape.kind.options.filter(k => !drawn.includes(`"${k}"`) && !new RegExp(`^  "?${k}"?: `, "m").test(own));
    expect(missing).toEqual([]);
  });
});
