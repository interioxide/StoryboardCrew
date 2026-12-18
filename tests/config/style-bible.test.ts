import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, expect } from "vitest";
import { framesAtFps, loadStyleBible, safeZonePixels } from "../../src/config/styleBible.js";

test("loads channels/wizzy-en/style_bible.yaml as single source of truth", () => {
  const b = loadStyleBible("channels/wizzy-en/style_bible.yaml", true);
  expect(b.canvas).toEqual({ width: 1080, height: 1920, fps: 30, short_fps_export: 30 });
  expect(b.timing_frames.transition_max).toBe(12);
  expect(b.camera).toMatchObject({ max_shakes_or_whips_per_10s: 1, emphasis_punch: true, push_speed_pct_per_s: [8, 20], eye_level_height: 1.7, fov_widen_deg: 8, max_move_kinds_per_video: 6 });
  expect(b.pacing).toMatchObject({ shot_avg_s: [2.5, 3.5], shot_max_s: 13, max_soft_transitions: 2 });
  expect(b.safe_zones).toEqual({ bottom: 0.2, right: 0.12, top: 0.08 });
  expect(b.captions.font).toBe("Poppins Black");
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
  expect(framesAtFps(9, 30)).toBe(9);
  expect(framesAtFps(7, 30, 24)).toBe(9);
  expect(framesAtFps(10, 24)).toBe(8);
  const sz = safeZonePixels(b);
  expect(sz.top).toBe(154);
  expect(sz.bottom).toBe(1536);
  expect(sz.right).toBe(950);
});

test("an older style bible with timing_frames_at_24fps still loads, as 24 fps timing", () => {
  const dir = mkdtempSync(join(tmpdir(), "sb-"));
  const raw = loadStyleBible("channels/wizzy-en/style_bible.yaml", true) as Record<string, unknown>;
  const { timing_frames, ...rest } = raw;
  const legacyPath = join(dir, "legacy.yaml");
  writeFileSync(legacyPath, JSON.stringify({ ...rest, timing_frames_at_24fps: { ...(timing_frames as object), transition_max: 10 } }));
  const b = loadStyleBible(legacyPath, true);
  expect(b.canvas.fps).toBe(24);
  expect(b.timing_frames.transition_max).toBe(10);
  expect(framesAtFps(b.timing_frames.transition_max, 30, b.canvas.fps)).toBe(13);
});

test("3D diorama render_flags default cleanly when omitted and reject invalid enum values", () => {
  const dir = mkdtempSync(join(tmpdir(), "sb-3d-"));
  const raw = loadStyleBible("channels/wizzy-en/style_bible.yaml", true);
  const { shading_mode: _s, ink_outlines: _i, contact_shadows: _c, ...legacyFlags } = raw.render_flags;

  const omittedPath = join(dir, "omitted.yaml");
  writeFileSync(omittedPath, JSON.stringify({ ...raw, render_flags: legacyFlags }));
  const loaded = loadStyleBible(omittedPath, true);
  expect(loaded.render_flags.shading_mode).toBe("pbr");
  expect(loaded.render_flags.ink_outlines).toBe("subtle");
  expect(loaded.render_flags.contact_shadows).toBe(true);

  const badShadingPath = join(dir, "bad-shading.yaml");
  writeFileSync(badShadingPath, JSON.stringify({ ...raw, render_flags: { ...raw.render_flags, shading_mode: "raytraced" } }));
  expect(() => loadStyleBible(badShadingPath, true)).toThrow(/shading_mode/i);

  const badOutlinesPath = join(dir, "bad-outlines.yaml");
  writeFileSync(badOutlinesPath, JSON.stringify({ ...raw, render_flags: { ...raw.render_flags, ink_outlines: "heavy" } }));
  expect(() => loadStyleBible(badOutlinesPath, true)).toThrow(/ink_outlines/i);
});

test("infographics section is required and read from the channel style bible", () => {
  const b = loadStyleBible("channels/wizzy-en/style_bible.yaml", true);
  expect(b.infographics.series_palette.length).toBeGreaterThanOrEqual(3);
  expect(b.infographics.depth).toBeGreaterThanOrEqual(0);
  const dir = mkdtempSync(join(tmpdir(), "sb-"));
  const p = join(dir, "no-infographics.yaml");
  const { infographics: _omit, ...rest } = b;
  writeFileSync(p, JSON.stringify(rest));
  expect(() => loadStyleBible(p, true)).toThrow(/infographics/);
});
