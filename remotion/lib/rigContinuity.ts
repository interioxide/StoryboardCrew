/**
 * Rig-continuity QA for the 2D character rig: catches single-frame limb snaps, teleporting hands
 * and detached heads or shoulders before a render. Pure (no React / browser globals) so both the
 * validator in src/ and the unit tests can use it.
 *
 * Joint-step and seam checks adapted from doorlessai/stickman-video-director (MIT).
 */
import type { CharacterSpec } from "../../src/script/scriptJson.js";
import {
  evaluateActor3d,
  evaluateActorPose,
  SHIN_LEN,
  THIGH_LEN,
  type ActorPose2D3D,
  type BodyProportions,
  type CharacterProfileLayout,
} from "./actor3d.ts";
import { forwardTwoBone, type Vec2 } from "./ik2d.ts";
import { FOREARM_LEN, UPPER_ARM_LEN, type HandTargetSpec } from "./motionClip.ts";
import { sideTorso } from "./profileShapes.ts";

export const JOINT_NAMES = ["elbowL", "wristL", "elbowR", "wristR", "kneeL", "ankleL", "kneeR", "ankleR", "head"] as const;
export type JointName = (typeof JOINT_NAMES)[number];
export type JointFrame = Record<JointName, Vec2>;

/**
 * Length each joint's step is measured against: the bone chain from the joint's root
 * (elbow: upper arm; wrist: whole arm; knee: thigh; ankle: whole leg; head: the neck span).
 */
export const JOINT_BONE_LEN: Record<JointName, number> = {
  elbowL: UPPER_ARM_LEN,
  wristL: UPPER_ARM_LEN + FOREARM_LEN,
  elbowR: UPPER_ARM_LEN,
  wristR: UPPER_ARM_LEN + FOREARM_LEN,
  kneeL: THIGH_LEN,
  ankleL: THIGH_LEN + SHIN_LEN,
  kneeR: THIGH_LEN,
  ankleR: THIGH_LEN + SHIN_LEN,
  head: 0.3,
};

export const DEFAULT_MAX_JOINT_STEP_RATIO = 0.5;
/**
 * A reaction change plays a deliberate cartoon pop (wind-up, a ~0.14 s whip, overshoot: actingBlend).
 * While one is blending in, a step may reach this ratio; anything sharper is still a snap.
 */
export const SNAPPY_POP_STEP_RATIO = 0.6;

export type JointStepViolation = { frame: number; joint: JointName; ratio: number };

/**
 * Joint positions measured from each limb's own root (shoulder, hip or neck base), so a turn's
 * paper-cutout view flip or a waypoint jump never reads as a limb snap — only the limb's own motion does.
 */
export function poseJoints(pose: Pick<ActorPose2D3D, "armLRot" | "elbowLRot" | "armRRot" | "elbowRRot" | "legLRot" | "kneeLRot" | "legRRot" | "kneeRRot" | "headDx" | "headDy" | "headShakeX">): JointFrame {
  const o: Vec2 = [0, 0];
  const al = forwardTwoBone(o, pose.armLRot, pose.elbowLRot, UPPER_ARM_LEN, FOREARM_LEN);
  const ar = forwardTwoBone(o, pose.armRRot, pose.elbowRRot, UPPER_ARM_LEN, FOREARM_LEN);
  const ll = forwardTwoBone(o, pose.legLRot, pose.kneeLRot, THIGH_LEN, SHIN_LEN);
  const lr = forwardTwoBone(o, pose.legRRot, pose.kneeRRot, THIGH_LEN, SHIN_LEN);
  return {
    elbowL: al.mid, wristL: al.end, elbowR: ar.mid, wristR: ar.end,
    kneeL: ll.mid, ankleL: ll.end, kneeR: lr.mid, ankleR: lr.end,
    head: [pose.headDx + pose.headShakeX, pose.headDy],
  };
}

/**
 * Flags every frame where a joint moves farther than `maxRatio` × its bone length since the previous
 * frame. `limitAt(f)` may raise the limit for particular frames (snappy pops).
 */
export function analyzeJointTracks(frames: readonly JointFrame[], maxRatio = DEFAULT_MAX_JOINT_STEP_RATIO, limitAt?: (frame: number) => number): JointStepViolation[] {
  const out: JointStepViolation[] = [];
  for (let f = 1; f < frames.length; f++) {
    const a = frames[f - 1]!;
    const b = frames[f]!;
    const limit = limitAt ? Math.max(maxRatio, limitAt(f)) : maxRatio;
    for (const j of JOINT_NAMES) {
      const ratio = Math.hypot(b[j][0] - a[j][0], b[j][1] - a[j][1]) / JOINT_BONE_LEN[j];
      if (ratio > limit) out.push({ frame: f, joint: j, ratio });
    }
  }
  return out;
}

export type JointContinuityOptions = {
  maxJointStepRatio?: number;
  /** Side the character acts toward (as Character2D3D passes it). */
  reachDir?: -1 | 1;
  /** Hand targets with atWord already resolved to atPct (the plan does this). */
  handTargets?: readonly HandTargetSpec[];
};

/**
 * Plays one character through a scene frame by frame (exactly as the renderer poses it, including
 * motionSegments and resolved handTargets) and reports single-frame joint snaps.
 */
export function checkJointContinuity(spec: CharacterSpec, durationFrames: number, fps: number, opts: JointContinuityOptions = {}): JointStepViolation[] {
  const frames: JointFrame[] = [];
  const popFrames = new Set<number>();
  const handTargets = opts.handTargets ?? spec.handTargets?.filter(t => t.atPct !== undefined);
  const authored = Boolean(spec.motionSegments?.length || handTargets?.length);
  for (let f = 0; f < durationFrames; f++) {
    const st = evaluateActor3d(spec, f, durationFrames, fps);
    if (st.actionBlend < 1 || (st.bodyBlend ?? 1) < 1) popFrames.add(f);
    const pose = evaluateActorPose(st, f / fps, false, undefined, opts.reachDir ?? 1, undefined, {
      actorId: spec.id ?? spec.role,
      ...(authored
        ? {
            scenePct: durationFrames <= 1 ? 0 : f / (durationFrames - 1),
            ...(spec.motionSegments?.length ? { motionSegments: spec.motionSegments } : {}),
            ...(handTargets?.length ? { handTargets } : {}),
          }
        : {}),
    });
    frames.push(poseJoints(pose));
  }
  return analyzeJointTracks(frames, opts.maxJointStepRatio, f => (popFrames.has(f) || popFrames.has(f - 1) ? SNAPPY_POP_STEP_RATIO : 0));
}

/** Neck column drawn by Character2D3D (hip-group local): centre 0.5 + 0.56·breath, height 0.24, width 0.23. */
const NECK_CENTER = 0.56;
const NECK_HALF_H = 0.12;
const NECK_HALF_W = 0.115;
/** Head group origin (hip-group local) and the head outline's lowest point (chin) in head units. */
const HEAD_ORIGIN_Y = 1.1;
const HEAD_CHIN_Y = -0.025;
/** Outer shoulder corner as a fraction of torso width (athletic torso). */
const SHOULDER_EDGE = 0.54;

export type SeamReport = {
  ok: boolean;
  /** Chin height above the top of the neck column (> 0 is a floating-head gap). */
  neckGap: number;
  /** Sideways offset of the head from the neck centre. */
  headLateral: number;
  /** Shoulder socket |x| minus the allowed torso half-width (> 0 pokes outside the torso). */
  shoulderOverhangL: number;
  shoulderOverhangR: number;
  issues: string[];
};

export type SeamTolerances = {
  /** Largest chin-above-neck gap allowed. */
  neck?: number;
  /** Largest sideways head slide off the neck beyond its half-width. */
  lateral?: number;
  /** How far past the torso edge a shoulder socket may sit (the sleeve's own half-width covers it). */
  socket?: number;
};

/**
 * Checks that the head still overlaps the neck column (no floating head on nods, shakes and tilts)
 * and that both shoulder sockets sit on the upper torso for this view.
 */
export function checkRigSeams(profile: CharacterProfileLayout, body: BodyProportions, pose: ActorPose2D3D, tol: SeamTolerances = {}): SeamReport {
  const neckTol = tol.neck ?? 0.01;
  const lateralTol = tol.lateral ?? 0.12;
  const socketTol = tol.socket ?? 0.07;
  const breath = pose.breathScaleY;
  const breathLift = (breath - 1) * 0.55;
  const neckTop = 0.5 + (NECK_CENTER + NECK_HALF_H) * breath;
  const chinY = HEAD_ORIGIN_Y + pose.headDy + breathLift + HEAD_CHIN_Y * body.headScale * pose.headPopScale;
  const neckGap = chinY - neckTop;
  const headLateral = Math.abs(pose.headDx + pose.headShakeX);
  const torsoHalf = profile.isSide
    ? Math.max(...sideTorso(body.torsoW, "athletic").map(([x]) => Math.abs(x)))
    : (body.torsoW * profile.torsoScaleX) / 2;
  const shoulderX = body.torsoW * SHOULDER_EDGE * profile.torsoScaleX;
  const shoulderOverhangL = Math.abs(shoulderX * profile.leftShoulderXScale) - torsoHalf;
  const shoulderOverhangR = Math.abs(shoulderX * profile.rightShoulderXScale) - torsoHalf;
  const issues: string[] = [];
  if (neckGap > neckTol) issues.push(`head floats ${neckGap.toFixed(3)} above the neck`);
  if (headLateral > NECK_HALF_W + lateralTol) issues.push(`head slides ${headLateral.toFixed(3)} off the neck`);
  if (shoulderOverhangL > socketTol) issues.push(`left shoulder sits ${shoulderOverhangL.toFixed(3)} outside the torso`);
  if (shoulderOverhangR > socketTol) issues.push(`right shoulder sits ${shoulderOverhangR.toFixed(3)} outside the torso`);
  return { ok: issues.length === 0, neckGap, headLateral, shoulderOverhangL, shoulderOverhangR, issues };
}
