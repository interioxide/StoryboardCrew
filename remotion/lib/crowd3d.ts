import type { CrowdBehavior, CrowdPropKind, CrowdSpec, SceneEra } from "../../src/script/scriptJson.js";
import { pointToPointEase } from "./actor3d.ts";

/**
 * Evaluates a crowd block's world-space [x, z] origin and Y-rotation for the current frame.
 * When `spec.moveTo` is set, smoothly accelerates from `spec.pos` to `spec.moveTo` over the scene
 * and auto-orients along the travel heading when `spec.rotY` is omitted.
 */
export function evaluateCrowdOrigin(
  spec: Pick<CrowdSpec, "pos" | "moveTo" | "rotY">,
  frame: number,
  durationFrames: number,
): { x: number; z: number; rotY: number } {
  const [sx, sz] = spec.pos;
  if (!spec.moveTo) {
    return { x: sx, z: sz, rotY: spec.rotY ?? 0 };
  }
  const [tx, tz] = spec.moveTo;
  const pct = Math.max(0, Math.min(1, frame / Math.max(1, durationFrames - 1)));
  const { progress: u } = pointToPointEase(pct);
  const dx = tx - sx;
  const dz = tz - sz;
  const rotY = spec.rotY !== undefined
    ? spec.rotY
    : Math.hypot(dx, dz) > 0.05
      ? Math.atan2(dx, dz)
      : 0;
  return { x: sx + dx * u, z: sz + dz * u, rotY };
}

/** Uniform scale bringing 3D crowd figures (~1.66u base) up to match 2D Character2D3D height (~2.06u). */
export const CROWD_CHARACTER_SCALE = 1.24;

/** Maximum anatomical neck turn (radians) left or right relative to shoulder yaw when tracking `lookAt`. */
export const MAX_NECK_YAW = 0.65;

export type Vec3 = [number, number, number];

export type CrowdHairStyle = "parted" | "wavy" | "curly" | "bob" | "bangs" | "ponytail" | "bun" | "long" | "bald";
export type CrowdOuterwearKind = "none" | "jacket" | "vest" | "apron" | "shawl" | "cloak";
export type CrowdSleeveStyle = "long" | "short" | "rolled";
export type CrowdCollarStyle = "crew" | "collared" | "scarf" | "tie";
export type CrowdHatKind = "none" | "headscarf" | "hood" | "beret" | "wide-brim" | "fedora" | "cap";
export type CrowdHeldProp = "none" | "sign" | "flag" | "phone" | "umbrella" | "torch";

export interface CrowdMemberTraits {
  heightScale: number;
  widthScale: number;
  phase: number;
  archetype: number;
  wearsSkirt: boolean;
  outerwear: CrowdOuterwearKind;
  sleeveStyle: CrowdSleeveStyle;
  collarStyle: CrowdCollarStyle;
  hairStyle: CrowdHairStyle;
  hasBangs: boolean;
  hasLongBack: boolean;
  hasPonytail: boolean;
  hasBun: boolean;
  hasCurlyVolume: boolean;
  hasMustache: boolean;
  hasBeard: boolean;
  hasGlasses: boolean;
  hatKind: CrowdHatKind;
  heldProp: CrowdHeldProp;
  outfitColor: string;
  outerwearColor: string;
  skirtColor: string;
  trouserColor: string;
  skinColor: string;
  hairColor: string;
  collarColor: string;
  beltColor: string;
  hatColor: string;
  shoeColor: string;
  propColor: string;
}

export interface CrowdLegPose {
  hip: Vec3;
  knee: Vec3;
  ankle: Vec3;
  shoePos: Vec3;
  hipPitch: number;
  kneeBend: number;
  footPitch: number;
}

export interface CrowdArmPose {
  shoulder: Vec3;
  elbow: Vec3;
  wrist: Vec3;
  upperZ: number;
  elbowZ: number;
  fwdX: number;
}

export interface CrowdFaceState {
  /** 0 = eyes fully open, 1 = eyes fully closed (deterministic blink pulse). */
  blink: number;
  browLift: number;
  browTilt: number;
  mouthOpen: number;
  mouthWidth: number;
  mouthCurve: number;
}

export interface CrowdMemberPose {
  /** Member root position in crowd-local space (before CROWD_CHARACTER_SCALE & block pos/rotY). */
  x: number;
  z: number;
  baseX: number;
  baseZ: number;
  hipY: number;
  torsoY: number;
  shoulderY: number;
  headPos: Vec3;
  neckPos: Vec3;
  hipYaw: number;
  shoulderYaw: number;
  torsoLeanX: number;
  torsoSwayZ: number;
  breathScale: number;
  headYaw: number;
  headPitch: number;
  headTiltZ: number;
  energy: number;
  isSeated: boolean;
  legs: [CrowdLegPose, CrowdLegPose];
  arms: [CrowdArmPose, CrowdArmPose];
  face: CrowdFaceState;
}

const DEFAULT_OUTFITS = ["#9A4A3C", "#3F6E8C", "#C9A13B", "#4E7A4A", "#6B4E7A", "#B06A3A"];
const HISTORICAL_OUTFITS = ["#8B5A3C", "#4F6354", "#7C4D3A", "#A88B56", "#5E564C", "#684C5A", "#4A5A6A", "#9B7B58"];
const SKINS = ["#F4D2B4", "#E6BC96", "#D6A378", "#BA8358", "#8F5E3D", "#6C432B"];
const HAIRS = ["#231914", "#462F20", "#6B462C", "#1C2029", "#8B6746", "#A7A299", "#7C3B21", "#34261E"];
const TROUSERS = ["#3B3530", "#4A4640", "#2F3542", "#5C4B3B", "#3A443D", "#4F3F36", "#2B323D"];
const COLLAR_COLORS = ["#F2EAD8", "#E4D9BF", "#D8CBB0", "#CBD5E1", "#E6C994", "#D97757"];
const BELT_COLORS = ["#3B2618", "#4A3222", "#26201D", "#6B4423", "#2B3442"];
const SHOE_COLORS = ["#201B1A", "#3B281E", "#2C2E33", "#4A3425", "#1A1A1E"];
const HISTORICAL_HATS = ["#E6DCC4", "#D4C6AA", "#6E4A2E", "#5C4B3B", "#4A5D4E", "#7C3E24", "#8C7B5E"];
const VINTAGE_HATS = ["#3B3530", "#5C4B3B", "#2F3542", "#7C6A56", "#4A5568", "#6B4423"];
const MODERN_HATS = ["#1E293B", "#334155", "#7F1D1D", "#1E3A5F", "#3F6212", "#475569", "#854D0E"];
const PROP_COLORS = ["#E2E8F0", "#C84B31", "#2D6A9F", "#D9A441", "#3D7A5A", "#6D4C7D"];

/** Deterministic pseudo-random number in [0, 1) from integer index and salt. */
export function crowdHash01(i: number, salt: number): number {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Adjust a 6-digit hex color's RGB channels by `delta` (-255..255). */
export function shadeHex(hex: string, delta: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1]!, 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, v + delta));
  const r = clamp((n >> 16) & 255);
  const g = clamp((n >> 8) & 255);
  const b = clamp(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** Per-member organic bob and cheer/wave intensity at time `tSec` (starts at `cheerS`): [lift, armsUp 0..1]. */
export function crowdMotion(i: number, tSec: number, cheerS: number | undefined): [number, number] {
  const phase = (i * 1.6180339) % (Math.PI * 2);
  const idle = Math.sin(tSec * 1.85 + phase) * 0.015;
  if (cheerS === undefined) return [idle, 0];
  // Staggered human reaction delay (0..0.38s) so crowd members don't snap up on the exact same frame
  const stagger = (i * 0.137) % 0.38;
  const elapsed = tSec - (cheerS + stagger);
  if (elapsed <= 0) return [idle, 0];
  const k = Math.min(1, elapsed / 0.34);
  const smoothK = k * k * (3 - 2 * k);
  const bounce = Math.pow(Math.sin(elapsed * 2.7 + phase), 2) * 0.08 * smoothK;
  return [idle + bounce, smoothK];
}

function isHistoricalEra(era?: SceneEra): boolean {
  return era === "ancient" || era === "medieval" || era === "renaissance" || era === "early-modern";
}

function resolveHeldProp(i: number, propsMode: CrowdPropKind | undefined, behavior: CrowdBehavior, era?: SceneEra): CrowdHeldProp {
  const mode = propsMode ?? "auto";
  if (mode === "none") return "none";
  const r = crowdHash01(i, 41);
  if (mode === "auto") {
    if (behavior === "protest" && r < 0.36) return "sign";
    return "none";
  }
  if (mode === "signs") return r < 0.46 ? "sign" : "none";
  if (mode === "flags") return r < 0.42 ? "flag" : "none";
  if (mode === "phones") {
    if (isHistoricalEra(era) || era === "vintage") return "none";
    return r < 0.5 ? "phone" : "none";
  }
  if (mode === "umbrellas") return r < 0.65 ? "umbrella" : "none";
  if (mode === "torches") return r < 0.48 ? "torch" : "none";
  return "none";
}

/** Deterministically generates anatomy, era-accurate wardrobe, hair, eyewear, and prop traits for member `i`. */
export function crowdMemberTraits(
  i: number,
  options: {
    colors?: string[];
    era?: SceneEra;
    behavior?: CrowdBehavior;
    props?: CrowdPropKind;
  } = {},
): CrowdMemberTraits {
  const era = options.era;
  const behavior = options.behavior ?? "watch";
  const historical = isHistoricalEra(era);
  const vintage = era === "vintage";
  const palette = options.colors?.length ? options.colors : historical ? HISTORICAL_OUTFITS : DEFAULT_OUTFITS;

  const heightScale = 0.88 + crowdHash01(i, 3) * 0.2;
  const widthScale = 0.88 + crowdHash01(i, 4) * 0.24;
  const phase = (i * 1.6180339) % (Math.PI * 2);
  const archetype = i % 7;

  const wearsSkirt = crowdHash01(i, 11) < (historical ? 0.46 : vintage ? 0.4 : 0.32);

  // Outerwear layer
  const outRoll = crowdHash01(i, 21);
  let outerwear: CrowdOuterwearKind = "none";
  if (historical) {
    if (wearsSkirt) {
      outerwear = outRoll < 0.34 ? "apron" : outRoll < 0.6 ? "shawl" : outRoll < 0.78 ? "cloak" : "none";
    } else {
      outerwear = outRoll < 0.32 ? "vest" : outRoll < 0.56 ? "cloak" : outRoll < 0.72 ? "apron" : "none";
    }
  } else if (vintage) {
    outerwear = wearsSkirt
      ? outRoll < 0.35 ? "shawl" : outRoll < 0.65 ? "jacket" : "none"
      : outRoll < 0.48 ? "jacket" : outRoll < 0.72 ? "vest" : "none";
  } else {
    outerwear = outRoll < 0.36 ? "jacket" : outRoll < 0.54 ? "vest" : wearsSkirt && outRoll < 0.66 ? "shawl" : "none";
  }

  // Sleeve length (short/rolled sleeves expose forearms in skin tone)
  const sleeveRoll = crowdHash01(i, 22);
  let sleeveStyle: CrowdSleeveStyle = "long";
  if (outerwear === "jacket" || outerwear === "cloak") {
    sleeveStyle = "long";
  } else if (historical) {
    sleeveStyle = sleeveRoll < 0.2 ? "rolled" : "long";
  } else {
    sleeveStyle = sleeveRoll < 0.32 ? "short" : sleeveRoll < 0.52 ? "rolled" : "long";
  }

  // Collar / neckwear
  const collarRoll = crowdHash01(i, 23);
  let collarStyle: CrowdCollarStyle = "crew";
  if (historical) {
    collarStyle = collarRoll < 0.42 ? "scarf" : collarRoll < 0.76 ? "collared" : "crew";
  } else if (vintage) {
    collarStyle = !wearsSkirt && collarRoll < 0.38 ? "tie" : collarRoll < 0.7 ? "collared" : "scarf";
  } else {
    collarStyle = !wearsSkirt && outerwear === "jacket" && collarRoll < 0.25 ? "tie" : collarRoll < 0.45 ? "collared" : collarRoll < 0.62 ? "scarf" : "crew";
  }

  // Hair styles
  const hairRoll = crowdHash01(i, 24);
  let hairStyle: CrowdHairStyle;
  if (wearsSkirt) {
    if (hairRoll < 0.22) hairStyle = "long";
    else if (hairRoll < 0.42) hairStyle = "ponytail";
    else if (hairRoll < 0.58) hairStyle = "bun";
    else if (hairRoll < 0.74) hairStyle = "bob";
    else if (hairRoll < 0.88) hairStyle = "wavy";
    else hairStyle = "curly";
  } else {
    if (hairRoll < 0.32) hairStyle = "parted";
    else if (hairRoll < 0.52) hairStyle = "wavy";
    else if (hairRoll < 0.68) hairStyle = "curly";
    else if (hairRoll < 0.8) hairStyle = "bangs";
    else if (hairRoll < 0.9) hairStyle = "bald";
    else hairStyle = historical ? "long" : "ponytail";
  }

  const hasBangs = hairStyle === "bangs" || hairStyle === "bob" || (hairStyle === "parted" && crowdHash01(i, 25) < 0.55);
  const hasLongBack = hairStyle === "long" || hairStyle === "bob" || (hairStyle === "wavy" && wearsSkirt);
  const hasPonytail = hairStyle === "ponytail";
  const hasBun = hairStyle === "bun";
  const hasCurlyVolume = hairStyle === "curly" || hairStyle === "wavy";

  // Facial hair (male members only)
  const facialRoll = crowdHash01(i, 13);
  const beardChance = historical ? 0.42 : vintage ? 0.14 : 0.22;
  const mustacheChance = historical ? 0.52 : vintage ? 0.36 : 0.28;
  const hasBeard = !wearsSkirt && facialRoll < beardChance;
  const hasMustache = !wearsSkirt && (hasBeard || crowdHash01(i, 26) < mustacheChance);

  // Eyeglasses (modern & vintage only)
  const hasGlasses = !historical && crowdHash01(i, 27) < (vintage ? 0.16 : 0.2);

  // Era-matched headwear
  const hatRoll = crowdHash01(i, 14);
  const hatChance = historical ? 0.46 : vintage ? 0.42 : 0.24;
  let hatKind: CrowdHatKind = "none";
  if (hatRoll < hatChance) {
    const kindRoll = crowdHash01(i, 15);
    if (historical) {
      if (wearsSkirt) {
        hatKind = kindRoll < 0.55 ? "headscarf" : kindRoll < 0.82 ? "hood" : "wide-brim";
      } else {
        hatKind = kindRoll < 0.34 ? "beret" : kindRoll < 0.68 ? "wide-brim" : "hood";
      }
    } else if (vintage) {
      if (wearsSkirt) {
        hatKind = kindRoll < 0.45 ? "beret" : kindRoll < 0.8 ? "wide-brim" : "headscarf";
      } else {
        hatKind = kindRoll < 0.6 ? "fedora" : "beret";
      }
    } else {
      hatKind = kindRoll < 0.5 ? "cap" : kindRoll < 0.78 ? "beret" : "fedora";
    }
  }

  const outfitColor = palette[i % palette.length]!;
  const outerwearColor =
    outerwear === "apron"
      ? COLLAR_COLORS[i % COLLAR_COLORS.length]!
      : shadeHex(palette[(i + 2) % palette.length]!, outerwear === "jacket" || outerwear === "cloak" ? -26 : -14);
  const skirtColor = crowdHash01(i, 16) < 0.55 ? shadeHex(outfitColor, -18) : TROUSERS[i % TROUSERS.length]!;
  const skinColor = SKINS[Math.floor(crowdHash01(i, 6) * SKINS.length)]!;
  const hairColor = HAIRS[Math.floor(crowdHash01(i, 7) * HAIRS.length)]!;
  const trouserColor = TROUSERS[Math.floor(crowdHash01(i, 8) * TROUSERS.length)]!;
  const collarColor = COLLAR_COLORS[i % COLLAR_COLORS.length]!;
  const beltColor = BELT_COLORS[i % BELT_COLORS.length]!;
  const hatPalette = historical ? HISTORICAL_HATS : vintage ? VINTAGE_HATS : MODERN_HATS;
  const hatColor = hatPalette[Math.floor(crowdHash01(i, 17) * hatPalette.length)]!;
  const shoeColor = SHOE_COLORS[Math.floor(crowdHash01(i, 28) * SHOE_COLORS.length)]!;
  const propColor = PROP_COLORS[Math.floor(crowdHash01(i, 29) * PROP_COLORS.length)]!;

  const heldProp = resolveHeldProp(i, options.props, behavior, era);

  return {
    heightScale,
    widthScale,
    phase,
    archetype,
    wearsSkirt,
    outerwear,
    sleeveStyle,
    collarStyle,
    hairStyle,
    hasBangs,
    hasLongBack,
    hasPonytail,
    hasBun,
    hasCurlyVolume,
    hasMustache,
    hasBeard,
    hasGlasses,
    hatKind,
    heldProp,
    outfitColor,
    outerwearColor,
    skirtColor,
    trouserColor,
    skinColor,
    hairColor,
    collarColor,
    beltColor,
    hatColor,
    shoeColor,
    propColor,
  };
}

/** Deterministic blink amount in [0, 1] (0 = open, 1 = closed) with staggered natural timing. */
export function crowdBlinkAmount(i: number, tSec: number): number {
  const period = 2.6 + crowdHash01(i, 31) * 2.4;
  const offset = crowdHash01(i, 32) * period;
  const cycle = ((tSec + offset) % period + period) % period;
  const blinkDur = 0.14;
  if (cycle > blinkDur) return 0;
  // Smooth bell curve peaking at 1.0 in the middle of the 0.14s blink
  return Math.sin((cycle / blinkDur) * Math.PI);
}

/** Normalize an angle to [-PI, PI]. */
function wrapAngle(a: number): number {
  let r = (a + Math.PI) % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r - Math.PI;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Evaluates full anatomical pose for crowd member `i` at time `tSec`:
 * - 2-segment legs (hip → knee → ankle + pitched shoe) with anatomical backward knee bend
 * - 2-segment arms (shoulder → elbow → wrist) with behavior + prop poses
 * - Hip-vs-shoulder yaw twist, breathing scale, torso lean/sway
 * - Focal `lookAt` head yaw clamped within `±MAX_NECK_YAW`
 * - Blinking eyes, reactive eyebrows, and expressive mouth state
 */
export function evaluateCrowdMember(
  i: number,
  spec: CrowdSpec,
  traits: CrowdMemberTraits,
  tSec: number,
  cheerS: number | undefined,
): CrowdMemberPose {
  const cols = spec.cols ?? 6;
  const spacing = spec.spacing ?? 0.85;
  const behavior: CrowdBehavior = spec.behavior ?? "watch";

  const r = Math.floor(i / cols);
  const k = i % cols;
  const localSpacing = Math.max(0.62, spacing / CROWD_CHARACTER_SCALE);
  const jitterX = (crowdHash01(i, 1) - 0.5) * 0.22;
  const jitterZ = (crowdHash01(i, 2) - 0.5) * 0.2;
  const baseX = (k - (cols - 1) / 2) * localSpacing + (r % 2 ? localSpacing * 0.48 : 0) + jitterX;
  const baseZ = -r * localSpacing * 0.92 + jitterZ;

  const h = traits.heightScale;
  const w = traits.widthScale;
  const phase = traits.phase;
  const arch = traits.archetype;

  const [baseLift, cheerK] = crowdMotion(i, tSec, cheerS);
  const isDancing = behavior === "dance";
  const isCheering = behavior === "cheer" || behavior === "protest";
  const isMarching = behavior === "march";
  const isStrolling = behavior === "stroll";
  const isSeated = behavior === "sit";
  const isPanicking = behavior === "panic";
  const energy = isCheering ? 1 : isPanicking ? 0.95 : cheerK;

  // Behavior-specific groove, stride, and hip placement
  const dancePhase = tSec * Math.PI * 1.45 + phase;
  const danceSway = isDancing ? Math.sin(dancePhase) : 0;
  const dancePlie = isDancing ? Math.pow(Math.cos(dancePhase), 2) : 0;

  const marchFreq = isPanicking ? 8.2 : isMarching ? 5.2 : isStrolling ? 3.1 : 0;
  const stridePhase = isMarching
    ? tSec * marchFreq + phase * 0.22
    : isStrolling
      ? tSec * marchFreq + phase
      : isPanicking
        ? tSec * marchFreq + phase * 1.3
        : 0;

  // Weight shift on idle standing so people aren't frozen symmetrically
  const weightShift = !isSeated && !isMarching && !isPanicking && !isDancing
    ? Math.sin(tSec * 0.72 + phase) * 0.032
    : 0;

  const hipShiftX = isDancing
    ? danceSway * 0.11
    : isStrolling
      ? Math.sin(stridePhase) * 0.035
      : weightShift;

  const x = baseX + hipShiftX;
  const z = baseZ + (isPanicking ? Math.sin(tSec * 4.2 + phase) * 0.04 : 0);

  const lift = isSeated
    ? Math.sin(tSec * 1.6 + phase) * 0.008 + cheerK * 0.03
    : isDancing
      ? -0.055 * dancePlie + 0.012
      : isPanicking
        ? Math.abs(Math.sin(stridePhase)) * 0.085
        : isMarching
          ? Math.abs(Math.sin(stridePhase)) * 0.048
          : isStrolling
            ? Math.abs(Math.sin(stridePhase)) * 0.026
            : baseLift + (isCheering ? Math.pow(Math.sin(tSec * 2.7 + phase), 2) * 0.07 : 0);

  const hipY = (isSeated ? 0.47 : 0.74) * h + lift * 0.7;

  // Natural hip yaw vs counter-rotated shoulder twist
  const hipYaw = (crowdHash01(i, 5) - 0.5) * 0.4 + Math.sin(tSec * 0.65 + phase) * 0.06;
  const torsoTwist = isDancing
    ? -danceSway * 0.16
    : isMarching || isStrolling || isPanicking
      ? -Math.sin(stridePhase) * (isPanicking ? 0.22 : isMarching ? 0.14 : 0.1)
      : Math.sin(tSec * 0.9 + phase * 1.3) * 0.06;
  const shoulderYaw = hipYaw + torsoTwist;

  const torsoSwayZ = isDancing
    ? -danceSway * 0.095
    : isPanicking
      ? Math.sin(stridePhase) * 0.08
      : Math.sin(tSec * 1.45 + phase) * (0.025 + energy * 0.04) - weightShift * 0.6;

  const torsoLeanX = isPanicking
    ? 0.24
    : isSeated
      ? 0.05 + energy * 0.06
      : isMarching
        ? 0.06
        : isCheering
          ? -0.04 * energy
          : 0.02;

  const breathScale = 1 + Math.sin(tSec * 2.1 + phase) * (isPanicking ? 0.042 : 0.02);

  // 1. Two-segment articulated legs (hip -> knee -> ankle + pitched shoe)
  const cosHip = Math.cos(hipYaw);
  const sinHip = Math.sin(hipYaw);
  const thighLen = 0.36 * h;
  const calfLen = 0.35 * h;

  const computeLeg = (side: -1 | 1): CrowdLegPose => {
    const legOffX = side * 0.105 * w;
    const hx = x + legOffX * cosHip;
    const hz = z - legOffX * sinHip;
    const hip: Vec3 = [hx, hipY, hz];

    let hipPitch = 0; // + = thigh swings forward (+Z)
    let kneeBend = 0.08; // >= 0, bends calf backward relative to thigh

    if (isSeated) {
      hipPitch = 1.44 + Math.sin(tSec * 1.3 + phase + side) * 0.03;
      kneeBend = 1.48;
    } else if (isPanicking) {
      const sWave = Math.sin(stridePhase + (side > 0 ? 0 : Math.PI));
      hipPitch = sWave * 0.56 + 0.16;
      kneeBend = 0.22 + Math.max(0, sWave) * 0.78 + Math.max(0, -sWave) * 0.32;
    } else if (isMarching) {
      const sWave = Math.sin(stridePhase + (side > 0 ? 0 : Math.PI));
      hipPitch = sWave * 0.38 + 0.05;
      kneeBend = 0.1 + Math.max(0, sWave) * 0.48 + Math.max(0, -sWave) * 0.16;
    } else if (isStrolling) {
      const sWave = Math.sin(stridePhase + (side > 0 ? 0 : Math.PI));
      hipPitch = sWave * 0.24 + 0.02;
      kneeBend = 0.08 + Math.max(0, sWave) * 0.28 + Math.max(0, -sWave) * 0.1;
    } else if (isDancing) {
      const stepLift = Math.max(0, side * danceSway);
      hipPitch = 0.16 * dancePlie + stepLift * 0.24;
      kneeBend = 0.32 * dancePlie + stepLift * 0.36 + 0.08;
    } else {
      // Natural asymmetric idle stance (one knee slightly softer as weight shifts)
      const soft = Math.max(0, -side * Math.sign(weightShift || 1)) * 0.09;
      hipPitch = soft * 0.55;
      kneeBend = 0.06 + soft + energy * 0.08;
    }

    // Clamp kneeBend >= 0 so knees never hyperextend backward
    kneeBend = Math.max(0, kneeBend);
    const calfPitch = hipPitch - kneeBend;
    const splayX = side * 0.02;

    // Local thigh vector -> block space
    const tLocX = splayX;
    const tLocY = -Math.cos(hipPitch) * thighLen;
    const tLocZ = Math.sin(hipPitch) * thighLen;
    const kx = hx + tLocX * cosHip + tLocZ * sinHip;
    const ky = hipY + tLocY;
    const kz = hz - tLocX * sinHip + tLocZ * cosHip;
    const knee: Vec3 = [kx, ky, kz];

    // Local calf vector -> block space
    const cLocX = splayX * 0.5;
    const cLocY = -Math.cos(calfPitch) * calfLen;
    const cLocZ = Math.sin(calfPitch) * calfLen;
    const ax = kx + cLocX * cosHip + cLocZ * sinHip;
    const ay = Math.max(0.05, ky + cLocY);
    const az = kz - cLocX * sinHip + cLocZ * cosHip;
    const ankle: Vec3 = [ax, ay, az];

    const footLift = Math.max(0, ay - 0.055);
    const footPitch = footLift > 0.01 ? clamp(calfPitch * 0.42, -0.35, 0.35) : 0;
    const shoePos: Vec3 = [
      ax + sinHip * 0.042,
      Math.max(0.044, ay - 0.012),
      az + cosHip * 0.042,
    ];

    return { hip, knee, ankle, shoePos, hipPitch, kneeBend, footPitch };
  };

  const legs: [CrowdLegPose, CrowdLegPose] = [computeLeg(-1), computeLeg(1)];

  // 2. Torso, shoulders, neck, and head
  const cosSh = Math.cos(shoulderYaw);
  const sinSh = Math.sin(shoulderYaw);
  const torsoY = hipY + 0.29 * h;
  const shoulderY = hipY + 0.56 * h;

  const leanOffsetZ = Math.sin(torsoLeanX) * 0.24 * h;
  const neckPos: Vec3 = [
    x - Math.sin(torsoSwayZ) * 0.18 * h + sinSh * leanOffsetZ * 0.7,
    shoulderY + 0.045 * h,
    z + cosSh * leanOffsetZ * 0.7,
  ];
  const headPos: Vec3 = [
    x - Math.sin(torsoSwayZ) * 0.26 * h + sinSh * leanOffsetZ,
    shoulderY + 0.215 * h,
    z + cosSh * leanOffsetZ,
  ];

  // Focal lookAt tracking (clamped to ±MAX_NECK_YAW) + subtle organic glance
  const microGlance = Math.sin(tSec * 1.1 + phase * 1.7) * (spec.lookAt ? 0.06 : 0.14);
  let headYaw = shoulderYaw + microGlance;
  if (spec.lookAt) {
    const blockRot = spec.rotY ?? 0;
    const cosR = Math.cos(blockRot);
    const sinR = Math.sin(blockRot);
    const scaledX = headPos[0] * CROWD_CHARACTER_SCALE;
    const scaledZ = headPos[2] * CROWD_CHARACTER_SCALE;
    const worldX = spec.pos[0] + scaledX * cosR + scaledZ * sinR;
    const worldZ = spec.pos[1] - scaledX * sinR + scaledZ * cosR;
    const dx = spec.lookAt[0] - worldX;
    const dz = spec.lookAt[1] - worldZ;
    if (dx * dx + dz * dz > 1e-4) {
      const worldTargetYaw = Math.atan2(dx, dz);
      const localTargetYaw = worldTargetYaw - blockRot;
      const delta = clamp(wrapAngle(localTargetYaw - shoulderYaw), -MAX_NECK_YAW, MAX_NECK_YAW);
      headYaw = shoulderYaw + clamp(delta + microGlance * 0.5, -MAX_NECK_YAW, MAX_NECK_YAW);
    }
  }

  const headPitch = isPanicking
    ? -0.06 + Math.sin(tSec * 5.2 + phase) * 0.05
    : isCheering
      ? -0.08 * energy + Math.sin(tSec * 3.1 + phase) * 0.04
      : Math.sin(tSec * 0.95 + phase * 1.3) * 0.045;

  const headTiltZ = isDancing ? danceSway * 0.07 : -torsoSwayZ * 0.45;

  // 3. Facial expression & deterministic blink
  const blink = crowdBlinkAmount(i, tSec);
  const chatter = !isPanicking && energy < 0.25 && (arch === 0 || arch === 3)
    ? Math.max(0, Math.sin(tSec * 4.8 + phase * 2.1)) * 0.28
    : 0;
  const browLift = isPanicking
    ? 0.022
    : energy * 0.015 + (isDancing ? 0.008 : 0) + chatter * 0.004;
  const browTilt = isPanicking
    ? 0.22 // alarmed raised inner brows
    : behavior === "protest"
      ? -0.18 // determined/angry furrow
      : isDancing || energy > 0.35
        ? 0.1
        : 0;

  const mouthOpen = isPanicking
    ? 1.15 + Math.abs(Math.sin(tSec * 7.2 + phase)) * 0.35
    : energy > 0.25
      ? 0.8 + Math.abs(Math.sin(tSec * 5.5 + phase)) * 0.65
      : isDancing
        ? 0.62
        : 0.34 + chatter;

  const mouthWidth = isPanicking ? 0.95 : energy > 0.25 || isDancing ? 1.25 : 1.05;
  const mouthCurve = isPanicking || behavior === "protest" ? -0.4 : energy > 0.25 || isDancing ? 0.8 : 0.25;

  const face: CrowdFaceState = { blink, browLift, browTilt, mouthOpen, mouthWidth, mouthCurve };

  // 4. Two-segment articulated arms (shoulder -> elbow -> wrist)
  const upperLen = 0.27 * h;
  const foreLen = 0.25 * h;

  const computeArm = (side: -1 | 1): CrowdArmPose => {
    let upperZ = side * 0.14;
    let elbowZ = -side * 0.18;
    let fwdX = 0.08;

    // Right arm holding a crowd prop overrides its posture naturally
    if (side > 0 && traits.heldProp !== "none") {
      const bob = Math.sin(tSec * (isCheering ? 4.4 : 2.1) + phase) * 0.12;
      if (traits.heldProp === "phone") {
        upperZ = side * 0.42;
        elbowZ = -side * 1.48;
        fwdX = 0.72 + bob * 0.25;
      } else if (traits.heldProp === "umbrella") {
        upperZ = side * 0.34;
        elbowZ = -side * 1.55;
        fwdX = 0.35;
      } else {
        // sign, flag, or torch raised high
        upperZ = side * (1.85 + bob + energy * 0.35);
        elbowZ = -side * 0.36;
        fwdX = 0.32;
      }
    } else if (isPanicking) {
      const pump = Math.sin(stridePhase + (side > 0 ? Math.PI : 0));
      if (arch % 2 === 0) {
        // Running arm pump
        upperZ = side * 0.26;
        elbowZ = -side * 1.18;
        fwdX = 0.32 + pump * 0.65;
      } else {
        // Defensive raised hands while fleeing
        upperZ = side * (1.55 + Math.sin(tSec * 7.0 + phase + side) * 0.28);
        elbowZ = -side * 0.72;
        fwdX = 0.55;
      }
    } else if (isSeated) {
      if (energy > 0.15) {
        const clap = Math.abs(Math.sin(tSec * 5.6 + phase));
        upperZ = side * 0.36;
        elbowZ = -side * (1.12 - clap * 0.42) * energy;
        fwdX = 0.66;
      } else if (arch === 1) {
        // Arms folded in audience
        upperZ = side * 0.24;
        elbowZ = -side * 1.32;
        fwdX = 0.36;
      } else {
        // Hands resting comfortably in lap
        upperZ = side * 0.18;
        elbowZ = -side * 0.78;
        fwdX = 0.42;
      }
    } else if (isDancing) {
      const armWave = Math.sin(dancePhase - 0.45);
      const liftAmt = side < 0 ? Math.max(0, armWave) : Math.max(0, -armWave);
      const lowAmt = side < 0 ? Math.max(0, -armWave) : Math.max(0, armWave);
      upperZ = side * (0.48 + liftAmt * 0.78 - lowAmt * 0.18);
      elbowZ = side * (0.58 + Math.sin(dancePhase - 1.0) * 0.26);
      fwdX = 0.28 + liftAmt * 0.18;
    } else if (energy > 0.05) {
      if (arch === 1 || arch === 5) {
        const clap = Math.abs(Math.sin(tSec * 5.6 + phase));
        upperZ = side * (0.38 + (1 - energy) * -0.2);
        elbowZ = -side * (1.15 - clap * 0.42) * energy;
        fwdX = 0.68 * energy;
      } else if (arch === 2 || behavior === "protest") {
        const pump = Math.sin(tSec * 5.2 + phase) * 0.22;
        if (side > 0) {
          upperZ = side * (2.35 + pump) * energy + side * 0.15 * (1 - energy);
          elbowZ = -side * 0.35 * energy;
          fwdX = 0.25 * energy;
        } else {
          upperZ = side * 0.52;
          elbowZ = -side * 1.15;
          fwdX = 0.08;
        }
      } else if (arch === 4) {
        if (side > 0) {
          upperZ = side * (1.28 + Math.sin(tSec * 3.5 + phase) * 0.12) * energy;
          elbowZ = -side * 0.12;
          fwdX = 0.65 * energy;
        } else {
          upperZ = side * (0.55 + Math.sin(tSec * 3.2 + phase) * 0.18);
          elbowZ = -side * 0.65;
          fwdX = 0.22;
        }
      } else {
        const wave = Math.sin(tSec * 4.5 + phase + (side > 0 ? 0 : 1.05)) * 0.26;
        upperZ = side * (0.16 + energy * (2.22 + wave));
        elbowZ = -side * (0.28 + Math.cos(tSec * 4.5 + phase) * 0.18) * energy;
        fwdX = 0.22 * energy;
      }
    } else if (isMarching || isStrolling) {
      const swingAmp = isMarching ? 0.46 : 0.28;
      const swing = Math.sin(stridePhase + (side > 0 ? Math.PI : 0)) * swingAmp;
      upperZ = side * 0.12;
      elbowZ = -side * (isMarching ? 0.32 : 0.2);
      fwdX = 0.12 + swing;
    } else {
      const idleBreath = Math.sin(tSec * 1.85 + phase) * 0.05;
      if (arch === 1) {
        upperZ = side * (0.54 + idleBreath);
        elbowZ = -side * 1.18;
        fwdX = 0.06;
      } else if (arch === 2) {
        upperZ = side * 0.24;
        elbowZ = -side * 1.32;
        fwdX = 0.34;
      } else if (arch === 3 && side > 0) {
        upperZ = side * (0.82 + idleBreath * 1.4);
        elbowZ = -side * 0.28;
        fwdX = 0.48;
      } else if (arch === 4 && side > 0) {
        upperZ = side * 0.32;
        elbowZ = -side * 1.95;
        fwdX = 0.42;
      } else if (arch === 6) {
        // Hands clasped relaxed in front
        upperZ = side * 0.2;
        elbowZ = -side * 0.72;
        fwdX = 0.28;
      } else {
        upperZ = side * (0.16 + idleBreath);
        elbowZ = -side * 0.2;
        fwdX = 0.08 + idleBreath;
      }
    }

    const shLocalX = side * (0.215 * w);
    const shX = x - Math.sin(torsoSwayZ) * 0.22 * h + shLocalX * cosSh + sinSh * leanOffsetZ * 0.65;
    const shY = shoulderY - 0.03 * h;
    const shZ = z - shLocalX * sinSh + cosSh * leanOffsetZ * 0.65;
    const shoulder: Vec3 = [shX, shY, shZ];

    const uLocX = Math.sin(upperZ);
    const uLocY = -Math.cos(upperZ) * Math.cos(fwdX);
    const uLocZ = Math.cos(upperZ) * Math.sin(fwdX);
    const ex = shX + (uLocX * cosSh + uLocZ * sinSh) * upperLen;
    const ey = shY + uLocY * upperLen;
    const ez = shZ + (-uLocX * sinSh + uLocZ * cosSh) * upperLen;
    const elbow: Vec3 = [ex, ey, ez];

    const fAngleZ = upperZ + elbowZ;
    const fAngleX = fwdX + 0.18;
    const fLocX = Math.sin(fAngleZ);
    const fLocY = -Math.cos(fAngleZ) * Math.cos(fAngleX);
    const fLocZ = Math.cos(fAngleZ) * Math.sin(fAngleX);
    const wx = ex + (fLocX * cosSh + fLocZ * sinSh) * foreLen;
    const wy = ey + fLocY * foreLen;
    const wz = ez + (-fLocX * sinSh + fLocZ * cosSh) * foreLen;
    const wrist: Vec3 = [wx, wy, wz];

    return { shoulder, elbow, wrist, upperZ, elbowZ, fwdX };
  };

  const arms: [CrowdArmPose, CrowdArmPose] = [computeArm(-1), computeArm(1)];

  return {
    x,
    z,
    baseX,
    baseZ,
    hipY,
    torsoY,
    shoulderY,
    headPos,
    neckPos,
    hipYaw,
    shoulderYaw,
    torsoLeanX,
    torsoSwayZ,
    breathScale,
    headYaw,
    headPitch,
    headTiltZ,
    energy,
    isSeated,
    legs,
    arms,
    face,
  };
}

export type HumanBoneRegion = "skin" | "outfit" | "trouser" | "shoe";

/**
 * Classifies a Quaternius `Animated Human` skeleton bone name into a dynamic coloring region
 * so each crowd member gets distinct skin, tunic/armor, sleeve, trouser/robe, and footwear colors.
 */
export function classifyHumanBoneRegion(boneName: string, sleeveStyle: CrowdSleeveStyle): HumanBoneRegion {
  const n = boneName.toLowerCase();
  if (n.includes("foot") || n.includes("toe")) return "shoe";
  if (n.includes("upleg") || n.includes("leg") || n === "hips") return "trouser";
  if (n.includes("head") || n.includes("neck") || n.includes("hand") || n.includes("thumb") || n.includes("index")) {
    return "skin";
  }
  if (n.includes("forearm")) {
    return sleeveStyle === "long" ? "outfit" : "skin";
  }
  return "outfit";
}

/**
 * Picks the best matching skeletal animation clip in Quaternius's `human-animated.glb`
 * for a crowd behavior + cheer state.
 */
export function selectHumanClipName(
  behavior: string | undefined,
  availableNames: string[],
  isCheering = false,
): string | null {
  if (availableNames.length === 0) return null;
  const b = (behavior ?? "idle").toLowerCase();
  let preferred: string[];
  if (b === "panic" || b === "flee" || b === "run" || b === "charge") {
    preferred = ["Human Armature|Run", "Run"];
  } else if (b === "walk" || b === "march" || b === "stroll" || b === "patrol" || b === "commute") {
    preferred = ["Human Armature|Walk", "Walk"];
  } else if (isCheering || b === "cheer" || b === "protest" || b === "dance" || b === "celebrate") {
    preferred = ["Human Armature|Jump", "Human Armature|Punch", "Jump", "Punch"];
  } else if (b === "fight" || b === "attack") {
    preferred = ["Human Armature|Punch", "Punch"];
  } else if (b === "work" || b === "busy" || b === "market") {
    preferred = ["Human Armature|Working", "Working"];
  } else {
    preferred = ["Human Armature|Idle", "Idle"];
  }
  for (const name of preferred) {
    if (availableNames.includes(name)) return name;
  }
  for (const name of preferred) {
    const lower = name.toLowerCase();
    const hit = availableNames.find(n => n.toLowerCase().endsWith(lower));
    if (hit) return hit;
  }
  return availableNames[0] ?? null;
}

export type ResolvedCrowdClothing =
  | "civilian"
  | "tunic"
  | "robe"
  | "armor-lamellar"
  | "armor-plate"
  | "armor-roman"
  | "uniform"
  | "suit"
  | "workwear";

export type ResolvedCrowdHeadwear =
  | "none"
  | "helmet-chinese"
  | "helmet-roman"
  | "helmet-medieval"
  | "helmet-modern"
  | "conical-hat"
  | "turban"
  | "headscarf"
  | "hood"
  | "cap"
  | "fedora"
  | "beret";

export type ResolvedCrowdCape = "none" | "short" | "long";
export type ResolvedCrowdFootwear = "shoes" | "boots" | "greaves" | "sandals";
export type ResolvedCrowdGear =
  | "none"
  | "spear"
  | "halberd"
  | "sword"
  | "bow"
  | "musket"
  | "rifle"
  | "flag"
  | "torch"
  | "sign"
  | "phone"
  | "umbrella"
  | "tool";
export type ResolvedCrowdShield = "none" | "round" | "kite" | "scutum" | "buckler";
export type CrowdAccessoryKind =
  | "pauldrons"
  | "belt-plaque"
  | "sash"
  | "quiver"
  | "scabbard"
  | "backpack"
  | "lantern"
  | "glasses"
  | "shoulder-pad";

export interface ResolvedCrowdWardrobe {
  clothing: ResolvedCrowdClothing;
  headwear: ResolvedCrowdHeadwear;
  cape: ResolvedCrowdCape;
  capeColor: string;
  footwear: ResolvedCrowdFootwear;
  gear: ResolvedCrowdGear;
  shield: ResolvedCrowdShield;
  shieldColor: string;
  trimColor: string;
  accessories: CrowdAccessoryKind[];
  isArmored: boolean;
}

/**
 * Deterministically resolves a single crowd member's full sculpted 3D wardrobe, headwear, cape,
 * footwear, handheld gear, shield, and accessories from `spec.wardrobe`, `era`, `behavior`, and `traits`.
 */
export function resolveCrowdMemberWardrobe(
  memberIndex: number,
  spec: CrowdSpec,
  era: SceneEra | undefined,
  traits: CrowdMemberTraits,
): ResolvedCrowdWardrobe {
  const w = spec.wardrobe;
  const behavior = spec.behavior ?? "watch";
  const isAncientOrMedieval = era === "ancient" || era === "medieval";
  const isCombatBehavior = behavior === "march" || behavior === "panic" || behavior === "protest";
  const isCommander = memberIndex === 0 || (memberIndex % 7 === 0 && (spec.cols ?? 6) >= 4);

  // 1. Clothing
  let clothing: ResolvedCrowdClothing = w?.clothing ?? (
    isAncientOrMedieval
      ? (isCombatBehavior ? "armor-lamellar" : traits.wearsSkirt ? "robe" : "tunic")
      : era === "renaissance" || era === "early-modern"
        ? (isCombatBehavior ? "uniform" : "tunic")
        : "civilian"
  );
  const isArmored =
    clothing === "armor-lamellar" ||
    clothing === "armor-plate" ||
    clothing === "armor-roman";

  // 2. Headwear
  let headwear: ResolvedCrowdHeadwear;
  if (w?.headwear && w.headwear !== "auto") {
    headwear = w.headwear;
  } else if (isArmored) {
    headwear =
      clothing === "armor-roman"
        ? "helmet-roman"
        : clothing === "armor-plate"
          ? "helmet-medieval"
          : "helmet-chinese";
  } else if (traits.hatKind === "wide-brim") {
    headwear = isAncientOrMedieval ? "conical-hat" : "fedora";
  } else if (traits.hatKind === "none") {
    headwear = "none";
  } else {
    headwear = traits.hatKind;
  }

  // 3. Cape
  let cape: ResolvedCrowdCape = "none";
  if (w?.cape === "short" || w?.cape === "long") {
    cape = w.cape;
  } else if (w?.cape === "commander-only") {
    cape = isCommander ? "long" : "none";
  } else if (!w?.cape || w.cape === "auto") {
    if (traits.outerwear === "cloak") cape = "long";
    else if (traits.outerwear === "shawl") cape = "short";
    else if (isArmored && isCommander) cape = "long";
  }

  // 4. Footwear
  let footwear: ResolvedCrowdFootwear;
  if (w?.footwear && w.footwear !== "auto") {
    footwear = w.footwear;
  } else if (isArmored) {
    footwear = clothing === "armor-roman" ? "sandals" : "greaves";
  } else if (isAncientOrMedieval) {
    footwear = crowdHash01(memberIndex, 83) < 0.55 ? "boots" : "sandals";
  } else {
    footwear = crowdHash01(memberIndex, 83) < 0.35 ? "boots" : "shoes";
  }

  // 5. Handheld primary gear (RightHand)
  let gear: ResolvedCrowdGear;
  if (w?.gear && w.gear !== "auto") {
    gear = w.gear;
  } else if (isArmored) {
    const r = crowdHash01(memberIndex, 67);
    if (r < 0.55) gear = "spear";
    else if (r < 0.78) gear = "halberd";
    else if (r < 0.92) gear = "sword";
    else gear = "flag";
  } else if (traits.heldProp !== "none") {
    gear = traits.heldProp;
  } else {
    gear = "none";
  }

  // 6. Shield (LeftForeArm)
  let shield: ResolvedCrowdShield = "none";
  if (w?.shield && w.shield !== "auto") {
    shield = w.shield;
  } else if (w?.shield === "auto" || (!w?.shield && isArmored && gear !== "bow" && gear !== "flag" && gear !== "musket" && gear !== "rifle")) {
    if (clothing === "armor-roman") shield = "scutum";
    else if (clothing === "armor-plate") shield = "kite";
    else shield = crowdHash01(memberIndex, 73) < 0.65 ? "round" : "none";
  }
  if (gear === "bow" || gear === "musket" || gear === "rifle") {
    shield = "none";
  }

  // 7. Accessories
  const accSet = new Set<CrowdAccessoryKind>(w?.accessories ?? []);
  if (!w?.accessories) {
    if (isArmored) {
      accSet.add("pauldrons");
      if (isCommander || crowdHash01(memberIndex, 97) < 0.45) accSet.add("belt-plaque");
      if (clothing === "armor-lamellar") accSet.add("sash");
    }
    if (gear === "bow") accSet.add("quiver");
    if (gear === "sword") accSet.add("scabbard");
    if (traits.hasGlasses && !isAncientOrMedieval) accSet.add("glasses");
  }

  const trimColor = w?.trimColor ?? (isArmored ? "#C9A962" : traits.collarColor);
  const capeColor = w?.capeColor ?? (isArmored ? shadeHex(traits.outfitColor, -12) : traits.outerwearColor);
  const shieldColor = w?.shieldColor ?? shadeHex(traits.outfitColor, -18);

  return {
    clothing,
    headwear,
    cape,
    capeColor,
    footwear,
    gear,
    shield,
    shieldColor,
    trimColor,
    accessories: Array.from(accSet),
    isArmored,
  };
}

/**
 * Deterministic cape pitch angle (radians, positive = billowing back away from torso)
 * driven by frame time, per-member phase, and crowd locomotion behavior.
 */
export function crowdCapeSwayAngle(tSec: number, phase: number, behavior: string | undefined): number {
  const b = (behavior ?? "watch").toLowerCase();
  const isFast = b === "panic" || b === "flee" || b === "run";
  const isMoving = isFast || b === "march" || b === "stroll" || b === "walk";
  const baseLift = isFast ? 0.34 : isMoving ? 0.18 : 0.08;
  const amp = isFast ? 0.16 : isMoving ? 0.09 : 0.045;
  const freq = isFast ? 7.4 : isMoving ? 4.2 : 1.9;
  return baseLift + Math.sin(tSec * freq + phase) * amp;
}
