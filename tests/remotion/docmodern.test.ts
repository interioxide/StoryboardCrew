import { describe, expect, test } from "vitest";
import {
  cameraBasis, DOC_ASPECT, DOC_FRAME_EXTRA, docLayout, heldWidth, lineFontFrac, readPlacement, type CameraPoseLike, type DocRevealConfig,
} from "../../remotion/lib/docReveal.js";
import { DEFAULT_STYLE_BIBLE } from "../../remotion/lib/styleBible.js";
import { DocRevealSchema, type DocRevealSpec } from "../../src/script/scriptJson.js";
import { docRevealErrors } from "../../src/script/checks.js";
import { docLook, sheetShape } from "../../remotion/lib/docLook.js";

const cfg: DocRevealConfig = { ...DEFAULT_STYLE_BIBLE.document_reveal, captionTopPct: 1330 / 1920, safeTopPct: 0.08 };
const pose: CameraPoseLike = { pos: [0, 1.7, 8], lookAt: [0, 1.5, 0], up: [0, 1, 0], fov: 40, roll: 0 };
const doc = (over: Record<string, unknown>): DocRevealSpec => DocRevealSchema.parse({ title: "Boss", lines: [{ text: "Wire the money" }], ...over });
const errs = (d: DocRevealSpec) =>
  docRevealErrors({
    format: "short-9x16",
    scenes: [{ id: "s1", narration: "She opened the message and it said wire the money today please.", characters: [{ id: "ana", role: "worker" }], scene3d: { docReveal: d } }],
  } as never);

describe("modern document kinds", () => {
  test("phone, id-card and receipt are valid kinds; phone lines can be sent by the holder", () => {
    const p = doc({ kind: "phone", lines: [{ text: "Who is this?", me: true }] });
    expect(p.kind).toBe("phone");
    expect(p.lines[0]!.me).toBe(true);
    expect(DocRevealSchema.safeParse({ title: "Card", kind: "id-card", lines: [{ text: "ANA" }] }).success).toBe(true);
    expect(DocRevealSchema.safeParse({ title: "Shop", kind: "receipt", lines: [{ text: "TOTAL $4" }] }).success).toBe(true);
  });

  test("good phone, card and receipt reveals validate", () => {
    expect(errs(doc({ kind: "phone", holder: "ana", lines: [{ text: "Wire the money" }, { text: "Who is this?", me: true }] }))).toEqual([]);
    expect(errs(doc({ kind: "id-card", title: "Driver License", lines: [{ text: "ANA REYES" }, { text: "EXP 2025" }], stamp: { text: "VOID" } }))).toEqual([]);
    expect(errs(doc({ kind: "receipt", title: "Gold & Co.", lines: [{ text: "1x Gold Ring" }, { text: "TOTAL $400" }], stamp: { text: "PAID" }, strike: { text: "$40", replace: "$400" } }))).toEqual([]);
  });

  test("devices and receipts are not written by hand; phones take no stamp; me is phone-only", () => {
    expect(errs(doc({ kind: "phone", style: "quill-macro" })).join()).toMatch(/not written by hand/);
    expect(errs(doc({ kind: "receipt", style: "quill-macro" })).join()).toMatch(/not written by hand/);
    expect(errs(doc({ kind: "phone", stamp: { text: "SENT" } })).join()).toMatch(/no stamp/);
    expect(errs(doc({ kind: "id-card", strike: { text: "2024" } })).join()).toMatch(/no strike-through/);
    expect(errs(doc({ kind: "paper", lines: [{ text: "Hi", me: true }] })).join()).toMatch(/only applies to phone/);
  });

  test("a long phone message is flagged as too small to read", () => {
    expect(errs(doc({ kind: "phone", lines: [{ text: "Please wire all of it now" }] })).join()).toMatch(/frame height/);
  });

  test("the phone and its bezel fit between the top UI band and the captions", () => {
    const p = readPlacement(pose, 9 / 16, cfg, DOC_ASPECT.phone, undefined, DOC_FRAME_EXTRA.phone);
    const b = cameraBasis(pose);
    const visH = 2 * Math.hypot(p.center[0] - b.pos[0], p.center[1] - b.pos[1], p.center[2] - b.pos[2]) * Math.tan((pose.fov * Math.PI) / 360);
    const fullH = (p.height + p.width * DOC_FRAME_EXTRA.phone) / visH;
    expect(fullH).toBeLessThanOrEqual(cfg.captionTopPct - 0.04 - (cfg.safeTopPct + 0.015) + 1e-6);
    expect(heldWidth("phone")).toBeLessThan(heldWidth("paper"));
  });

  test("layouts keep the stamp clear of the key lines", () => {
    const card = doc({ kind: "id-card", title: "Driver License", smallPrint: "No. 1", lines: [{ text: "ANA REYES" }, { text: "EXP 2025" }], stamp: { text: "VOID" } });
    const cl = docLayout(card, DOC_ASPECT["id-card"]);
    const last = cl.lines[cl.lines.length - 1]!;
    expect(cl.stamp!.y - cl.stamp!.h / 2).toBeGreaterThan(last.y + last.height / 2 - 0.02);
    const rc = doc({ kind: "receipt", title: "Shop", lines: [{ text: "1x Ring" }, { text: "TOTAL $4" }], stamp: { text: "PAID" }, strike: { text: "$40" } });
    const rl = docLayout(rc, DOC_ASPECT.receipt);
    expect(rl.strike!.y).toBeGreaterThan(rl.lines[1]!.y + rl.lines[1]!.height / 2);
    expect(rl.stamp!.y).toBeGreaterThan(rl.strike!.y);
  });

  test("line sizes follow each kind's font and width", () => {
    expect(lineFontFrac({ kind: "phone", lines: [{ text: "Hi" }] }, DOC_ASPECT.phone)).toBeCloseTo(0.13);
    expect(lineFontFrac({ kind: "id-card", lines: [{ text: "x".repeat(20) }] }, DOC_ASPECT["id-card"])).toBeLessThan(0.075);
    expect(lineFontFrac({ lines: [{ text: "Hi" }] }, DOC_ASPECT.paper)).toBeCloseTo(0.1);
  });

  test("era picks period type, typewriter or clean print; devices are always print", () => {
    const bible = { ...cfg };
    expect(docLook(doc({ kind: "paper" }), "medieval", bible)).toMatchObject({ modern: false, print: false });
    expect(docLook(doc({ kind: "paper" }), "vintage", bible)).toMatchObject({ modern: true, print: false });
    expect(docLook(doc({ kind: "contract" }), "modern", bible)).toMatchObject({ modern: true, print: true });
    expect(docLook(doc({ kind: "telegram" }), "modern", bible)).toMatchObject({ modern: true, print: false });
    expect(docLook(doc({ kind: "receipt" }), "modern", bible)).toMatchObject({ modern: true, print: false });
    expect(docLook(doc({ kind: "phone" }), undefined, bible)).toMatchObject({ modern: true, print: true });
  });

  test("screens and cards have rounded outlines, receipts a torn foot, paper a plain rectangle", () => {
    expect(sheetShape("phone", 1, 1.6)).not.toBeNull();
    expect(sheetShape("id-card", 1.6, 1)).not.toBeNull();
    expect(sheetShape("receipt", 1, 1.6)!.getPoints().length).toBeGreaterThan(20);
    expect(sheetShape("paper", 1, 1.4)).toBeNull();
  });
});
