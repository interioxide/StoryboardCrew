import { describe, expect, it } from "vitest";
import { camera3dPose, driftScale } from "../../remotion/lib/camera3d.js";

describe("never-still camera drift", () => {
  it("driftScale creeps by rate per second and is capped", () => {
    expect(driftScale(0.015, 0)).toBe(1);
    expect(driftScale(0.015, 2)).toBeCloseTo(0.97, 5);
    expect(driftScale(0.015, 60)).toBe(0.75);
    expect(driftScale(undefined, 5)).toBe(1);
  });

  it("a static camera still moves when minDrift is set", () => {
    const a = camera3dPose("static", 0, 120, 0, { fps: 30, handheld: 0, minDrift: 0.015 });
    const b = camera3dPose("static", 60, 120, 0, { fps: 30, handheld: 0, minDrift: 0.015 });
    const da = Math.hypot(a.pos[0] - a.lookAt[0], a.pos[1] - a.lookAt[1], a.pos[2] - a.lookAt[2]);
    const db = Math.hypot(b.pos[0] - b.lookAt[0], b.pos[1] - b.lookAt[1], b.pos[2] - b.lookAt[2]);
    expect(db / da).toBeCloseTo(0.97, 2);
  });

  it("without minDrift a static camera holds", () => {
    const a = camera3dPose("static", 0, 120, 0, { fps: 30, handheld: 0 });
    const b = camera3dPose("static", 60, 120, 0, { fps: 30, handheld: 0 });
    expect(b.pos).toEqual(a.pos);
  });
});

import { frozenPct, parseFreezeDetect } from "../../src/render/finish.js";

describe("never-still QA", () => {
  it("parses freezedetect output", () => {
    const log = [
      "[freezedetect @ 0x1] lavfi.freezedetect.freeze_start: 1.8",
      "[freezedetect @ 0x1] lavfi.freezedetect.freeze_duration: 0.9",
      "[freezedetect @ 0x1] lavfi.freezedetect.freeze_end: 2.7",
      "[freezedetect @ 0x1] lavfi.freezedetect.freeze_start: 10",
      "[freezedetect @ 0x1] lavfi.freezedetect.freeze_duration: 0.5",
    ].join("\n");
    const r = parseFreezeDetect(log);
    expect(r).toHaveLength(2);
    expect(r[0]).toEqual({ start: 1.8, end: 2.7, duration: 0.9 });
  });

  it("frozenPct ignores the excluded outro", () => {
    const ranges = [{ start: 1, end: 2 }, { start: 90, end: 95 }];
    expect(frozenPct(ranges, 100)).toBeCloseTo(6, 5);
    expect(frozenPct(ranges, 100, [[90, 100]])).toBeCloseTo(100 / 90, 3);
  });
});

import { sequenceSpans, sceneTransitionStyle, transitionFrames } from "../../remotion/lib/transitions.js";

describe("quick dissolve default", () => {
  it("quick_dissolve overlaps 5 frames at 30 fps and fades the incoming stage", () => {
    expect(transitionFrames("quick_dissolve", 30)).toBe(5);
    const spans = sequenceSpans([
      { startFrame: 0, durationFrames: 60 },
      { startFrame: 60, durationFrames: 60, transition: "quick_dissolve" },
    ]);
    expect(spans[0]!.duration).toBe(65);
    expect(spans[1]!.enter).toEqual({ kind: "quick_dissolve", frames: 5 });
    expect(sceneTransitionStyle("quick_dissolve", "in", 0.5, 1080, 1920).opacity).toBeCloseTo(0.5, 2);
    expect(sceneTransitionStyle("quick_dissolve", "out", 0.5, 1080, 1920).opacity).toBe(1);
  });
});

import { carryShift } from "../../remotion/lib/camera3d.js";

describe("camera-carried transitions and fly-between", () => {
  it("carryShift surges the outgoing camera forward and brakes the incoming one", () => {
    expect(carryShift("out", 0)).toBe(0);
    expect(carryShift("out", 1)).toBeCloseTo(3.2, 5);
    expect(carryShift("in", 0)).toBeCloseTo(-3.2, 5);
    expect(carryShift("in", 1)).toBeCloseTo(0, 5);
  });

  it("fly-between starts at the subject and lands framing flyTo", () => {
    const start = camera3dPose("fly-between", 0, 90, 0, { fps: 30, handheld: 0, subject: [0, 0, 0], flyTo: [10, -6] });
    const end = camera3dPose("fly-between", 89, 90, 0, { fps: 30, handheld: 0, subject: [0, 0, 0], flyTo: [10, -6] });
    const mid = camera3dPose("fly-between", 45, 90, 0, { fps: 30, handheld: 0, subject: [0, 0, 0], flyTo: [10, -6] });
    expect(start.lookAt[0]).toBeCloseTo(1.2, 1);
    expect(end.lookAt[0]).toBeCloseTo(10, 1);
    expect(end.lookAt[2]).toBeCloseTo(-6, 1);
    expect(mid.pos[1]).toBeGreaterThan(start.pos[1] + 5);
  });
});

import { activeInsert, clockAngles, insertEnvelope } from "../../remotion/lib/inserts.js";
import { InsertSchema } from "../../src/script/scriptJson.js";

describe("insert shots", () => {
  it("envelope eases in, holds and eases out", () => {
    const ins = { frame: 10, durationFrames: 30 };
    expect(insertEnvelope(ins, 9).amount).toBe(0);
    expect(insertEnvelope(ins, 10).amount).toBeGreaterThan(0.3);
    expect(insertEnvelope(ins, 25).amount).toBe(1);
    expect(insertEnvelope(ins, 39).amount).toBeLessThan(0.6);
    expect(insertEnvelope(ins, 40).amount).toBe(0);
  });
  it("activeInsert picks the latest started insert", () => {
    const a = { kind: "phone" as const, title: "Inbox", lines: [], frame: 0, durationFrames: 40 };
    const b = { kind: "clock" as const, title: "3:00", lines: [], frame: 20, durationFrames: 40 };
    expect(activeInsert([a, b], 25)?.ins).toBe(b);
    expect(activeInsert([a, b], 5)?.ins).toBe(a);
    expect(activeInsert([a, b], 80)).toBeNull();
  });
  it("clockAngles reads H:MM", () => {
    expect(clockAngles("3:00")).toEqual({ hour: 90, minute: 0 });
    expect(clockAngles("no time")).toBeNull();
  });
  it("schema accepts an insert", () => {
    expect(InsertSchema.safeParse({ atWord: 3, kind: "ledger", title: "Contract", lines: ["Cleaner | SIGNED"] }).success).toBe(true);
    expect(InsertSchema.safeParse({ atWord: 3, kind: "tv", title: "x" }).success).toBe(false);
  });
});

import { expandGroupReactions } from "../../src/render/plan.js";

describe("group reactions", () => {
  it("adds the beat to extras only, or to everyone with who: all", () => {
    const cast = [
      { role: "citizen", speaking: true },
      { role: "citizen" },
    ] as never[];
    const extras = expandGroupReactions(cast, [{ atWord: 4, who: "extras", expression: "shocked" } as never]);
    expect((extras[0] as { reactions?: unknown[] }).reactions).toBeUndefined();
    expect((extras[1] as { reactions?: unknown[] }).reactions).toEqual([{ atWord: 4, expression: "shocked" }]);
    const all = expandGroupReactions(cast, [{ atWord: 4, who: "all", action: "gasp" } as never]);
    expect((all[0] as { reactions?: unknown[] }).reactions).toHaveLength(1);
  });
});

import { slowmoFrame } from "../../remotion/lib/slowmo.js";
import { evaluateSetPiecePartAnimate } from "../../remotion/lib/setPieceAnim.js";

describe("slow motion and flips", () => {
  const spec = { atPct: 0.2, durationPct: 0.3, rate: 0.25 };
  it("slows the world inside the window and is back in step after the ramp", () => {
    expect(slowmoFrame(10, 101, spec)).toBe(10);
    expect(slowmoFrame(30, 101, spec)).toBeCloseTo(20 + 10 * 0.25, 5);
    expect(slowmoFrame(70, 101, spec)).toBe(70);
    let prev = -1;
    for (let f = 0; f <= 100; f++) {
      const w = slowmoFrame(f, 101, spec);
      expect(w).toBeGreaterThanOrEqual(prev);
      prev = w;
    }
  });
  it("flip turns the part and lands it back down", () => {
    const part = { color: "#ffffff", animate: { flip: { axis: "x" as const, turns: 1, atPct: 0.5, durationPct: 0.2, hop: 0.6 } } };
    const mid = evaluateSetPiecePartAnimate(part as never, 0.6, 0);
    const end = evaluateSetPiecePartAnimate(part as never, 0.8, 0);
    expect(mid.rotation[0]).toBeGreaterThan(0);
    expect(mid.offset[1]).toBeGreaterThan(0.5);
    expect(end.rotation[0]).toBeCloseTo(Math.PI * 2, 5);
    expect(end.offset[1]).toBeCloseTo(0, 5);
  });
});
