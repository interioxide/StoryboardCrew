/**
 * Infographic motion kit: pure, frame-driven motion helpers (no React, no randomness, no clock).
 * Every value is a function of the scene-local frame, fps and style-bible tokens, so repeat renders match.
 */
import { spring } from "remotion";
import type { InfographicsStyle } from "../../src/config/styleBibleTypes.js";
import { easeInOut, easeOut } from "../lib/easing.ts";
import { resolveDecimals, tickerEase } from "../lib/numberTicker.ts";

export type SpringPreset = InfographicsStyle["spring"]["enter"];

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

/** Spring progress from `at` (0 before it, settles to 1 with the preset's overshoot). */
export function springIn(frame: number, at: number, fps: number, preset: SpringPreset): number {
  if (frame < at) return 0;
  return spring({ frame: frame - at, fps, config: preset });
}

/** Smooth 0..1 entrance over `frames` from `at` (ease-out cubic; 0 before `at`). */
export function enterProgress(frame: number, at: number, frames: number): number {
  if (frame < at) return 0;
  return easeOut((frame - at) / Math.max(1, frames));
}

/** 0 until the exit starts, then eases to 1 by the scene's end. */
export function exitProgress(frame: number, exitStart: number | null, exitFrames: number): number {
  if (exitStart === null || exitFrames <= 0 || frame < exitStart) return 0;
  return easeInOut((frame - exitStart) / Math.max(1, exitFrames));
}

/** Start frame of the `i`-th staggered item after `base`. */
export const staggerAt = (base: number, i: number, step: number) => base + i * step;

/** Counts from `from` to `to` over `frames` from `at` with the ticker's crisp deceleration; exact at both ends. */
export function countUp(frame: number, at: number, frames: number, from: number, to: number): number {
  if (frame <= at) return from;
  const t = tickerEase(clamp01((frame - at) / Math.max(1, frames)));
  return t >= 1 ? to : from + (to - from) * t;
}

/** Formats a counted value with thousands separators and the decimals the target value needs. */
export function formatCount(value: number, target: number, opts: { decimals?: number; prefix?: string; suffix?: string } = {}): string {
  const d = resolveDecimals(0, target, opts.decimals);
  const body = Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  return `${value < 0 ? "-" : ""}${opts.prefix ?? ""}${body}${opts.suffix ?? ""}`;
}

/** Splits a stat like "$5.2T" or "72%" into prefix / number / suffix; `null` when there's no number to count. */
export function parseStat(text: string): { prefix: string; value: number; suffix: string; decimals: number } | null {
  const m = /^([^\d\-.]*)(-?[\d,]*\.?\d+)(.*)$/.exec(text.trim());
  if (!m) return null;
  const raw = m[2]!.replace(/,/g, "");
  const value = Number(raw);
  if (!Number.isFinite(value)) return null;
  const dot = raw.indexOf(".");
  return { prefix: m[1]!, value, suffix: m[3]!, decimals: dot < 0 ? 0 : raw.length - dot - 1 };
}

/**
 * True when a stat string represents a calendar year (e.g. "430 AD", "1587", "1998 BCE", "2026")
 * that must NEVER count up through incorrect intermediate years.
 */
export function isYearStat(text: string): boolean {
  const t = text.trim();
  if (/^\d{1,4}\s*(?:AD|BC|BCE|CE|A\.D\.|B\.C\.)$/i.test(t)) return true;
  if (/^(?:AD|BC|BCE|CE|c\.|ca\.)\s*\d{1,4}$/i.test(t)) return true;
  if (/^(?:1\d{3}|20\d{2})$/.test(t)) return true;
  return false;
}

/** Diagonal light sweep position across a card (0..1 of its width + margins), or `null` when not sweeping. */
export function lightSweep(frame: number, at: number, frames = 18): number | null {
  const t = (frame - at) / Math.max(1, frames);
  if (t < 0 || t > 1) return null;
  return -0.35 + 1.7 * easeInOut(t);
}

/**
 * Directional "smear" for a fast entrance: a 2–3 frame stretch along the motion instead of a costly
 * multi-copy motion-blur trail. Returns a CSS scale on the motion axis (1 = none).
 */
export function smear(frame: number, at: number, frames = 3, amount = 0.18): number {
  const t = frame - at;
  if (t < 0 || t >= frames) return 1;
  return 1 + amount * (1 - t / frames);
}

/** Pop scale (0.6 -> overshoot -> 1) from a spring value. */
export const popScale = (s: number) => 0.6 + 0.4 * s;

/** Combined element visibility: entrance in, exit out. */
export function presence(frame: number, at: number, fps: number, preset: SpringPreset, exit: number): { s: number; opacity: number } {
  const s = springIn(frame, at, fps, preset);
  return { s, opacity: clamp01(Math.min(1, s * 2.5)) * (1 - exit) };
}
