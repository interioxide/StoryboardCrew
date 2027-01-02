import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { loadStyleBible } from "../../src/config/styleBible.js";
import { LAYOUT_9x16, layoutFor } from "../../src/render/layout.js";
import { INFOGRAPHIC_TEMPLATES, resolveInfographicTiming, type TimingInput } from "../../remotion/lib/infographicTimeline.js";
import { showsInfographicCredit, templateDraws } from "../../remotion/lib/templateGate.js";
import { countUp, enterProgress, exitProgress, formatCount, parseStat, springIn } from "../../remotion/infographics/motion.js";
import { contentRegion, fitGrid, inside, maxDriftScale, safeRegion, stageMotion, transformBox } from "../../remotion/infographics/layout.js";
import { pieAngles, stackSeries, valueAxis } from "../../remotion/infographics/scale.js";
import {
  arrowWindows,
  axisChartLayout,
  axisHighlightAnchor,
  clampLabelX,
  estimateTextWidth,
  fillFrame,
  gaugeAngle,
  layoutCalloutBubble,
  raceValues,
  rankingRaceColumns,
  ranks,
  seriesColor,
  timelineReach,
} from "../../remotion/infographics/templateMath.js";

const bible = loadStyleBible("channels/wizzy-en/style_bible.yaml", true);
const ig = bible.infographics;
const fps = 30;

describe("motion kit", () => {
  test("is deterministic and silent before its start", () => {
    for (const f of [0, 5, 9]) {
      expect(springIn(f, 10, fps, ig.spring.enter)).toBe(0);
      expect(enterProgress(f, 10, 14)).toBe(0);
      expect(countUp(f, 10, 30, 0, 72)).toBe(0);
    }
    expect(springIn(25, 10, fps, ig.spring.enter)).toBe(springIn(25, 10, fps, ig.spring.enter));
    expect(stageMotion(37, fps, bible)).toEqual(stageMotion(37, fps, bible));
  });

  test("counters land exactly on their value", () => {
    expect(countUp(40, 10, 30, 0, 72)).toBe(72);
    expect(countUp(40, 10, 30, 0, 1234.5)).toBe(1234.5);
    expect(formatCount(1234.5, 1234.5, { prefix: "$", suffix: "M" })).toBe("$1,234.5M");
    expect(parseStat("$5.2T")).toEqual({ prefix: "$", value: 5.2, suffix: "T", decimals: 1 });
    expect(parseStat("72%")).toMatchObject({ value: 72, suffix: "%" });
    expect(parseStat("Half")).toBeNull();
  });

  test("exit runs only inside its window", () => {
    expect(exitProgress(50, null, 8)).toBe(0);
    expect(exitProgress(91, 92, 8)).toBe(0);
    expect(exitProgress(100, 92, 8)).toBe(1);
  });
});

describe("scales", () => {
  test("axis ticks are rounded and cover the data", () => {
    const { ticks, domain } = valueAxis([3.7, 41, 18], [400, 0], 4);
    expect(domain[1]).toBeGreaterThanOrEqual(41);
    for (const t of ticks) expect(Number.isInteger(t / 5) || Number.isInteger(t)).toBe(true);
  });
  test("stacked totals equal the sum of their values", () => {
    const st = stackSeries([[1, 2, 3], [4, 5, 6], [7, 8, 9]]);
    expect(st[2]!.map(v => v[1])).toEqual([12, 15, 18]);
  });
  test("pie angles keep data order and close the circle", () => {
    const a = pieAngles([1, 1, 2]);
    expect(a[0]!.start).toBe(0);
    expect(a.at(-1)!.end).toBeCloseTo(2 * Math.PI, 6);
  });
});

describe("stage", () => {
  test("drift never stops", () => {
    let prev = stageMotion(0, fps, bible);
    for (let f = 1; f < 400; f++) {
      const m = stageMotion(f, fps, bible);
      expect(m.scale !== prev.scale || m.tx !== prev.tx).toBe(true);
      prev = m;
    }
  });
  test("depth 0 gives zero parallax and sway", () => {
    const flat = { ...bible, infographics: { ...ig, depth: 0 } };
    const m = stageMotion(45, fps, flat);
    expect([m.tx, m.ty, m.bg.x, m.bg.y, m.mid.x, m.mid.y].every(v => Math.abs(v) < 1e-9)).toBe(true);
  });
  test.each([["9:16", LAYOUT_9x16, 1080, 1920], ["16:9", layoutFor("landscape-16x9"), 1920, 1080]] as const)(
    "content stays inside the safe region at maximum drift (%s)",
    (_n, layout, w, h) => {
      const durationFrames = 13 * fps;
      const safe = safeRegion(layout, w, h, bible);
      const content = contentRegion(safe, maxDriftScale(durationFrames, fps, bible), ig.depth);
      // A 6-label × 3-series chart fills the whole content box.
      for (let f = 0; f <= durationFrames; f += 7) {
        const m = stageMotion(f, fps, bible);
        expect(inside(transformBox(content, content, m), safe)).toBe(true);
      }
      expect(safe.top + safe.height).toBeLessThanOrEqual(layout.captions.top);
      if (layout.orientation === "portrait") expect(safe.left + safe.width).toBeLessThanOrEqual(w * (1 - bible.safe_zones.right));
    },
  );
  test("pictogram grid fits 100 icons", () => {
    const g = fitGrid(100, 760, 520);
    expect(g.cols * g.rows).toBeGreaterThanOrEqual(100);
    expect(g.cols * g.cell).toBeLessThanOrEqual(760 + 1e-6);
    expect(g.rows * g.cell).toBeLessThanOrEqual(520 + 1e-6);
  });
});

describe("element timing", () => {
  const words = Array.from({ length: 20 }, (_, i) => i * 10);
  const base = (template: string, props: Record<string, unknown>, extra: Partial<TimingInput> = {}): TimingInput => ({
    template, props, revealFrame: 6, audioFrames: 200, durationFrames: 220,
    wordFrame: w => words[w] ?? null, staggerFrames: 5, enterFrames: 14, countUpFrames: 30, exitFrames: 8, ...extra,
  });
  test("a bar lands on its word", () => {
    const t = resolveInfographicTiming(base("data-chart", { chartType: "bar", labels: ["a", "b", "c"], labelAtWords: [undefined, undefined, 7] }));
    expect(t.elements["item:2"]).toBe(70);
    expect(t.elements["item:0"]).toBe(6);
    expect(t.elements["item:1"]).toBe(11);
  });
  test("defaults follow the reveal frame (revealAtWord), never before it", () => {
    const t = resolveInfographicTiming(base("size_comparison", {}, { revealFrame: 40 }));
    expect(t.elements.value).toBe(40);
    const early = resolveInfographicTiming(base("timeline", { events: [{ atWord: 0 }, {}, {}] }, { revealFrame: 40 }));
    expect(Object.values(early.elements).every(f => f >= 40)).toBe(true);
  });
  test("exit ends before the last frame, skipped when the next scene joins", () => {
    const t = resolveInfographicTiming(base("gauge", {}));
    expect(t.exitStart).toBe(212);
    expect(t.exitStart! + 8).toBeLessThanOrEqual(220);
    expect(resolveInfographicTiming(base("gauge", {}, { nextJoined: true })).exitStart).toBeNull();
  });
  test("spread templates step through the narration in order", () => {
    const t = resolveInfographicTiming(base("process-flow", { steps: [{}, {}, {}, {}] }));
    const f = [0, 1, 2, 3].map(i => t.elements[`step:${i}`]!);
    expect(f).toEqual([...f].sort((a, b) => a - b));
    expect(f[3]! - f[0]!).toBeGreaterThan(60);
  });
});

describe("template gating", () => {
  const g = (o: Partial<Parameters<typeof templateDraws>[0]>) => templateDraws({ template: "data-chart", role: "body", captionsOnly: true, cinematic: true, ...o });
  test("infographic templates always draw, in every overlay mode and presentation", () => {
    for (const t of INFOGRAPHIC_TEMPLATES)
      for (const captionsOnly of [true, false])
        for (const cinematic of [true, false])
          for (const role of ["hook", "body"]) expect(templateDraws({ template: t, role, captionsOnly, cinematic })).toBe(true);
  });
  test("captions-only draws only closing cards and infographics", () => {
    expect(g({})).toBe(true);
    expect(g({ template: "title-card" })).toBe(false);
    expect(g({ template: "character-bullets" })).toBe(false);
    expect(g({ template: "call-to-action", role: "outro" })).toBe(true);
  });
  test("full + cinematic keeps the old allow-list plus the new templates", () => {
    const full = (template: string, role = "body") => templateDraws({ template, role, captionsOnly: false, cinematic: true });
    for (const t of ["data-chart", "size_comparison", "full_cutaway", "host_plus_map", "gauge", "pictogram", "ranking-race", "process-flow"]) expect(full(t)).toBe(true);
    expect(full("character-bullets")).toBe(false);
    expect(full("title-card", "hook")).toBe(true);
  });
  test("full + non-cinematic draws every template", () => {
    for (const t of INFOGRAPHIC_TEMPLATES) expect(templateDraws({ template: t, role: "body", captionsOnly: false, cinematic: false })).toBe(true);
  });
  test("infographic credit is drawn in captions-only when the video shows source credits", () => {
    const gate = { template: "data-chart", role: "body", captionsOnly: true, cinematic: true };
    expect(showsInfographicCredit(gate, "Source: World Bank")).toBe(true);
    expect(showsInfographicCredit(gate, undefined)).toBe(false);
    expect(showsInfographicCredit({ ...gate, captionsOnly: false }, "Source: X")).toBe(false);
    expect(showsInfographicCredit({ ...gate, template: "title-card" }, "Source: X")).toBe(false);
  });
});

describe("icons", () => {
  test("config list and component map match", () => {
    const names = Object.keys((JSON.parse(readFileSync("config/infographic-icons.json", "utf8")) as { icons: Record<string, string> }).icons).sort();
    const src = readFileSync("remotion/infographics/icons.tsx", "utf8");
    const mapped = [...src.matchAll(/^  "([a-z-]+)": (\w+)Icon,$/gm)].map(m => m[1]).sort();
    expect(mapped).toEqual(names);
  });
});

describe("template math", () => {
  test("gauge sweeps to value / max", () => {
    expect(gaugeAngle(1, 72, 100, "ring")).toBeCloseTo(0.72 * 2 * Math.PI, 9);
    expect(gaugeAngle(1, 50, 100, "semicircle")).toBeCloseTo(0, 9);
    expect(gaugeAngle(0, 72, 100, "ring")).toBe(0);
  });
  test("ranking race order at each settled step matches the sorted values", () => {
    const items = [
      { name: "A", values: [10, 12, 30] },
      { name: "B", values: [8, 20, 25] },
      { name: "C", values: [5, 6, 40] },
    ];
    const steps = [10, 60, 110];
    for (let k = 0; k < steps.length; k++) {
      const v = raceValues(steps[k]! + 40, steps, items, 30, 30);
      expect(v).toEqual(items.map(i => i.values[k]));
      const expected = ranks(items.map(i => i.values[k]!));
      expect(ranks(v)).toEqual(expected);
    }
  });
  test("process-flow arrows draw between steps, in order", () => {
    const w = arrowWindows([10, 40, 70, 100], 14);
    expect(w).toHaveLength(3);
    w.forEach((a, k) => {
      expect(a.start).toBeGreaterThanOrEqual([10, 40, 70][k]!);
      expect(a.end).toBe([40, 70, 100][k]);
    });
  });
  test("timeline line reaches each event exactly on its frame", () => {
    const ef = [20, 50, 80, 110];
    ef.forEach((f, i) => expect(timelineReach(f, 5, ef, 20)).toBeCloseTo((i + 0.5) / 4, 9));
    expect(timelineReach(4, 5, ef, 20)).toBe(0);
  });
  test("pictogram fills exactly `count` icons, then the highlight group", () => {
    const g = { total: 100, count: 1, highlightCount: 3, gridAt: 10, highlightAt: 60 };
    const filled = Array.from({ length: 100 }, (_, i) => fillFrame(i, g, 30)).filter(f => f !== null);
    expect(filled).toHaveLength(4);
    expect(fillFrame(0, g, 30)).toBe(10);
    expect(fillFrame(1, g, 30)).toBeGreaterThanOrEqual(60);
  });
});

test("series colors come from each channel's own style bible; a prop color overrides", () => {
  const other = { ...ig, series_palette: ["#112233", "#445566", "#778899"] };
  expect(seriesColor(ig, 0)).toBe(ig.series_palette[0]);
  expect(seriesColor(other, 0)).toBe("#112233");
  expect(seriesColor(ig, 0)).not.toBe(seriesColor(other, 0));
  expect(seriesColor(other, 1, "#ABCDEF")).toBe("#ABCDEF");
});

test("an untitled portrait card starts below the channel watermark; landscape and no-logo bodies are unchanged", async () => {
  const { clearWatermark, watermarkBottom } = await import("../../remotion/infographics/layout.ts");
  const body = { left: 70, top: 200, width: 940, height: 1100 };
  const cleared = clearWatermark(body, 1080, true, false);
  expect(cleared.top).toBe(watermarkBottom(1080));
  expect(cleared.top + cleared.height).toBe(body.top + body.height);
  expect(clearWatermark(body, 1080, false, false)).toEqual(body);
  expect(clearWatermark(body, 1920, true, true)).toEqual(body);
});

describe("callout & label clipping prevention", () => {
  test("layoutCalloutBubble keeps the s3 right-edge callout strictly inside card bounds", () => {
    const bounds = { left: 0, top: 0, right: 836, bottom: 800 };
    const l = layoutCalloutBubble({ x: 755, y: 207, text: "+28.2% -> ₱195K real", s: 1, bounds });
    expect(l.above).toBe(true);
    expect(l.boxX).toBeGreaterThanOrEqual(bounds.left);
    expect(l.boxX + l.width).toBeLessThanOrEqual(bounds.right);
    expect(l.boxY).toBeGreaterThanOrEqual(bounds.top);
    expect(l.boxY + l.height).toBeLessThanOrEqual(bounds.bottom);
    expect(l.pointer.baseLeftX).toBeGreaterThanOrEqual(l.boxX);
    expect(l.pointer.baseRightX).toBeLessThanOrEqual(l.boxX + l.width);
    expect(l.pointer.tipX).toBe(755);
  });

  test("layoutCalloutBubble clamps far-left points and keeps pointer attached", () => {
    const bounds = { left: 0, top: 0, right: 836, bottom: 800 };
    const l = layoutCalloutBubble({ x: 20, y: 260, text: "+28.2% -> ₱195K real", s: 1, bounds });
    expect(l.boxX).toBeGreaterThanOrEqual(bounds.left);
    expect(l.boxX + l.width).toBeLessThanOrEqual(bounds.right);
    expect(l.pointer.baseLeftX).toBeGreaterThanOrEqual(l.boxX);
    expect(l.pointer.baseRightX).toBeLessThanOrEqual(l.boxX + l.width);
    expect(l.pointer.tipX).toBe(20);
  });

  test("layoutCalloutBubble flips vertically near top and bottom edges", () => {
    const bounds = { left: 0, top: 0, right: 836, bottom: 800 };
    const top = layoutCalloutBubble({ x: 400, y: 30, text: "Peak", s: 1, bounds, above: true });
    expect(top.above).toBe(false);
    expect(top.boxY).toBeGreaterThanOrEqual(bounds.top);
    expect(top.boxY + top.height).toBeLessThanOrEqual(bounds.bottom);

    const bot = layoutCalloutBubble({ x: 400, y: 785, text: "Low", s: 1, bounds, above: false });
    expect(bot.above).toBe(true);
    expect(bot.boxY).toBeGreaterThanOrEqual(bounds.top);
    expect(bot.boxY + bot.height).toBeLessThanOrEqual(bounds.bottom);
  });

  test("layoutCalloutBubble shrinks font size for very long notes and stays inside bounds", () => {
    const bounds = { left: 0, top: 0, right: 836, bottom: 800 };
    const longText = "This callout note is sixty characters long for stress test!!";
    const l = layoutCalloutBubble({ x: 500, y: 300, text: longText, s: 1, bounds });
    expect(l.fontSize).toBeLessThan(28);
    expect(l.boxX).toBeGreaterThanOrEqual(bounds.left);
    expect(l.boxX + l.width).toBeLessThanOrEqual(bounds.right);
    expect(estimateTextWidth(longText, l.fontSize, 900)).toBeLessThanOrEqual(l.width);
  });

  test("layoutCalloutBubble contains all 4 extreme corners in pie-chart centered coordinates", () => {
    const bounds = { left: -400, top: -300, right: 400, bottom: 300 };
    const corners: [number, number, boolean][] = [
      [-360, -260, true],
      [360, -260, true],
      [-360, 260, false],
      [360, 260, false],
    ];
    for (const [x, y, above] of corners) {
      const l = layoutCalloutBubble({ x, y, text: "+28.2% -> ₱195K real", s: 1, bounds, above });
      expect(l.boxX).toBeGreaterThanOrEqual(bounds.left);
      expect(l.boxX + l.width).toBeLessThanOrEqual(bounds.right);
      expect(l.boxY).toBeGreaterThanOrEqual(bounds.top);
      expect(l.boxY + l.height).toBeLessThanOrEqual(bounds.bottom);
    }
  });

  test("axisChartLayout and axisHighlightAnchor clear top endpoint labels and widen axisW for wide ticks", () => {
    const layout = axisChartLayout({
      w: 836,
      h: 800,
      s: 1,
      seriesCount: 1,
      tickLabels: ["0", "50", "100", "150"],
      hasHighlight: true,
      lineChart: true,
    });
    const pointY = layout.plot.y;
    const { tipY, flipOffsetY } = axisHighlightAnchor({ pointY, s: 1, lineChart: true, stacked: false, isLastPoint: true });
    expect(tipY).toBeLessThanOrEqual(pointY - 54);
    const l = layoutCalloutBubble({
      x: layout.plot.x + layout.plot.w - 40,
      y: tipY,
      flipOffsetY,
      text: "+28.2% -> ₱195K real",
      s: 1,
      bounds: { left: 0, top: 0, right: 836, bottom: 800 },
    });
    expect(l.boxX).toBeGreaterThanOrEqual(0);
    expect(l.boxX + l.width).toBeLessThanOrEqual(836);
    expect(l.boxY).toBeGreaterThanOrEqual(0);
    expect(l.boxY + l.height).toBeLessThanOrEqual(pointY - 48);

    const wideTicks = axisChartLayout({
      w: 836,
      h: 800,
      s: 1,
      seriesCount: 1,
      tickLabels: ["₱0", "₱100K", "₱250K"],
      hasHighlight: false,
      lineChart: false,
    });
    expect(wideTicks.axisW).toBeGreaterThan(84);
  });

  test("clampLabelX keeps wide endpoint labels inside [0, w]", () => {
    const text = "₱250,000";
    const fs = 28;
    const w = 836;
    const clamped = clampLabelX(820, text, fs, w, 900);
    const halfW = estimateTextWidth(text, fs, 900) / 2;
    expect(clamped + halfW).toBeLessThanOrEqual(w);
    expect(clamped - halfW).toBeGreaterThanOrEqual(0);
  });

  test("rankingRaceColumns widens valueColW for wide formatted values so labels stay inside w", () => {
    const w = 836;
    const formattedValues = ["125.5M km²"];
    const cols = rankingRaceColumns({ w, s: 1, barH: 80, formattedValues });
    const valW = estimateTextWidth(formattedValues[0]!, cols.valueFontSize, 900);
    expect(cols.nameW + cols.trackW + 12 + valW).toBeLessThanOrEqual(w);
  });
});
