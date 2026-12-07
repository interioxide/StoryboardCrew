import type { InsertPlan } from "../../src/render/types.js";

/** Frames for the insert to slam in and to leave. */
export const INSERT_IN_FRAMES = 5;
export const INSERT_OUT_FRAMES = 4;

export type InsertEnvelope = {
  /** 0 = hidden, 1 = fully on screen (blend for the object and the background blur). */
  amount: number;
  /** 0..1 progress through the hold (drives the slow push). */
  hold: number;
};

/** Visibility of one insert at a scene-local frame: fast ease in, slow push while held, quick ease out. */
export function insertEnvelope(ins: Pick<InsertPlan, "frame" | "durationFrames">, frame: number): InsertEnvelope {
  const t = frame - ins.frame;
  if (t < 0 || t >= ins.durationFrames) return { amount: 0, hold: 0 };
  const easeOut = (x: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
  const inA = easeOut((t + 1) / INSERT_IN_FRAMES);
  const outA = easeOut((ins.durationFrames - t) / INSERT_OUT_FRAMES);
  return { amount: Math.min(inA, outA), hold: t / Math.max(1, ins.durationFrames - 1) };
}

/** The insert on screen at `frame` (the latest started wins), with its envelope. */
export function activeInsert(inserts: InsertPlan[] | undefined, frame: number): { ins: InsertPlan; env: InsertEnvelope } | null {
  let best: { ins: InsertPlan; env: InsertEnvelope } | null = null;
  for (const ins of inserts ?? []) {
    const env = insertEnvelope(ins, frame);
    if (env.amount > 0 && (!best || ins.frame >= best.ins.frame)) best = { ins, env };
  }
  return best;
}

/** Clock hand angles (degrees clockwise from 12) for a "H:MM" title; null when the title is not a time. */
export function clockAngles(title: string): { hour: number; minute: number } | null {
  const m = title.match(/(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = Number(m[1]) % 12;
  const min = Number(m[2]) % 60;
  return { hour: h * 30 + min * 0.5, minute: min * 6 };
}
