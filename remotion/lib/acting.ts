import { spring } from "remotion";
import type { ActorChoreographyBeat, ActorExpression, IllustrationActorSpec } from "../../src/script/scriptJson.js";

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const clamp01 = (v: number) => clamp(v, 0, 1);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export type PartPose = {
  bodyX: number;
  bodyY: number;
  bodyRot: number;
  bodyScaleY: number;
  stageX: number;
  stageY: number;
  stageScaleX: number;
  stageScaleY: number;
  torsoScaleY: number;
  torsoRot: number;
  headX: number;
  headY: number;
  headRot: number;
  armLRot: number;
  armRRot: number;
  propRot: number;
  propX: number;
  propY: number;
  eyeScaleY: number;
  browY: number;
  browRotL: number;
  browRotR: number;
  mouthScaleX: number;
  mouthScaleY: number;
  fxOpacity: number;
  fxScale: number;
};

const ZERO_POSE: PartPose = {
  bodyX: 0,
  bodyY: 0,
  bodyRot: 0,
  bodyScaleY: 1,
  stageX: 0,
  stageY: 0,
  stageScaleX: 1,
  stageScaleY: 1,
  torsoScaleY: 1,
  torsoRot: 0,
  headX: 0,
  headY: 0,
  headRot: 0,
  armLRot: 0,
  armRRot: 0,
  propRot: 0,
  propX: 0,
  propY: 0,
  eyeScaleY: 1,
  browY: 0,
  browRotL: 0,
  browRotR: 0,
  mouthScaleX: 1,
  mouthScaleY: 1,
  fxOpacity: 0,
  fxScale: 0.7,
};

function applyExpression(p: PartPose, expr: ActorExpression | undefined, phase: number, w: number, talking = true): void {
  const talk = talking ? 0.5 + 0.5 * Math.sin(phase * 2.8) : 0;
  const pulse = Math.sin(phase * 1.4);
  switch (expr ?? "neutral") {
    case "neutral":
      p.mouthScaleY = 1 + 0.08 * talk * w;
      break;
    case "happy":
    case "excited": {
      const boost = expr === "excited" ? 1.35 : 1.0;
      p.browY += -3.2 * boost * w;
      p.browRotL += -3.5 * w;
      p.browRotR += 3.5 * w;
      p.mouthScaleX = 1 + 0.14 * boost * w;
      p.mouthScaleY = 1 + (0.22 + 0.14 * talk) * boost * w;
      p.fxOpacity = expr === "excited" ? clamp01(w * (0.75 + 0.25 * pulse)) : 0;
      p.fxScale = 0.92 + 0.14 * Math.abs(pulse);
      break;
    }
    case "smug":
      p.browY += -1.5 * w;
      p.browRotL += 5.5 * w;
      p.browRotR += -7.0 * w;
      p.mouthScaleX = 1 + 0.10 * w;
      p.mouthScaleY = 0.92 + 0.06 * talk * w;
      break;
    case "surprised":
    case "shocked": {
      const boost = expr === "shocked" ? 1.35 : 1.0;
      p.browY += -6.5 * boost * w;
      p.browRotL += -5.0 * boost * w;
      p.browRotR += 5.0 * boost * w;
      p.eyeScaleY = p.eyeScaleY < 0.3 ? p.eyeScaleY : Math.min(1.22, 1 + 0.16 * boost * w);
      p.mouthScaleX = 0.88;
      p.mouthScaleY = 1 + (0.42 + 0.12 * Math.abs(pulse)) * boost * w;
      p.fxOpacity = clamp01(w * 0.95);
      p.fxScale = 0.95 + 0.16 * Math.abs(Math.sin(phase * 2.4));
      break;
    }
    case "angry":
      p.browY += 3.2 * w;
      p.browRotL += 11.5 * w;
      p.browRotR += -11.5 * w;
      p.mouthScaleX = 1.08;
      p.mouthScaleY = 0.85 + 0.18 * talk * w;
      p.fxOpacity = clamp01(w * (0.8 + 0.2 * pulse));
      p.fxScale = 0.95 + 0.12 * Math.abs(pulse);
      break;
    case "worried":
    case "tired": {
      const droop = expr === "tired" ? 1.25 : 1.0;
      p.browY += (expr === "tired" ? 2.4 : -2.2) * w;
      p.browRotL += -8.5 * droop * w;
      p.browRotR += 8.5 * droop * w;
      if (expr === "tired" && p.eyeScaleY > 0.3) p.eyeScaleY = 0.78;
      p.mouthScaleX = 0.94;
      p.mouthScaleY = 0.86 + 0.08 * talk * w;
      p.fxOpacity = clamp01(w * 0.85);
      p.fxScale = 0.92 + 0.08 * pulse;
      break;
    }
    case "deadpan":
      p.browY += 1.2 * w;
      if (p.eyeScaleY > 0.3) p.eyeScaleY = 0.82;
      p.mouthScaleY = 0.82;
      break;
  }
}

function blendPose(a: PartPose, b: PartPose, t: number): PartPose {
  const u = clamp01(t);
  const s = u * u * (3 - 2 * u);
  return {
    bodyX: lerp(a.bodyX, b.bodyX, s),
    bodyY: lerp(a.bodyY, b.bodyY, s),
    bodyRot: lerp(a.bodyRot, b.bodyRot, s),
    bodyScaleY: lerp(a.bodyScaleY, b.bodyScaleY, s),
    stageX: lerp(a.stageX, b.stageX, s),
    stageY: lerp(a.stageY, b.stageY, s),
    stageScaleX: lerp(a.stageScaleX, b.stageScaleX, s),
    stageScaleY: lerp(a.stageScaleY, b.stageScaleY, s),
    torsoScaleY: lerp(a.torsoScaleY, b.torsoScaleY, s),
    torsoRot: lerp(a.torsoRot, b.torsoRot, s),
    headX: lerp(a.headX, b.headX, s),
    headY: lerp(a.headY, b.headY, s),
    headRot: lerp(a.headRot, b.headRot, s),
    armLRot: lerp(a.armLRot, b.armLRot, s),
    armRRot: lerp(a.armRRot, b.armRRot, s),
    propRot: lerp(a.propRot, b.propRot, s),
    propX: lerp(a.propX, b.propX, s),
    propY: lerp(a.propY, b.propY, s),
    // Keep crisp blinks without smearing into half-lidded droops during reaction blends
    eyeScaleY: a.eyeScaleY < 0.3 || b.eyeScaleY < 0.3 ? Math.min(a.eyeScaleY, b.eyeScaleY) : lerp(a.eyeScaleY, b.eyeScaleY, s),
    browY: lerp(a.browY, b.browY, s),
    browRotL: lerp(a.browRotL, b.browRotL, s),
    browRotR: lerp(a.browRotR, b.browRotR, s),
    mouthScaleX: lerp(a.mouthScaleX, b.mouthScaleX, s),
    mouthScaleY: lerp(a.mouthScaleY, b.mouthScaleY, s),
    fxOpacity: lerp(a.fxOpacity, b.fxOpacity, s),
    fxScale: lerp(a.fxScale, b.fxScale, s),
  };
}

/**
 * Extracts explicit `data-pivot="x y"` coordinates (in SVG viewBox units) from scoped `<g id="..." data-pivot="...">` tags.
 * Allows pixel-exact rotation around shoulder, neck, and foot joints regardless of limb orientation (raised, lowered, or reaching).
 */
export function extractActorPivots(svg: string): Map<string, { x: number; y: number }> {
  const map = new Map<string, { x: number; y: number }>();
  const tagRe = /<g\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(svg)) !== null) {
    const tag = m[0];
    const idMatch = tag.match(/\bid\s*=\s*["']([^"']+)["']/i);
    const pivotMatch = tag.match(/\bdata-pivot\s*=\s*["']\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s*["']/i);
    if (!idMatch || !pivotMatch) continue;
    const x = Number(pivotMatch[1]);
    const y = Number(pivotMatch[2]);
    if (Number.isFinite(x) && Number.isFinite(y)) {
      map.set(idMatch[1]!, { x, y });
    }
  }
  return map;
}

/**
 * Evaluates deterministic per-part transforms for a single 2D SVG actor at a scene-local frame.
 * Hardening guarantees:
 * - Natural, unhurried studio motion speeds (no frantic jitter or pogo-stick bouncing).
 * - Arms ONLY rotate around their shoulder pivot (never translate off the shoulder socket).
 * - Strict anatomical clamps (`|bodyRot| <= 5.5°`, `|headRot| <= 8°`, `|armRot| <= 12°`, `|bodyY| <= 6.5px`)
 *   so joints stay 100% seamless and heads/limbs never collide awkwardly with neighboring objects.
 */
export function evaluateActorPose(
  actor: IllustrationActorSpec,
  frame: number,
  fps: number,
  revealAt: number,
  frozen = false,
  talking = true,
): PartPose {
  if (frozen || !Number.isFinite(frame) || !Number.isFinite(fps) || fps <= 0) {
    return { ...ZERO_POSE };
  }

  const intensity = clamp(actor.intensity ?? 1, 0.3, 1.4);
  const phaseOffset = clamp(actor.phaseOffset ?? 0, 0, 1);
  const dir = actor.facing === "left" ? -1 : 1;
  const t = Math.max(0, (frame - revealAt) / fps);
  const phase = (frame / fps) * Math.PI * 2 + phaseOffset * Math.PI * 2;
  const enter = frame < revealAt
    ? 0
    : clamp01(spring({ frame: frame - revealAt, fps, config: { damping: 18, stiffness: 190, mass: 0.85 } }));

  // Universal alive layer: calm breathing + crisp ~100ms blink every ~3.2s (FPS-scaled for 12fps & 30fps)
  const breath = Math.sin(phase * 0.38);
  const blinkCycle = Math.max(12, Math.round(fps * 3.2));
  const blinkFrames = Math.max(1, Math.round(fps * 0.1));
  const blinkShift = Math.round(phaseOffset * blinkCycle);
  const blinkPos = ((Math.floor(frame) + blinkShift) % blinkCycle + blinkCycle) % blinkCycle;
  const eyeScaleY = blinkPos >= blinkCycle - blinkFrames ? 0.08 : 1;

  const p: PartPose = {
    ...ZERO_POSE,
    torsoScaleY: 1 + 0.009 * breath * intensity,
    headY: -0.9 * breath * intensity,
    headRot: 1.0 * Math.sin(phase * 0.32) * intensity,
    armLRot: 1.2 * Math.sin(phase * 0.38 + 0.6) * intensity,
    armRRot: -1.2 * Math.sin(phase * 0.38 + 0.6) * intensity,
    eyeScaleY,
  };

  const w = enter * intensity;

  switch (actor.action) {
    case "idle_alive":
      break;

    case "haul_pull": {
      // Weighty, deliberate heave: lean back smoothly, pulling rope + dragged load in lockstep
      const cycle = Math.sin(phase * 0.78);
      const tug = Math.max(0, cycle);
      const pullX = -dir * (3 + 5.5 * tug) * w;
      p.bodyX += pullX;
      p.bodyY += 1.6 * tug * w;
      p.bodyRot += -dir * (2.2 + 2.8 * tug) * w;
      p.torsoRot += -dir * 2.0 * tug * w;
      p.headRot += dir * (2.6 * tug - 1.0) * w;
      p.armLRot += -dir * (3.5 + 5.5 * cycle) * w;
      p.armRRot += -dir * (3.5 + 5.5 * cycle) * w;
      p.propX += pullX * 1.05;
      p.propRot += -dir * 1.2 * tug * w;
      break;
    }

    case "type_tap": {
      // Focused hunch + measured rhythmic tapping + calm periodic glance up toward TV/screen
      const tap = Math.sin(phase * 1.75);
      const tapAlt = Math.sin(phase * 1.75 + Math.PI);
      const glance = Math.pow(Math.max(0, Math.sin(phase * 0.45 - 0.7)), 3);
      p.bodyY += 1.0 * Math.sin(phase * 0.9) * w;
      p.torsoRot += (dir * 1.4 + 0.8 * Math.sin(phase * 0.8)) * w;
      p.headRot += (-dir * 5.8 * glance + 1.5 * Math.sin(phase * 0.9)) * w;
      p.headY += (-1.6 * glance + 0.8 * Math.sin(phase * 0.9)) * w;
      p.armLRot += 3.8 * tap * w;
      p.armRRot += 3.8 * tapAlt * w;
      p.propY += 1.4 * Math.sin(phase * 1.75) * w;
      p.propRot += 1.8 * tap * w;
      break;
    }

    case "polish_scrub": {
      // Steady, deliberate cloth buffing via smooth shoulder rotation
      const scrub = Math.sin(phase * 1.25);
      p.bodyRot += dir * (1.6 + 1.4 * scrub) * w;
      p.torsoRot += dir * 1.3 * scrub * w;
      p.headRot += dir * (2.0 + 2.8 * scrub) * w;
      p.headY += 1.0 * Math.abs(scrub) * w;
      p.armLRot += 4.5 * scrub * w;
      p.armRRot += -9.5 * scrub * w;
      p.propX += 4.5 * scrub * w;
      p.propRot += 4.5 * scrub * w;
      break;
    }

    case "work_point": {
      // Controlled stylus tap toward clapperboard/workstation + attentive nod
      const tap = Math.sin(phase * 1.05);
      const nod = Math.sin(phase * 1.05 + 0.45);
      p.bodyY += -1.8 * Math.abs(tap) * w;
      p.bodyRot += dir * 1.4 * tap * w;
      p.headRot += dir * 3.8 * nod * w;
      p.headY += 1.4 * nod * w;
      p.armLRot += dir * 8.5 * tap * w;
      p.armRRot += dir * -5.0 * tap * w;
      p.propRot += dir * 5.0 * tap * w;
      break;
    }

    case "cheer_pump": {
      // Confident celebratory fist pumps + smooth weight lift (never frantic pogo-bouncing)
      const pump = Math.sin(phase * 1.05);
      const lift = Math.abs(Math.sin(phase * 1.05));
      p.bodyY += -5.2 * lift * w;
      p.bodyRot += 1.8 * Math.sin(phase * 0.55) * w;
      p.torsoScaleY += 0.015 * lift * w;
      p.headRot += 3.5 * Math.sin(phase * 0.55) * w;
      p.headY += -1.2 * lift * w;
      p.armLRot += (-4 - 6.5 * pump) * w;
      p.armRRot += (4 + 6.5 * pump) * w;
      break;
    }

    case "slump_sigh": {
      // Slow, heavy exhaustion droop + tired head sag
      const sigh = 0.5 + 0.5 * Math.sin(phase * 0.42 - Math.PI / 2);
      p.bodyY += 4.5 * sigh * w;
      p.bodyRot += -2.2 * sigh * w;
      p.torsoScaleY -= 0.022 * sigh * w;
      p.headY += 2.0 * sigh * w;
      p.headRot += -5.8 * sigh * w;
      p.armLRot += 4.5 * sigh * w;
      p.armRRot += -4.5 * sigh * w;
      break;
    }

    case "hype_stride": {
      // Smooth athletic swagger + confident arm swing
      const beat = Math.sin(phase * 1.0);
      const bounce = Math.abs(beat);
      p.bodyY += -4.8 * bounce * w;
      p.bodyRot += 2.2 * beat * w;
      p.headRot += -2.8 * beat * w;
      p.headY += -1.2 * bounce * w;
      p.armLRot += -7.5 * beat * w;
      p.armRRot += -7.5 * beat * w;
      break;
    }

    case "point_present": {
      // Calm presenter gesture + warm encouraging nod
      const gesture = Math.sin(phase * 0.85);
      p.bodyY += -2.0 * Math.abs(gesture) * w;
      p.torsoRot += dir * 1.5 * gesture * w;
      p.headRot += dir * 3.4 * Math.sin(phase * 0.85 + 0.4) * w;
      p.armLRot += 5.0 * gesture * w;
      p.armRRot += -8.0 * gesture * w;
      break;
    }

    case "shock_recoil": {
      // Crisp lean back + startled arms + subtle settle
      const hit = clamp01(t * 3.2);
      const settle = Math.sin(phase * 2.2) * 1.1;
      p.bodyX += (-dir * 6.5 * hit + settle * 0.4) * w;
      p.bodyY += -3.2 * Math.sin(hit * Math.PI) * w;
      p.bodyRot += -dir * 4.5 * hit * w;
      p.headRot += (-dir * 5.5 * hit + settle) * w;
      p.armLRot += (-10.5 * hit + settle) * w;
      p.armRRot += (10.5 * hit - settle) * w;
      break;
    }

    case "slam_stamp": {
      // Deliberate wind-up + decisive downward strike
      const strike = Math.sin(phase * 0.95);
      const down = Math.pow(Math.max(0, strike), 2);
      p.bodyY += (4.0 * down - 2.2 * Math.max(0, -strike)) * w;
      p.bodyRot += dir * 3.0 * down * w;
      p.headRot += dir * 3.8 * down * w;
      p.armRRot += dir * (-10 * Math.max(0, -strike) + 10 * down) * w;
      p.propY += (6 * down - 5 * Math.max(0, -strike)) * w;
      break;
    }

    case "glance_react": {
      // Smooth head turn & perk toward focal side
      const turn = Math.sin(phase * 0.65);
      p.bodyY += -1.8 * Math.max(0, turn) * w;
      p.headRot += dir * 6.2 * turn * w;
      p.headX += dir * 1.5 * turn * w;
      p.armLRot += -4.5 * Math.max(0, turn) * w;
      p.armRRot += 4.5 * Math.max(0, turn) * w;
      break;
    }

    case "walk_stride": {
      // Natural walking bob + opposite arm swing
      const step = Math.sin(phase * 1.15);
      p.bodyY += -4.5 * Math.abs(step) * w;
      p.bodyRot += (dir * 1.8 + 1.4 * step) * w;
      p.headRot += -1.8 * step * w;
      p.armLRot += 9.5 * step * w;
      p.armRRot += -9.5 * step * w;
      break;
    }

    case "drive_steer": {
      // Subtle road hum + smooth steering wheel turns
      const steer = Math.sin(phase * 0.75);
      const vib = Math.sin(phase * 2.4) * 0.9;
      p.bodyY += vib * w;
      p.bodyRot += 1.6 * steer * w;
      p.headRot += 2.8 * steer * w;
      p.armLRot += 6.5 * steer * w;
      p.armRRot += 6.5 * steer * w;
      p.propRot += 8.0 * steer * w;
      break;
    }
  }

  // Apply facial expression reactions (brows, mouth, comic FX)
  applyExpression(p, actor.expression, phase, w, talking);

  // Fold torso lean & breathing/slump scale into the outer body container so
  // sibling torso/head/arm groups NEVER shear apart at the shoulders or neck.
  const combinedBodyRot = p.bodyRot + p.torsoRot;
  const combinedBodyScaleY = p.bodyScaleY * p.torsoScaleY;

  // Strict anatomical safety clamps: zero joint tearing, zero misaligned body parts
  p.bodyX = clamp(p.bodyX, -10, 10);
  p.bodyY = clamp(p.bodyY, -6.5, 6.5);
  p.bodyRot = clamp(combinedBodyRot, -5.5, 5.5);
  p.bodyScaleY = clamp(combinedBodyScaleY, 0.97, 1.03);
  p.torsoScaleY = 1;
  p.torsoRot = 0;
  p.headX = 0;
  p.headY = 0;
  p.headRot = clamp(p.headRot, -8, 8);
  p.armLRot = clamp(p.armLRot, -12, 12);
  p.armRRot = clamp(p.armRRot, -12, 12);
  p.propX = clamp(p.propX, -12, 12);
  p.propY = clamp(p.propY, -8, 8);
  p.propRot = clamp(p.propRot, -12, 12);
  p.browY = clamp(p.browY, -9, 5);
  p.browRotL = clamp(p.browRotL, -14, 14);
  p.browRotR = clamp(p.browRotR, -14, 14);
  p.mouthScaleX = clamp(p.mouthScaleX, 0.75, 1.3);
  p.mouthScaleY = clamp(p.mouthScaleY, 0.7, 1.65);
  p.fxOpacity = clamp01(p.fxOpacity);
  p.fxScale = clamp(p.fxScale, 0.5, 1.35);

  return p;
}

function applyChoreography(p: PartPose, beats: ActorChoreographyBeat[] | undefined, progress: number): void {
  if (!beats?.length) return;
  const sorted = [...beats].sort((a, b) => a.atPct - b.atPct);
  const pr = clamp01(progress);

  let prev = sorted[0]!;
  let next = sorted[sorted.length - 1]!;
  for (let i = 0; i < sorted.length; i++) {
    const b = sorted[i]!;
    if (b.atPct <= pr) prev = b;
    if (b.atPct >= pr) { next = b; break; }
  }

  const span = Math.max(1e-5, next.atPct - prev.atPct);
  const u = prev === next ? 0 : clamp01((pr - prev.atPct) / span);
  const ease = u * u * (3 - 2 * u);

  const dx = lerp(prev.dx ?? 0, next.dx ?? 0, ease);
  const dy = lerp(prev.dy ?? 0, next.dy ?? 0, ease);
  const sc = lerp(prev.scale ?? 1, next.scale ?? 1, ease);
  const mode = next.mode ?? prev.mode ?? "walk";
  const dist = Math.hypot((next.dx ?? 0) - (prev.dx ?? 0), (next.dy ?? 0) - (prev.dy ?? 0));

  let hopY = 0;
  if (dist > 12 && u > 0 && u < 1 && mode !== "stand") {
    const cycles = mode === "hop" ? 1 : mode === "sprint" || mode === "retreat" ? 4 : 2;
    const amp = mode === "hop" ? 44 : mode === "sprint" || mode === "retreat" ? 22 : 12;
    hopY = -Math.abs(Math.sin(u * Math.PI * cycles)) * amp;
  }

  const flipSign = (u >= 0.15 ? next.flipX : prev.flipX) ? -1 : 1;
  p.stageX = clamp(dx, -600, 600);
  p.stageY = clamp(dy + hopY, -440, 440);
  p.stageScaleX = flipSign * clamp(sc, 0.4, 1.6);
  p.stageScaleY = clamp(sc, 0.4, 1.6);
}

/**
 * Evaluates a storyline-driven actor pose, smoothly blending across any timed mid-scene
 * `actor.reactions` beats (e.g., smug -> shocked) and 2D `actor.choreography` stage waypoints.
 */
export function evaluateStoryActorPose(
  actor: IllustrationActorSpec,
  frame: number,
  fps: number,
  revealAt: number,
  durationFrames = 90,
  frozen = false,
  talking = true,
): PartPose {
  const progress = durationFrames <= 1 ? 0 : clamp01(frame / Math.max(1, durationFrames - 1));
  const reactions = actor.reactions;
  if (frozen || !reactions?.length || durationFrames <= 1) {
    const base = evaluateActorPose(actor, frame, fps, revealAt, frozen, talking);
    if (!frozen) applyChoreography(base, actor.choreography, progress);
    return base;
  }

  const sorted = [...reactions].sort((a, b) => a.atPct - b.atPct);
  const blendFrames = Math.max(4, Math.round(fps * 0.2));

  let prevSpec: IllustrationActorSpec = { ...actor, reactions: undefined };
  let activeSpec: IllustrationActorSpec = prevSpec;
  let activeStartFrame = revealAt;

  for (const beat of sorted) {
    if (progress >= beat.atPct) {
      prevSpec = activeSpec;
      activeSpec = {
        ...activeSpec,
        action: beat.action ?? activeSpec.action,
        expression: beat.expression ?? activeSpec.expression,
      };
      activeStartFrame = Math.round(beat.atPct * (durationFrames - 1));
    }
  }

  let out: PartPose;
  if (activeSpec === prevSpec) {
    out = evaluateActorPose(activeSpec, frame, fps, revealAt, frozen, talking);
  } else {
    const elapsed = frame - activeStartFrame;
    // Pass original revealAt (not activeStartFrame) so the enter spring does not reset to 0 mid-reaction!
    const targetPose = evaluateActorPose(activeSpec, frame, fps, revealAt, frozen, talking);
    if (elapsed >= blendFrames) {
      out = targetPose;
    } else {
      const fromPose = evaluateActorPose(prevSpec, frame, fps, revealAt, frozen, talking);
      out = blendPose(fromPose, targetPose, elapsed / blendFrames);
    }
  }
  applyChoreography(out, actor.choreography, progress);
  return out;
}

const fmt = (n: number) => n.toFixed(2);

function originCss(fullId: string, pivots: Map<string, { x: number; y: number }>, fallbackOrigin: string): string {
  const pv = pivots.get(fullId);
  if (pv) {
    return `transform-box: view-box;\n  transform-origin: ${fmt(pv.x)}px ${fmt(pv.y)}px;`;
  }
  return `transform-box: fill-box;\n  transform-origin: ${fallbackOrigin};`;
}

/** Generates scoped CSS rules driving hierarchical `char-1..3` SVG groups (body + facial reactions) for all actors. */
export function actorAnimationCss(
  sceneId: string,
  actors: IllustrationActorSpec[] | undefined,
  frame: number,
  fps: number,
  revealAt: number,
  frozen = false,
  svg = "",
  durationFrames = 90,
  talking = true,
): string {
  if (!actors?.length) return "";
  const safe = sceneId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const pivots = svg ? extractActorPivots(svg) : new Map<string, { x: number; y: number }>();
  const blocks: string[] = [];

  for (const actor of actors) {
    const p = evaluateStoryActorPose(actor, frame, fps, revealAt, durationFrames, frozen, talking);
    const id = `${safe}-${actor.id}`;
    const hasBrowsGroup = svg.includes(`id="${id}-brows"`) || svg.includes(`id='${id}-brows'`);
    const browChildY = hasBrowsGroup ? "" : `translateY(${fmt(p.browY)}px) `;
    blocks.push(`
#${id}-body {
  ${originCss(`${id}-body`, pivots, "50% 100%")}
  transform: translate(${fmt(p.bodyX + p.stageX)}px, ${fmt(p.bodyY + p.stageY)}px) rotate(${fmt(p.bodyRot)}deg) scale(${p.stageScaleX.toFixed(4)}, ${(p.bodyScaleY * p.stageScaleY).toFixed(4)});
}
#${id}-torso {
  ${originCss(`${id}-torso`, pivots, "50% 90%")}
  transform: none;
}
#${id}-head {
  ${originCss(`${id}-head`, pivots, "50% 88%")}
  transform: rotate(${fmt(p.headRot)}deg);
}
#${id}-eyes {
  ${originCss(`${id}-eyes`, pivots, "50% 50%")}
  transform: scaleY(${p.eyeScaleY.toFixed(3)});
}
#${id}-brows {
  ${originCss(`${id}-brows`, pivots, "50% 50%")}
  transform: translateY(${fmt(p.browY)}px);
}
#${id}-brow-l {
  ${originCss(`${id}-brow-l`, pivots, "50% 50%")}
  transform: ${browChildY}rotate(${fmt(p.browRotL)}deg);
}
#${id}-brow-r {
  ${originCss(`${id}-brow-r`, pivots, "50% 50%")}
  transform: ${browChildY}rotate(${fmt(p.browRotR)}deg);
}
#${id}-mouth {
  ${originCss(`${id}-mouth`, pivots, "50% 50%")}
  transform: scale(${p.mouthScaleX.toFixed(3)}, ${p.mouthScaleY.toFixed(3)});
}
#${id}-fx {
  ${originCss(`${id}-fx`, pivots, "50% 50%")}
  opacity: ${p.fxOpacity.toFixed(3)};
  transform: scale(${p.fxScale.toFixed(3)});
}
#${id}-arm-l {
  ${originCss(`${id}-arm-l`, pivots, "82% 18%")}
  transform: rotate(${fmt(p.armLRot)}deg);
}
#${id}-arm-r {
  ${originCss(`${id}-arm-r`, pivots, "18% 18%")}
  transform: rotate(${fmt(p.armRRot)}deg);
}
#${id}-prop {
  ${originCss(`${id}-prop`, pivots, "50% 50%")}
  transform: translate(${fmt(p.propX)}px, ${fmt(p.propY)}px) rotate(${fmt(p.propRot)}deg);
}`);
  }

  return blocks.join("\n");
}

/**
 * Injects deterministic SVG `transform` / `opacity` attributes directly onto rigged `<g id="char-1-...">`
 * groups so offline rasterizers (like Resvg for 2.5D animated sticker sequences) render the exact same
 * body-part and facial-reaction movements without needing a browser CSS engine.
 */
export function applyPoseToSvg(svg: string, pose: PartPose, actorId = "char-1"): string {
  const pivots = extractActorPivots(svg);
  const vb = svg.match(/\bviewBox\s*=\s*["']\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s*["']/i);
  const cxDefault = vb ? Number(vb[1]) + Number(vb[3]) * 0.5 : 180;
  const bottomDefault = vb ? Number(vb[2]) + Number(vb[4]) * 0.96 : 540;

  const pivotOr = (id: string, fx: number, fy: number) => pivots.get(id) ?? { x: fx, y: fy };
  const scaleAround = (sx: number, sy: number, px: number, py: number) =>
    `translate(${fmt(px)} ${fmt(py)}) scale(${sx.toFixed(4)} ${sy.toFixed(4)}) translate(${fmt(-px)} ${fmt(-py)})`;

  const bodyPv = pivotOr(`${actorId}-body`, cxDefault, bottomDefault);
  const headPv = pivotOr(`${actorId}-head`, cxDefault, bottomDefault * 0.44);
  const armLPv = pivotOr(`${actorId}-arm-l`, cxDefault - 55, bottomDefault * 0.54);
  const armRPv = pivotOr(`${actorId}-arm-r`, cxDefault + 55, bottomDefault * 0.54);
  const eyesPv = pivotOr(`${actorId}-eyes`, cxDefault, bottomDefault * 0.28);
  const browLPv = pivotOr(`${actorId}-brow-l`, cxDefault - 30, bottomDefault * 0.23);
  const browRPv = pivotOr(`${actorId}-brow-r`, cxDefault + 30, bottomDefault * 0.23);
  const mouthPv = pivotOr(`${actorId}-mouth`, cxDefault, bottomDefault * 0.36);
  const fxPv = pivotOr(`${actorId}-fx`, cxDefault + 70, bottomDefault * 0.18);
  const propPv = pivotOr(`${actorId}-prop`, cxDefault, bottomDefault * 0.5);
  const hasBrowsGroup = svg.includes(`id="${actorId}-brows"`) || svg.includes(`id='${actorId}-brows'`);
  const browChildShift = hasBrowsGroup ? "" : `translate(0 ${fmt(pose.browY)}) `;

  const transforms: Record<string, { transform?: string; opacity?: string }> = {
    [`${actorId}-body`]: {
      transform: `translate(${fmt(pose.bodyX + pose.stageX)} ${fmt(pose.bodyY + pose.stageY)}) rotate(${fmt(pose.bodyRot)} ${fmt(bodyPv.x)} ${fmt(bodyPv.y)}) ${scaleAround(pose.stageScaleX, pose.bodyScaleY * pose.stageScaleY, bodyPv.x, bodyPv.y)}`,
    },
    [`${actorId}-head`]: {
      transform: `rotate(${fmt(pose.headRot)} ${fmt(headPv.x)} ${fmt(headPv.y)})`,
    },
    [`${actorId}-arm-l`]: {
      transform: `rotate(${fmt(pose.armLRot)} ${fmt(armLPv.x)} ${fmt(armLPv.y)})`,
    },
    [`${actorId}-arm-r`]: {
      transform: `rotate(${fmt(pose.armRRot)} ${fmt(armRPv.x)} ${fmt(armRPv.y)})`,
    },
    [`${actorId}-eyes`]: {
      transform: scaleAround(1, pose.eyeScaleY, eyesPv.x, eyesPv.y),
    },
    [`${actorId}-brows`]: {
      transform: `translate(0 ${fmt(pose.browY)})`,
    },
    [`${actorId}-brow-l`]: {
      transform: `${browChildShift}rotate(${fmt(pose.browRotL)} ${fmt(browLPv.x)} ${fmt(browLPv.y)})`,
    },
    [`${actorId}-brow-r`]: {
      transform: `${browChildShift}rotate(${fmt(pose.browRotR)} ${fmt(browRPv.x)} ${fmt(browRPv.y)})`,
    },
    [`${actorId}-mouth`]: {
      transform: scaleAround(pose.mouthScaleX, pose.mouthScaleY, mouthPv.x, mouthPv.y),
    },
    [`${actorId}-fx`]: {
      transform: scaleAround(pose.fxScale, pose.fxScale, fxPv.x, fxPv.y),
      opacity: pose.fxOpacity.toFixed(3),
    },
    [`${actorId}-prop`]: {
      transform: `translate(${fmt(pose.propX)} ${fmt(pose.propY)}) rotate(${fmt(pose.propRot)} ${fmt(propPv.x)} ${fmt(propPv.y)})`,
    },
  };

  return svg.replace(/<g\b[^>]*>/gi, tag => {
    const idMatch = tag.match(/\bid\s*=\s*["']([^"']+)["']/i);
    if (!idMatch) return tag;
    const spec = transforms[idMatch[1]!];
    if (!spec) return tag;
    let out = tag;
    if (spec.transform) {
      if (/\btransform\s*=\s*["'][^"']*["']/i.test(out)) {
        out = out.replace(/\btransform\s*=\s*["']([^"']*)["']/i, `transform="${spec.transform} $1"`);
      } else {
        out = out.replace(/\/?>$/, m => ` transform="${spec.transform}"${m}`);
      }
    }
    if (spec.opacity !== undefined) {
      if (/\bopacity\s*=\s*["'][^"']*["']/i.test(out)) {
        out = out.replace(/\bopacity\s*=\s*["'][^"']*["']/i, `opacity="${spec.opacity}"`);
      } else {
        out = out.replace(/\/?>$/, m => ` opacity="${spec.opacity}"${m}`);
      }
    }
    return out;
  });
}
