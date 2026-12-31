/**
 * Makes the sounds of a living world with ffmpeg: nothing is downloaded and there is no licence to follow. Each sound is
 * one or more layers of ringing tones, noise and grains, written as expressions so that every version is the same on
 * every machine. The names, lengths and number of versions are in remotion/lib/world/sounds.ts.
 */
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { LOOPS, SOUNDS, type Loop, type Sound, type SoundFile } from "../../remotion/lib/world/sounds.js";
import { ffmpeg, type Run } from "./ffmpeg.js";

/** `x` is an ffmpeg expression of the time `t`; `fx` are filters. */
type Layer = { x: string; fx?: string };
/** What version `v` is made of. `r(n)` is a steady number from 0 to 1, and `seed` is different for every version. */
type Make = (o: { v: number; seed: number; r: (n: number) => number; seconds: number }) => Layer[];
/** `gain` is in dB and brings the sounds to one loudness. */
type Recipe = { make: Make; gain: number };

const n3 = (n: number) => Number(n.toFixed(4)).toString();
const steady = (seed: number) => (n: number): number => {
  let h = Math.imul(seed + 1, 2654435761) ^ Math.imul(n + 7, 1597334677);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};
/** Adds up in groups, as ffmpeg refuses a very long sum. */
const sum = (terms: string[]): string => Array.from({ length: Math.ceil(terms.length / 30) }, (_, i) => `(${terms.slice(i * 30, i * 30 + 30).join("+")})`).join("+");
/** From `at`: up in `rise` seconds, then dying away at `fade` a second. */
const env = (at: number, fade: number, rise = 0.002) => `if(gte(t,${n3(at)}),min(1,(t-${n3(at)})/${n3(rise)})*exp(-(t-${n3(at)})*${n3(fade)}),0)`;
/** Rises and falls again over a stretch of time. */
const swell = (from: number, to: number) => `if(between(t,${n3(from)},${n3(to)}),pow(abs(sin(PI*(t-${n3(from)})/${n3(to - from)})),0.7),0)`;
/** Noise, shaped. */
const noise = (seed: number, shape: string) => `0*if(eq(n,0),st(0,${seed}),0)+(random(0)*2-1)*(${shape})`;
/** Single clicks at random, `rate` a second: grit, drops, crackle. `rate` may change over time. */
const grit = (seed: number, rate: string, shape = "1") => `0*if(eq(n,0),st(0,${seed})+st(1,${seed + 5}),0)+if(lt(random(0),(${rate})/48000),random(1)*2-1,0)*(${shape})`;
/** Something struck at `at` ringing on: pitch, how fast it dies, how loud. */
const ring = (at: number, tones: readonly (readonly [number, number, number])[], pitch = 1) =>
  tones.map(([f, fade, loud]) => `${n3(loud)}*sin(2*PI*${n3(f * pitch)}*(t-${n3(at)}))*${env(at, fade, 0.0008)}`).join("+");
/** Drops of air in water: short tones that rise. */
const bubbles = (count: number, r: (n: number) => number, when: (k: number) => number, low = 350, high = 1500, loud = 0.25) =>
  sum(Array.from({ length: count }, (_, i) => {
    const at = when(r(i * 4)), f = low * (high / low) ** r(i * 4 + 1), d = 0.03 + 0.06 * r(i * 4 + 2), a = loud * (0.3 + 0.7 * r(i * 4 + 3)) * (low / f) ** 0.4;
    return `if(between(t,${n3(at)},${n3(at + d)}),${n3(a)}*sin(2*PI*${n3(f)}*(t-${n3(at)})*(1+${n3(3 + 4 * r(i + 900))}*(t-${n3(at)})))*sin(PI*(t-${n3(at)})/${n3(d)}),0)`;
  }));
const near = (v: number, by = 0.05) => 1 + by * [0, -1, 0.8, -0.5][v % 4]!;

const WOOD = [[310, 34, 0.5], [540, 42, 0.42], [890, 55, 0.3], [1480, 75, 0.2], [2350, 95, 0.12]] as const;
const STEEL = [[212, 6, 0.4], [437, 4.2, 0.42], [701, 4.8, 0.34], [1148, 5.5, 0.26], [1790, 7.5, 0.18], [2683, 10, 0.12], [3920, 15, 0.07]] as const;
/** The sticking and slipping of something under strain: pulses whose rate wanders from `a` to `b` a second. */
const strain = (a: number, b: number, seconds: number, wander: number) => {
  const phase = `(${a}*t+${n3((b - a) / (2 * seconds))}*t*t+${wander}*sin(t*7.3)+${n3(wander * 0.6)}*sin(t*17.1))`;
  return `exp(-mod(${phase},1)*22)*(0.6+0.4*sin(floor(${phase})*2.4))`;
};
const peaks = (...f: [number, number, number][]) => f.map(([hz, q, db]) => `equalizer=f=${hz}:t=q:w=${q}:g=${db}`).join(",");

const RECIPES: Record<Sound, Recipe> = {
  "step-soil": { gain: 12.5, make: ({ v, seed, r }) => [
    { x: noise(seed, `${env(0, 38, 0.006)}+0.7*${env(0.07 + 0.02 * r(1), 45, 0.008)}`), fx: `lowpass=f=${Math.round(620 * near(v, 0.15))},lowpass=f=1200,volume=2.6` },
    { x: grit(seed + 11, "900", `${env(0.005, 22, 0.01)}+${env(0.075, 24, 0.01)}`), fx: "bandpass=f=2300:t=q:w=0.8,volume=2" }] },
  "step-wood": { gain: 0, make: ({ v, seed }) => [
    { x: `${ring(0, [[185, 34, 0.5], [310, 36, 0.7], [520, 46, 0.45], [860, 66, 0.2]], near(v, 0.09))}+${ring(0.075, [[180, 38, 0.35], [330, 46, 0.25]], near(v, 0.09))}` },
    { x: noise(seed, `0.5*${env(0, 90, 0.002)}+0.25*${env(0.075, 90, 0.003)}`), fx: "lowpass=f=1900" }] },
  "step-stone": { gain: 14.5, make: ({ v, seed }) => [
    { x: noise(seed, `${env(0, 75, 0.002)}+0.55*${env(0.07, 80, 0.003)}`), fx: `bandpass=f=${Math.round(1500 * near(v, 0.15))}:t=q:w=0.7,volume=1.6` },
    { x: ring(0, [[210, 60, 0.35], [390, 80, 0.2]], near(v)) },
    { x: grit(seed + 3, "500", env(0.01, 30, 0.01)), fx: "highpass=f=2500" }] },
  shovel: { gain: 5, make: ({ v, seed }) => [
    { x: noise(seed, `${swell(0, 0.17)}*(0.6+0.4*sin(t*310))`), fx: `highpass=f=1100,bandpass=f=${Math.round(3000 * near(v, 0.1))}:t=q:w=0.6,volume=1.5` },
    { x: ring(0.012, [[1720, 26, 0.1], [2890, 22, 0.09], [4310, 30, 0.05]], near(v)) },
    { x: grit(seed + 9, "2600", `${swell(0.01, 0.34)}`), fx: "bandpass=f=1900:t=q:w=0.7,volume=2.4" },
    { x: noise(seed + 2, env(0.13, 26, 0.012)), fx: "lowpass=f=480,lowpass=f=900,volume=2.2" }] },
  "soil-drop": { gain: 11.5, make: ({ seed, r }) => [
    { x: noise(seed, [0, 1, 2, 3, 4].map(i => `${n3(1 - i * 0.16)}*${env(0.02 + i * 0.045 + 0.02 * r(i), 40, 0.006)}`).join("+")), fx: "lowpass=f=560,lowpass=f=1300,volume=2.6" },
    { x: grit(seed + 4, "2400", env(0.02, 8, 0.03)), fx: "bandpass=f=1700:t=q:w=0.6,volume=2" }] },
  "hammer-wood": { gain: 5.5, make: ({ v, seed }) => [
    { x: ring(0, WOOD, near(v, 0.07)) },
    { x: ring(0, [[3350, 60, 0.12], [5100, 85, 0.07]], near(v)) },
    { x: noise(seed, `0.9*${env(0, 260, 0.0004)}+0.12*${env(0, 40)}`), fx: "highpass=f=700,lowpass=f=7000" }] },
  "hammer-stone": { gain: 12.5, make: ({ v, seed }) => [
    { x: ring(0, [[820, 60, 0.35], [1690, 55, 0.4], [2760, 60, 0.3], [4400, 80, 0.15]], near(v, 0.07)) },
    { x: noise(seed, `0.9*${env(0, 180, 0.0004)}`), fx: "highpass=f=900" },
    { x: grit(seed + 6, "700", env(0.02, 16, 0.01)), fx: "highpass=f=2200" }] },
  "hammer-steel": { gain: -2, make: ({ v, seed }) => [
    { x: ring(0, STEEL.map(([f, fade, a]) => [f * 1.9, fade * 1.6, a] as const), near(v, 0.04)) },
    { x: noise(seed, `0.7*${env(0, 220, 0.0004)}`), fx: "highpass=f=1200" }] },
  "land-wood": { gain: -6, make: ({ v, seed, r }) => [
    { x: `${ring(0, [[118, 12, 0.6], [192, 13, 0.6], [287, 15, 0.7], [446, 21, 0.55], [730, 30, 0.32]], near(v, 0.08))}+${ring(0.13 + 0.03 * r(1), [[190, 20, 0.35], [280, 24, 0.25], [470, 32, 0.15]], near(v, 0.08))}` },
    { x: noise(seed, `${env(0, 30)}+0.35*${env(0.14, 34)}`), fx: "lowpass=f=900,volume=1.7" },
    { x: grit(seed + 8, "900", env(0.03, 7, 0.02)), fx: "bandpass=f=1800:t=q:w=0.6" }] },
  "land-stone": { gain: -2.5, make: ({ v, seed }) => [
    { x: ring(0, [[110, 14, 0.6], [168, 16, 0.6], [272, 20, 0.6], [430, 30, 0.35]], near(v, 0.07)) },
    { x: noise(seed, `${env(0, 26, 0.003)}`), fx: "lowpass=f=1100,volume=2.6" },
    { x: noise(seed + 1, `0.8*${env(0, 55, 0.001)}`), fx: "bandpass=f=1500:t=q:w=0.6,volume=2" },
    { x: grit(seed + 8, "1600", env(0.03, 6, 0.03)), fx: "bandpass=f=1500:t=q:w=0.6,volume=1.6" }] },
  "land-steel": { gain: -7, make: ({ v, seed }) => [
    { x: ring(0, STEEL, near(v, 0.05)) },
    { x: ring(0, [[121, 14, 0.9], [188, 18, 0.5]], near(v)) },
    { x: noise(seed, `0.8*${env(0, 45, 0.001)}`), fx: "lowpass=f=2600" }] },
  "stone-knock": { gain: 5, make: ({ v, seed, r }) => [
    { x: `${ring(0, [[255, 46, 0.6], [640, 58, 0.4], [1230, 70, 0.4], [2150, 85, 0.22]], near(v, 0.14))}+${ring(0.06 + 0.05 * r(1), [[380, 70, 0.25], [1420, 80, 0.2]], near(v, 0.14))}` },
    { x: noise(seed, `0.7*${env(0, 120, 0.0008)}`), fx: "lowpass=f=3200" },
    { x: grit(seed + 4, "800", env(0.03, 14, 0.01)), fx: "bandpass=f=2100:t=q:w=0.6" }] },
  "creak-wood": { gain: 15.5, make: ({ v, seconds }) => [
    { x: `${strain(38 + 9 * v, 71 - 12 * v, seconds, 1.1)}*${swell(0, seconds)}*(0.55+0.45*sin(t*${n3(5 + v)}))`, fx: `highpass=f=160,${peaks([330 + 40 * v, 7, 17], [760 - 50 * v, 8, 19], [1370, 8, 15], [2250, 7, 9])},lowpass=f=3800` }] },
  "creak-stone": { gain: 8.5, make: ({ v, seed, seconds }) => [
    { x: `${strain(24 + 6 * v, 41, seconds, 0.8)}*${swell(0, seconds)}`, fx: `${peaks([170, 4, 14], [410 + 60 * v, 5, 14], [980, 6, 8])},lowpass=f=2400` },
    { x: noise(seed, `${swell(0, seconds)}*(0.5+0.5*sin(t*41+3*sin(t*9)))`), fx: "bandpass=f=520:t=q:w=0.7,volume=0.9" }] },
  "creak-steel": { gain: 9.5, make: ({ v, seconds }) => [
    { x: `${strain(52 + 8 * v, 88, seconds, 1.6)}*${swell(0, seconds)}`, fx: `highpass=f=200,${peaks([437, 14, 20], [701, 14, 19], [1148, 14, 17], [1790, 12, 12])},lowpass=f=4200` }] },
  "crack-wood": { gain: 8.5, make: ({ v, seed, r }) => [
    { x: [0, 1, 2, 3].map(i => ring(i ? 0.05 * i + 0.05 * r(i) : 0, WOOD.map(([f, d, a]) => [f * (1.3 + 0.4 * r(i + 20)), d * 1.3, a * (i ? 0.55 : 1)] as const), near(v))).join("+") },
    { x: noise(seed, `${env(0, 150, 0.0004)}+0.6*${env(0.07 + 0.04 * r(1), 170, 0.0004)}`), fx: "highpass=f=600" },
    { x: grit(seed + 5, "420", env(0.02, 6, 0.01)), fx: "bandpass=f=2600:t=q:w=0.7,volume=2.6" }] },
  "crack-stone": { gain: 1, make: ({ v, seed, r }) => [
    { x: noise(seed, `${env(0, 80, 0.0005)}+0.6*${env(0.08 + 0.05 * r(1), 90, 0.0005)}+0.4*${env(0.2 + 0.05 * r(2), 90, 0.0005)}`), fx: `bandpass=f=${Math.round(1300 * near(v, 0.15))}:t=q:w=0.5,volume=2` },
    { x: ring(0, [[145, 22, 0.7], [270, 30, 0.4]], near(v)) },
    { x: grit(seed + 5, "1100", env(0.02, 6, 0.01)), fx: "bandpass=f=1900:t=q:w=0.6,volume=2" }] },
  "snap-wood": { gain: -5, make: ({ v, seed, r }) => [
    { x: [0, 0.035, 0.09, 0.17, 0.27].map((at, i) => ring(at + 0.02 * r(i), WOOD.map(([f, d, a]) => [f * (0.75 + 0.6 * r(i + 30)), d * 0.8, a * (1 - i * 0.15)] as const), near(v))).join("+") },
    { x: noise(seed, `1.2*${env(0, 65, 0.0004)}+0.7*${env(0.09, 90, 0.0005)}+0.4*${env(0.2, 90, 0.0005)}`), fx: "highpass=f=250,lowpass=f=8000" },
    { x: ring(0, [[98, 13, 1], [147, 15, 0.7]]) },
    { x: grit(seed + 5, "700", env(0.05, 3.6, 0.02)), fx: "bandpass=f=2300:t=q:w=0.6,volume=2.8" }] },
  "fall-stone": { gain: -1.5, make: ({ seed, r }) => [
    { x: Array.from({ length: 11 }, (_, i) => ring(0.02 + 1.2 * r(i) ** 1.3, [[200 + 160 * r(i + 20), 30, 0.55], [560 + 420 * r(i + 40), 48, 0.35], [1300 + 900 * r(i + 60), 66, 0.2]])).join("+") },
    { x: noise(seed, `${env(0, 2.8, 0.05)}*(0.6+0.4*sin(t*37+2*sin(t*11)))`), fx: "lowpass=f=420,lowpass=f=900,volume=2.6" },
    { x: grit(seed + 5, "2600", env(0.03, 2.6, 0.06)), fx: "bandpass=f=1500:t=q:w=0.5,volume=2" }] },
  splash: { gain: -4, make: ({ v, seed, r }) => [
    { x: noise(seed, `${env(0, 13, 0.004)}`), fx: `lowpass=f=${Math.round(1500 * near(v, 0.1))},volume=1.8` },
    { x: noise(seed + 1, `0.8*${env(0.03, 3.4, 0.09)}*(0.75+0.25*sin(t*23+2*sin(t*13)))`), fx: "highpass=f=900,lowpass=f=6500,volume=1.1" },
    { x: `0.8*sin(2*PI*(150*t-32*t*t))*${env(0, 9, 0.004)}` },
    { x: bubbles(46, r, k => 0.1 + 1.25 * k ** 1.3, 320, 1600, 0.35) },
    { x: grit(seed + 7, "260*(1.8-t)", env(0.3, 1.6, 0.2)), fx: "bandpass=f=2700:t=q:w=1,volume=3" }] },
  "splash-small": { gain: 1.5, make: ({ v, seed, r }) => [
    { x: noise(seed, env(0, 24, 0.004)), fx: `lowpass=f=${Math.round(2100 * near(v, 0.12))},volume=1.4` },
    { x: noise(seed + 1, `0.6*${env(0.02, 9, 0.04)}`), fx: "highpass=f=1200,lowpass=f=6500" },
    { x: bubbles(16, r, k => 0.05 + 0.5 * k, 420, 1700, 0.4) }] },
  pump: { gain: -3, make: ({ seed, r, seconds }) => [
    { x: `(0.5*exp(-mod(t*17,1)*5)-0.1)*min(1,t*5)`, fx: `${peaks([190, 3, 10], [420, 4, 8])},lowpass=f=1100` },
    { x: noise(seed, `0.7*min(1,t*4)*(0.55+0.45*sin(2*PI*17*t))`), fx: "bandpass=f=700:t=q:w=0.6,volume=1.3" },
    { x: bubbles(60, r, k => 0.05 + (seconds - 0.2) * k, 260, 950, 0.5) }] },
  "soil-slide": { gain: 3.5, make: ({ seed, seconds }) => [
    { x: noise(seed, `${swell(0, seconds)}*(0.65+0.35*sin(t*19+3*sin(t*5.3)))`), fx: "lowpass=f=340,lowpass=f=800,volume=3" },
    { x: grit(seed + 3, `4200*${swell(0, seconds)}`, "1"), fx: "bandpass=f=1250:t=q:w=0.5,volume=2.2" },
    { x: grit(seed + 6, `38*${swell(0, seconds)}`, "1"), fx: "bandpass=f=640:t=q:w=3,volume=9" }] },
  slice: { gain: 5, make: ({ seed, seconds }) => [
    { x: noise(seed, `${swell(0, seconds)}`), fx: "lowpass=f=420,lowpass=f=900,volume=2.2" },
    { x: grit(seed + 3, `2600*${swell(0, seconds)}`, "1"), fx: "bandpass=f=1100:t=q:w=0.5,volume=1.7" }] },
  rumble: { gain: 0, make: ({ seed, seconds }) => [
    { x: noise(seed, `min(1,t*5)*min(1,(${seconds}-t)*0.6)*(0.65+0.35*sin(t*13+3*sin(t*4.7)))`), fx: "highpass=f=38,lowpass=f=120,lowpass=f=240,volume=6" },
    { x: `min(1,t*6)*min(1,(${seconds}-t)*0.6)*(0.5*sin(2*PI*47*t+2.5*sin(t*9))+0.35*sin(2*PI*71*t+3*sin(t*6.1)))*(0.7+0.3*sin(t*21))` },
    { x: grit(seed + 3, "1400", `min(1,t*4)*exp(-t*0.5)`), fx: "bandpass=f=780:t=q:w=0.5,volume=2.4" }] },
  "wave-crash": { gain: 0, make: ({ seed, r, seconds }) => [
    { x: noise(seed, `${env(0.25, 1.1, 0.25)}*(0.8+0.2*sin(t*9+2*sin(t*5)))`), fx: "highpass=f=60,lowpass=f=460,volume=2.6" },
    { x: noise(seed + 1, `${env(0.3, 0.95, 0.35)}*(0.75+0.25*sin(t*17+2*sin(t*11)))`), fx: "highpass=f=700,lowpass=f=6000,volume=0.9" },
    { x: `0.7*sin(2*PI*(88*t-9*t*t))*${env(0.25, 3, 0.05)}` },
    { x: bubbles(70, r, k => 0.5 + (seconds - 0.8) * k, 260, 1300, 0.25) }] },
  concrete: { gain: -4, make: ({ seed, r, seconds }) => [
    { x: noise(seed, `min(1,t*6)*(0.6+0.4*sin(t*27+4*sin(t*7.7)))`), fx: "bandpass=f=620:t=q:w=0.6,volume=1.2" },
    { x: Array.from({ length: 22 }, (_, i) => { const at = 0.03 + (seconds - 0.3) * r(i), f = 120 + 210 * r(i + 30); return `0.6*sin(2*PI*${n3(f)}*(t-${n3(at)})*(1-1.4*(t-${n3(at)})))*${env(at, 17, 0.012)}`; }).join("+") },
    { x: grit(seed + 3, "1900", "min(1,t*6)"), fx: "bandpass=f=1700:t=q:w=0.6,volume=1.7" }] },
  winch: { gain: 0.5, make: ({ seed, seconds }) => [
    { x: `min(1,t*7)*min(1,(${seconds}-t)*7)*(0.3*sin(2*PI*132*t+0.8*sin(2*PI*22*t))+0.22*sin(2*PI*264*t+0.5*sin(2*PI*22*t))+0.12*sin(2*PI*611*t+1.2*sin(2*PI*22*t)))`, fx: "lowpass=f=2200" },
    { x: `min(1,t*7)*0.5*exp(-mod(t*11,1)*30)*sin(2*PI*1900*t)`, fx: "lowpass=f=3500" },
    { x: noise(seed, "0.12*min(1,t*7)"), fx: "bandpass=f=1400:t=q:w=0.6" }] },
};

const ROUND = 1; // seconds the end of a loop is mixed into its start
const LOOP_RECIPES: Record<Loop, Recipe> = {
  river: { gain: 2.5, make: ({ seed, r, seconds }) => [
    { x: noise(seed, "0.85+0.15*sin(t*2.1+1.5*sin(t*0.9))"), fx: "highpass=f=180,lowpass=f=800,volume=0.9" },
    { x: noise(seed + 1, "0.75+0.25*sin(t*3.3+2*sin(t*1.3))"), fx: "highpass=f=1200,lowpass=f=4200,volume=0.35" },
    { x: bubbles(15 * seconds, r, k => (seconds - 0.1) * k, 380, 1500, 0.17) }] },
  flood: { gain: -1.5, make: ({ seed, r, seconds }) => [
    { x: noise(seed, "0.75+0.25*sin(t*1.7+2*sin(t*0.8))"), fx: "highpass=f=95,lowpass=f=520,volume=1.8" },
    { x: noise(seed + 1, "0.7+0.3*sin(t*4.1+2*sin(t*1.9))"), fx: "highpass=f=700,lowpass=f=3600,volume=0.65" },
    { x: bubbles(10 * seconds, r, k => (seconds - 0.1) * k, 220, 800, 0.35) }] },
  rain: { gain: 6, make: ({ seed }) => [
    { x: noise(seed, "0.5"), fx: "highpass=f=1800,lowpass=f=8500,volume=0.45" },
    { x: grit(seed + 1, "420"), fx: "bandpass=f=3100:t=q:w=1.2,volume=5" },
    { x: grit(seed + 2, "120"), fx: "bandpass=f=1150:t=q:w=2,volume=7" }] },
  // Two swells roll in during each round, so its end meets its start.
  sea: { gain: 0, make: ({ seed, r, seconds }) => [
    { x: noise(seed, "0.45+0.55*pow(0.5-0.5*cos(2*PI*t/4),2)"), fx: "highpass=f=110,lowpass=f=700,volume=1.2" },
    { x: noise(seed + 1, "0.15+0.85*pow(0.5-0.5*cos(2*PI*(t/4-0.12)),3)"), fx: "highpass=f=1100,lowpass=f=5200,volume=0.5" },
    { x: bubbles(7 * seconds, r, k => (seconds - 0.1) * k, 420, 1500, 0.1) }] },
  surge: { gain: 0, make: ({ seed, r, seconds }) => [
    { x: noise(seed, "0.8+0.2*sin(t*2.3+2*sin(t*0.9))"), fx: "highpass=f=45,lowpass=f=300,volume=2.6" },
    { x: noise(seed + 1, "0.7+0.3*sin(t*5.1+2*sin(t*2.3))"), fx: "highpass=f=600,lowpass=f=4800,volume=0.8" },
    { x: bubbles(12 * seconds, r, k => (seconds - 0.1) * k, 200, 900, 0.3) }] },
  // The firing beats a whole number of times in each second, so the end meets the start.
  engine: { gain: -4.5, make: ({ seed }) => [
    { x: "(exp(-mod(t*40,1)*5)-0.2)*(0.8+0.2*sin(2*PI*10*t))", fx: `${peaks([120, 3, 9], [240, 3, 8], [430, 4, 6])},lowpass=f=1500` },
    { x: noise(seed, "0.5*exp(-mod(t*40,1)*4)"), fx: "bandpass=f=900:t=q:w=0.6,volume=0.9" }] },
  wheels: { gain: 1, make: ({ seed, r, seconds }) => [
    { x: noise(seed, "0.6+0.4*sin(2*PI*3*t)"), fx: "lowpass=f=330,lowpass=f=700,volume=2.4" },
    { x: Array.from({ length: 3 * seconds }, (_, i) => ring(i / 3 + 0.05 * r(i), [[230 + 60 * r(i + 50), 32, 0.35], [520 + 120 * r(i + 80), 46, 0.22]])).join("+") },
    { x: grit(seed + 3, "1500"), fx: "bandpass=f=1600:t=q:w=0.6,volume=1.4" }] },
};

const isLoop = (name: string): name is Loop => name in LOOPS;
/** ffmpeg's arguments for one file, `world-<sound>-<version>` or `world-<loop>`. */
export function worldRecipe(file: SoundFile): string[] {
  const [, name, version] = /^world-(.+?)(?:-(\d+))?$/.exec(file)!;
  const loop = isLoop(name!);
  if (!loop && !(name! in SOUNDS && version)) throw new Error(`there is no sound "${file}"`);
  const v = version ? Number(version) - 1 : 0;
  const order = [...Object.keys(SOUNDS), ...Object.keys(LOOPS)].indexOf(name!);
  const seed = 1000 + order * 101 + v * 17;
  const seconds = loop ? LOOPS[name as Loop] + ROUND : SOUNDS[name as Sound].seconds;
  const { make, gain } = loop ? LOOP_RECIPES[name as Loop] : RECIPES[name as Sound];
  const layers = make({ v, seed, r: steady(seed), seconds });
  const mix = layers.map((l, i) => `[${i}:a]${l.fx ?? "anull"}[l${i}]`).join(";") + `;${layers.map((_, i) => `[l${i}]`).join("")}amix=inputs=${layers.length}:normalize=0`;
  const even = `highpass=f=90,volume=${gain}dB,alimiter=limit=0.85:level=0:attack=1:release=40`;
  const end = loop
    ? `[m];[m]${even},asplit[a][b];[a]atrim=start=${ROUND},asetpts=PTS-STARTPTS[late];[b]atrim=end=${ROUND},asetpts=PTS-STARTPTS[early];[late][early]acrossfade=d=${ROUND}:c1=qsin:c2=qsin[out]`
    : `,${even},afade=t=out:st=${n3(seconds - Math.min(0.12, seconds / 4))}:d=${n3(Math.min(0.12, seconds / 4))}[out]`;
  return [...layers.flatMap(l => ["-f", "lavfi", "-i", `aevalsrc=exprs='${l.x}':s=48000:d=${seconds}`]), "-filter_complex", mix + end, "-map", "[out]"];
}

/** Where a file comes from: the owner's own recording in assets/sfx, or the cache. */
export const worldSoundPath = (file: SoundFile, cacheDir = ".cache/sfx", overrideDir = "assets/sfx"): string => {
  const mine = join(overrideDir, `${file}.wav`);
  // A changed recipe gets a new name, so an old sound is never kept by mistake.
  return existsSync(mine) ? mine : join(cacheDir, `${file}-${createHash("sha1").update(worldRecipe(file).join("\n")).digest("hex").slice(0, 8)}.wav`);
};

/** Makes the sounds a video needs, once each. */
export async function ensureWorldSfx(run: Run, files: readonly SoundFile[], cacheDir = ".cache/sfx", overrideDir = "assets/sfx"): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const file of files) {
    const path = worldSoundPath(file, cacheDir, overrideDir);
    if (!existsSync(path)) await ffmpeg(run, [...worldRecipe(file), "-ar", "48000", "-ac", "2"], path);
    out[file] = path;
  }
  return out;
}
