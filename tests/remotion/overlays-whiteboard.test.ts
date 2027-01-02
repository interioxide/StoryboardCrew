import { expect, test } from "vitest";
import { crtSyncTwitchPx } from "../../remotion/lib/crt.js";
import { peakSimultaneousStrokes, scheduleWhiteboardStrokes, strokeProgressAt } from "../../remotion/lib/whiteboardSchedule.js";
import { DEFAULT_STYLE_BIBLE } from "../../remotion/lib/styleBible.js";
import { checkTemplateProps } from "../../src/render/templateProps.js";
import { SceneSchema } from "../../src/script/scriptJson.js";

test("comic_burst and crt fields validate on SceneSchema", () => {
  const parsed = SceneSchema.safeParse({
    id: "s1",
    role: "body",
    narration: "A sudden strike.",
    template: "title-card",
    pose: "idle",
    onScreenText: [],
    templateProps: { title: "Strike" },
    fx: ["comic_burst", "speed_lines"],
    crt: true,
  });
  expect(parsed.success).toBe(true);
});

test("CRT overlay is off by default in style bible and sync twitch is deterministic on cut frames 0..1", () => {
  expect(DEFAULT_STYLE_BIBLE.render_flags.crt_finish).toBe(false);
  expect(crtSyncTwitchPx(0)).toBe(4);
  expect(crtSyncTwitchPx(1)).toBe(-2);
  expect(crtSyncTwitchPx(2)).toBe(0);
  expect(crtSyncTwitchPx(30)).toBe(0);
});

test("whiteboard-sketch templateProps validate and stroke schedule enforces single-pen rule", () => {
  expect(checkTemplateProps("whiteboard-sketch", { title: "Battle Plan", items: ["Flank", "Breakthrough", "Rescue"] })).toEqual([]);
  expect(checkTemplateProps("whiteboard-sketch", { items: [] }).length).toBeGreaterThan(0);

  const strokes = scheduleWhiteboardStrokes(
    [{ id: "title" }, { id: "b0", weight: 1.2 }, { id: "a0", weight: 0.6 }, { id: "b1", weight: 1.2 }],
    120,
  );
  expect(strokes).toHaveLength(4);
  expect(peakSimultaneousStrokes(strokes, 120)).toBeLessThanOrEqual(1);
  expect(strokeProgressAt(strokes[0]!, 0)).toBe(0);
  expect(strokeProgressAt(strokes[3]!, 119)).toBe(1);
});
