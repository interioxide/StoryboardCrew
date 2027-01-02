import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import type { CharacterSpec, Scene3dSpec } from "../../src/script/scriptJson.js";
import { actorKey, computeNeighborClearance, computeSocialContext, bodyProportions, bodyHeightScale, facingHorizontalDir, gazeTarget, isLyingAction, shouldCharacterLipSync, emergedAt, vanishScale } from "../lib/actor3d";
import { nearestPartner, needsPartner } from "../lib/storyActions";
import { type Camera3dPose, emphasisPunch, objectDiveTiming } from "../lib/camera3d";
import { stagedScene } from "../lib/stagedScene";
import { arriving, leaving, type Passage } from "../lib/passage";
import { joinedPose, joinProgress, sceneCamera, type CameraStyle, type SceneCameraInput } from "../lib/sceneCamera";
import { sceneGround } from "../lib/sceneGround";
import { withResolvedDressing } from "../lib/stageCast";
import type { CatalogEntryInfo } from "../lib/modelMatch";
import { ScreenMotionFx } from "../fx/ScreenMotionFx";
import { screenDiveBlurPx } from "../lib/screenMotion";
import { Environment3D } from "./Environments";
import { Props3D } from "./Props3D";
import { SetPieces } from "./SetPieces";
import { ANIMAL_PRESETS, equineGaitKinematics, extractSolidSetPieceBoxes, mountRiderTransform } from "../lib/animal3d";
import { getVehicleScale } from "../lib/vehicleScale";
import { Animals3D, EquineRig } from "./Animals3D";
import { AnimatedGlbHorse } from "./AnimatedGlbHorse";
import { Projectiles3D } from "./Projectiles3D";
import { Vfx3D } from "./Vfx3D";
import { resolveVehicleOverlaps } from "../lib/obstacles3d";
import { collectJumpDustVfx } from "../lib/jumpDust";
import { Practicals } from "./Practicals";
import { PostFx } from "./PostFx";
import { FinishFx } from "./finish/FinishFx";
import { sceneGrade } from "../lib/finish";
import type { StyleBible } from "../../src/config/styleBibleTypes";
import { EngineScene } from "./engineering/EngineScene";
import { RealisticEverything } from "./realistic/RealisticEverything";
import { ModelScene } from "./engineering/ModelScene";
import { ToiletView } from "./toilet/ToiletView";
import { blendDof, dofParams, type DofParams } from "../lib/postfx";
import { slowmoFrame } from "../lib/slowmo";
import { waterLevel, worldZonesFor } from "../lib/worldPlacement";
import { Crowd3D } from "./Crowd3D";
import { Dressing } from "./dressing";
import { blendLightMood, lightingWaveProgress, moodFor } from "../lib/lighting";
import { isNightLighting } from "../lib/objects/drawing";
import { applyRest, gravityScene, restSetPieces } from "../lib/gravity3d";
import { battlefieldExtent } from "../lib/battlefield";
import { hiddenShowcaseDressingIndices, snapToTabletopY, surfaceHeightAt, tabletopSurfaceAt, WALL_DRESSING, hungOnBackWall } from "../lib/dressing";
import { roomHeight } from "../lib/realisticRoom";
import { hiddenOccludingDressingIndices, hiddenOccludingPropIndices } from "../lib/sightline";

import { Character2D3D } from "./Character2D3D";
import type { PlannedCharacter } from "../../src/script/carryOver.js";
import type { Actor3dState } from "../lib/actor3d";
import { Person3D } from "./people/Person3D";
import { PeopleCrowd } from "./people/Crowd";
import { placesWorn } from "../lib/people/wardrobe/missing";
import type { Region } from "../lib/people/wardrobe/items";
import { placePeople, saddleTop, tracksOf } from "../lib/people/stage";
import { archerVolleys } from "../lib/archery";
import { CalloutOverlay3D } from "./CalloutOverlay3D";
import { DocReveal3D, docLook, docTint } from "./Document3D";
import { ContactShadow } from "./ContactShadow";
import { VEHICLE_SCALE_TABLE } from "../lib/vehicleScale";
import { DEFAULT_RENDER_STYLE, RenderStyleProvider, type RenderStyleConfig } from "./RenderStyleContext";
import { rideFitFor } from "../lib/rideFit";
import { READ_DISTANCE, sheetHold, type DocRevealConfig } from "../lib/docReveal";
import { DEFAULT_STYLE_BIBLE } from "../lib/styleBible";
import { LAYOUT } from "../theme";
import type { PhotoHeadMeta } from "../../src/render/types.js";

/** Applies a target opacity to every mesh in a subtree, restoring original flags once solid. */
const OpacityLayer: React.FC<{ opacity: number; offset?: [number, number, number]; children: React.ReactNode }> = ({ opacity, offset = [0, 0, 0], children }) => {
  const ref = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    const g = ref.current;
    if (!g) return;
    const isFading = opacity < 0.999;
    g.traverse((obj: THREE.Object3D) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh || !m.material) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of mats) {
        if (mat.userData.__emergeOrigOpacity === undefined) {
          mat.userData.__emergeOrigOpacity = mat.opacity;
          mat.userData.__emergeOrigTransparent = mat.transparent;
        }
        const origOpacity = mat.userData.__emergeOrigOpacity as number;
        const origTransparent = mat.userData.__emergeOrigTransparent as boolean;
        if (isFading) {
          mat.transparent = true;
          mat.opacity = origOpacity * opacity;
        } else {
          mat.transparent = origTransparent;
          mat.opacity = origOpacity;
        }
        mat.needsUpdate = true;
      }
    });
  });
  return <group ref={ref} position={offset}>{children}</group>;
};

/** How the horse under a rider moves. */
function mountGait(c: PlannedCharacter, i: number, st: Actor3dState, sec: number) {
  const horseScale = (c.mount?.scale ?? 1) * ANIMAL_PRESETS.horse.defaultScale;
  const phaseOffset = (i + 1) * 1.37 + (c.id ? c.id.charCodeAt(0) * 0.13 : 0);
  const isGalloping = st.moveMode === "sprint" || st.action === "cavalry_charge" || st.action === "charge";
  const gaitBehavior = isGalloping ? "gallop" : st.moveMode === "walk" ? "trot" : "stand";
  return { horseScale, phaseOffset, isGalloping, gaitBehavior, gait: equineGaitKinematics(gaitBehavior, sec, phaseOffset) } as const;
}

/** Gradually fades & motion-blurs a character while emerging (multi-tap soft-focus ghost blur while transparent, razor-sharp solid once opacity === 1). */
const EmergeGroup: React.FC<{ opacity: number; children: React.ReactNode }> = ({ opacity, children }) => {
  if (opacity >= 0.999) {
    return <OpacityLayer opacity={1}>{children}</OpacityLayer>;
  }
  // Blur radius peaks right as the clone rips out of the body and tightens to 0 as it solidifies
  const blurSpread = (1 - opacity) * 0.16;
  const tapOpacity = Math.max(0.08, opacity * 0.24);
  const coreOpacity = Math.max(0.16, opacity * 0.45);
  return (
    <group>
      <OpacityLayer opacity={tapOpacity} offset={[-blurSpread, 0.015 * (1 - opacity), -0.025]}>{children}</OpacityLayer>
      <OpacityLayer opacity={tapOpacity} offset={[-blurSpread * 0.5, -0.015 * (1 - opacity), -0.015]}>{children}</OpacityLayer>
      <OpacityLayer opacity={coreOpacity} offset={[0, 0, 0]}>{children}</OpacityLayer>
      <OpacityLayer opacity={tapOpacity} offset={[blurSpread * 0.5, 0.015 * (1 - opacity), -0.015]}>{children}</OpacityLayer>
      <OpacityLayer opacity={tapOpacity} offset={[blurSpread, -0.015 * (1 - opacity), -0.025]}>{children}</OpacityLayer>
    </group>
  );
};

/** Document-reveal settings when the caller passes none (9:16 caption band). */
const DEFAULT_DOC_CFG: DocRevealConfig = {
  ...DEFAULT_STYLE_BIBLE.document_reveal,
  captionTopPct: LAYOUT.captions.top / DEFAULT_STYLE_BIBLE.canvas.height,
  safeTopPct: DEFAULT_STYLE_BIBLE.safe_zones.top,
};


/** High-altitude aerial/drone cameras that populate surrounding terrain/community so wide frames never show empty ground. */
const AERIAL_INFRA_CAMERAS = new Set<Scene3dSpec["camera"]>([
  "fly-between",
  "drone-pull-away", "drone-orbit", "drone-glide", "drone-reveal",
  "birds-eye", "top-down", "top-down-plunge", "fly-over", "fly-in-arrive", "aerial-dive",
  "high-angle", "spiral-crane", "crane-up", "crane-down", "orbit-reveal", "pull-back-reveal", "sky-climb-follow",
]);


function applyCameraPose(camera: THREE.Camera, pose: Camera3dPose) {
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

const CameraRig: React.FC<{ pose: Camera3dPose }> = ({ pose }) => {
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
  /** Where machine labels may go, in px: inside the safe zones and above the captions. */
  zones?: { top: number; bottom: number; left: number; right: number };
  /** Style bible `engineering` settings, for machine scenes. */
  engineering?: StyleBible["engineering"];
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
  /** The scene this one plays on from as one unbroken shot (script `continuesShot`). */
  joinFrom?: Omit<SceneCameraInput, "fps" | "width" | "height" | "cameraStyle" | "docCfg">;
  /** A one-take's way into this scene: `last` is where the camera of the scene before would be, `t` the frames since the change. */
  passageIn?: { passage: Passage; last: Camera3dPose; t: number } | undefined;
  /** And its way out, into the next scene; `t` is below 0 until the place changes. */
  passageOut?: { passage: Passage; t: number } | undefined;
  /** Camera style from the style bible (push speed, low camera, wider lens, emphasis lens punch). */
  cameraStyle?: CameraStyle;
  /** Cinematic post FX from style_bible render_flags (depth of field, bloom, optional GTAO); omitted = off. */
  postFx?: {
    depthOfField: boolean;
    dofStrength: number;
    bloom: boolean;
    bloomStrength: number;
    bloomThreshold?: number;
    practicalGlow?: number;
    ambientOcclusion?: boolean;
    aoIntensity?: number;
  };
  /** 3D surface shading, outline, and contact-shadow flags from style_bible render_flags. */
  renderStyle?: RenderStyleConfig;
  /** Parts of the world that the story names, for the clothes of 3D crowds. */
  places?: readonly Region[] | undefined;
  /** Optional catalog sizing metadata (`id -> { targetHeightM, footprint }`) for GLB props. */
  modelCatalog?: Record<string, CatalogEntryInfo>;
  /** Zoom-to-read document settings (style bible document_reveal + the caption band and top UI band). */
  docRevealStyle?: DocRevealConfig;
  /** How strongly loose clothes and long hair sway (style bible acting.cloth_sway). */
  clothSway?: number;
  /** Natural dimensions and chin/neck anchor ratio for characters with `appearance.photoHead`, keyed by character id. */
  photoHeadMeta?: Record<string, PhotoHeadMeta>;
};

/** A scene with a machine or a model is drawn on the engineering stage; every other scene is a world scene. */
export const Scene3D: React.FC<Scene3DProps> = props => {
  if (props.scene3d.machine?.data) return <EngineScene {...props} />;
  if (props.scene3d.model && "data" in props.scene3d.model) return <ModelScene {...props} />;
  if (props.scene3d.toilet) return <ToiletView {...props} />;
  return <Scene3DWorld {...props} />;
};

/** Unified Three.js renderer: stylized 3D environments, composable setPieces, GLB props, soft shadows, cinematic camera, and 2D articulated characters. */
const Scene3DWorld: React.FC<Scene3DProps> = ({
  scene3d: authoredScene3d, characters: authoredCharacters, places, globalFrame, revealAt, durationFrames, width, height, talking = false, mouthShape, staticMode = false, sceneId, emphasisFrames = [], cameraStyle, carry, passageIn, passageOut, joinFrom, postFx, renderStyle = DEFAULT_RENDER_STYLE, modelCatalog, docRevealStyle, clothSway = DEFAULT_STYLE_BIBLE.acting.cloth_sway, photoHeadMeta,
}) => {
  const { fps } = useVideoConfig();
  // Physical set layout: apply optional battlefield standoff spacing, then resolve furniture & tabletops.
  const { scene3d, characters } = useMemo(() => stagedScene(authoredScene3d, authoredCharacters, { modelCatalog, people: Boolean(renderStyle.people), durationFrames, fps }),
    [authoredScene3d, authoredCharacters, modelCatalog, renderStyle.people, durationFrames, fps]);
  const rawFrame = useCurrentFrame();
  const sceneFrame = staticMode ? Math.max(revealAt + 20, 30) : rawFrame;
  // World clock: slows inside a slow-motion window; the camera keeps `sceneFrame` (real time).
  const worldFrame = staticMode ? sceneFrame : slowmoFrame(sceneFrame, durationFrames, scene3d.slowmo);
  const gFrame = staticMode ? 30 : globalFrame - (sceneFrame - worldFrame);
  const orientation = width > height ? "landscape" : "portrait";
  const scenePct = durationFrames <= 1 ? 0 : Math.min(1, sceneFrame / (durationFrames - 1));
  const lightWave = lightingWaveProgress(scene3d.lightingWave, worldFrame, durationFrames, fps);
  const activeLightingTo = scene3d.lightingWave?.toMood ?? scene3d.lightingTo;
  const activeLightingPct = scene3d.lightingWave ? lightWave.progress : scenePct;
  const grade = (
    activeLightingTo
      ? blendLightMood(scene3d.lighting, activeLightingTo, activeLightingPct, renderStyle.shadingMode)
      : moodFor(scene3d.lighting, renderStyle.shadingMode)
  ).grade;

  const docCfg = docRevealStyle ?? DEFAULT_DOC_CFG;
  // The camera, the cast as drawn, and any document close-up.
  const { active, actorStates, pose: ownPose, target: targetChar, impactJolt, shotPose, shotStartF, shotEndF, shotProgress, doc } = sceneCamera({
    scene3d, characters, durationFrames, fps, width, height, revealAt, sceneId, emphasisFrames, cameraStyle, staticMode, docCfg, carry, modelCatalog, people3d: Boolean(renderStyle.people),
  }, sceneFrame);
  const { spec: docSpec, timeline: docTl, state: docState, holderIdx: docHolderIdx, hand: docHand, bothHands: docBothHands } = doc;
  const previous: SceneCameraInput | undefined = joinFrom && {
    ...joinFrom, ...withResolvedDressing(joinFrom.scene3d, joinFrom.characters, modelCatalog), fps, width, height, cameraStyle, docCfg, modelCatalog, people3d: Boolean(renderStyle.people),
  };
  const joinT = previous && !staticMode ? joinProgress(sceneFrame, durationFrames, fps) : 1;
  const joined = previous && joinT < 1 ? joinedPose(previous, ownPose, sceneFrame, durationFrames, fps) : ownPose;
  const arrived = passageIn ? arriving(passageIn.passage, joined, passageIn.last, passageIn.t) : joined;
  const pose = passageOut ? leaving(passageOut.passage, arrived, passageOut.t) : arrived;
  const docReading = Boolean(docState?.active && docState.lift > 0.35 && docState.out < 0.6);
  const povHidden = active.camera === "pov" && !staticMode ? targetChar : undefined;
  const lieFlat = active.camera === "top-down" && !staticMode;

  const eraFilter =
    scene3d.era === "vintage"
      ? "sepia(0.18) contrast(0.96) saturate(0.86)"
      : scene3d.era === "ancient" || scene3d.era === "medieval" || scene3d.era === "renaissance" || scene3d.era === "early-modern"
        ? "sepia(0.12) contrast(1.02) saturate(0.92)"
        : undefined;

  const blurOf = (camera: Scene3dSpec["camera"], progress: number) => screenDiveBlurPx(camera, progress, camera === "object-dive" ? objectDiveTiming(progress).speed : 0);
  const fromShot = previous && joinT < 1 ? sceneCamera(previous, previous.durationFrames - 1) : undefined;
  const ownBlurPx = staticMode ? 0 : blurOf(active.camera, shotProgress);
  const diveBlurPx = fromShot ? blurOf(fromShot.active.camera, fromShot.shotProgress) * (1 - joinT) + ownBlurPx * joinT : ownBlurPx;
  const stageFilter = [eraFilter, diveBlurPx > 0.15 ? `blur(${diveBlurPx.toFixed(2)}px)` : undefined].filter(Boolean).join(" ") || undefined;

  let dof: DofParams = { enabled: false, aperture: 0, maxblur: 0 };
  if (postFx?.depthOfField) {
    dof = dofParams(docReading ? "ECU" : active.shot, docReading ? "prop-ecu" : active.camera, postFx.dofStrength);
    if (fromShot) dof = blendDof(dofParams(fromShot.active.shot, fromShot.active.camera, postFx.dofStrength), dof, joinT);
  }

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
  // Auto-snap tabletop props, separate overlapping land vehicles, and keep items grounded
  const snappedProps = useMemo(() => {
    const rawProps = scene3d.props ?? [];
    const rawDressing = scene3d.dressing ?? [];
    if (rawProps.length === 0) return rawProps;
    const grounded = rawProps.map(p => {
      if (p.type === "desk") return p;
      const top = tabletopSurfaceAt(rawProps, rawDressing, p.x, p.z);
      const nextY = snapToTabletopY(p.y ?? 0, top);
      return nextY !== (p.y ?? 0) ? { ...p, y: nextY } : p;
    });
    return resolveVehicleOverlaps(grounded, modelCatalog);
  }, [scene3d.props, scene3d.dressing, modelCatalog]);

  const { pieces: snappedSetPieces, supports: setPieceSupports } = useMemo(() => {
    const rawSets = scene3d.setPieces ?? [];
    const rawProps = scene3d.props ?? [];
    const rawDressing = scene3d.dressing ?? [];
    const snapped = rawSets.map(sp => {
      const top = tabletopSurfaceAt(rawProps, rawDressing, sp.pos[0], sp.pos[2]);
      const nextY = snapToTabletopY(sp.pos[1], top);
      return nextY !== sp.pos[1] ? { ...sp, pos: [sp.pos[0], nextY, sp.pos[2]] as [number, number, number] } : sp;
    });
    const rests = restSetPieces(snapped, gravityScene(scene3d, characters));
    return { pieces: applyRest(snapped, rests), supports: rests.map(r => r.supportY) };
  }, [scene3d, characters]);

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

  // 3D people: the whole way of each through the scene, so that steps can be laid out, and where they are now.
  const people = Boolean(renderStyle.people), ways = useMemo(() => (people ? tracksOf(scene3d, characters, durationFrames, fps, modelCatalog) : undefined), [people, scene3d, characters, durationFrames, fps, modelCatalog]);
  const placed = ways && placePeople(scene3d, characters, actorStates, worldFrame / Math.max(1, durationFrames));

  const charSightlines = actorStates.flatMap((st, i) => {
    const ch = characters[i];
    const charId = ch?.id ?? ch?.role ?? String(i);
    if (ch && ch === povHidden) return [];
    return [{
      charId,
      camPos: pose.pos,
      target: [st.x, 1.25, st.z] as const,
    }];
  });

  const hungOnWall = useMemo(() => hungOnBackWall(snappedDressing), [snappedDressing]);
  const showcaseHiddenDressing = isShowcaseShot && snappedDressing.length
    ? (() => {
        const midF = Math.round((shotStartF + shotEndF) / 2);
        const sightlines = [
          pose,
          shotPose(active, shotStartF).pose,
          shotPose(active, midF).pose,
          shotPose(active, shotEndF).pose,
        ];
        return hiddenShowcaseDressingIndices(snappedDressing, sightlines, active.focusDressing);
      })()
    : undefined;
  const charHiddenDressing = snappedDressing.length && charSightlines.length
    ? hiddenOccludingDressingIndices(snappedDressing, charSightlines, active.focusDressing)
    : undefined;
  const hiddenDressing = showcaseHiddenDressing || charHiddenDressing
    ? new Set<number>([...(showcaseHiddenDressing ?? []), ...(charHiddenDressing ?? [])])
    : undefined;
  const hiddenProps = snappedProps.length && charSightlines.length
    ? hiddenOccludingPropIndices(snappedProps, charSightlines)
    : undefined;
  const clearances = computeNeighborClearance(actorStates, pose.pos, pose.lookAt);
  const socialContexts = staticMode ? [] : computeSocialContext(actorStates, fps);
  const emphasisPulse = staticMode ? 0 : emphasisPunch(sceneFrame, emphasisFrames);
  const listenerEmphasisPulse = staticMode ? 0 : emphasisPunch(Math.max(0, sceneFrame - 4), emphasisFrames);

  const monumentalRadius = useMemo(
    () =>
      (scene3d.props ?? []).reduce((maxR, p) => {
        const spec = getVehicleScale(p.type, scene3d.era);
        if (!spec) return maxR;
        return Math.max(maxR, spec.boundingRadius * (p.scale ?? 1));
      }, 0),
    [scene3d.props, scene3d.era],
  );
  const outdoors = scene3d.enclosure ? scene3d.enclosure.type === "open" : !scene3d.envPalette?.wallColor;
  const tracks = useMemo(
    () => (renderStyle.look !== "realistic" || !outdoors ? [] : snappedProps.filter(p => p.type === "train" && Math.abs(p.y ?? 0) < 0.05))
      .map(p => ({ x: p.x, z: p.z, turn: p.rotY ?? 0, scale: p.scale * VEHICLE_SCALE_TABLE.train.renderScale })),
    [renderStyle.look, outdoors, snappedProps],
  );
  const detailed = Boolean(renderStyle.finish) && renderStyle.look === "realistic" && outdoors;
  const floor = useMemo(
    () => (detailed ? sceneGround({ scene3d, characters, durationFrames, fps, width, height, revealAt, sceneId, cameraStyle, staticMode, docCfg, carry, modelCatalog }) : undefined),
    [detailed, scene3d, characters, durationFrames, fps, width, height, staticMode], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const focusDistance = docReading
    ? (docSpec?.style === "quill-macro" ? 0.75 : READ_DISTANCE)
    : (pose.focusDistance ?? Math.hypot(pose.lookAt[0] - pose.pos[0], pose.lookAt[1] - pose.pos[1], pose.lookAt[2] - pose.pos[2]));
  const cameraFar = Math.max(260, monumentalRadius >= 5 ? monumentalRadius * 14 : 260);

  return (
    <div style={{ position: "absolute", inset: 0, filter: stageFilter }}>
      <ThreeCanvas width={width} height={height} shadows="percentage" camera={{ position: pose.pos, fov: pose.fov, far: cameraFar }}>
        <RenderStyleProvider
          value={{
            ...renderStyle,
            sceneEra: scene3d.era,
            weatherKind: scene3d.weather,
            enclosureType: scene3d.enclosure?.type,
            outdoors,
            ...(waterLevel(scene3d) === undefined ? {} : { waterY: waterLevel(scene3d)! }),
            dark: ["night", "noir", "storm"].includes(scene3d.lighting ?? "day"),
          }}
        >
        <CameraRig pose={pose} />
        {renderStyle.finish && (
          <FinishFx
            finish={renderStyle.finish}
            grade={sceneGrade(renderStyle.finish.grades, scene3d.lighting, activeLightingTo, activeLightingPct)}
            ao={postFx?.ambientOcclusion ? postFx.aoIntensity ?? 0.45 : 0}
            {...(postFx?.depthOfField ? { lens: { dof, focus: focusDistance } } : {})}
          />
        )}
        {!renderStyle.finish && postFx && !staticMode && (postFx.depthOfField || postFx.bloom || (postFx.ambientOcclusion && renderStyle.shadingMode === "pbr")) && (
          <PostFx
            focusDistance={focusDistance}
            dof={dof}
            bloomStrength={postFx.bloom ? postFx.bloomStrength : 0}
            bloomThreshold={postFx.bloomThreshold ?? 0.97}
            ambientOcclusion={Boolean(postFx.ambientOcclusion && renderStyle.shadingMode === "pbr")}
            aoIntensity={postFx.aoIntensity ?? 0.45}
          />
        )}
        <Environment3D
          ground={scene3d.ground}
          water={scene3d.water}
          enclosure={scene3d.enclosure}
          hungOnWall={hungOnWall}
          backdrop={scene3d.backdrop}
          weather={scene3d.weather}
          lighting={scene3d.lighting}
          lightingTo={activeLightingTo}
          lightingPct={activeLightingPct}
          keyAzimuth={scene3d.keyAzimuth}
          keyElevation={scene3d.keyElevation}
          cameraPos={pose.pos}
          practicalGlow={postFx?.practicalGlow}
          era={scene3d.era}
          accentColor={scene3d.accentColor}
          envPalette={scene3d.envPalette}
          aerialInfrastructure={hasAerialShot}
          isShowcaseShot={isShowcaseShot}
          monumentalRadius={Math.max(monumentalRadius, battlefieldExtent(scene3d, characters) > 16 ? battlefieldExtent(scene3d, characters) * 0.55 : 0)}
          focusPoint={pose.lookAt}
          tracks={tracks}
          floor={floor}
          frame={gFrame}
        />
        <Props3D props={snappedProps} hiddenIndices={hiddenProps} frame={worldFrame} fps={fps} revealAt={revealAt} scenePct={worldFrame / Math.max(1, durationFrames)} era={scene3d.era} modelCatalog={modelCatalog} />
        {snappedSetPieces.length > 0 && (() => {
          const actorPositions = new Map<string, { x: number; y: number; z: number; jumpCrouch?: number; jumpPhase?: number; dir?: number }>();
          characters.forEach((c, ci) => {
            const st = actorStates[ci];
            if (!st) return;
            const tr = { x: st.x, y: st.y, z: st.z, jumpCrouch: st.jumpCrouch, jumpPhase: st.jumpPhase, dir: facingHorizontalDir(st.facing) };
            if (c.id) actorPositions.set(c.id, tr);
            if (!actorPositions.has(c.role)) actorPositions.set(c.role, tr);
          });
          return <SetPieces setPieces={snappedSetPieces} supports={setPieceSupports} frame={worldFrame} durationFrames={durationFrames} fps={fps} revealAt={revealAt} actorPositions={actorPositions} night={isNightLighting(activeLightingPct > 0.5 && activeLightingTo ? activeLightingTo : scene3d.lighting)} />;
        })()}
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
        {snappedDressing.length > 0 && <Dressing items={snappedDressing} hiddenIndices={hiddenDressing} frame={worldFrame} fps={fps} modelCatalog={modelCatalog} lighting={activeLightingTo && activeLightingPct >= 0.5 ? activeLightingTo : scene3d.lighting} ceiling={scene3d.enclosure?.type === "room" || scene3d.enclosure?.type === "prison" ? roomHeight(scene3d.enclosure) : undefined} />}
        {scene3d.practicals && scene3d.practicals.length > 0 && <Practicals practicals={scene3d.practicals} glow={postFx?.practicalGlow ?? 1} />}
        {scene3d.crowd && scene3d.crowd.length > 0 && (() => {
          const castSkinTones = Array.from(new Set(
            characters
              .map(c => c.appearance?.facialFeatures?.skinTone ?? c.palette?.skin)
              .filter((v): v is string => typeof v === "string" && v.length > 0),
          ));
          const castHairColors = Array.from(new Set(
            characters
              .map(c => c.appearance?.hairStyle?.color ?? c.palette?.hair)
              .filter((v): v is string => typeof v === "string" && v.length > 0),
          ));
          if (renderStyle.people) return <PeopleCrowd crowds={scene3d.crowd} frame={worldFrame} durationFrames={durationFrames} fps={fps} settings={renderStyle.people} era={scene3d.era} places={places ?? placesWorn(characters)} decks={worldZonesFor(scene3d).decks} dressing={snappedDressing} skins={castSkinTones} hairs={castHairColors} />;
          return (
            <Crowd3D
              crowds={scene3d.crowd}
              frame={worldFrame}
              durationFrames={durationFrames}
              fps={fps}
              era={scene3d.era}
              lighting={scene3d.lighting}
              decks={worldZonesFor(scene3d).decks}
              castSkinTones={castSkinTones}
              castHairColors={castHairColors}
            />
          );
        })()}
        {(() => {
          const autoJumpDust = collectJumpDustVfx(characters, scene3d.ground?.color);
          const allVfx = autoJumpDust.length > 0 ? [...(scene3d.vfx ?? []), ...autoJumpDust] : (scene3d.vfx ?? []);
          return allVfx.length > 0 ? <Vfx3D vfx={allVfx} frame={worldFrame} durationFrames={durationFrames} /> : null;
        })()}
        {scene3d.lightingWave && lightWave.ringOpacity > 0.01 && (
          <mesh
            position={scene3d.lightingWave.origin ?? [0, 1.2, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <ringGeometry args={[Math.max(0.2, lightWave.ringRadius - 0.85), lightWave.ringRadius, 48]} />
            <meshBasicMaterial
              color={moodFor(scene3d.lightingWave.toMood, renderStyle.shadingMode).key}
              transparent
              opacity={lightWave.ringOpacity}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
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
            bothHands={docBothHands}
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
          const actorHDir = facingHorizontalDir(actorStates[i].facing);
          const hasExplicitSideFacing = actorHDir !== 0;
          let reachDir: -1 | 1 = actorHDir === -1 ? -1 : 1;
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
            (scene3d.ground?.kind === "none" && scene3d.water?.layout !== "full");
          const floatY = isFloatingWorld ? Math.sin(worldFrame * 0.055 + i * 1.7) * 0.14 : 0;
          // Optional gradual emergence (hidden before startPct, translucent until endPct, solid opaque after)
          const scenePct = worldFrame / Math.max(1, durationFrames);
          const emergeOpacity = emergedAt(c.emerge, scenePct);
          if (emergeOpacity <= 0) return null;
          const vanish = vanishScale(c.hideAtPct, worldFrame, durationFrames, fps);
          if (vanish <= 0) return null;
          // A gift being passed: the giver names the receiver, and both work from the same path.
          const giverIdx = c.holding?.passTo ? i : characters.findIndex(o => c.id !== undefined && o.holding?.passTo === c.id);
          const giverSpec = characters[giverIdx];
          const receiverIdx = giverSpec ? characters.findIndex(o => o.id === giverSpec.holding?.passTo) : -1;
          let handover: React.ComponentProps<typeof Character2D3D>["handover"];
          if (giverSpec?.holding && receiverIdx >= 0 && receiverIdx !== giverIdx) {
            const person = (k: number) => {
              const b = bodyProportions(characters[k]!.build, actorKey(characters[k]!, k));
              return { x: actorStates[k]!.x, size: b.size, height: bodyHeightScale(b) };
            };
            const role = i === giverIdx ? "giver" : "receiver";
            const progress = (worldFrame / Math.max(1, durationFrames) - giverSpec.holding.passAtPct) / giverSpec.holding.passDurationPct;
            handover = { gift: giverSpec.holding, pass: { role, progress: Math.max(0, Math.min(1, progress)), self: person(i), other: person(role === "giver" ? receiverIdx : giverIdx) } };
          }
          const riderGait = c.mount && mountGait(c, i, actorStates[i]!, worldFrame / fps);
          const rawCharNode = renderStyle.people && ways && placed ? (
            <Person3D key={`${c.id ?? c.role}-${c.position}-${i}`} spec={c} state={actorStates[i]!} actorId={actorKey(c, i)} index={i} placed={placed} track={ways[i]!} cast={characters} era={scene3d.era}
              frame={worldFrame} durationFrames={durationFrames} fps={fps} settings={renderStyle.people} opacity={emergeOpacity} volley={archerVolleys(scene3d, actorStates[i]!.x, actorStates[i]!.z).length > 0}
              saddle={riderGait && actorStates[i]!.y + saddleTop(riderGait.horseScale, riderGait.gait.bounceY)} />
          ) : (
            <Character2D3D
              {...(handover ? { handover } : {})}
              actorId={actorKey(c, i)}
              gaze={gaze}
              reachDir={reachDir}
              clearance={clearances[i]}
              ride={rideFitFor(snappedSetPieces, c)}
              emphasisPulse={emphasisPulse}
              listenerEmphasisPulse={listenerEmphasisPulse}
              social={social}
              resolvedState={actorStates[i]}
              cloth={{ strength: clothSway, indoors: Boolean(scene3d.enclosure && scene3d.enclosure.type !== "open") }}
              key={`${c.id ?? c.role}-${c.position}-${i}`}
              spec={c}
              lighting={scene3d.lighting}
              lieFlat={lieFlat}
              lieHeight={lieFlat || isLyingAction(actorStates[i].action) || isLyingAction(actorStates[i].prevAction) ? surfaceHeightAt(scene3d.dressing ?? [], actorStates[i].x, actorStates[i].z) : 0}
              frame={gFrame}
              sceneFrame={worldFrame}
              durationFrames={durationFrames}
              fps={fps}
              revealAt={revealAt}
              talking={isSpeaker ? talking : false}
              mouthShape={isSpeaker ? mouthShape : undefined}
              photoHeadMeta={c.id ? photoHeadMeta?.[c.id] : undefined}
              {...(i === docHolderIdx && docSpec ? {
                heldDoc: { spec: docSpec, look: docLook(docSpec, scene3d.era, docCfg), tint: docTint(scene3d.lighting), ...(docBothHands && docTl && docState ? { hold: sheetHold(docTl, docState, sceneFrame) } : {}) },
                hideHeldProp: Boolean(docState?.active && (docSpec.style !== "push-read" || docState.lift > 0)),
              } : {})}
            />
          );
          const shownNode = c.emerge && !people ? <EmergeGroup opacity={emergeOpacity}>{rawCharNode}</EmergeGroup> : rawCharNode;
          // Shrinks toward the feet, so the character sinks into whatever they are standing on.
          const { x: atX, z: atZ } = placed?.[i] ?? actorStates[i];
          const atY = placed?.[i]?.y ?? actorStates[i].y + (c.y ?? 0); // the drawn feet height
          const charNode = vanish < 1 ? (
            <group key={`vanish-${i}`} position={[atX, atY, atZ]} scale={vanish}>
              <group position={[-atX, -atY, -atZ]}>{shownNode}</group>
            </group>
          ) : shownNode;
          if (c.mount && riderGait) {
            const { horseScale, phaseOffset, isGalloping, gaitBehavior, gait } = riderGait;
            const mountFacing: -1 | 1 = facingHorizontalDir(actorStates[i].facing) === -1 ? -1 : 1;
            const mt = mountRiderTransform(horseScale, gait, mountFacing);
            const dustPulse = isGalloping ? Math.max(0, Math.sin((worldFrame / fps) * 10.5 + phaseOffset)) : 0;
            return (
              <group key={`cavalry-${c.id ?? c.role}-${c.position}-${i}`}>
                <group
                  position={[actorStates[i].x, actorStates[i].y, actorStates[i].z]}
                  rotation={[0, mt.horseYaw, 0]}
                  scale={[horseScale, horseScale, horseScale]}
                >
                  <AnimatedGlbHorse
                    color={c.mount.color ?? ANIMAL_PRESETS.horse.color}
                    secondaryColor={c.mount.secondaryColor ?? ANIMAL_PRESETS.horse.secondaryColor}
                    behavior={gaitBehavior}
                    tSec={worldFrame / Math.max(1, fps)}
                    phaseOffset={phaseOffset * 0.25}
                    gaitOverride={gait}
                    tack={c.mount.tack ?? true}
                    saddleColor={c.mount.saddleColor}
                    bardingColor={c.mount.bardingColor}
                    fallback={
                      <EquineRig
                        color={c.mount.color ?? ANIMAL_PRESETS.horse.color}
                        secondaryColor={c.mount.secondaryColor ?? ANIMAL_PRESETS.horse.secondaryColor}
                        gaitOverride={gait}
                        tack={c.mount.tack ?? true}
                        saddleColor={c.mount.saddleColor}
                        bardingColor={c.mount.bardingColor}
                      />
                    }
                  />
                </group>
                <group position={[0, people ? 0 : mt.riderOffsetY, 0]}>
                  {charNode}
                </group>
                {dustPulse > 0.35 && (
                  <mesh position={[actorStates[i].x - mountFacing * 0.55, 0.14 + dustPulse * 0.12, actorStates[i].z]} scale={[0.24 + dustPulse * 0.2, 0.14 + dustPulse * 0.1, 0.24 + dustPulse * 0.2]}>
                    <sphereGeometry args={[1, 8, 6]} />
                    <meshBasicMaterial color="#C8B8A2" transparent opacity={(1 - dustPulse) * 0.55} depthWrite={false} />
                  </mesh>
                )}
                <ContactShadow width={1.85} depth={0.95} position={[actorStates[i].x, 0.006, actorStates[i].z]} opacity={0.4} />
              </group>
            );
          }
          const isSprinting =
            actorStates[i].moveMode === "sprint" ||
            actorStates[i].action === "charge" ||
            actorStates[i].action === "run_panic";
          const sprintDust = isSprinting ? Math.max(0, Math.sin(actorStates[i].stridePhase * 2)) : 0;
          const sprintDir = facingHorizontalDir(actorStates[i].facing) === -1 ? -1 : 1;
          return isFloatingWorld ? (
            <group key={`float-${c.id ?? c.role}-${c.position}-${i}`} position={[0, floatY, 0]}>
              {charNode}
            </group>
          ) : (
            <group key={`char-wrap-${c.id ?? c.role}-${c.position}-${i}`}>
              {charNode}
              {sprintDust > 0.45 && (
                <mesh position={[actorStates[i].x - sprintDir * 0.28, 0.09 + sprintDust * 0.08, actorStates[i].z]} scale={[0.16 + sprintDust * 0.12, 0.1 + sprintDust * 0.06, 0.16 + sprintDust * 0.12]}>
                  <sphereGeometry args={[1, 7, 5]} />
                  <meshBasicMaterial color="#C8B8A2" transparent opacity={(1 - sprintDust) * 0.5} depthWrite={false} />
                </mesh>
              )}
              {!people && !isLyingAction(actorStates[i].action) && (
                <ContactShadow width={1.05} depth={0.68} position={[actorStates[i].x, 0.006, actorStates[i].z]} opacity={0.36 * emergeOpacity} />
              )}
            </group>
          );
        })}
        {scene3d.projectiles && scene3d.projectiles.length > 0 && (
          <Projectiles3D projectiles={scene3d.projectiles} scenePct={scenePct} />
        )}
          {renderStyle.look === "realistic" && <RealisticEverything rich={Boolean(renderStyle.finish)} />}
        </RenderStyleProvider>
      </ThreeCanvas>
      {/* Per-mood colour grade (multiply at night, soft-light by day); the cinematic finish has its own. */}
      {!renderStyle.finish && <div
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          backgroundColor: grade.color,
          opacity: grade.opacity,
          mixBlendMode: grade.blend,
        }}
      />}
      {scene3d.callouts && scene3d.callouts.length > 0 && (
        <CalloutOverlay3D
          callouts={scene3d.callouts}
          pose={pose}
          width={width}
          height={height}
          scenePct={scenePct}
          frame={sceneFrame}
          setPieces={scene3d.setPieces}
          tSec={worldFrame / Math.max(1, fps)}
          worldPct={durationFrames <= 1 ? 0 : Math.min(1, worldFrame / (durationFrames - 1))}
        />
      )}
      {/* Screen-space kinetic speed lines & crisp 2-frame impact flash */}
      <ScreenMotionFx
        width={width}
        height={height}
        frame={sceneFrame}
        camera={active.camera}
        shotProgress={shotProgress}
        impactJolt={impactJolt}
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
