import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { expect, test } from "vitest";
import { stagePhotoHeads } from "../../src/render/photoHeadAssets.js";
import type { RenderPlan } from "../../src/render/types.js";
import { photoHeadErrors } from "../../src/script/checks.js";
import { CharacterAppearanceSchema } from "../../src/script/scriptJson.js";

test("CharacterAppearanceSchema accepts valid photoHead and omits by default", () => {
  const plain = CharacterAppearanceSchema.parse({});
  expect(plain.photoHead).toBeUndefined();
  const withPhoto = CharacterAppearanceSchema.parse({
    photoHead: { src: "heads/rizal.png", scale: 1.1, offsetY: 0.02, flipX: false, outline: true, anchorY: 0.1 },
  });
  expect(withPhoto.photoHead).toEqual({
    src: "heads/rizal.png", scale: 1.1, offsetY: 0.02, flipX: false, outline: true, anchorY: 0.1,
  });
  expect(() => CharacterAppearanceSchema.parse({ photoHead: { src: "heads/rizal.png", scale: 5 } })).toThrow();
});

test("photoHeadErrors rejects remote URLs, non-PNGs, missing files, and unlicensed shared assets", () => {
  const scenes = [
    {
      id: "s1",
      characters: [
        { id: "remote", appearance: { photoHead: { src: "https://example.com/face.png" } } },
        { id: "jpg", appearance: { photoHead: { src: "heads/face.jpg" } } },
        { id: "missing", appearance: { photoHead: { src: "heads/missing.png" } } },
        { id: "unlicensed", appearance: { photoHead: { src: "assets/images/face.png" } } },
        { id: "ok", appearance: { photoHead: { src: "heads/ok.png" } } },
        { id: "licensed", appearance: { photoHead: { src: "assets/images/licensed.png" } } },
      ],
    },
  ];
  const existing = new Set(["videos/ch/v/heads/ok.png", "assets/images/face.png", "assets/images/licensed.png"]);
  const licensed = new Set(["assets/images/licensed.png"]);
  const errs = photoHeadErrors(scenes, {
    exists: p => existing.has(p),
    videoDir: "videos/ch/v",
    licensedPaths: licensed,
  });
  expect(errs).toHaveLength(4);
  expect(errs[0]).toMatch(/remote URL/i);
  expect(errs[1]).toMatch(/\.png/i);
  expect(errs[2]).toMatch(/missing/i);
  expect(errs[3]).toMatch(/no license entry/i);
});

test("stagePhotoHeads copies PNGs into publicDir/heads and hydrates scene.photoHeadMeta", async () => {
  const videoDir = mkdtempSync(join(tmpdir(), "ph-video-"));
  const pubDir = mkdtempSync(join(tmpdir(), "ph-pub-"));
  mkdirSync(join(videoDir, "heads"), { recursive: true });
  await sharp({ create: { width: 200, height: 260, channels: 4, background: { r: 255, g: 200, b: 180, alpha: 1 } } })
    .png()
    .toFile(join(videoDir, "heads", "rizal.png"));
  writeFileSync(join(videoDir, "heads", "manifest.json"), JSON.stringify({
    heads: [{ id: "rizal", file: "heads/rizal.png", width: 200, height: 260, anchorY: 0.12 }],
  }));

  const plan = {
    scenes: [
      {
        id: "s1",
        characters: [
          { id: "rizal", appearance: { photoHead: { src: "heads/rizal.png" } } },
        ],
      },
    ],
  } as unknown as RenderPlan;

  stagePhotoHeads(plan, videoDir, pubDir);
  expect(existsSync(join(pubDir, "heads", "rizal.png"))).toBe(true);
  expect(plan.scenes[0]!.characters[0]!.appearance?.photoHead?.src).toBe("heads/rizal.png");
  expect(plan.scenes[0]!.photoHeadMeta?.rizal).toEqual({ width: 200, height: 260, anchorY: 0.12 });
});

test("photoHead.variants: schema accepts known names only", () => {
  const parse = (variants: unknown) => CharacterAppearanceSchema.safeParse({ photoHead: { src: "heads/a.png", variants } });
  expect(parse({ happy: { src: "heads/a_happy.png", scale: 1.1 }, left: { src: "heads/a_left.png" } }).success).toBe(true);
  expect(parse({ crying: { src: "heads/a_crying.png" } }).success).toBe(false);
  expect(parse({ happy: {} }).success).toBe(false);
});

test("photoHeadErrors names the bad variant", () => {
  const errs = photoHeadErrors([{ id: "s1", characters: [{ id: "jane", appearance: { photoHead: { src: "heads/a.png", variants: {
    happy: { src: "https://example.com/x.png" }, serious: { src: "heads/x.jpg" }, shocked: { src: "heads/gone.png" },
    left: { src: "assets/images/free.png" }, right: { src: "heads/a.png" },
  } } } }] }], { videoDir: "v", exists: p => p === "v/heads/a.png" || p === "assets/images/free.png", licensedPaths: new Set() });
  expect(errs).toHaveLength(4);
  for (const name of ["happy", "serious", "shocked", "left"]) {
    expect(errs.some(e => e.includes("s1") && e.includes("jane") && e.includes(`variants.${name}`)), name).toBe(true);
  }
});

test("stagePhotoHeads stages variants with their own metadata and drops unresolvable ones", async () => {
  const videoDir = mkdtempSync(join(tmpdir(), "ph-var-"));
  const pubDir = mkdtempSync(join(tmpdir(), "ph-var-pub-"));
  mkdirSync(join(videoDir, "heads"), { recursive: true });
  for (const [f, w] of [["a", 20], ["a_happy", 30]] as const) {
    await sharp({ create: { width: w, height: 40, channels: 4, background: "#888888" } }).png().toFile(join(videoDir, "heads", `${f}.png`));
  }
  const plan = { scenes: [{ characters: [{ id: "jane", appearance: { photoHead: { src: "heads/a.png", variants: {
    happy: { src: "heads/a_happy.png", anchorY: 0.2 }, left: { src: "heads/gone.png" },
  } } } }] }] } as unknown as Parameters<typeof stagePhotoHeads>[0];
  stagePhotoHeads(plan, videoDir, pubDir);
  expect(existsSync(join(pubDir, "heads", "a_happy.png"))).toBe(true);
  expect(plan.scenes[0]!.characters[0]!.appearance!.photoHead!.variants).toEqual({ happy: { src: "heads/a_happy.png", anchorY: 0.2 } });
  expect(plan.scenes[0]!.photoHeadMeta!.jane).toEqual({ width: 20, height: 40, anchorY: 0.08, variants: { happy: { width: 30, height: 40, anchorY: 0.2 } } });
});
