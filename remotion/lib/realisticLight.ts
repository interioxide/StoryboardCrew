/** Light and sky of the realistic look, one for each lighting mood. Pure, so checks and tests can read it. */
import type { Scene3dSpec } from "../../src/script/scriptJson.js";
import type { LightMood } from "./lighting.js";

export type RealisticSky = {
  /** Overhead, near the horizon, and the haze that far things fade into. */
  zenith: string; horizon: string; haze: string;
  /** Cloud on its lit and shaded sides, and how much of the sky it covers, 0 to 1. */
  cloudLit: string; cloudDim: string; cover: number;
  /** 0 by day to 1 at night: stars, lit windows. */
  dark: number;
  /** Light on painted trees and far land. */
  ground: string;
  /** How bright the sun's glow in the sky is; 0 for none. */
  sun: number;
};
type Mood = Scene3dSpec["lighting"];
type Light = Pick<LightMood, "ambient" | "ambientIntensity" | "key" | "keyIntensity" | "fill" | "fillIntensity" | "rim" | "rimIntensity" | "envIntensity" | "exposure">;

const CLEAR: RealisticSky = { zenith: "#3E78B8", horizon: "#B9D3E6", haze: "#A3B7C6", cloudLit: "#FBF8F2", cloudDim: "#98A6B8", cover: 0.42, dark: 0, ground: "#FFFFFF", sun: 1 };
const LOW_SUN: RealisticSky = { zenith: "#5B7FA6", horizon: "#F2C493", haze: "#E3BE9B", cloudLit: "#FFE3BD", cloudDim: "#8E8496", cover: 0.46, dark: 0.1, ground: "#FFD9AC", sun: 1.5 };
const NIGHT: RealisticSky = { zenith: "#070D1C", horizon: "#1D2740", haze: "#182136", cloudLit: "#2B3750", cloudDim: "#121A2B", cover: 0.36, dark: 1, ground: "#3C4C6B", sun: 0 };
export const REALISTIC_SKY: Record<Mood, RealisticSky> = {
  day: CLEAR,
  golden: LOW_SUN,
  sunset: { ...LOW_SUN, zenith: "#46587F", horizon: "#EE9A67", haze: "#C98F77", cloudLit: "#FFBE8C", cloudDim: "#6E6079", dark: 0.35, ground: "#E9A67E", sun: 1.7 },
  night: NIGHT,
  dramatic: { ...NIGHT, zenith: "#10131F", horizon: "#3A3038", haze: "#2B262F", cloudLit: "#5A4A4B", cloudDim: "#1B1B26", cover: 0.62, dark: 0.8, ground: "#58505A" },
  noir: { ...NIGHT, zenith: "#0A0D14", horizon: "#2A3038", haze: "#22272E", cloudLit: "#3B434D", cloudDim: "#14181E", cover: 0.55, dark: 0.9, ground: "#49525E" },
  candlelit: { ...NIGHT, horizon: "#2C2320", haze: "#211B1A", ground: "#4B4039" },
  overcast: { ...CLEAR, zenith: "#97A3AF", horizon: "#C6CDD2", haze: "#BEC6CB", cloudLit: "#DDE1E4", cloudDim: "#8F99A3", cover: 0.95, ground: "#CDD3D8", sun: 0.1 },
  storm: { ...CLEAR, zenith: "#3A444F", horizon: "#77838B", haze: "#68747C", cloudLit: "#8A949C", cloudDim: "#2E363F", cover: 1, dark: 0.35, ground: "#7F8B95", sun: 0 },
  clinical: { ...CLEAR, cover: 0.3 },
};

/** Sun or moon as the main light, the sky filling the shade, and only a thin edge light. */
const SUN: Light = { ambient: "#BCD0E6", ambientIntensity: 0.62, key: "#FFF1DC", keyIntensity: 3.0, fill: "#A9C2DE", fillIntensity: 0.22, rim: "#FFF3E0", rimIntensity: 0.35, envIntensity: 0.55, exposure: 0.92 };
const MOON: Light = { ambient: "#6F8ABB", ambientIntensity: 0.95, key: "#B4C6EA", keyIntensity: 1.7, fill: "#FFB877", fillIntensity: 0.7, rim: "#9DB6E4", rimIntensity: 0.9, envIntensity: 0.55, exposure: 1.15 };
const LIGHT: Record<Mood, Light> = {
  day: SUN,
  golden: { ...SUN, key: "#FFC98A", keyIntensity: 2.9, ambient: "#C3BFD0", ambientIntensity: 0.5, rim: "#FFD9A8", rimIntensity: 0.6 },
  sunset: { ...SUN, key: "#FFA468", keyIntensity: 2.5, ambient: "#A79DBE", ambientIntensity: 0.48, rim: "#FFC08A", rimIntensity: 0.65 },
  night: MOON,
  dramatic: { ...MOON, key: "#FFC79A", keyIntensity: 2.1, ambient: "#6A6474", fill: "#7E93B8", fillIntensity: 0.35 },
  noir: { ...MOON, key: "#E6EAF0", keyIntensity: 2.0, ambient: "#6A7482", fill: "#AEB8C4", fillIntensity: 0.25 },
  candlelit: { ...MOON, key: "#FFB26A", keyIntensity: 1.9, ambient: "#5C5A62", fill: "#7A6A5E" },
  overcast: { ...SUN, ambient: "#D3DADF", ambientIntensity: 1.1, key: "#EEF2F5", keyIntensity: 1.35, rimIntensity: 0.2, envIntensity: 0.7 },
  storm: { ...SUN, ambient: "#8C99A6", ambientIntensity: 0.8, key: "#CBD6DF", keyIntensity: 1.1, rimIntensity: 0.35, exposure: 0.95 },
  clinical: { ...SUN, ambient: "#E2E8EC", ambientIntensity: 0.95, key: "#FFFFFF", keyIntensity: 2.0 },
};
export const realisticMood = (mood: LightMood, lighting: Mood): LightMood => {
  const sky = REALISTIC_SKY[lighting];
  return { ...mood, ...LIGHT[lighting], skyZenith: sky.zenith, skyHorizon: sky.horizon, fog: sky.haze, cloudTint: sky.cloudLit };
};
