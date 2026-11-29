import { test, expect } from "vitest";
import { readdirSync, existsSync } from "node:fs";
import { loadStyleBible, formatStyle } from "../../src/config/styleBible.js";
import { StyleBibleSchema } from "../../src/config/styleBibleTypes.js";

const wizzy = () => loadStyleBible("channels/wizzy-en/style_bible.yaml", true);

test("9:16 returns the top-level values", () => {
  const f = formatStyle(wizzy(), "short-9x16");
  expect(f.canvas).toEqual({ width: 1080, height: 1920 });
  expect(f.captions.position_y_pct).toBe(0.62);
});

test("16:9 without a formats block uses defaults", () => {
  const f = formatStyle(wizzy(), "landscape-16x9");
  expect(f.canvas).toEqual({ width: 1920, height: 1080 });
  expect(f.safe_zones).toEqual({ top: 0.05, bottom: 0.08, left: 0.04, right: 0.04 });
  expect(f.captions.position_y_pct).toBe(0.86);
  expect(f.headline_band.y).toEqual([60, 220]);
  expect(f.stage).toEqual({ top: 0, left: 0, width: 1920, height: 1080 });
  expect(f.hook_max_seconds).toBe(5);
});

test("16:9 override merges over defaults", () => {
  const sb = StyleBibleSchema.parse({
    ...wizzy(),
    formats: { "landscape-16x9": { captions: { position_y_pct: 0.8 } } },
  });
  const f = formatStyle(sb, "landscape-16x9");
  expect(f.captions.position_y_pct).toBe(0.8);
  expect(f.safe_zones.left).toBe(0.04);
  expect(f.canvas.width).toBe(1920);
});

test("every channel's style bible parses and has youtube_long", () => {
  for (const id of readdirSync("channels")) {
    const p = `channels/${id}/style_bible.yaml`;
    if (!existsSync(p)) continue;
    expect(() => loadStyleBible(p, true)).not.toThrow();
  }
  expect(wizzy().export.platforms.youtube_long).toEqual({ max_seconds: 3600, aspect: "16:9" });
});
