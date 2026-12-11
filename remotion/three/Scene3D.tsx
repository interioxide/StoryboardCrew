import React, { useEffect, useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import type { CharacterSpec, Scene3dSpec } from "../../src/script/scriptJson.js";
import { actorKey, computeNeighborClearance, computeSocialContext, evaluateActor3d, gazeTarget, headHeight, headPoint, shouldCharacterLipSync } from "../lib/actor3d";
import { meetPartners, nearestPartner, needsPartner, reactToPartners } from "../lib/storyActions";
import { collectSceneObstacles, resolveCharacterObstacles } from "../lib/obstacles3d";
import { activeShot, blendCameraPoses, carryShift, camera3dPose, emphasisPunch, frameSubjects, lineMirrorDecision, mirrorAcrossLine, objectDiveTiming, previousShot, setPieceFocus, shouldSmoothSwoop, type ActiveShot, type Camera3dPose } from "../lib/camera3d";
import { ScreenMotionFx } from "../fx/ScreenMotionFx";
import { screenDiveBlurPx } from "../lib/screenMotion";
import { Environment3D } from "./Environments";
import { Props3D } from "./Props3D";
import { SetPieces } from "./SetPieces";
import { extractSolidSetPieceBoxes } from "../lib/animal3d";
import { Animals3D } from "./Animals3D";
import { evaluateAnimal3d } from "../lib/animal3d";
import { Vfx3D } from "./Vfx3D";
import { Practicals } from "./Practicals";
import { PostFx } from "./PostFx";
import { dofParams } from "../lib/postfx";
import { slowmoFrame } from "../lib/slowmo";
import { Crowd3D } from "./Crowd3D";
import { Dressing } from "./dressing";
import { blendLightMood, moodFor } from "../lib/lighting";
import { DRESSING_FOOTPRINT, hiddenShowcaseDressingIndices, layoutDressing, snapToTabletopY, surfaceHeightAt, tabletopSurfaceAt, WALL_DRESSING } from "../lib/dressing";

/** An MS on a followTarget frames characters within this many world units of it. */
const MS_NEIGHBOUR_RADIUS = 2.5;
import { Character2D3D } from "./Character2D3D";
import { CalloutOverlay3D } from "./CalloutOverlay3D";
import { DocReveal3D, docLook, docTint } from "./Document3D";
import { docStateAt, docTimeline, holderHandPoint, pushedPose, READ_DISTANCE, type DocRevealConfig } from "../lib/docReveal";
import { DEFAULT_STYLE_BIBLE } from "../lib/styleBible";
import { LAYOUT } from "../theme";

/** Document-reveal settings when the caller passes none (9:16 caption band). */
const DEFAULT_DOC_CFG: DocRevealConfig = {
  ...DEFAULT_STYLE_BIBLE.document_reveal,
  captionTopPct: LAYOUT.captions.top / DEFAULT_STYLE_BIBLE.canvas.height,
  safeTopPct: DEFAULT_STYLE_BIBLE.safe_zones.top,
};

/** Shots exempt from the 180° rule (no meaningful side of the line). */
const NO_LINE_RULE = new Set<Scene3dSpec["camera"]>([
  "fly-between",
  "top-down", "birds-eye", "prop-ecu", "pov",
  "drone-pull-away", "drone-orbit", "drone-glide", "drone-reveal",
  "ground-skim", "macro-prop-orbit", "projectile-track", "fly-in-arrive", "aerial-dive", "abyss-tilt-down", "object-dive",
]);

/** High-altitude aerial/drone cameras that populate surrounding terrain/community so wide frames never show empty ground. */
const AERIAL_INFRA_CAMERAS = new Set<Scene3dSpec["camera"]>([
  "fly-between",
  "drone-pull-away", "drone-orbit", "drone-glide", "drone-reveal",
  "birds-eye", "top-down", "fly-over", "fly-in-arrive", "aerial-dive",
  "high-angle", "spiral-crane", "crane-up", "crane-down",
]);

const ACTOR_AWARE_CAMERAS = new Set<Scene3dSpec["camera"]>([
  "follow-actor",
  "chase-actor",
  "over-the-shoulder",
  "side-track",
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
]);

function applyCameraPose(camera: THREE.Camera, pose: ReturnType<typeof camera3dPose>) {
  camera.position.set(...pose.pos);
  camera.up.set(...pose.up);
  camera.lookAt(...pose.lookAt);
  if (pose.roll !== 0) {
    camera.rotateZ(pose.roll);
  }
  if (camera instanceof THREE.PerspectiveCamera && camera.fov !== pose.fov) {
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
  }
}

const CameraRig: React.FC<{ pose: ReturnType<typeof camera3dPose> }> = ({ pose }) => {
  const { camera } = useThree();
  applyCameraPose(camera, pose);
  useEffect(() => {
    applyCameraPose(camera, pose);
  }, [
    camera,
    pose.pos[0], pose.pos[1], pose.pos[2],
    pose.lookAt[0], pose.lookAt[1], pose.lookAt[2],
    pose.fov, pose.roll, pose.up[1], pose.up[2],
  ]);
  return null;
};

export type Scene3DProps = {
  scene3d: Scene3dSpec;
  characters: CharacterSpec[];
  globalFrame: number;
  revealAt: number;
  durationFrames: number;
  /** The plan's frame size in px. */
  width: number;
  height: number;
  talking?: boolean;
  mouthShape?: string;
  staticMode?: boolean;
  /** Scene id; seeds the handheld drift so scenes don't share one wobble. */
  sceneId?: string;
  /** Scene frames where emphasised narration words start (subtle camera punch-in). */
  emphasisFrames?: number[];
  /** Camera-carried scene change: this scene's camera surges out of, or arrives into, the overlap window. */
  carry?: { role: "in" | "out"; progress: number };
  /** Camera style from the style bible (push speed, low camera, wider lens, emphasis lens punch). */
  cameraStyle?: {
    pushSpeedPctPerS: [number, number];
    eyeLevelHeight: number;
    fovWidenDeg: number;
    emphasisPunch: boolean;
    /** Never-still creep, % of camera distance per second. */
    minDriftPctPerS?: number;
  };
  /** Cinematic post FX from style_bible render_flags (depth of field, bloom); omitted = off. */
  postFx?: { depthOfField: boolean; dofStrength: number; bloom: boolean; bloomStrength: number; bloomThreshold?: number; practicalGlow?: number };
  /** Zoom-to-read document settings (style bible document_reveal + the caption band and top UI band). */
  docRevealStyle?: DocRevealConfig;
  /** How strongly loose clothes and long hair sway (style bible acting.cloth_sway). */
  clothSway?: number;
};

/** The scene with its dressing laid out physically and seated characters carried with moved furniture (layoutDressing). */
export function withResolvedDressing(scene3d: Scene3dSpec, characters: CharacterSpec[]): { scene3d: Scene3dSpec; characters: CharacterSpec[] } {
  if (!scene3d.dressing?.length) return { scene3d, characters };
  return layoutDressing(scene3d, characters, collectSceneObstacles({ ...scene3d, dressing: [] }, 0));
}

/** Unified Three.js renderer: stylized 3D environments, composable setPieces, GLB props, soft shadows, cinematic camera, and 2D articulated characters. */
export const Scene3D: React.FC<Scene3DProps> = ({
  scene3d: authoredScene3d, characters: authoredCharacters, globalFrame, revealAt, durationFrames, width, height, talking = false, mouthShape, staticMode = false, sceneId, emphasisFrames = [], cameraStyle, carry, postFx, docRevealStyle, clothSway = DEFAULT_STYLE_BIBLE.acting.cloth_sway,
}) => {
  // Physical set layout: furniture never interpenetrates (or sinks into set pieces/props), and what rests on it sits on top.
  const { scene3d, characters } = useMemo(() => withResolvedDressing(authoredScene3d, authoredCharacters), [authoredScene3d, authoredCharacters]);
  const rawFrame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sceneFrame = staticMode ? Math.max(revealAt + 20, 30) : rawFrame;
  // World clock: slows inside a slow-motion window; the camera keeps `sceneFrame` (real time).
  const worldFrame = staticMode ? sceneFrame : slowmoFrame(sceneFrame, durationFrames, scene3d.slowmo);
  const gFrame = staticMode ? 30 : globalFrame - (sceneFrame - worldFrame);
  const orientation = width > height ? "landscape" : "portrait";
  const scenePct = durationFrames <= 1 ? 0 : Math.min(1, sceneFrame / (durationFrames - 1));
  const grade = (scene3d.lightingTo ? blendLightMood(scene3d.lighting, scene3d.lightingTo, scenePct) : moodFor(scene3d.lighting)).grade;

  // The shot in effect: the opening camera, then each timed cut in scene3d.shots.
  const active: ActiveShot = staticMode
    ? { camera: "static", shot: scene3d.shot, followTarget: scene3d.followTarget, index: 0, startPct: 0, endPct: 1 }
    : activeShot(scene3d, scenePct);
  const sceneObstacles = collectSceneObstacles(scene3d, scenePct, DRESSING_FOOTPRINT, WALL_DRESSING);
  const actorStates = meetPartners(reactToPartners(resolveCharacterObstacles(
    characters.map(c => evaluateActor3d(c, worldFrame, durationFrames, fps)),
    sceneObstacles,
  ), characters));

  // Zoom-to-read document beat: timeline, holder, and the holder raising it (raise-unroll).
  const docSpec = staticMode ? undefined : scene3d.docReveal;
  const docCfg = docRevealStyle ?? DEFAULT_DOC_CFG;
  const docTl = docSpec ? docTimeline(docSpec, durationFrames, fps, docCfg) : undefined;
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
  const docHand = docHolderIdx >= 0
    ? holderHandPoint(actorStates[docHolderIdx]!, characters[docHolderIdx]!.y, actorStates[docHolderIdx]!.facing === "left" ? -1 : 1, docSpec?.style === "raise-unroll")
    : undefined;

  /** Camera pose for one shot at a scene frame; characters run on the scene clock, the move on the shot's. */
  const shotPose = (sh: ActiveShot, sf: number): { pose: Camera3dPose; target: CharacterSpec | undefined; subject: [number, number, number] | undefined; impactJolt: number } => {
    const startF = Math.round(sh.startPct * (durationFrames - 1));
    const endF = Math.round(sh.endPct * (durationFrames - 1));
    const states = sf === sceneFrame
      ? actorStates
      : meetPartners(reactToPartners(resolveCharacterObstacles(
          characters.map(c => evaluateActor3d(c, sf, durationFrames, fps)),
          collectSceneObstacles(scene3d, durationFrames <= 1 ? 0 : Math.min(1, sf / (durationFrames - 1)), DRESSING_FOOTPRINT, WALL_DRESSING),
        ), characters));
    let targetPos: [number, number, number] | undefined;
    let secondaryPos: [number, number, number] | undefined;
    let target: CharacterSpec | undefined;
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
          const st = states[characters.indexOf(target)]!;
          targetPos = [st.x, st.y, st.z];
          const oi = characters.findIndex(c => c !== target);
          if (oi >= 0) secondaryPos = [states[oi]!.x, states[oi]!.y, states[oi]!.z];
        }
      }
    }
    // prop-ecu frames a dressing item; macro-prop-orbit / ground-skim / projectile-track can frame a named setPiece.
    const focusItem = (sh.camera === "prop-ecu" || sh.camera === "object-dive") && sh.focusDressing !== undefined ? scene3d.dressing?.[sh.focusDressing] : undefined;
    const focus = (sh.camera === "macro-prop-orbit" || sh.camera === "ground-skim" || sh.camera === "projectile-track" || sh.camera === "aerial-dive" || sh.camera === "object-dive") && sh.focusSetPiece
      ? setPieceFocus(scene3d.setPieces, sh.focusSetPiece, sf / Math.max(1, fps))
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
    const isIndoor = encType === "room" || isVehicleInterior;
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
        : states;
    // A close-up frames the face, which sits at one end of a carried or lying body.
    const framePt = (st: (typeof states)[number]): [number, number, number] => {
      if (!closeShot) return [st.x, 0, st.z];
      const h = headPoint(characters[states.indexOf(st)]!, st);
      return [h[0], 0, h[2]];
    };
    const rawFit = framed.length ? frameSubjects(framed.map(framePt), width / height) : undefined;
    // Keep the camera physically inside cozy car/aircraft/cockpit cabins instead of pulling back wide.
    const fit = rawFit && isVehicleInterior
      ? { subject: rawFit.subject, minDistance: Math.min(rawFit.minDistance, effectiveShot === "ECU" ? 3.2 : 4.4) }
      : rawFit;
    // Compute automatic cinematic impact jolt from any active 3D explosion, lightning, shockwave, mushroom-cloud, or ground-cracks VFX.
    const impactJolt = !staticMode && scene3d.vfx?.length
      ? scene3d.vfx.reduce((maxJ, v) => {
          if (v.kind !== "explosion" && v.kind !== "lightning" && v.kind !== "shockwave" && v.kind !== "mushroom-cloud" && v.kind !== "ground-cracks") return maxJ;
          const vStart = Math.round((v.atPct ?? 0) * Math.max(1, durationFrames - 1));
          const dt = (sf - vStart) / Math.max(1, fps);
          if (dt < 0 || dt > 0.45) return maxJ;
          return Math.max(maxJ, Math.exp(-dt * 7.5) * Math.min(1, (v.scale ?? 1) * 0.85));
        }, 0)
      : 0;
    // A dive cut mid-scene takes off from where the previous shot's lens ended (one unbroken flight).
    const prevShot = sh.camera === "object-dive" && sh.index > 0 ? previousShot(scene3d, sh.index) : undefined;
    const diveFrom = prevShot && !staticMode ? shotPose(prevShot, Math.max(0, startF - 1)).pose : undefined;
    const pose = camera3dPose(sh.camera, Math.max(0, sf - startF), Math.max(2, endF - startF + 1), revealAt, {
      orientation,
      targetPos,
      secondaryPos,
      subject: fit?.subject,
      ...(fit ? { minDistance: fit.minDistance, headY: Math.max(...framed.map(st => headHeight(characters[states.indexOf(st)]!, st))) } : {}),
      ...(sceneId ? { seed: `${sceneId}#${sh.index}` } : {}),
      ...((scene3d.enclosure?.type === "room" || Boolean(scene3d.envPalette?.wallColor)) ? { backWallZ: -8.5 } : {}),
      shot: effectiveShot,
      handheld: staticMode ? 0 : scene3d.handheld,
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
      ...(focus ? { focusPoint: focus.point, focusSize: focus.size, focusRotY: focus.rotY } : {}),
      ...(diveFrom ? { diveFrom } : {}),
    });
    return { pose, target, subject: fit?.subject, impactJolt };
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
  const docReading = Boolean(docState?.active && docState.lift > 0.35 && docState.out < 0.6);
  const povHidden = active.camera === "pov" && !staticMode ? targetChar : undefined;
  const lieFlat = active.camera === "top-down" && !staticMode;

  const eraFilter =
    scene3d.era === "vintage"
      ? "sepia(0.18) contrast(0.96) saturate(0.86)"
      : scene3d.era === "ancient" || scene3d.era === "medieval" || scene3d.era === "renaissance" || scene3d.era === "early-modern"
        ? "sepia(0.12) contrast(1.02) saturate(0.92)"
        : undefined;

  const diveBlurPx = staticMode ? 0 : screenDiveBlurPx(active.camera, shotProgress, active.camera === "object-dive" ? objectDiveTiming(shotProgress).speed : 0);
  const stageFilter = [eraFilter, diveBlurPx > 0.15 ? `blur(${diveBlurPx.toFixed(2)}px)` : undefined].filter(Boolean).join(" ") || undefined;

  const hasAerialShot =
    AERIAL_INFRA_CAMERAS.has(scene3d.camera) ||
    (scene3d.shots ?? []).some(sh => AERIAL_INFRA_CAMERAS.has(sh.camera));
  const isShowcaseShot = Boolean(
    active.focusSetPiece !== undefined ||
    active.focusDressing !== undefined ||
    active.camera === "macro-prop-orbit" ||
    active.camera === "prop-ecu" ||
    active.camera === "object-dive" ||
    docReading,
  );
  const hiddenDressing = isShowcaseShot && scene3d.dressing?.length
    ? (() => {
        const midF = Math.round((shotStartF + shotEndF) / 2);
        const sightlines = [
          pose,
          shotPose(active, shotStartF).pose,
          shotPose(active, midF).pose,
          shotPose(active, shotEndF).pose,
        ];
        return hiddenShowcaseDressingIndices(scene3d.dressing, sightlines, active.focusDressing);
      })()
    : undefined;
  const clearances = computeNeighborClearance(actorStates, pose.pos, pose.lookAt);
  const socialContexts = staticMode ? [] : computeSocialContext(actorStates, fps);
  const emphasisPulse = staticMode ? 0 : emphasisPunch(sceneFrame, emphasisFrames);
  const listenerEmphasisPulse = staticMode ? 0 : emphasisPunch(Math.max(0, sceneFrame - 4), emphasisFrames);

  // Auto-snap tabletop props, setPieces, and dressing so nothing is ever submerged inside a Desk3D/tabletop
  const snappedProps = useMemo(() => {
    const rawProps = scene3d.props ?? [];
    const rawDressing = scene3d.dressing ?? [];
    if (rawProps.length === 0) return rawProps;
    return rawProps.map(p => {
      if (p.type === "desk") return p;
      const top = tabletopSurfaceAt(rawProps, rawDressing, p.x, p.z);
      const nextY = snapToTabletopY(p.y ?? 0, top);
      return nextY !== (p.y ?? 0) ? { ...p, y: nextY } : p;
    });
  }, [scene3d.props, scene3d.dressing]);

  const snappedSetPieces = useMemo(() => {
    const rawSets = scene3d.setPieces ?? [];
    const rawProps = scene3d.props ?? [];
    const rawDressing = scene3d.dressing ?? [];
    if (rawSets.length === 0) return rawSets;
    return rawSets.map(sp => {
      const top = tabletopSurfaceAt(rawProps, rawDressing, sp.pos[0], sp.pos[2]);
      const nextY = snapToTabletopY(sp.pos[1], top);
      return nextY !== sp.pos[1] ? { ...sp, pos: [sp.pos[0], nextY, sp.pos[2]] as [number, number, number] } : sp;
    });
  }, [scene3d.setPieces, scene3d.props, scene3d.dressing]);

  const snappedDressing = useMemo(() => {
    const rawDressing = scene3d.dressing ?? [];
    const rawProps = scene3d.props ?? [];
    if (rawDressing.length === 0) return rawDressing;
    return rawDressing.map(d => {
      if (WALL_DRESSING.has(d.kind) || d.kind === "desk" || d.kind === "counter" || d.kind === "nightstand") return d;
      const top = tabletopSurfaceAt(rawProps, rawDressing, d.pos[0], d.pos[2]);
      const nextY = snapToTabletopY(d.pos[1], top);
      return nextY !== d.pos[1] ? { ...d, pos: [d.pos[0], nextY, d.pos[2]] as [number, number, number] } : d;
    });
  }, [scene3d.dressing, scene3d.props]);

  return (
    <div style={{ position: "absolute", inset: 0, filter: stageFilter }}>
      <ThreeCanvas width={width} height={height} shadows="percentage" camera={{ position: pose.pos, fov: pose.fov }}>
        <CameraRig pose={pose} />
        {postFx && !staticMode && (postFx.depthOfField || postFx.bloom) && (
          <PostFx
            focusDistance={docReading ? (docSpec?.style === "quill-macro" ? 0.75 : READ_DISTANCE) : Math.hypot(pose.lookAt[0] - pose.pos[0], pose.lookAt[1] - pose.pos[1], pose.lookAt[2] - pose.pos[2])}
            dof={postFx.depthOfField ? dofParams(docReading ? "ECU" : active.shot, docReading ? "prop-ecu" : active.camera, postFx.dofStrength) : { enabled: false, aperture: 0, maxblur: 0 }}
            bloomStrength={postFx.bloom ? postFx.bloomStrength : 0}
            bloomThreshold={postFx.bloomThreshold ?? 0.97}
          />
        )}
        <Environment3D
          ground={scene3d.ground}
          water={scene3d.water}
          enclosure={scene3d.enclosure}
          backdrop={scene3d.backdrop}
          weather={scene3d.weather}
          lighting={scene3d.lighting}
          lightingTo={scene3d.lightingTo}
          lightingPct={scenePct}
          era={scene3d.era}
          accentColor={scene3d.accentColor}
          envPalette={scene3d.envPalette}
          aerialInfrastructure={hasAerialShot}
          frame={gFrame}
        />
        <Props3D props={snappedProps} frame={worldFrame} fps={fps} revealAt={revealAt} era={scene3d.era} />
        {snappedSetPieces.length > 0 && (
          <SetPieces setPieces={snappedSetPieces} frame={worldFrame} durationFrames={durationFrames} fps={fps} revealAt={revealAt} />
        )}
        {scene3d.animals && scene3d.animals.length > 0 && (
          <Animals3D
            animals={scene3d.animals}
            frame={worldFrame}
            durationFrames={durationFrames}
            fps={fps}
            characterFootprints={actorStates.map(st => [st.x, st.z] as const)}
            solidObstacles={extractSolidSetPieceBoxes(snappedSetPieces)}
          />
        )}
        {snappedDressing.length > 0 && <Dressing items={snappedDressing} hiddenIndices={hiddenDressing} frame={worldFrame} fps={fps} />}
        {scene3d.practicals && scene3d.practicals.length > 0 && <Practicals practicals={scene3d.practicals} glow={postFx?.practicalGlow ?? 1} />}
        {scene3d.crowd && scene3d.crowd.length > 0 && (
          <Crowd3D crowds={scene3d.crowd} frame={worldFrame} durationFrames={durationFrames} fps={fps} era={scene3d.era} />
        )}
        {scene3d.vfx && scene3d.vfx.length > 0 && (
          <Vfx3D vfx={scene3d.vfx} frame={worldFrame} durationFrames={durationFrames} />
        )}
        {docSpec && docTl && docState?.active && (
          <DocReveal3D
            spec={docSpec}
            timeline={docTl}
            state={docState}
            pose={pose}
            aspect={width / height}
            cfg={docCfg}
            {...(docHand ? { hand: docHand } : {})}
            look={docLook(docSpec, scene3d.era, docCfg)}
            tint={docTint(scene3d.lighting)}
            frame={sceneFrame}
            fps={fps}
          />
        )}
        {characters.map((c, i) => {
          if (c === povHidden) return null;
          const social = socialContexts[i];
          const baseGaze = gazeTarget(i, characters, actorStates.map(st => [st.x, st.z] as [number, number]), actorStates.map(st => st.lookAt));
          const gaze = !actorStates[i].lookAt && social?.reactiveGaze ? social.reactiveGaze : baseGaze;
          const hasExplicitSideFacing = actorStates[i].facing === "left" || actorStates[i].facing === "right";
          let reachDir: -1 | 1 = actorStates[i].facing === "left" ? -1 : 1;
          const partner = needsPartner(actorStates[i].action) ? nearestPartner(i, actorStates) : -1;
          if (actorStates[i].partnerDir) {
            reachDir = actorStates[i].partnerDir!;
          } else if (partner >= 0) {
            reachDir = actorStates[partner]!.x < actorStates[i].x ? -1 : 1;
          } else if (actorStates[i].action === "carry") {
            let nearestDx: number | undefined;
            for (let j = 0; j < actorStates.length; j++) {
              if (j === i || actorStates[j].action !== "carried") continue;
              const dx = actorStates[j].x - actorStates[i].x;
              if (nearestDx === undefined || Math.abs(dx) < Math.abs(nearestDx)) nearestDx = dx;
            }
            if (nearestDx !== undefined) {
              reachDir = nearestDx < 0 ? -1 : 1;
            } else if (!hasExplicitSideFacing && gaze !== "camera") {
              reachDir = gaze[0] < actorStates[i].x ? -1 : 1;
            }
          } else if (!hasExplicitSideFacing && gaze !== "camera" && Math.abs(gaze[0] - actorStates[i].x) > 0.15) {
            reachDir = gaze[0] < actorStates[i].x ? -1 : 1;
          }
          const isSpeaker = shouldCharacterLipSync(c);
          const isFloatingWorld =
            scene3d.enclosure?.type === "fluid" ||
            scene3d.enclosure?.type === "vessel" ||
            scene3d.enclosure?.type === "space" ||
            scene3d.enclosure?.type === "underwater" ||
            scene3d.ground?.kind === "none";
          const floatY = isFloatingWorld ? Math.sin(worldFrame * 0.055 + i * 1.7) * 0.14 : 0;
          const charNode = (
            <Character2D3D
              actorId={actorKey(c, i)}
              gaze={gaze}
              reachDir={reachDir}
              clearance={clearances[i]}
              emphasisPulse={emphasisPulse}
              listenerEmphasisPulse={listenerEmphasisPulse}
              social={social}
              resolvedState={actorStates[i]}
              cloth={{ strength: clothSway, indoors: Boolean(scene3d.enclosure && scene3d.enclosure.type !== "open") }}
              key={`${c.id ?? c.role}-${c.position}-${i}`}
              spec={c}
              lighting={scene3d.lighting}
              lieFlat={lieFlat}
              lieHeight={lieFlat ? surfaceHeightAt(scene3d.dressing ?? [], actorStates[i].x, actorStates[i].z) : 0}
              frame={gFrame}
              sceneFrame={worldFrame}
              durationFrames={durationFrames}
              fps={fps}
              revealAt={revealAt}
              talking={isSpeaker ? talking : false}
              mouthShape={isSpeaker ? mouthShape : undefined}
              {...(i === docHolderIdx && docSpec ? {
                heldDoc: { spec: docSpec, look: docLook(docSpec, scene3d.era, docCfg), tint: docTint(scene3d.lighting) },
                hideHeldProp: Boolean(docState?.active && (docSpec.style !== "push-read" || docState.lift > 0)),
              } : {})}
            />
          );
          return isFloatingWorld ? (
            <group key={`float-${c.id ?? c.role}-${c.position}-${i}`} position={[0, floatY, 0]}>
              {charNode}
            </group>
          ) : (
            charNode
          );
        })}
      </ThreeCanvas>
      {/* Per-mood colour grade (multiply at night, soft-light by day) */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          backgroundColor: grade.color,
          opacity: grade.opacity,
          mixBlendMode: grade.blend,
        }}
      />
      {scene3d.callouts && scene3d.callouts.length > 0 && (
        <CalloutOverlay3D
          callouts={scene3d.callouts}
          pose={pose}
          width={width}
          height={height}
          scenePct={scenePct}
          frame={sceneFrame}
        />
      )}
      {/* Screen-space kinetic speed lines & crisp 2-frame impact flash */}
      <ScreenMotionFx
        width={width}
        height={height}
        frame={sceneFrame}
        camera={active.camera}
        shotProgress={shotProgress}
        impactJolt={current.impactJolt}
        staticMode={staticMode}
      />
      {/* Soft cinematic radial vignette */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background:
            "radial-gradient(ellipse at 50% 48%, rgba(12,15,24,0) 56%, rgba(12,15,24,0.34) 100%)",
        }}
      />
      {/* Optional subtle 2.39:1 cinematic letterbox bars */}
      {scene3d.letterbox && (
        <>
          <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: "7.5%", backgroundColor: "#05070C", pointerEvents: "none" }} />
          <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "7.5%", backgroundColor: "#05070C", pointerEvents: "none" }} />
        </>
      )}
    </div>
  );
};
