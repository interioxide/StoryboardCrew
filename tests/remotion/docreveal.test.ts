import { describe, expect, test } from "vitest";
import {
  blendPlacement, cameraBasis, DOC_ASPECT, docLayout, docStateAt, docTimeline, lineHeightOnScreen,
  heldSheetPoint, macroPlacement, pushedPose, sheetInBothHands, sheetHold, readPlacement, READ_DISTANCE, startPlacement, type CameraPoseLike, type DocRevealConfig,
} from "../../remotion/lib/docReveal.js";
import { DEFAULT_STYLE_BIBLE } from "../../remotion/lib/styleBible.js";
import { DocRevealSchema, Scene3dSchema, type DocRevealSpec } from "../../src/script/scriptJson.js";
import { docRevealErrors, docRevealWarnings } from "../../src/script/checks.js";
import { giveDocumentToHolder, writeHeldDocument } from "../../src/render/plan.js";

const cfg: DocRevealConfig = { ...DEFAULT_STYLE_BIBLE.document_reveal, captionTopPct: 1330 / 1920, safeTopPct: 0.08 };
const pose: CameraPoseLike = { pos: [0, 1.7, 8], lookAt: [0, 1.5, 0], up: [0, 1, 0], fov: 40, roll: 0 };

const spec = (over: Partial<DocRevealSpec> = {}): DocRevealSpec => DocRevealSchema.parse({
  atPct: 0.1,
  style: "push-read",
  holder: "knight",
  kind: "scroll",
  title: "Pardon",
  smallPrint: "absolves the bearer of the sin of",
  lines: [{ text: "One Crime", hand: true }, { text: "Next Week", hand: true }],
  stamp: { text: "FORGIVEN" },
  ...over,
});

/** Screen y (0 top .. 1 bottom) and x of a world point for `pose` at frame aspect `aspect`. */
function project(p: [number, number, number], aspect: number): [number, number] {
  const b = cameraBasis(pose);
  const d: [number, number, number] = [p[0] - b.pos[0], p[1] - b.pos[1], p[2] - b.pos[2]];
  const z = d[0] * b.forward[0] + d[1] * b.forward[1] + d[2] * b.forward[2];
  const x = d[0] * b.right[0] + d[1] * b.right[1] + d[2] * b.right[2];
  const y = d[0] * b.up[0] + d[1] * b.up[1] + d[2] * b.up[2];
  const t = Math.tan((pose.fov * Math.PI) / 360);
  return [0.5 + x / (z * t * aspect) / 2, 0.5 - y / (z * t) / 2];
}

describe("document reveal schema", () => {
  test("scene3d accepts a docReveal and defaults style/kind", () => {
    const s = Scene3dSchema.parse({ docReveal: { title: "Pardon", lines: [{ text: "One Crime" }] } });
    expect(s.docReveal?.style).toBe("push-read");
    expect(s.docReveal?.kind).toBe("paper");
  });
  test("rejects more than 4 lines", () => {
    expect(DocRevealSchema.safeParse({ title: "X", lines: Array.from({ length: 5 }, () => ({ text: "a" })) }).success).toBe(false);
  });
});

describe("read pose placement", () => {
  test("portrait: the paper stays between the top UI band and the captions, near fill_width", () => {
    const aspect = 1080 / 1920;
    const p = readPlacement(pose, aspect, cfg, DOC_ASPECT.scroll);
    const top = project([p.center[0], p.center[1] + p.height / 2, p.center[2]], aspect)[1];
    const bottom = project([p.center[0], p.center[1] - p.height / 2, p.center[2]], aspect)[1];
    const left = project([p.center[0] - p.width / 2, p.center[1], p.center[2]], aspect)[0];
    const right = project([p.center[0] + p.width / 2, p.center[1], p.center[2]], aspect)[0];
    expect(top).toBeGreaterThanOrEqual(cfg.safeTopPct);
    expect(bottom).toBeLessThanOrEqual(cfg.captionTopPct + 1e-6);
    expect(right - left).toBeGreaterThan(0.7);
    expect(right - left).toBeLessThanOrEqual(cfg.fill_width + 1e-6);
    expect((left + right) / 2).toBeCloseTo(0.5, 5);
  });
  test("landscape: height clamps the paper instead of overflowing the frame", () => {
    const aspect = 16 / 9;
    const p = readPlacement(pose, aspect, { ...cfg, captionTopPct: 0.8 }, DOC_ASPECT.paper);
    const bottom = project([p.center[0], p.center[1] - p.height / 2, p.center[2]], aspect)[1];
    expect(bottom).toBeLessThanOrEqual(0.8 + 1e-6);
    expect(p.width / p.height).toBeCloseTo(DOC_ASPECT.paper, 5);
  });
  test("the paper faces the lens at READ_DISTANCE", () => {
    const p = readPlacement(pose, 9 / 16, cfg, DOC_ASPECT.paper);
    const b = cameraBasis(pose);
    expect(p.normal[2]).toBeCloseTo(-b.forward[2], 5);
    const along = (p.center[0] - b.pos[0]) * b.forward[0] + (p.center[1] - b.pos[1]) * b.forward[1] + (p.center[2] - b.pos[2]) * b.forward[2];
    expect(along).toBeCloseTo(READ_DISTANCE, 5);
  });
  test("key lines are taller than the style bible minimum on a phone", () => {
    const s = spec();
    const p = readPlacement(pose, 9 / 16, cfg, DOC_ASPECT.scroll);
    const font = docLayout(s, DOC_ASPECT.scroll).lines[0]!.size;
    expect(lineHeightOnScreen(p, pose, font) * 100).toBeGreaterThanOrEqual(cfg.min_text_height_pct);
  });
  test("blend runs from the hand to the read pose", () => {
    const read = readPlacement(pose, 9 / 16, cfg, DOC_ASPECT.paper);
    const from = startPlacement(read, [0.4, 1.5, 0.2], pose);
    expect(blendPlacement(from, read, 0).center).toEqual(from.center);
    const end = blendPlacement(from, read, 1);
    end.center.forEach((v, i) => expect(v).toBeCloseTo(read.center[i]!, 6));
    expect(end.width).toBeCloseTo(read.width, 6);
  });
  test("macro placement centres the requested paper point and lies back from the lens", () => {
    const m = macroPlacement(pose, 9 / 16, DOC_ASPECT.paper, [0.2, 0.1]);
    const pt: [number, number, number] = [0, 1, 2].map(i => m.center[i]! + m.right[i]! * 0.2 * m.width + m.up[i]! * 0.1 * m.height) as [number, number, number];
    expect(project(pt, 9 / 16)[0]).toBeCloseTo(0.5, 4);
    const b = cameraBasis(pose);
    const tilt = m.up[0] * b.forward[0] + m.up[1] * b.forward[1] + m.up[2] * b.forward[2];
    expect(tilt).toBeGreaterThan(0.8);
  });
  test("push eases the camera toward the hand without passing it", () => {
    const hand: [number, number, number] = [0.3, 1.45, 0.2];
    const p = pushedPose(pose, hand, 1);
    const d = Math.hypot(p.pos[0] - hand[0], p.pos[1] - hand[1], p.pos[2] - hand[2]);
    expect(d).toBeGreaterThanOrEqual(1.6 - 1e-6);
    expect(p.lookAt).toEqual(hand);
    expect(pushedPose(pose, hand, 0)).toBe(pose);
  });
});

describe("document timeline", () => {
  const fps = 30;
  const dur = 150;
  test("push-read: push, lift, then a readable hold long enough to read", () => {
    const s = spec();
    const tl = docTimeline(s, dur, fps, cfg);
    expect(tl.startF).toBe(Math.round(0.1 * (dur - 1)));
    expect(tl.pushEndF - tl.startF).toBe(Math.round(cfg.push_s * fps));
    expect(tl.landF - tl.pushEndF).toBe(Math.round(cfg.lift_s * fps));
    expect(tl.holdEndF - tl.readyF).toBeGreaterThanOrEqual(Math.round(cfg.min_hold_s * fps));
    // Untimed lines are already printed on an existing document.
    expect(docStateAt(tl, s, tl.startF, fps).lines).toEqual([1, 1]);
  });
  test("raise-unroll: scroll opens after landing, timed lines ink on their word, stamp slams", () => {
    const s = spec({ style: "raise-unroll", lines: [{ text: "One Crime", hand: true, atPct: 0.4 }, { text: "Next Week", hand: true, atPct: 0.5 }], stamp: { text: "FORGIVEN", atPct: 0.6 } });
    const tl = docTimeline(s, dur, fps, cfg);
    expect(tl.readyF).toBe(tl.landF + Math.round(cfg.unroll_s * fps));
    const mid = docStateAt(tl, s, Math.round((tl.landF + tl.readyF) / 2), fps);
    expect(mid.unroll).toBeGreaterThan(0);
    expect(mid.unroll).toBeLessThan(1);
    expect(tl.lines[0]!.startF).toBe(Math.round(0.4 * (dur - 1)));
    expect(docStateAt(tl, s, tl.lines[0]!.startF - 1, fps).lines[0]).toBe(0);
    expect(docStateAt(tl, s, tl.lines[0]!.endF, fps).lines[0]).toBe(1);
    expect(tl.stampF).toBe(Math.round(0.6 * (dur - 1)));
    expect(docStateAt(tl, s, tl.stampF! - 1, fps).stamp).toBe(0);
    expect(docStateAt(tl, s, tl.stampF! + 5, fps).stamp).toBe(1);
    expect(docStateAt(tl, s, tl.stampF! + 5, fps).bounce).toBeGreaterThan(0);
  });
  test("quill-macro writes untimed lines one after another and tracks the quill", () => {
    const s = spec({ style: "quill-macro", kind: "paper", holder: undefined, stamp: undefined });
    const tl = docTimeline(s, dur, fps, cfg);
    expect(tl.lines[1]!.startF).toBeGreaterThan(tl.lines[0]!.endF);
    const st = docStateAt(tl, s, Math.round((tl.lines[1]!.startF + tl.lines[1]!.endF) / 2), fps);
    expect(st.quill?.line).toBe(1);
    expect(st.lift).toBe(1);
  });
  test("never runs past the scene and is inactive outside its window", () => {
    const s = spec({ atPct: 0.95 });
    const tl = docTimeline(s, dur, fps, cfg);
    expect(tl.endF).toBeLessThanOrEqual(dur);
    expect(docStateAt(tl, s, tl.startF - 1, fps).active).toBe(false);
  });
});

describe("document checks and planning", () => {
  const scene = (docReveal: unknown, narration = "He held up the paper. The crime was forgiven before it happened.") => ({
    id: "s1",
    narration,
    characters: [{ id: "knight", role: "citizen" }],
    scene3d: { docReveal },
  });
  const errs = (docReveal: unknown, extra: Record<string, unknown> = {}) =>
    docRevealErrors({ format: "short-9x16", scenes: [{ ...scene(docReveal), ...extra }] } as never);

  test("a good document passes", () => {
    expect(errs(spec({ atWord: 2, lines: [{ text: "One Crime", atWord: 5 }, { text: "Next Week", atWord: 8 }], stamp: { text: "FORGIVEN", atWord: 9 } } as never))).toEqual([]);
  });
  test("flags an unknown holder, a missing raise holder, long lines, and out-of-range words", () => {
    expect(errs(spec({ holder: "priest" })).join()).toMatch(/holder "priest"/);
    expect(errs(spec({ style: "raise-unroll", holder: undefined })).join()).toMatch(/needs a holder/);
    expect(errs(spec({ lines: [{ text: "x".repeat(26) }] })).join()).toMatch(/characters; at most 22/);
    expect(errs({ ...spec(), atWord: 99 }).join()).toMatch(/past the narration/);
    expect(errs({ ...spec(), atWord: 4, lines: [{ text: "A", atWord: 2 }] }).join()).toMatch(/before the document appears/);
  });
  test("warns (does not block) past 2 documents per video", () => {
    const s = scene(spec());
    const three = { format: "short-9x16", scenes: [s, { ...s, id: "s2" }, { ...s, id: "s3" }] } as never;
    expect(docRevealErrors(three)).toEqual([]);
    expect(docRevealWarnings(three).join()).toMatch(/keep it to 2 per video/);
  });
  test("warns when late push-read + timed lines overrun a short 9-word scene, while early raise-unroll passes", () => {
    const shortNarration = "Paulit-ulit iniutos ng Hari na turuan tayo ng Espanyol.";
    const lateTimed = {
      format: "short-9x16",
      scenes: [{
        ...scene(
          spec({
            atWord: 4,
            style: "push-read",
            lines: [
              { text: "Ituro ang Espanyol", atWord: 5, hand: true } as never,
              { text: "Sa Pilipinas", atWord: 7, hand: true } as never,
            ],
          } as never),
          shortNarration,
        ),
      }],
    } as never;
    expect(docRevealWarnings(lateTimed).join()).toMatch(/cut off blank or mid-write/);

    const earlyUnroll = {
      format: "short-9x16",
      scenes: [{
        ...scene(
          spec({
            atWord: 1,
            style: "raise-unroll",
            lines: [
              { text: "Ituro ang Espanyol", hand: true } as never,
              { text: "Sa Pilipinas", hand: true } as never,
            ],
          } as never),
          shortNarration,
        ),
      }],
    } as never;
    expect(docRevealWarnings(earlyUnroll)).toEqual([]);
  });
  test("the holder gets a document or scroll prop", () => {
    const chars = [{ id: "knight", role: "citizen", prop: "none" }] as never;
    expect(giveDocumentToHolder(chars, { holder: "knight", kind: "scroll" })[0]!.prop).toBe("scroll");
    expect(giveDocumentToHolder(chars, { holder: "knight", kind: "letter" })[0]!.prop).toBe("document");
    expect(giveDocumentToHolder(chars, undefined)).toBe(chars);
    const unarmed = [{ id: "knight", role: "soldier", prop: "none", appearance: { weaponOrProp: { style: "none" } } }] as never;
    expect(giveDocumentToHolder(unarmed, { holder: "knight", kind: "scroll" })[0]!.prop).toBe("scroll");
    const armed = [{ id: "knight", role: "soldier", prop: "none", appearance: { weaponOrProp: { style: "halberd" } } }] as never;
    expect(giveDocumentToHolder(armed, { holder: "knight", kind: "scroll" })[0]!.prop).toBe("none");
  });
});

describe("a paper held in both hands before it lifts", () => {
  const paper = (over: Partial<DocRevealSpec> = {}) => spec({ kind: "paper", lines: [{ text: "Lunes, Dec 30", atPct: 0.5 }, { text: "Martes, Dec 31", crossOut: { atPct: 0.6 } }], stamp: { text: "BINURA", onLine: 2, atPct: 0.8 }, ...over });
  const quill = (action: string, reactions: { action: string }[] = []) => [{ id: "knight", role: "leader", prop: "none", action, reactions, appearance: { weaponOrProp: { style: "quill" } } }] as never;

  test("a quill left over from writing makes way for the paper, but not while the holder writes", () => {
    const [c] = giveDocumentToHolder(quill("sit_read"), { holder: "knight", kind: "paper" }) as { prop: string; appearance: { weaponOrProp: { style: string } } }[];
    expect(c!.prop).toBe("document");
    expect(c!.appearance.weaponOrProp.style).toBe("none");
    expect((giveDocumentToHolder(quill("sit_write"), { holder: "knight", kind: "paper" })[0] as { prop: string }).prop).toBe("none");
    expect((giveDocumentToHolder(quill("sit_talk", [{ action: "sign_law" }]), { holder: "knight", kind: "paper" })[0] as { prop: string }).prop).toBe("none");
  });
  test("paper sheets take both hands; phones, armed holders and side views do not", () => {
    const holder = { prop: "document" as const };
    expect(sheetInBothHands(paper(), holder, "front")).toBe(true);
    expect(sheetInBothHands(paper({ kind: "phone" }), holder, "front")).toBe(false);
    expect(sheetInBothHands(paper({ style: "raise-unroll" }), holder, "front")).toBe(false);
    expect(sheetInBothHands(paper(), { prop: "none" }, "front")).toBe(false);
    expect(sheetInBothHands(paper(), holder, "left")).toBe(false);
  });
  test("the hands hold on until the paper lifts, let go as it flies, and stay empty after", () => {
    const tl = docTimeline(paper(), 200, 30, cfg);
    const hold = (f: number) => sheetHold(tl, docStateAt(tl, paper(), f, 30), f);
    expect(hold(0)).toBe(1);
    expect(hold(tl.pushEndF)).toBe(1);
    expect(hold(tl.pushEndF + 5)).toBeLessThan(1);
    expect(hold(tl.landF)).toBe(0);
    expect(hold(tl.endF + 1)).toBe(0);
  });
  test("the flight starts in the middle of the chest, lower when seated", () => {
    const at = { x: 1, y: 0, z: -1 };
    expect(heldSheetPoint(at, undefined, 1, false)[0]).toBe(1);
    expect(heldSheetPoint(at, undefined, 1, true)[1]).toBeLessThan(heldSheetPoint(at, undefined, 1, false)[1]);
  });
  test("a held paper is already written; phone messages and papers not in hand keep their timing", () => {
    const first = (doc: DocRevealSpec, prop: string) => writeHeldDocument({ docReveal: doc } as never, [{ id: "knight", prop }] as never) as unknown as { docReveal: DocRevealSpec };
    const held = first(paper(), "document").docReveal;
    const tl = docTimeline(held, 200, 30, cfg);
    expect(docStateAt(tl, held, tl.startF, 30).lines).toEqual([1, 1]);
    expect(held.lines[1]!.crossOut).toEqual({ atPct: 0.6 });
    expect(first(paper({ kind: "phone" }), "document").docReveal.lines[0]!.atPct).toBe(0.5);
    expect(first(paper(), "none").docReveal.lines[0]!.atPct).toBe(0.5);
  });
  test("a line is crossed out on its word and stays on screen after it", () => {
    const tl = docTimeline(paper(), 200, 30, cfg);
    const f = Math.round(0.6 * 199);
    expect(docStateAt(tl, paper(), f - 1, 30).crossed).toEqual([0, 0]);
    expect(docStateAt(tl, paper(), f + 10, 30).crossed).toEqual([0, 1]);
    const late = paper({ stamp: undefined, lines: [{ text: "Martes, Dec 31", crossOut: { atPct: 0.7 } }] });
    const ltl = docTimeline(late, 200, 30, cfg);
    expect(ltl.holdEndF).toBeGreaterThan(Math.round(0.7 * 199) + 15);
  });
  test("stamp.onLine lands the stamp on that line", () => {
    const l = docLayout(paper(), DOC_ASPECT.paper);
    expect(l.stamp!.y).toBe(l.lines[1]!.y);
  });
  test("validation: onLine must exist and crossOut words stay inside the narration", () => {
    const script = (doc: DocRevealSpec) => ({ format: "short-9x16", scenes: [{ id: "s1", narration: "one two three", characters: [{ id: "knight", role: "leader" }], scene3d: { docReveal: doc } }] }) as never;
    expect(docRevealErrors(script(paper())).join()).toBe("");
    expect(docRevealErrors(script(paper({ stamp: { text: "BINURA", onLine: 3 } }))).join()).toContain("line 3");
    expect(docRevealErrors(script(paper({ lines: [{ text: "Martes", crossOut: { atWord: 9 } }], stamp: undefined }))).join()).toContain("past the narration");
  });
});
