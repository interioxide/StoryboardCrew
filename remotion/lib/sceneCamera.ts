import { faceOf3d, headMoves, placePeople } from "./people/stage.ts";
import type { PlannedCharacter } from "../../src/script/carryOver.js";
import type { StyleBible } from "../../src/config/styleBibleTypes.js";
import type { DocRevealSpec, Scene3dSpec } from "../../src/script/scriptJson.js";
import { bodyHeightScale, bodyProportions, evaluateActor3d, facingHorizontalDir, headHeight, headPoint, isSeatedAction, type Actor3dState } from "./actor3d.ts";
import { LYING_ACTIONS } from "./obstacles3d.ts";
import {
  characterAabb,
  findCharacterSightlineBlockers,
  findCharacterToCharacterBlockers,
  findLensCharacterCollisions,
  type CharacterBodyVolume,
  type Vec3,
} from "./sightline.ts";
import { surfaceHeightAt } from "./dressing.ts";
import { evaluateAnimal3d } from "./animal3d.ts";
import { evaluateProjectile } from "./projectiles.ts";
import { COSMIC_RADIUS } from "./cosmos.ts";
import { activeShot, blendCameraPoses, camera3dPose, carryShift, emphasisPunch, frameSubjects, lineMirrorDecision, mirrorAcrossLine, previousShot, setPieceFocus, shouldSmoothSwoop, type ActiveShot, type Camera3dPose } from "./camera3d.ts";
import { docStateAt, docTimeline, heldSheetPoint, holderHandPoint, pushedPose, sheetInBothHands, type DocRevealConfig } from "./docReveal.ts";
import { DRESSING_FOOTPRINT, WALL_DRESSING } from "./dressing.ts";
import { slowmoFrame } from "./slowmo.ts";
import { stageCast } from "./stageCast.ts";
import type { CatalogEntryInfo } from "./modelMatch.ts";
import { factionCentroid } from "./battlefield.ts";
import { getVehicleScale, type VehicleScaleSpec } from "./vehicleScale.ts";
import { WATER_LAYOUT_METRICS } from "./worldPlacement.ts";

/** Shots exempt from the 180° rule (no meaningful side of the line). */
const NO_LINE_RULE = new Set<Scene3dSpec["camera"]>([
  "fly-between",
  "focus-shift",
  "top-down", "birds-eye", "prop-ecu", "pov",
  "drone-pull-away", "drone-orbit", "drone-glide", "drone-reveal",
  "ground-skim", "macro-prop-orbit", "projectile-track", "follow-projectile", "sky-climb-follow", "fly-in-arrive", "aerial-dive", "abyss-tilt-down", "object-dive",
]);

const ACTOR_AWARE_CAMERAS = new Set<Scene3dSpec["camera"]>([
  "follow-actor",
  "chase-actor",
  "front-follow",
  "orbit-follow",
  "over-the-shoulder",
  "side-track",
  "raking-bow",
  "diagonal-sweep",
  "deck-tracking",
  "close-up-push",
  "aerial-dive",
  "object-dive",
  "two-shot",
  "pov",
  "top-down",
  "foreground-ots",
  "dolly-zoom",
  "crash-zoom",
  "zoom-out-shock",
  "reaction-whip",
  "ground-skim",
  "fly-in-arrive",
  "window-push-through",
  "abyss-tilt-down",
  "rack-focus",
  "hero-reveal",
  "dolly-arc-settle",
  "whip-push-in",
  "whip-pull-out",
  "portal-push-through",
  "focus-shift",
]);

const MONUMENTAL_AUTO_CAMERAS = new Set<Scene3dSpec["camera"]>([
  "drone-reveal",
  "hero-reveal",
  "drone-orbit",
  "drone-pull-away",
]);

export interface HeroMonumentalProp {
  type: string;
  x: number;
  z: number;
  baseY: number;
  rotY: number;
  scale: number;
  spec: VehicleScaleSpec;
  center: [number, number, number];
  radius: number;
}

/** Finds the primary monumental real-scale vessel/aircraft/vehicle (`scaled boundingRadius >= 5u`) in the active staging zone. */
export function findHeroMonumentalProp(
  scene3d: Pick<Scene3dSpec, "props" | "era" | "water">,
  charPositions: readonly { x: number; z: number }[] = [],
  includeBackground = false,
): HeroMonumentalProp | null {
  const props = scene3d.props ?? [];
  if (!props.length) return null;
  const waterLayout = scene3d.water?.layout ?? "none";
  const waterY =
    waterLayout === "full"
      ? WATER_LAYOUT_METRICS.full.waterY
      : waterLayout === "ocean-front"
        ? WATER_LAYOUT_METRICS["ocean-front"].waterY
        : waterLayout === "river-bank"
          ? WATER_LAYOUT_METRICS["river-bank"].waterY
          : waterLayout === "horizon"
            ? WATER_LAYOUT_METRICS.horizon.waterY
            : 0;
  const hasChars = charPositions.length > 0;
  const charCx = hasChars ? charPositions.reduce((s, p) => s + p.x, 0) / charPositions.length : 0;
  const charCz = hasChars ? charPositions.reduce((s, p) => s + p.z, 0) / charPositions.length : 0;

  let best: HeroMonumentalProp | null = null;
  for (const p of props) {
    const spec = getVehicleScale(p.type, scene3d.era);
    if (!spec) continue;
    const sc = p.scale ?? 1;
    const radius = spec.boundingRadius * sc;
    if (radius < 5.0) continue;
    if (!includeBackground && hasChars) {
      const distFromChars = Math.hypot(p.x - charCx, p.z - charCz);
      if (distFromChars > 12 && p.z < -10) continue;
    }
    const isWater = p.type === "ship" || p.type === "warship" || p.type === "fishing-boat" || p.type === "wooden-skiff";
    const baseY = p.y ?? (isWater ? waterY : 0);
    const center: [number, number, number] = [p.x, baseY + spec.totalHeight * sc * 0.42, p.z];
    if (!best || radius > best.radius) {
      best = { type: p.type, x: p.x, z: p.z, baseY, rotY: p.rotY ?? 0, scale: sc, spec, center, radius };
    }
  }
  return best;
}

/** Solves a cinematic bounding-sphere camera pose for a monumental real-scale vessel/aircraft/vehicle. */
export function computeMonumentalCameraPose(
  hero: HeroMonumentalProp,
  camera: Scene3dSpec["camera"],
  aspect: number,
  shotProgress: number,
  staticMode: boolean,
): Camera3dPose {
  const p = staticMode ? 0.5 : Math.max(0, Math.min(1, shotProgress));
  const fov = aspect < 1 ? 50 : 44;
  const vHalf = Math.tan((fov * Math.PI) / 360);
  const hHalf = vHalf * Math.max(0.45, aspect);
  const baseDist = Math.max(10, Math.min(68, Math.max(hero.radius / vHalf, hero.radius / hHalf) * 1.16));

  const isAerial = camera === "drone-reveal" || camera === "drone-orbit" || camera === "drone-pull-away";
  const azimuth = isAerial
    ? hero.rotY + 0.45 + p * 0.42
    : hero.rotY + 0.56 + (camera === "orbit-left" ? -p * 0.28 : p * 0.22);
  const distFactor = camera === "drone-pull-away" ? 0.92 + p * 0.24 : 1.06 - p * 0.1;
  const dist = baseDist * distFactor;
  const elev = isAerial
    ? Math.max(4.5, hero.radius * (0.72 - p * 0.12))
    : Math.max(1.9, hero.radius * 0.26);

  const pos: [number, number, number] = [
    hero.center[0] + Math.sin(azimuth) * dist,
    hero.baseY + elev,
    hero.center[2] + Math.cos(azimuth) * dist,
  ];
  return { pos, lookAt: hero.center, fov, roll: 0, up: [0, 1, 0] };
}

/** Ensures on-board character cameras stay clear of solid real-scale ship/warship hull walls and gunwales. */
export function applyVesselHullClearance(
  pose: Camera3dPose,
  scene3d: Pick<Scene3dSpec, "props" | "era" | "water">,
): Camera3dPose {
  const props = scene3d.props ?? [];
  if (!props.length) return pose;
  const waterLayout = scene3d.water?.layout ?? "none";
  const waterY =
    waterLayout === "full"
      ? WATER_LAYOUT_METRICS.full.waterY
      : waterLayout === "ocean-front"
        ? WATER_LAYOUT_METRICS["ocean-front"].waterY
        : waterLayout === "river-bank"
          ? WATER_LAYOUT_METRICS["river-bank"].waterY
          : waterLayout === "horizon"
            ? WATER_LAYOUT_METRICS.horizon.waterY
            : 0;

  let [px, py, pz] = pose.pos;
  let adjusted = false;
  for (const p of props) {
    if (p.type !== "ship" && p.type !== "warship") continue;
    const spec = getVehicleScale(p.type, scene3d.era);
    if (!spec || spec.deckHalfX <= 0) continue;
    const sc = p.scale ?? 1;
    const rot = p.rotY ?? 0;
    const dx = px - p.x;
    const dz = pz - p.z;
    const cosR = Math.cos(rot);
    const sinR = Math.sin(rot);
    const lx = dx * cosR - dz * sinR;
    const lz = dx * sinR + dz * cosR;
    const halfL = spec.length * sc * 0.54;
    const halfW = spec.width * sc * 0.56;
    const baseY = p.y ?? waterY;
    const deckTop = baseY + spec.deckY * sc;
    const minClearY = deckTop + 1.55;
    if (Math.abs(lx) <= halfL && Math.abs(lz) <= halfW && py < minClearY) {
      py = minClearY;
      adjusted = true;
    }
  }
  return adjusted ? { ...pose, pos: [px, py, pz] } : pose;
}

/** Actor-tracking cameras that receive deterministic damped follow inertia and velocity lead room. */
const DAMPED_TRACK_CAMERAS = new Set<Scene3dSpec["camera"]>([
  "follow-actor",
  "chase-actor",
  "front-follow",
  "orbit-follow",
  "side-track",
  "over-the-shoulder",
  "close-up-push",
]);

const FOLLOW_LAG_OFFSETS = [0, -2, -5, -9] as const;
const FOLLOW_LAG_WEIGHTS = [0.42, 0.3, 0.18, 0.1] as const;

/**
 * Stateless spring-damped follow position with velocity lead room: samples a short trailing window
 * so moving characters have smooth camera inertia and open space ahead, 100% deterministic per frame.
 */
export function dampedTargetPos(
  sampleAt: (frame: number) => [number, number, number],
  frame: number,
  maxFrame: number,
  orientation: "portrait" | "landscape",
): [number, number, number] {
  let sx = 0, sy = 0, sz = 0;
  for (let i = 0; i < FOLLOW_LAG_OFFSETS.length; i++) {
    const f = Math.max(0, Math.min(maxFrame, frame + FOLLOW_LAG_OFFSETS[i]!));
    const [x, y, z] = sampleAt(f);
    const w = FOLLOW_LAG_WEIGHTS[i]!;
    sx += x * w;
    sy += y * w;
    sz += z * w;
  }
  const fPrev = Math.max(0, frame - 3);
  const fNext = Math.min(maxFrame, frame + 3);
  if (fNext > fPrev) {
    const [px, , pz] = sampleAt(fPrev);
    const [nx, , nz] = sampleAt(fNext);
    const maxLead = orientation === "portrait" ? 0.55 : 0.88;
    const vx = (nx - px) * 0.5;
    const vz = (nz - pz) * 0.36;
    const vLen = Math.hypot(vx, vz);
    const leadScale = vLen > maxLead ? maxLead / vLen : 1;
    sx += vx * leadScale;
    sz += vz * leadScale;
    // Inertial follow-through when a fast runner decelerates/stops: sample 8 frames earlier and blend residual glide
    const fPast = Math.max(0, frame - 8);
    if (fPast < fPrev) {
      const [ox, , oz] = sampleAt(fPast);
      const pastVx = (px - ox) / Math.max(1, fPrev - fPast);
      const pastVz = (pz - oz) / Math.max(1, fPrev - fPast);
      const curVx = (nx - px) / Math.max(1, fNext - fPrev);
      const curVz = (nz - pz) / Math.max(1, fNext - fPrev);
      const pastSpeed = Math.hypot(pastVx, pastVz);
      const curSpeed = Math.hypot(curVx, curVz);
      if (pastSpeed > 0.04 && curSpeed < pastSpeed * 0.5) {
        const carry = Math.min(0.28, (pastSpeed - curSpeed) * 2.2);
        sx += (pastVx / pastSpeed) * carry;
        sz += (pastVz / pastSpeed) * carry;
      }
    }
  }
  return [sx, sy, sz];
}

/** An MS on a followTarget frames characters within this many world units of it. */
const MS_NEIGHBOUR_RADIUS = 2.5;

/** Camera style from the style bible (push speed, low camera, wider lens, emphasis lens punch). */
export type CameraStyle = {
  pushSpeedPctPerS: [number, number];
  eyeLevelHeight: number;
  fovWidenDeg: number;
  emphasisPunch: boolean;
  /** Never-still creep, % of camera distance per second. */
  minDriftPctPerS?: number;
};

export function cameraStyleOf(bible: StyleBible): CameraStyle {
  return {
    pushSpeedPctPerS: bible.camera.push_speed_pct_per_s,
    eyeLevelHeight: bible.camera.eye_level_height,
    fovWidenDeg: bible.camera.fov_widen_deg,
    emphasisPunch: bible.camera.emphasis_punch,
    minDriftPctPerS: bible.camera.min_drift_pct_per_s ?? 2.5,
  };
}

/** A scene as its camera sees it. `characters` and `scene3d` have their dressing laid out (withResolvedDressing). */
export type SceneCameraInput = {
  scene3d: Scene3dSpec;
  characters: PlannedCharacter[];
  durationFrames: number;
  fps: number;
  width: number;
  height: number;
  revealAt?: number;
  /** Seeds the handheld drift so scenes don't share one wobble. */
  sceneId?: string;
  /** Scene frames where emphasised narration words start (subtle camera punch-in). */
  emphasisFrames?: number[];
  cameraStyle?: CameraStyle;
  staticMode?: boolean;
  docCfg?: DocRevealConfig;
  /** Camera-carried scene change: this camera surges out of, or arrives into, the overlap window. */
  carry?: { role: "in" | "out"; progress: number };
  /** Optional catalog model sizing & footprint metadata so collision avoidance sees GLB footprints. */
  modelCatalog?: Readonly<Record<string, CatalogEntryInfo>>;
  /** The people are 3D: their heads are half as wide as 2D ones, so the camera stands nearer. */
  people3d?: boolean;
};

/** How much nearer the camera stands to 3D people than to 2D ones, by shot. */
const NEARER_3D: Partial<Record<string, number>> = { ECU: 0.55, CU: 0.5, MS: 0.82 };
/** Moves the camera towards a face without moving the face on screen. */
function nearer(pose: { pos: Vec3; lookAt: Vec3 }, face: Vec3, k: number): { pos: [number, number, number]; lookAt: [number, number, number] } {
  const far = Math.hypot(pose.pos[0] - face[0], pose.pos[1] - face[1], pose.pos[2] - face[2]), by = Math.min(1, Math.max(k, 1.3 / far));
  const to = (p: Vec3): [number, number, number] => [face[0] + (p[0] - face[0]) * by, face[1] + (p[1] - face[1]) * by, face[2] + (p[2] - face[2]) * by];
  return { pos: to(pose.pos), lookAt: to(pose.lookAt) };
}

/** Seconds the camera waits on the new place before it settles on someone walking in. */
const ENTRY_SEC = 1.6;

/** Where the camera frames a character walking into a new place: ahead of them at first, then on them. */
function aheadOfEntry(st: Actor3dState, c: PlannedCharacter, tSec: number): Actor3dState {
  const lead = c.carry?.lead;
  if (!lead || tSec >= ENTRY_SEC) return st;
  const u = Math.max(0, tSec) / ENTRY_SEC;
  const left = 1 - u * u * (3 - 2 * u);
  return { ...st, x: st.x + lead[0] * left, z: st.z + lead[1] * left };
}

const EXEMPT_SIGHTLINE_CAMERAS = new Set<Scene3dSpec["camera"]>([
  "pov",
  "top-down",
  "birds-eye",
  "portal-push-through",
  "top-down-plunge",
]);

function clampCameraToRoom(p: [number, number, number], isIndoor: boolean): [number, number, number] {
  if (!isIndoor) return p;
  return [
    Math.max(-11.5, Math.min(11.5, p[0])),
    Math.max(0.65, Math.min(8.2, p[1])),
    Math.max(-8.0, p[2]),
  ];
}

function pushClearOfCollidedChars(
  pos: [number, number, number],
  characters: readonly CharacterBodyVolume[],
  isIndoor: boolean,
): [number, number, number] {
  let out: [number, number, number] = [...pos];
  for (let pass = 0; pass < 3; pass++) {
    const hitIds = findLensCharacterCollisions(out, characters, 1.15);
    if (!hitIds.length) break;
    const ch = characters.find(c => c.charId === hitIds[0]);
    if (!ch) break;
    const dx = out[0] - ch.pos[0];
    const dz = out[2] - ch.pos[2];
    const dist = Math.hypot(dx, dz);
    if (dist < 0.08) {
      out = clampCameraToRoom([out[0], out[1] + 0.9, out[2] + 0.85], isIndoor);
    } else {
      const k = 1.3 / dist;
      out = clampCameraToRoom([ch.pos[0] + dx * k, out[1], ch.pos[2] + dz * k], isIndoor);
    }
  }
  return out;
}

/**
 * Deterministic render-time camera safety pass:
 * 1) Keeps the camera lens clear of character bodies (`>= 1.15u`),
 * 2) Steps past or laterally shifts around foreground character blockers along explicit `followTarget` sightlines,
 * 3) Elevates or shifts past solid props/setPieces obstructing the target face.
 * Returns `pose` untouched when no obstruction exists.
 */
export function resolveUnobstructedCameraPose(
  pose: Camera3dPose,
  opts: {
    scene3d: Scene3dSpec;
    characters: readonly CharacterBodyVolume[];
    targetCharId?: string;
    targetFace?: Vec3;
    focusSetPiece?: string;
    focusDressing?: number;
    isIndoor?: boolean;
    camera: Scene3dSpec["camera"];
  },
): Camera3dPose {
  if (EXEMPT_SIGHTLINE_CAMERAS.has(opts.camera) || !opts.characters.length) return pose;
  const isIndoor = Boolean(opts.isIndoor);
  let pos: [number, number, number] = [...pose.pos];

  if (findLensCharacterCollisions(pos, opts.characters, 1.15).length > 0) {
    pos = pushClearOfCollidedChars(pos, opts.characters, isIndoor);
  }

  const { targetCharId, targetFace, scene3d, focusSetPiece, focusDressing } = opts;
  const hasClearSightline = (cand: [number, number, number]): boolean => {
    if (findLensCharacterCollisions(cand, opts.characters, 1.15).length > 0) return false;
    if (targetCharId && targetFace) {
      if (findCharacterToCharacterBlockers(cand, targetCharId, targetFace, opts.characters).length > 0) return false;
      if (findCharacterSightlineBlockers(scene3d, [{ charId: targetCharId, camPos: cand, target: targetFace }], focusSetPiece, focusDressing).length > 0) {
        return false;
      }
    }
    return true;
  };

  if (targetCharId && targetFace && findCharacterToCharacterBlockers(pos, targetCharId, targetFace, opts.characters).length > 0) {
    const vx = targetFace[0] - pos[0];
    const vy = targetFace[1] - pos[1];
    const vz = targetFace[2] - pos[2];
    const totalDist = Math.hypot(vx, vy, vz) || 1;
    const ux = vx / totalDist;
    const uy = vy / totalDist;
    const uz = vz / totalDist;

    const candidates: [number, number, number][] = [];
    const blockers = findCharacterToCharacterBlockers(pos, targetCharId, targetFace, opts.characters);
    let maxBlockerProj = 0;
    for (const id of blockers) {
      const ch = opts.characters.find(c => c.charId === id);
      if (!ch) continue;
      const box = characterAabb(ch);
      const cx = (box.min[0] + box.max[0]) * 0.5 - pos[0];
      const cy = (box.min[1] + box.max[1]) * 0.5 - pos[1];
      const cz = (box.min[2] + box.max[2]) * 0.5 - pos[2];
      const proj = cx * ux + cy * uy + cz * uz;
      if (proj > maxBlockerProj) maxBlockerProj = proj;
    }
    if (maxBlockerProj > 0 && totalDist - (maxBlockerProj + 1.25) >= 2.8) {
      const stepDist = maxBlockerProj + 1.25;
      candidates.push(clampCameraToRoom([pos[0] + ux * stepDist, pos[1] + uy * stepDist, pos[2] + uz * stepDist], isIndoor));
    }
    const hLen = Math.hypot(vx, vz) || 1;
    const px = -vz / hLen;
    const pz = vx / hLen;
    for (const [lat, up] of [[1.5, 0.35], [-1.5, 0.35], [2.2, 0.55], [-2.2, 0.55]] as const) {
      candidates.push(clampCameraToRoom([pos[0] + px * lat, pos[1] + up, pos[2] + pz * lat], isIndoor));
    }
    const chosen = candidates.find(hasClearSightline);
    if (chosen) pos = chosen;
  }

  if (
    targetCharId &&
    targetFace &&
    findCharacterSightlineBlockers(scene3d, [{ charId: targetCharId, camPos: pos, target: targetFace }], focusSetPiece, focusDressing).length > 0
  ) {
    const vx = targetFace[0] - pos[0];
    const vz = targetFace[2] - pos[2];
    const hLen = Math.hypot(vx, vz) || 1;
    const px = -vz / hLen;
    const pz = vx / hLen;
    const candidates: [number, number, number][] = [
      clampCameraToRoom([pos[0], pos[1] + 0.75, pos[2]], isIndoor),
      clampCameraToRoom([pos[0], pos[1] + 1.25, pos[2]], isIndoor),
      clampCameraToRoom([pos[0] + px * 1.2, pos[1] + 0.5, pos[2] + pz * 1.2], isIndoor),
      clampCameraToRoom([pos[0] - px * 1.2, pos[1] + 0.5, pos[2] - pz * 1.2], isIndoor),
    ];
    const chosen = candidates.find(hasClearSightline);
    if (chosen) pos = chosen;
  }

  if (pos[0] === pose.pos[0] && pos[1] === pose.pos[1] && pos[2] === pose.pos[2]) return pose;
  return { ...pose, pos };
}

/** The finished camera of a scene at one of its frames, with the cast as drawn. Pure: any scene can ask for any other's. */
export function sceneCamera(input: SceneCameraInput, sceneFrame: number) {
  const { scene3d, characters, durationFrames, fps, width, height, revealAt = 0, sceneId, emphasisFrames = [], cameraStyle, staticMode = false, docCfg, carry, modelCatalog, people3d = false } = input;
  const worldFrame = staticMode ? sceneFrame : slowmoFrame(sceneFrame, durationFrames, scene3d.slowmo);
  const orientation = width > height ? "landscape" : "portrait";
  const scenePct = durationFrames <= 1 ? 0 : Math.min(1, sceneFrame / (durationFrames - 1));

  // The shot in effect: the opening camera, then each timed cut in scene3d.shots.
  const active: ActiveShot = staticMode
    ? { camera: "static", shot: scene3d.shot, followTarget: scene3d.followTarget, index: 0, startPct: 0, endPct: 1 }
    : activeShot(scene3d, scenePct);
  const actorStates = stageCast(scene3d, characters, worldFrame, scenePct, durationFrames, fps, modelCatalog);

  // Zoom-to-read document beat: timeline, holder, and the holder raising it (raise-unroll).
  const docSpec: DocRevealSpec | undefined = staticMode ? undefined : scene3d.docReveal;
  const docTl = docSpec && docCfg ? docTimeline(docSpec, durationFrames, fps, docCfg) : undefined;
  const docState = docSpec && docTl ? docStateAt(docTl, docSpec, sceneFrame, fps) : undefined;
  const docHolderIdx = docSpec?.holder ? characters.findIndex(c => c.id === docSpec.holder || c.role === docSpec.holder) : -1;
  if (docSpec?.style === "raise-unroll" && docTl && docHolderIdx >= 0) {
    const raiseF = docTl.startF - 8;
    if (sceneFrame >= raiseF && sceneFrame < docTl.endF) {
      const st = actorStates[docHolderIdx]!;
      const t = Math.min(1, (sceneFrame - raiseF) / 8);
      actorStates[docHolderIdx] = { ...st, prevAction: st.action, action: "hold_sign_up", actionBlend: t, actionT: t, bodyBlend: t };
    }
  }
  const docHolder = docHolderIdx >= 0 ? characters[docHolderIdx]! : undefined;
  const docBothHands = Boolean(docSpec && docHolder && sheetInBothHands(docSpec, docHolder, actorStates[docHolderIdx]!.facing));
  const docHand = docHolder && docBothHands
    ? heldSheetPoint(actorStates[docHolderIdx]!, docHolder.y, bodyHeightScale(bodyProportions(docHolder.build, docHolder.id ?? docHolder.role)), isSeatedAction(actorStates[docHolderIdx]!.action))
    : docHolderIdx >= 0
    ? holderHandPoint(actorStates[docHolderIdx]!, characters[docHolderIdx]!.y, actorStates[docHolderIdx]!.facing === "left" ? -1 : 1, docSpec?.style === "raise-unroll")
    : undefined;

  const entering = !staticMode && characters.some(c => c.carry?.lead);

  /** Camera pose for one shot at a scene frame; characters run on the scene clock, the move on the shot's. */
  const toBodyVolume = (ch: PlannedCharacter, st: Actor3dState): CharacterBodyVolume => ({
    charId: ch.id ?? ch.role,
    pos: [st.x, ch.y ?? 0, st.z],
    seated: isSeatedAction(st.action),
    lying: LYING_ACTIONS.has(st.action),
    heightScale: bodyHeightScale(bodyProportions(ch.build, ch.id ?? ch.role)),
  });

  const shotPose = (sh: ActiveShot, sf: number, rawOnly = false): { pose: Camera3dPose; target: PlannedCharacter | undefined; subject: [number, number, number] | undefined; impactJolt: number } => {
    const startF = Math.round(sh.startPct * (durationFrames - 1));
    const endF = Math.round(sh.endPct * (durationFrames - 1));
    const drawn = sf === sceneFrame
      ? actorStates
      : stageCast(scene3d, characters, sf, durationFrames <= 1 ? 0 : Math.min(1, sf / (durationFrames - 1)), durationFrames, fps, modelCatalog);
    const states = entering ? drawn.map((st, i) => aheadOfEntry(st, characters[i]!, sf / Math.max(1, fps))) : drawn;
    let targetPos: [number, number, number] | undefined;
    let secondaryPos: [number, number, number] | undefined;
    let target: PlannedCharacter | undefined;
    if (ACTOR_AWARE_CAMERAS.has(sh.camera) || sh.followTarget) {
      // Allow followTarget to track a first-class articulated animal by id (wildlife/cinematic tracking shots)
      const animalTarget = sh.followTarget && scene3d.animals
        ? scene3d.animals.find(a => a.id === sh.followTarget)
        : undefined;
      if (animalTarget) {
        const ak = evaluateAnimal3d(animalTarget, sf, durationFrames, fps);
        targetPos = [ak.x, ak.y, ak.z];
      } else {
        target = sh.followTarget
          ? characters.find(c => c.id === sh.followTarget || c.role === sh.followTarget) ?? characters[0]
          : characters[0];
        if (target) {
          const tIdx = characters.indexOf(target);
          const st = states[tIdx]!;
          const isMovingActor =
            !staticMode &&
            DAMPED_TRACK_CAMERAS.has(sh.camera) &&
            (Boolean(target.choreography?.length) || st.action === "running" || st.action === "march" || st.action === "limp");
          if (isMovingActor) {
            targetPos = dampedTargetPos(
              sampleF => {
                const raw = evaluateActor3d(target!, sampleF, durationFrames, fps);
                const resolved = entering ? aheadOfEntry(raw, target!, sampleF / Math.max(1, fps)) : raw;
                return [resolved.x, resolved.y, resolved.z];
              },
              sf,
              Math.max(0, durationFrames - 1),
              orientation,
            );
          } else {
            targetPos = [st.x, st.y, st.z];
          }
          const oi = characters.findIndex(c => c !== target);
          if (oi >= 0) secondaryPos = [states[oi]!.x, states[oi]!.y, states[oi]!.z];
        }
      }
      // Explicit `focusTo` overrides secondaryPos for `focus-shift`: supports [x,y,z], faction ("ally"|"enemy"), or live character id/role.
      if (sh.focusTo !== undefined) {
        if (Array.isArray(sh.focusTo)) {
          secondaryPos = sh.focusTo;
        } else if (sh.focusTo === "ally" || sh.focusTo === "enemy") {
          const liveChars = characters.map((c, idx) => ({ ...c, x: states[idx]!.x, y: states[idx]!.y, z: states[idx]!.z }));
          const fc = factionCentroid(scene3d, liveChars, sh.focusTo);
          if (fc) secondaryPos = fc;
        } else {
          const fi = characters.findIndex(c => c.id === sh.focusTo || c.role === sh.focusTo);
          if (fi >= 0) secondaryPos = [states[fi]!.x, states[fi]!.y, states[fi]!.z];
        }
      }
    }
    // Projectile tracking: resolve active ballistic projectile by id (or first projectile for follow-projectile)
    const trackedProj = (sh.camera === "follow-projectile" || sh.followProjectile) && scene3d.projectiles?.length
      ? (sh.followProjectile ? scene3d.projectiles.find(p => p.id === sh.followProjectile) : scene3d.projectiles[0])
      : undefined;
    const projFocus = trackedProj
      ? (() => {
          const st = evaluateProjectile(trackedProj, sf / Math.max(1, durationFrames - 1), 0);
          return { point: st.pos, size: 0.7, rotY: st.yaw };
        })()
      : undefined;
    // prop-ecu frames a dressing item; macro-prop-orbit / ground-skim / projectile-track can frame a named setPiece.
    const focusItem = (sh.camera === "prop-ecu" || sh.camera === "object-dive") && sh.focusDressing !== undefined ? scene3d.dressing?.[sh.focusDressing] : undefined;
    // A placed prop (e.g. a phone held up to show its screen): frame its centre at a size from its scale.
    const namedProp = sh.focusProp !== undefined ? scene3d.props?.[sh.focusProp] : undefined;
    const cosmicRadius = namedProp && COSMIC_RADIUS[namedProp.type];
    const focusPropItem = sh.camera === "prop-ecu" || sh.camera === "object-dive" || (sh.camera === "macro-prop-orbit" && cosmicRadius) ? namedProp : undefined;
    const propFocus = focusPropItem
      ? (() => {
          if (cosmicRadius) return { point: [focusPropItem.x, focusPropItem.y ?? 0, focusPropItem.z] as [number, number, number], size: 2 * cosmicRadius * (focusPropItem.scale ?? 1), rotY: 0 };
          const vehicleSpec = getVehicleScale(focusPropItem.type);
          if (vehicleSpec) {
            const sc = focusPropItem.scale ?? 1;
            const extent = Math.max(vehicleSpec.length, vehicleSpec.height) * sc * 0.52;
            return {
              point: [focusPropItem.x, (focusPropItem.y ?? 0) + vehicleSpec.height * sc * 0.45, focusPropItem.z] as [number, number, number],
              size: Math.max(2.2, Math.min(18, extent)),
              rotY: focusPropItem.rotY ?? 0,
            };
          }
          // Size the shot so the prop (about 0.3 units per unit of scale) fills ~78% of the narrower
          // side of the frame: prop-ecu stands back 1.2 × size with a 30° vertical field of view.
          const extent = Math.max(0.08, 0.3 * Math.max(0.001, focusPropItem.scale));
          const tanV = Math.tan((30 * Math.PI) / 360);
          const tanNarrow = Math.min(tanV, tanV * (width / Math.max(1, height)));
          const dist = extent / 0.78 / (2 * tanNarrow);
          return {
            point: [focusPropItem.x, focusPropItem.y ?? extent / 2, focusPropItem.z] as [number, number, number],
            size: Math.min(8, dist / 1.2),
            rotY: focusPropItem.rotY ?? 0,
            flatTopDown: Boolean(focusPropItem.screenImage && Math.abs(focusPropItem.rotX ?? 0) < 0.35),
          };
        })()
      : undefined;
    const wf = staticMode ? sf : slowmoFrame(sf, durationFrames, scene3d.slowmo);
    const wPct = durationFrames <= 1 ? 0 : Math.min(1, wf / (durationFrames - 1));
    const focus = projFocus
      ? projFocus
      : propFocus
      ? propFocus
      : sh.focusSetPiece
      ? setPieceFocus(scene3d.setPieces, sh.focusSetPiece, wf / Math.max(1, fps), wPct)
      : focusItem
        ? (() => {
            const [w, h, d] = DRESSING_FOOTPRINT[focusItem.kind];
            const sc = focusItem.scale ?? 1;
            const y = WALL_DRESSING.has(focusItem.kind) ? focusItem.pos[1] : focusItem.pos[1] + (h * sc) / 2;
            return { point: [focusItem.pos[0], y, focusItem.pos[2]] as [number, number, number], size: Math.max(w, h, d) * sc, rotY: focusItem.rotY ?? 0 };
          })()
        : undefined;
    // Indoor rooms never use WIDE-angle framing; vehicle interiors always enforce intimate CU/ECU framing.
    const encType = scene3d.enclosure?.type;
    const isVehicleInterior = encType === "car-interior" || encType === "aircraft-interior" || encType === "cockpit" || encType === "train-interior" || encType === "bus-interior";
    const isIndoor = encType === "room" || encType === "prison" || isVehicleInterior;
    const effectiveShot = isVehicleInterior
      ? (sh.shot === "ECU" ? "ECU" : "CU")
      : isIndoor && sh.shot === "WIDE"
        ? "MS"
        : sh.shot;
    // Frame the characters: CU/ECU with an explicit followTarget frames only that one; an MS with a
    // followTarget frames the target plus whoever stands within MS_NEIGHBOUR_RADIUS of it (not the whole crowd).
    const closeShot = effectiveShot === "CU" || effectiveShot === "ECU";
    const targetIdx = target ? characters.indexOf(target) : -1;
    const targetState = targetIdx >= 0 ? states[targetIdx] : undefined;
    const framed = closeShot && sh.followTarget && target
      ? states.filter((_, i) => characters[i] === target)
      : effectiveShot === "MS" && sh.followTarget && targetState
        ? states.filter(st => Math.hypot(st.x - targetState.x, st.z - targetState.z) <= MS_NEIGHBOUR_RADIUS)
        : sh.followTarget && targetState
          ? states.filter(st => Math.hypot(st.x - targetState.x, st.z - targetState.z) <= 12)
          : states;
    // A close-up frames the face, which sits at one end of a carried or lying body.
    const placed3d = people3d ? placePeople(scene3d, characters, states, sf / Math.max(1, durationFrames)) : undefined, face3d = (st: (typeof states)[number]) => { const i = states.indexOf(st); return placed3d && faceOf3d(placed3d[i]!, st, characters[i]!); };
    const surfY = (st: (typeof states)[number]) => surfaceHeightAt(scene3d.dressing ?? [], st.x, st.z);
    // A wider shot frames a lying or carried body end to end (head and feet), so neither end is cropped.
    const framePts = (st: (typeof states)[number]): [number, number, number][] => {
      const ch = characters[states.indexOf(st)]!;
      const horizontal = st.action === "lying" || st.action === "sleeping" || st.action === "carried";
      const f3 = face3d(st);
      // Someone who falls or bends far over takes up more room: from the feet to the head.
      if (!closeShot && !horizontal) { const down = f3 && headMoves(st) ? Math.max(0, Math.min(1, (1.6 - f3[1]) / 1.2)) : 0; return f3 && headMoves(st) ? [[st.x, 0, st.z], [f3[0], 0, f3[2]], [st.x - (f3[0] - st.x) * down, 0, st.z - (f3[2] - st.z) * down]] : [[st.x, 0, st.z]]; }
      if (f3) { if (closeShot) return [[f3[0], 0, f3[2]]]; const p = placed3d![states.indexOf(st)]!; if (st.action !== "carried") return [[f3[0], 0, f3[2]], [2 * p.x - f3[0], 0, 2 * p.z - f3[2]]]; }
      const h = headPoint(ch, st, surfY(st), bodyHeightScale(bodyProportions(ch.build, ch.id ?? ch.role)));
      if (closeShot) return [[h[0], 0, h[2]]];
      return [[h[0], 0, st.z], [2 * st.x - h[0], 0, st.z]];
    };
    const topOf = (st: (typeof states)[number]) => { const usual = headHeight(characters[states.indexOf(st)]!, st, surfY(st)), p = placed3d?.[states.indexOf(st)]; return p && headMoves(st) && !p.bike ? p.y + 2.5 * (face3d(st)![1] - p.y) / (1.53 * p.size) : usual; };
    const rawFit = framed.length ? frameSubjects(framed.flatMap(framePts), width / height) : undefined;
    // Keep the camera physically inside cozy car/aircraft/cockpit cabins instead of pulling back wide.
    const fit = rawFit && isVehicleInterior
      ? { subject: rawFit.subject, minDistance: Math.min(rawFit.minDistance, effectiveShot === "ECU" ? 3.2 : 4.4) }
      : rawFit;
    // Compute automatic cinematic impact jolt from any active 3D explosion, lightning, shockwave, mushroom-cloud, or ground-cracks VFX.
    const impactJolt = !staticMode && scene3d.vfx?.length
      ? scene3d.vfx.reduce((maxJ, v) => {
          if (v.kind !== "explosion" && v.kind !== "firework-burst" && v.kind !== "lightning" && v.kind !== "shockwave" && v.kind !== "mushroom-cloud" && v.kind !== "ground-cracks") return maxJ;
          const vStart = Math.round((v.atPct ?? 0) * Math.max(1, durationFrames - 1));
          const dt = (sf - vStart) / Math.max(1, fps);
          if (dt < 0 || dt > 0.45) return maxJ;
          return Math.max(maxJ, Math.exp(-dt * 7.5) * Math.min(1, (v.scale ?? 1) * 0.85));
        }, 0)
      : 0;
    // A dive cut mid-scene takes off from where the previous shot's lens ended (one unbroken flight).
    const prevShot = sh.camera === "object-dive" && sh.index > 0 ? previousShot(scene3d, sh.index) : undefined;
    const diveFrom = prevShot && !staticMode ? shotPose(prevShot, Math.max(0, startF - 1)).pose : undefined;
    const framedPose = camera3dPose(sh.camera, Math.max(0, sf - startF), Math.max(2, endF - startF + 1), revealAt, {
      orientation,
      targetPos,
      secondaryPos,
      subject: fit?.subject,
      ...(fit ? { minDistance: fit.minDistance, headY: Math.max(...framed.map(topOf)) } : {}),
      ...(sceneId ? { seed: `${sceneId}#${sh.index}` } : {}),
      ...((scene3d.enclosure?.type === "room" || scene3d.enclosure?.type === "prison" || Boolean(scene3d.envPalette?.wallColor)) ? { backWallZ: -8.5 } : {}),
      shot: effectiveShot,
      handheld: staticMode
        ? 0
        : (scene3d.handheld ?? (scene3d.battlefield || scene3d.vfx?.some(v => v.kind === "explosion" || v.kind === "muzzle-flash") ? 0.85 : undefined)),
      punch: staticMode || cameraStyle?.emphasisPunch === false ? 0 : emphasisPunch(sf, emphasisFrames),
      ...(cameraStyle ? {
        pushRate: cameraStyle.pushSpeedPctPerS[sh.pushSpeed === "payoff" ? 1 : 0] / 100,
        eyeLevel: cameraStyle.eyeLevelHeight,
        fovWiden: isIndoor ? 0 : cameraStyle.fovWidenDeg,
        ...(cameraStyle.minDriftPctPerS ? { minDrift: cameraStyle.minDriftPctPerS / 100 } : {}),
      } : {}),
      impactJolt,
      fps,
      ...(sh.flyTo ? { flyTo: sh.flyTo } : {}),
      ...(focus ? { focusPoint: focus.point, focusSize: focus.size, focusRotY: focus.rotY, focusFlatTopDown: Boolean("flatTopDown" in focus && focus.flatTopDown) } : {}),
      ...(diveFrom ? { diveFrom } : {}),
      ...(framed.length === 1 && !staticMode
        ? {
            facingSign: facingHorizontalDir(framed[0]!.facing),
          }
        : {}),
    });
    const near3d = people3d && fit && framed.length <= 2 && !focus && effectiveShot ? NEARER_3D[effectiveShot] : undefined;
    const pose = near3d ? { ...framedPose, ...nearer(framedPose, [fit!.subject[0], face3d(framed[0]!)![1], fit!.subject[2]], near3d) } : framedPose;
    // Scale-aware monumental vessel/aircraft establishing framing vs hull-safe on-board character framing.
    const explicitVessel = sh.shot === "ESTAB" || sh.frameScale === "vessel";
    const explicitChars = sh.frameScale === "characters" || closeShot || effectiveShot === "MS" || Boolean(sh.followTarget);
    const autoVessel = (sh.frameScale ?? "auto") === "auto" && !explicitChars && (effectiveShot === "WIDE" || MONUMENTAL_AUTO_CAMERAS.has(sh.camera));
    const heroMonumental = !isIndoor && (explicitVessel || autoVessel)
      ? findHeroMonumentalProp(scene3d, states, explicitVessel)
      : null;
    if (heroMonumental) {
      const sp = endF <= startF ? 0 : Math.max(0, Math.min(1, (sf - startF) / (endF - startF)));
      const vesselPose = computeMonumentalCameraPose(heroMonumental, sh.camera, width / height, sp, staticMode);
      return { pose: vesselPose, target, subject: heroMonumental.center, impactJolt };
    }
    const clearedPose = applyVesselHullClearance(pose, scene3d);
    if (rawOnly || !characters.length) {
      return { pose: clearedPose, target, subject: fit?.subject, impactJolt };
    }
    const midF = Math.round((startF + endF) / 2);
    const midRaw = midF === sf ? { pose: clearedPose, target, states } : (() => {
      const m = shotPose(sh, midF, true);
      const ms = midF === sceneFrame ? actorStates : characters.map(ch => evaluateActor3d(ch, midF, durationFrames, fps));
      return { pose: m.pose, target: m.target, states: ms };
    })();
    const midVolumes = characters.map((ch, i) => toBodyVolume(ch, midRaw.states[i]!));
    const midTargetState = sh.followTarget && midRaw.target ? midRaw.states[characters.indexOf(midRaw.target)] : undefined;
    const midTargetFace: Vec3 | undefined = sh.followTarget && midRaw.target && midTargetState
      ? [midTargetState.x, (midRaw.target.y ?? 0) + (isSeatedAction(midTargetState.action) ? 1.5 : 1.85), midTargetState.z]
      : undefined;
    const midResolved = resolveUnobstructedCameraPose(midRaw.pose, {
      scene3d,
      characters: midVolumes,
      targetCharId: sh.followTarget && midRaw.target ? (midRaw.target.id ?? midRaw.target.role) : undefined,
      targetFace: midTargetFace,
      focusSetPiece: sh.focusSetPiece,
      focusDressing: sh.focusDressing,
      isIndoor,
      camera: sh.camera,
    });
    const dx = midResolved.pos[0] - midRaw.pose.pos[0];
    const dy = midResolved.pos[1] - midRaw.pose.pos[1];
    const dz = midResolved.pos[2] - midRaw.pose.pos[2];
    let finalPose = dx === 0 && dy === 0 && dz === 0
      ? clearedPose
      : { ...clearedPose, pos: clampCameraToRoom([clearedPose.pos[0] + dx, clearedPose.pos[1] + dy, clearedPose.pos[2] + dz], isIndoor) };
    const curVolumes = characters.map((ch, i) => toBodyVolume(ch, states[i]!));
    if (!EXEMPT_SIGHTLINE_CAMERAS.has(sh.camera) && findLensCharacterCollisions(finalPose.pos, curVolumes, 1.15).length > 0) {
      finalPose = { ...finalPose, pos: pushClearOfCollidedChars(finalPose.pos, curVolumes, isIndoor) };
    }
    return { pose: finalPose, target, subject: fit?.subject, impactJolt };
  };

  const current = shotPose(active, sceneFrame);
  let pose = current.pose;
  const targetChar = current.target;
  // 180° rule: every cut stays on the opening shot's side of the line through the two main characters.
  // The decision and the line are fixed at the cut, so the camera never flips mid-shot.
  if (active.index > 0 && actorStates.length >= 2 && !NO_LINE_RULE.has(active.camera)) {
    const lineAt = (f: number): [[number, number, number], [number, number, number]] => {
      const sa = evaluateActor3d(characters[0]!, f, durationFrames, fps);
      const sb = evaluateActor3d(characters[1]!, f, durationFrames, fps);
      return [[sa.x, 0, sa.z], [sb.x, 0, sb.z]];
    };
    const firstCutF = Math.round(activeShot(scene3d, 0).endPct * (durationFrames - 1));
    const anchorF = Math.max(0, firstCutF - 1);
    const [aa, ab] = lineAt(anchorF);
    const anchorPos = shotPose(activeShot(scene3d, 0), anchorF).pose.pos;
    const cutF = Math.round(active.startPct * (durationFrames - 1));
    const [ca, cb] = lineAt(cutF);
    const startPos = shotPose(active, cutF).pose.pos;
    const d = lineMirrorDecision({ pos: anchorPos, a: aa, b: ab }, { pos: startPos, a: ca, b: cb });
    if (d.mirror) {
      // Mirror the lens, then re-aim at the framing centre (not its reflection) so a third character stays framed.
      const lookAt = current.subject ? [current.subject[0], pose.lookAt[1], current.subject[2]] as [number, number, number] : mirrorAcrossLine(pose.lookAt, d.a, d.b);
      pose = { ...pose, pos: mirrorAcrossLine(pose.pos, d.a, d.b), lookAt };
    }
  }
  // Smooth virtual-drone swoop (RicksClips3000 default): mid-scene shots exponentially glide from the
  // previous shot's end pose unless `smooth: false` is set or the shot is an instant shock cut.
  const shotStartF = Math.round(active.startPct * (durationFrames - 1));
  const shotEndF = Math.round(active.endPct * (durationFrames - 1));
  const shotProgress = shotEndF <= shotStartF ? 0 : Math.max(0, Math.min(1, (sceneFrame - shotStartF) / (shotEndF - shotStartF)));
  // An object dive already takes off from the previous lens, so it needs no extra swoop blend.
  if (shouldSmoothSwoop(active.camera, active.smooth) && active.index > 0 && !staticMode && active.camera !== "object-dive") {
    const swoopFrames = Math.max(8, Math.round(fps * 0.45));
    const elapsedInShot = sceneFrame - shotStartF;
    if (elapsedInShot >= 0 && elapsedInShot < swoopFrames) {
      const prev = previousShot(scene3d, active.index);
      if (prev) {
        const prevEndF = Math.max(0, shotStartF - 1);
        const fromPose = shotPose(prev, prevEndF).pose;
        pose = blendCameraPoses(fromPose, pose, elapsedInShot / swoopFrames);
      }
    }
  }
  if (carry && !staticMode) {
    // Travel along the view direction: the outgoing camera surges forward, the incoming one arrives braking.
    const shift = carryShift(carry.role, carry.progress);
    const dx = pose.lookAt[0] - pose.pos[0];
    const dy = pose.lookAt[1] - pose.pos[1];
    const dz = pose.lookAt[2] - pose.pos[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    const ux = (dx / len) * shift, uy = (dy / len) * shift, uz = (dz / len) * shift;
    pose = { ...pose, pos: [pose.pos[0] + ux, pose.pos[1] + uy, pose.pos[2] + uz], lookAt: [pose.lookAt[0] + ux, pose.lookAt[1] + uy, pose.lookAt[2] + uz] };
  }
  // push-read: the camera eases in toward the paper in the holder's hand, and back out as it leaves.
  if (docSpec?.style === "push-read" && docState?.active && docHand) {
    pose = pushedPose(pose, docHand, docState.push * (1 - docState.out));
  }
  return {
    pose, active, actorStates, target: targetChar, impactJolt: current.impactJolt, shotPose, shotStartF, shotEndF, shotProgress,
    doc: { spec: docSpec, timeline: docTl, state: docState, holderIdx: docHolderIdx, hand: docHand, bothHands: docBothHands },
  };
}

/** Seconds a joined shot takes to ease from the last scene's camera into this one's. */
const JOIN_SEC = 0.8;

const mix3 = (a: Camera3dPose["pos"], b: Camera3dPose["pos"], t: number): Camera3dPose["pos"] =>
  [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mixPose = (a: Camera3dPose, b: Camera3dPose, t: number): Camera3dPose => ({
  pos: mix3(a.pos, b.pos, t), lookAt: mix3(a.lookAt, b.lookAt, t), up: mix3(a.up, b.up, t),
  fov: a.fov + (b.fov - a.fov) * t, roll: a.roll + (b.roll - a.roll) * t,
});

/** How far a joined scene has moved from the last scene's camera (0) to its own (1). */
export function joinProgress(frame: number, durationFrames: number, fps: number): number {
  const t = Math.max(0, Math.min(1, frame / Math.max(1, Math.min(JOIN_SEC * fps, durationFrames / 2))));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/** `own` camera at `frame` of a scene that plays on from `previous` as one shot: it keeps that camera's pose and speed, then eases over. */
export function joinedPose(previous: SceneCameraInput, own: Camera3dPose, frame: number, durationFrames: number, fps: number): Camera3dPose {
  const t = joinProgress(frame, durationFrames, fps);
  if (t >= 1) return own;
  const last = previous.durationFrames - 1;
  const back = Math.min(3, last);
  const end = sceneCamera(previous, last).pose;
  if (back < 1) return mixPose(end, own, t);
  const before = sceneCamera(previous, last - back).pose;
  // Frames of travel still to come at the old speed, braking over about half a second.
  const tau = fps * 0.5;
  const onward = tau * (1 - Math.exp(-(frame + 1) / tau));
  return mixPose(mixPose(before, end, 1 + onward / back), own, t);
}
