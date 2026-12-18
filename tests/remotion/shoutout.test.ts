import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { resolveShoutoutImages, shoutoutSlideState } from "../../remotion/lib/shoutout.js";
import { checkTemplateProps } from "../../src/render/templateProps.js";
import { stageShoutoutImages } from "../../src/render/shoutoutAssets.js";
import type { RenderPlan } from "../../src/render/types.js";
import { computeNarrationHash, narrationParts, parseScriptMd } from "../../src/script/scriptMd.js";

describe("resolveShoutoutImages", () => {
  test("reads single image, multiple images, and deduplicates", () => {
    expect(resolveShoutoutImages({ image: "profile.png" })).toEqual(["profile.png"]);
    expect(resolveShoutoutImages({ images: ["a.png", "b.png"] })).toEqual(["a.png", "b.png"]);
    expect(resolveShoutoutImages({ images: ["a.png", "b.png"], image: "a.png" })).toEqual(["a.png", "b.png"]);
    expect(resolveShoutoutImages({ images: ["  a.png  ", ""], image: "b.png" })).toEqual(["a.png", "b.png"]);
    expect(resolveShoutoutImages({})).toEqual([]);
  });
});

describe("shoutoutSlideState", () => {
  test("holds index 0 for a single screenshot", () => {
    expect(shoutoutSlideState(0, 90, 1, 3)).toEqual({ index: 0, localFrame: 0, slideDuration: 87, total: 1 });
    expect(shoutoutSlideState(50, 90, 1, 3)).toEqual({ index: 0, localFrame: 47, slideDuration: 87, total: 1 });
  });

  test("cycles sequentially across multiple screenshots with fresh localFrame per slide", () => {
    // 93 total frames, revealAt 3 -> 90 active frames -> 30 frames per slide (3 slides)
    expect(shoutoutSlideState(3, 93, 3, 3)).toMatchObject({ index: 0, localFrame: 0, total: 3 });
    expect(shoutoutSlideState(32, 93, 3, 3)).toMatchObject({ index: 0, localFrame: 29, total: 3 });
    expect(shoutoutSlideState(33, 93, 3, 3)).toMatchObject({ index: 1, localFrame: 0, total: 3 });
    expect(shoutoutSlideState(63, 93, 3, 3)).toMatchObject({ index: 2, localFrame: 0, total: 3 });
    expect(shoutoutSlideState(92, 93, 3, 3)).toMatchObject({ index: 2, localFrame: 29, total: 3 });
    // Clamps cleanly at the last slide even at/past scene end
    expect(shoutoutSlideState(120, 93, 3, 3)).toMatchObject({ index: 2, total: 3 });
  });
});

describe("checkTemplateProps for shoutout", () => {
  test("accepts single image, multiple images, and optional title; rejects empty props", () => {
    expect(checkTemplateProps("shoutout", { image: "p1.png" })).toEqual([]);
    expect(checkTemplateProps("shoutout", { images: ["p1.png", "p2.png"], title: "Shoutout!" })).toEqual([]);
    expect(checkTemplateProps("shoutout", {})).not.toEqual([]);
    expect(checkTemplateProps("shoutout", { images: [] })).not.toEqual([]);
  });
});

describe("parseScriptMd optional ## Shoutout", () => {
  const baseMd = [
    "# Script: Sample Topic",
    "Status: draft",
    "",
    "## Hook",
    "This strange rule changed everything.",
    "",
    "## Beats",
    "### b1",
    "Here is what actually happened.",
    "Sources: https://example.org/a",
    "",
    "## Outro",
    "Follow for more.",
  ].join("\n");

  test("omits shoutout by default without changing narrationParts", () => {
    const parsed = parseScriptMd(baseMd);
    expect(parsed.shoutout).toBeNull();
    expect(narrationParts(parsed)).toEqual([
      "This strange rule changed everything.",
      "Here is what actually happened.",
      "Follow for more.",
    ]);
  });

  test("parses ## Shoutout when explicitly included and hashes it", () => {
    const withShoutout = baseMd.replace("## Outro", "## Shoutout\nBig shoutout to Maria and Juan!\n\n## Outro");
    const base = parseScriptMd(baseMd);
    const parsed = parseScriptMd(withShoutout);
    expect(parsed.shoutout).toBe("Big shoutout to Maria and Juan!");
    expect(narrationParts(parsed)).toEqual([
      "This strange rule changed everything.",
      "Here is what actually happened.",
      "Big shoutout to Maria and Juan!",
      "Follow for more.",
    ]);
    expect(computeNarrationHash(parsed)).not.toBe(computeNarrationHash(base));
  });
});

describe("stageShoutoutImages", () => {
  test("copies single and multiple screenshots into publicDir/shoutouts and rewrites templateProps", () => {
    const root = mkdtempSync(join(tmpdir(), "shoutout-stage-"));
    try {
      const videoDir = join(root, "video");
      const publicDir = join(root, "pub");
      mkdirSync(videoDir, { recursive: true });
      mkdirSync(publicDir, { recursive: true });
      writeFileSync(join(videoDir, "first.png"), "png-1");
      writeFileSync(join(videoDir, "second.jpg"), "jpg-2");

      const plan = {
        scenes: [
          {
            id: "s5",
            role: "shoutout",
            template: "shoutout",
            templateProps: { images: ["first.png", "second.jpg"], title: "Shoutout!" },
          },
        ],
      } as unknown as RenderPlan;

      stageShoutoutImages(plan, videoDir, publicDir);

      expect(existsSync(join(publicDir, "shoutouts", "s5_0.png"))).toBe(true);
      expect(existsSync(join(publicDir, "shoutouts", "s5_1.jpg"))).toBe(true);
      expect(plan.scenes[0]!.templateProps).toEqual({
        images: ["shoutouts/s5_0.png", "shoutouts/s5_1.jpg"],
        title: "Shoutout!",
      });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
