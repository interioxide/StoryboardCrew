import { spring } from "remotion";
import type { IllustrationActorSpec } from "../../src/script/scriptJson.js";

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const clamp01 = (v: number) => clamp(v, 0, 1);

export type PartPose = {
  bodyX: number;
  bodyY: number;
  bodyRot: number;
  bodyScaleY: number;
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
};

const ZERO_POSE: PartPose = {
  bodyX: 0,
  bodyY: 0,
  bodyRot: 0,
  bodyScaleY: 1,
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
};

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

  // Universal alive layer: calm breathing + deterministic 3-frame blink every ~3.2s
  const breath = Math.sin(phase * 0.38);
  const blinkCycle = Math.max(12, Math.round(fps * 3.2));
  const blinkShift = Math.round(phaseOffset * blinkCycle);
  const blinkPos = ((Math.floor(frame) + blinkShift) % blinkCycle + blinkCycle) % blinkCycle;
  const eyeScaleY = blinkPos >= blinkCycle - 3 ? 0.08 : 1;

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

  return p;
}

const fmt = (n: number) => n.toFixed(2);

function originCss(fullId: string, pivots: Map<string, { x: number; y: number }>, fallbackOrigin: string): string {
  const pv = pivots.get(fullId);
  if (pv) {
    return `transform-box: view-box;\n  transform-origin: ${fmt(pv.x)}px ${fmt(pv.y)}px;`;
  }
  return `transform-box: fill-box;\n  transform-origin: ${fallbackOrigin};`;
}

/** Generates scoped CSS rules driving hierarchical `char-1..3` SVG groups for all actors in a scene. */
export function actorAnimationCss(
  sceneId: string,
  actors: IllustrationActorSpec[] | undefined,
  frame: number,
  fps: number,
  revealAt: number,
  frozen = false,
  svg = "",
): string {
  if (!actors?.length) return "";
  const safe = sceneId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const pivots = svg ? extractActorPivots(svg) : new Map<string, { x: number; y: number }>();
  const blocks: string[] = [];

  for (const actor of actors) {
    const p = evaluateActorPose(actor, frame, fps, revealAt, frozen);
    const id = `${safe}-${actor.id}`;
    blocks.push(`
#${id}-body {
  ${originCss(`${id}-body`, pivots, "50% 100%")}
  transform: translate(${fmt(p.bodyX)}px, ${fmt(p.bodyY)}px) rotate(${fmt(p.bodyRot)}deg) scaleY(${p.bodyScaleY.toFixed(4)});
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
