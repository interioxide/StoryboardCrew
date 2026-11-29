import { test, expect } from "vitest";
import { templateBoxes, castRegion, textScale } from "../../remotion/templates/boxes.js";
import { LAYOUT_9x16, layoutFor } from "../../src/render/layout.js";
import type { Region } from "../../src/render/types.js";

const WIDE = layoutFor("landscape-16x9");
const bottom = (r: Region) => r.top + r.height;
const right = (r: Region) => r.left + r.width;
const inFrame = (r: Region) => r.left >= 0 && r.top >= 0 && right(r) <= 1920 && bottom(r) <= 1080;

// Today's 9:16 geometry, read off the template JSX before this change (2026-11-29).
const HEADLINE = { top: 220, left: 60, width: 960, height: 220 };
const CONTENT = { top: 260, left: 80, width: 920, height: 660 };
const TO_CAPTIONS = 1330 - 220; // auto-height boxes reach down to the caption band
const PORTRAIT: Record<string, Record<string, Region>> = {
  timeline: {
    headline: HEADLINE, content: CONTENT,
    band: { top: 220, left: 60, width: 960, height: 260 },
    bandEvent0: { top: 220, left: 60, width: 240, height: 260 },
    bandEvent1: { top: 220, left: 300, width: 240, height: 260 },
    bandEvent2: { top: 220, left: 540, width: 240, height: 260 },
    bandEvent3: { top: 220, left: 780, width: 240, height: 260 },
    track: { top: 330, left: 80, width: 920, height: 520 },
    event0: { top: 330, left: 80, width: 230, height: 520 },
    event1: { top: 330, left: 310, width: 230, height: 520 },
    event2: { top: 330, left: 540, width: 230, height: 520 },
    event3: { top: 330, left: 770, width: 230, height: 520 },
  },
  "character-bullets": {
    headline: HEADLINE, content: CONTENT,
    list: { top: 220, left: 60, width: 960, height: TO_CAPTIONS },
    character: { top: 760, left: 0, width: 1080, height: 540 },
  },
  "comparison-split": {
    headline: HEADLINE, content: CONTENT,
    row: { top: 220, left: 40, width: 1000, height: TO_CAPTIONS },
    left: { top: 220, left: 40, width: 410, height: TO_CAPTIONS },
    right: { top: 220, left: 630, width: 410, height: TO_CAPTIONS },
  },
  "stat-pop": {
    headline: HEADLINE, content: CONTENT,
    band: { top: 220, left: 60, width: 960, height: TO_CAPTIONS },
  },
  "title-card": { headline: HEADLINE, content: CONTENT },
};

test("9:16 boxes are today's geometry", () => {
  for (const [t, boxes] of Object.entries(PORTRAIT)) expect(templateBoxes(t, LAYOUT_9x16, 4), t).toEqual(boxes);
  expect(templateBoxes("then-vs-now", LAYOUT_9x16)).toEqual(PORTRAIT["comparison-split"]);
  expect(castRegion("did-you-know", LAYOUT_9x16)).toEqual({ top: 760, left: 0, width: 1080, height: 540 });
  expect(textScale({ width: 1080, height: 1920 })).toBe(1);
});

test("16:9 Timeline: events on one horizontal line, spread across content", () => {
  const b = templateBoxes("timeline", WIDE, 4);
  const events = [0, 1, 2, 3].map(i => b[`event${i}`]!);
  expect(new Set(events.map(e => e.top)).size).toBe(1);
  for (let i = 1; i < 4; i++) expect(events[i]!.left).toBeGreaterThanOrEqual(right(events[i - 1]!));
  expect(events[0]!.left).toBe(WIDE.content.left);
  expect(right(events[3]!)).toBeCloseTo(right(WIDE.content));
  const band = [0, 1, 2, 3].map(i => b[`bandEvent${i}`]!);
  expect(new Set(band.map(e => e.top)).size).toBe(1);
});

test("16:9 CharacterBullets: character in the left third, bullets in the right two thirds", () => {
  const b = templateBoxes("character-bullets", WIDE);
  const c = WIDE.content;
  expect(right(b.character!)).toBeLessThanOrEqual(c.left + c.width / 3 + 1);
  expect(b.list!.left).toBeGreaterThanOrEqual(right(b.character!));
  expect(right(b.list!)).toBeLessThanOrEqual(right(c) + 1);
  expect(castRegion("character-bullets", WIDE)).toEqual(b.character);
});

test("16:9 Split: two halves side by side, same top, no x overlap", () => {
  for (const t of ["comparison-split", "then-vs-now"]) {
    const b = templateBoxes(t, WIDE);
    for (const [l, r] of [[b.left!, b.right!], [b.bandLeft!, b.bandRight!]]) {
      expect(l.top).toBe(r.top);
      expect(right(l)).toBeLessThanOrEqual(r.left);
      expect(l.width).toBe(r.width);
    }
    expect(b.divider!.left).toBeGreaterThanOrEqual(right(b.left!));
    expect(right(b.divider!)).toBeLessThanOrEqual(b.right!.left);
  }
});

test("16:9 StatPop: number in the left half, label in the right half", () => {
  const b = templateBoxes("stat-pop", WIDE);
  const mid = WIDE.content.left + WIDE.content.width / 2;
  expect(right(b.value!)).toBeLessThanOrEqual(mid);
  expect(b.label!.left).toBeGreaterThanOrEqual(mid);
  expect(b.value!.top).toBe(b.label!.top);
});

test("16:9 boxes stay in the frame and above the caption scrim", () => {
  const scrimTop = WIDE.captions.top - Math.ceil(WIDE.captions.height / 2);
  for (const t of ["timeline", "character-bullets", "comparison-split", "stat-pop", "title-card", "call-to-action", "host_plus_map"]) {
    for (const [name, r] of Object.entries(templateBoxes(t, WIDE))) {
      expect(inFrame(r), `${t}.${name}`).toBe(true);
      expect(bottom(r), `${t}.${name}`).toBeLessThanOrEqual(scrimTop);
    }
  }
  const cast = castRegion("did-you-know", WIDE);
  expect(inFrame(cast)).toBe(true);
  expect(bottom(cast)).toBeLessThanOrEqual(scrimTop);
  expect(cast.width).toBe(WIDE.content.width);
  expect(textScale({ width: 1920, height: 1080 })).toBe(1);
  expect(textScale({ width: 1280, height: 720 })).toBeCloseTo(720 / 1080);
});
