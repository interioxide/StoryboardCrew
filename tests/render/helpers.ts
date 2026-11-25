import type { WordTiming } from "../../src/render/types.js";
export const wt = (text: string, startMs: number, endMs: number): WordTiming => ({ text, startMs, endMs });
/** Each word gets 300 ms, back to back. */
export const words = (s: string): WordTiming[] => s.split(/\s+/).filter(Boolean).map((t, i) => wt(t, i * 300, i * 300 + 300));
