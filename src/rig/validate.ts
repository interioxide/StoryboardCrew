import { readFileSync } from "node:fs";
import { load } from "js-yaml";

export const REQUIRED_RIG_LAYERS = [
  "root", "hips", "torso", "neck", "head",
  "hair_back", "face_base", "ears", "nose", "mouth", "hair_front", "accessory",
  "eye_L", "eye_L_white", "eye_L_pupil", "eye_L_lid_upper", "eye_L_lid_lower",
  "eye_R", "eye_R_white", "eye_R_pupil", "eye_R_lid_upper", "eye_R_lid_lower",
  "brow_L", "brow_R",
  "arm_L", "arm_L_upper", "arm_L_lower", "hand_L",
  "arm_R", "arm_R_upper", "arm_R_lower", "hand_R",
  "leg_L", "leg_R", "secondary_chain",
] as const;

export const REQUIRED_HAND_SHAPES = [
  "open", "fist", "point", "thumbs_up", "peace", "wave", "holding",
  "count_1", "count_2", "count_3", "count_4", "count_5", "facepalm",
] as const;

export const REQUIRED_HEAD_ANGLES = ["head_front", "head_34L", "head_34R"] as const;
export const REQUIRED_MOUTH_SHAPES = ["A", "B", "C", "D", "E", "F", "G", "H", "X"] as const;
export const REQUIRED_MOUTH_SETS = ["neutral", "happy", "angry", "scared"] as const;

const HAND_NAME_RE = /^hand_(L|R)_[a-z0-9_]+$/;
const MOUTH_NAME_RE = /^mouth_[A-HX]_(neutral|happy|angry|scared)$/;
const HEAD_ANGLE_RE = /^head_(front|34L|34R)$/;

export type RigSpec = {
  version: number;
  name: string;
  optionalByDefault?: boolean;
  license?: string;
  hierarchy: Record<string, { pivot: [number, number]; children: string[]; asymmetric?: boolean; flipSwap?: string; swapLibrary?: string }>;
  headAngles: Record<string, { offsetX: number; scaleX: number; asymmetric?: boolean; flipSwap?: string; sharedFaceLayers: string[] }>;
  swaps: { hands_L: string[]; hands_R: string[]; mouths: string[] };
  costumes: Record<string, { accessory: string | null; torsoOverlay: string | null }>;
};

export function validateRigSpec(rig: RigSpec): string[] {
  const errs: string[] = [];
  const layers = rig.hierarchy ?? {};

  // 1. Required hierarchy layers + pivots
  for (const name of REQUIRED_RIG_LAYERS) {
    const node = layers[name];
    if (!node) {
      errs.push(`missing required layer "${name}"`);
      continue;
    }
    if (!Array.isArray(node.pivot) || node.pivot.length !== 2 || node.pivot.some(v => typeof v !== "number")) {
      errs.push(`layer "${name}" must define numeric [x, y] pivot`);
    }
    if (node.asymmetric && (!node.flipSwap || !layers[node.flipSwap])) {
      errs.push(`asymmetric layer "${name}" has invalid flipSwap "${node.flipSwap ?? ""}"`);
    }
  }

  // 2. Verify all child links exist
  for (const [parent, node] of Object.entries(layers)) {
    for (const child of node.children ?? []) {
      if (!layers[child]) errs.push(`layer "${parent}" references missing child "${child}"`);
    }
  }

  // 3. Head angles & shared face layers
  const sharedFace = ["eye_L", "eye_R", "brow_L", "brow_R", "nose", "mouth"];
  for (const angle of REQUIRED_HEAD_ANGLES) {
    if (!HEAD_ANGLE_RE.test(angle)) errs.push(`invalid head angle name "${angle}"`);
    const spec = rig.headAngles?.[angle];
    if (!spec) {
      errs.push(`missing head angle "${angle}"`);
      continue;
    }
    for (const fl of sharedFace) {
      if (!spec.sharedFaceLayers?.includes(fl)) {
        errs.push(`head angle "${angle}" is missing shared face layer "${fl}"`);
      }
    }
    if (spec.asymmetric && (!spec.flipSwap || !rig.headAngles?.[spec.flipSwap])) {
      errs.push(`asymmetric head angle "${angle}" missing valid flipSwap`);
    }
  }

  // 4. Hand swap library naming & completeness (L + R)
  for (const side of ["L", "R"] as const) {
    const list = side === "L" ? rig.swaps?.hands_L ?? [] : rig.swaps?.hands_R ?? [];
    const set = new Set(list);
    for (const item of list) {
      if (!HAND_NAME_RE.test(item) || !item.startsWith(`hand_${side}_`)) {
        errs.push(`invalid hand swap name "${item}" in hands_${side} (expected hand_${side}_<pose>)`);
      }
    }
    for (const shape of REQUIRED_HAND_SHAPES) {
      const expected = `hand_${side}_${shape}`;
      if (!set.has(expected)) errs.push(`missing hand swap "${expected}"`);
    }
  }

  // 5. Preston Blair mouth swaps across all 4 emotional sets
  const mouths = rig.swaps?.mouths ?? [];
  const mouthSet = new Set(mouths);
  for (const m of mouths) {
    if (!MOUTH_NAME_RE.test(m)) errs.push(`invalid mouth swap name "${m}" (expected mouth_<A-H|X>_<emotion>)`);
  }
  for (const emo of REQUIRED_MOUTH_SETS) {
    for (const shape of REQUIRED_MOUTH_SHAPES) {
      const expected = `mouth_${shape}_${emo}`;
      if (!mouthSet.has(expected)) errs.push(`missing mouth swap "${expected}"`);
    }
  }

  // 6. License metadata check
  if (!rig.license) errs.push("rig is missing license field (e.g. CC0-1.0)");

  return errs;
}

export function validatePresets(expressionsPath = "config/expressions.yaml", posesPath = "config/poses.yaml", rigPath = "config/rig.json"): string[] {
  const errs: string[] = [];
  const rig = JSON.parse(readFileSync(rigPath, "utf8")) as RigSpec;
  errs.push(...validateRigSpec(rig));

  const exprDoc = load(readFileSync(expressionsPath, "utf8")) as { expressions?: Record<string, unknown>; fx_overlays?: string[] };
  const poseDoc = load(readFileSync(posesPath, "utf8")) as { poses?: Record<string, { head_angle?: string; hand_L?: string; hand_R?: string }> };

  const requiredExprs = [
    "neutral", "curious", "shocked", "mind_blown", "thinking", "smug", "laughing",
    "disgusted", "scared", "angry", "sad", "suspicious", "sleepy", "excited", "deadpan",
  ];
  for (const e of requiredExprs) {
    if (!exprDoc.expressions?.[e]) errs.push(`expressions.yaml missing preset "${e}"`);
  }
  const requiredFx = [
    "tears", "sweat_drop", "anger_vein", "blush", "question_mark",
    "exclamation", "lightbulb", "sparkles", "gloom_lines", "shock_lines",
  ];
  for (const fx of requiredFx) {
    if (!exprDoc.fx_overlays?.includes(fx)) errs.push(`expressions.yaml missing fx_overlay "${fx}"`);
  }

  const requiredPoses = [
    "present", "point_object", "point_viewer", "point_up", "count_fingers", "shrug",
    "facepalm", "think_chin", "whisper", "gasp", "arms_crossed", "lean",
    "hold_prop", "run_panic", "celebrate", "sneak", "collapse", "peek_from_edge",
  ];
  const handsL = new Set(rig.swaps.hands_L);
  const handsR = new Set(rig.swaps.hands_R);
  for (const p of requiredPoses) {
    const spec = poseDoc.poses?.[p];
    if (!spec) {
      errs.push(`poses.yaml missing preset "${p}"`);
      continue;
    }
    if (spec.head_angle && !rig.headAngles[spec.head_angle]) errs.push(`pose "${p}" references unknown head_angle "${spec.head_angle}"`);
    if (spec.hand_L && !handsL.has(spec.hand_L)) errs.push(`pose "${p}" references unknown hand_L "${spec.hand_L}"`);
    if (spec.hand_R && !handsR.has(spec.hand_R)) errs.push(`pose "${p}" references unknown hand_R "${spec.hand_R}"`);
  }
  return errs;
}
