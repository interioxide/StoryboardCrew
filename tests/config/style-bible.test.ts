import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, expect } from "vitest";
import { framesAtFps, loadStyleBible, safeZonePixels } from "../../src/config/styleBible.js";

test("loads channels/wizzy-en/style_bible.yaml as single source of truth", () => {
  const b = loadStyleBible("channels/wizzy-en/style_bible.yaml", true);
  expect(b.canvas).toEqual({ width: 1080, height: 1920, fps: 24, short_fps_export: 30 });
  expect(b.safe_zones).toEqual({ bottom: 0.2, right: 0.12, top: 0.08 });
  expect(b.character.host_enabled_by_default).toBe(false);
  expect(b.captions.font).toBe("Montserrat Black");
  expect(b.captions.max_words_on_screen).toBe(5);
  expect(b.captions.position_y_pct).toBeCloseTo(0.62, 2);
  expect(b.audio.integrated_lufs).toBe(-14);
  expect(b.audio.true_peak_dbtp).toBe(-1);
  expect(b.accessibility.max_flashes_per_second).toBe(3);
});

test("rejects pure #000000 or #FFFFFF in character palette", () => {
  const dir = mkdtempSync(join(tmpdir(), "sb-"));
  const badPath = join(dir, "bad.yaml");
  const raw = loadStyleBible("channels/wizzy-en/style_bible.yaml", true);
  const yamlText = JSON.stringify({
    ...raw,
    character: { ...raw.character, palette: { ...raw.character.palette, line: "#000000" } },
  });
  writeFileSync(badPath, yamlText);
  expect(() => loadStyleBible(badPath, true)).toThrow(/pure #000000/i);
});

test("framesAtFps and safeZonePixels convert style bible tokens accurately", () => {
  const b = loadStyleBible("channels/wizzy-en/style_bible.yaml", true);
  expect(framesAtFps(7, 30)).toBe(9);
  expect(framesAtFps(2, 24)).toBe(2);
  const sz = safeZonePixels(b);
  expect(sz.top).toBe(154);
  expect(sz.bottom).toBe(1536);
  expect(sz.right).toBe(950);
});
