import React, { useEffect } from "react";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import type { CharacterSpec, Scene3dSpec } from "../../src/script/scriptJson.js";
import { actorKey, evaluateActor3d, gazeTarget, shouldCharacterLipSync } from "../lib/actor3d";
import { camera3dPose, frameSubjects } from "../lib/camera3d";
import { Environment3D } from "./Environments";
import { Props3D } from "./Props3D";
import { SetPieces } from "./SetPieces";
import { Practicals } from "./Practicals";
import { Dressing } from "./dressing";
import { moodFor } from "../lib/lighting";
import { DRESSING_FOOTPRINT, surfaceHeightAt, WALL_DRESSING } from "../lib/dressing";
import { Character2D3D } from "./Character2D3D";

/** Environments with a back wall at z = -8.5 (see Environments.tsx). */
const INDOOR_ENVIRONMENTS = new Set<Scene3dSpec["environment"]>(["office", "lab", "diner", "courtroom"]);

const ACTOR_AWARE_CAMERAS = new Set<Scene3dSpec["camera"]>([
  "follow-actor",
  "chase-actor",
  "over-the-shoulder",
  "side-track",
  "close-up-push",
  "two-shot",
  "pov",
  "top-down",
  "foreground-ots",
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
};

/** Unified Three.js renderer: stylized 3D environments, composable setPieces, GLB props, soft shadows, cinematic camera, and 2D articulated characters. */
export const Scene3D: React.FC<Scene3DProps> = ({
  scene3d, characters, globalFrame, revealAt, durationFrames, width, height, talking = false, mouthShape, staticMode = false, sceneId,
}) => {
  const rawFrame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sceneFrame = staticMode ? Math.max(revealAt + 20, 30) : rawFrame;
  const gFrame = staticMode ? 30 : globalFrame;
  const orientation = width > height ? "landscape" : "portrait";
  const grade = moodFor(scene3d.lighting).grade;

  let targetPos: [number, number, number] | undefined;
  let targetChar: CharacterSpec | undefined;
  let secondaryPos: [number, number, number] | undefined;
  if (ACTOR_AWARE_CAMERAS.has(scene3d.camera) || scene3d.followTarget) {
    targetChar = scene3d.followTarget
      ? characters.find(c => c.id === scene3d.followTarget || c.role === scene3d.followTarget) ?? characters[0]
      : characters[0];
    if (targetChar) {
      const st = evaluateActor3d(targetChar, sceneFrame, durationFrames, fps);
      targetPos = [st.x, st.y, st.z];
      const otherChar = characters.find(c => c !== targetChar);
      if (otherChar) {
        const st2 = evaluateActor3d(otherChar, sceneFrame, durationFrames, fps);
        secondaryPos = [st2.x, st2.y, st2.z];
      }
    }
  }

  // prop-ecu: frame the chosen dressing item (centre of a floor item, or a wall item's own centre).
  const focusItem = scene3d.camera === "prop-ecu" && scene3d.focusDressing !== undefined ? scene3d.dressing?.[scene3d.focusDressing] : undefined;
  const focus = focusItem
    ? (() => {
        const [w, h, d] = DRESSING_FOOTPRINT[focusItem.kind];
        const sc = focusItem.scale ?? 1;
        const y = WALL_DRESSING.has(focusItem.kind) ? focusItem.pos[1] : focusItem.pos[1] + (h * sc) / 2;
        return { point: [focusItem.pos[0], y, focusItem.pos[2]] as [number, number, number], size: Math.max(w, h, d) * sc, rotY: focusItem.rotY ?? 0 };
      })()
    : undefined;

  const actorStates = characters.map(c => evaluateActor3d(c, sceneFrame, durationFrames, fps));
  // Frame the characters (CU/ECU with an explicit followTarget: only that one).
  const closeShot = scene3d.shot === "CU" || scene3d.shot === "ECU";
  const framedStates = closeShot && scene3d.followTarget && targetChar
    ? actorStates.filter((_, i) => characters[i] === targetChar)
    : actorStates;
  const fit = framedStates.length
    ? frameSubjects(framedStates.map(st => [st.x, 0, st.z] as [number, number, number]), width / height)
    : undefined;
  const subject = fit?.subject;
  const pose = camera3dPose(staticMode ? "static" : scene3d.camera, sceneFrame, durationFrames, revealAt, {
    orientation,
    targetPos,
    secondaryPos,
    subject,
    ...(fit ? { minDistance: fit.minDistance, headY: 2.5 } : {}),
    ...(sceneId ? { seed: sceneId } : {}),
    ...(INDOOR_ENVIRONMENTS.has(scene3d.environment) ? { backWallZ: -8.5 } : {}),
    shot: scene3d.shot,
    handheld: staticMode ? 0 : scene3d.handheld,
    fps,
    ...(focus ? { focusPoint: focus.point, focusSize: focus.size, focusRotY: focus.rotY } : {}),
  });
  const povHidden = scene3d.camera === "pov" && !staticMode ? targetChar : undefined;
  const lieFlat = scene3d.camera === "top-down" && !staticMode;

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <ThreeCanvas width={width} height={height} shadows="percentage" camera={{ position: pose.pos, fov: pose.fov }}>
        <CameraRig pose={pose} />
        <Environment3D
          environment={scene3d.environment}
          lighting={scene3d.lighting}
          accentColor={scene3d.accentColor}
          frame={gFrame}
        />
        <Props3D props={scene3d.props} frame={sceneFrame} fps={fps} revealAt={revealAt} />
        {scene3d.setPieces && scene3d.setPieces.length > 0 && (
          <SetPieces setPieces={scene3d.setPieces} frame={sceneFrame} fps={fps} revealAt={revealAt} />
        )}
        {scene3d.dressing && scene3d.dressing.length > 0 && <Dressing items={scene3d.dressing} />}
        {scene3d.practicals && scene3d.practicals.length > 0 && <Practicals practicals={scene3d.practicals} />}
        {characters.map((c, i) => {
          if (c === povHidden) return null;
          const gaze = gazeTarget(i, characters, actorStates.map(st => [st.x, st.z] as [number, number]), actorStates.map(st => st.lookAt));
          const isSpeaker = shouldCharacterLipSync(c);
          return (
            <Character2D3D
              actorId={actorKey(c, i)}
              gaze={gaze}
              key={`${c.id ?? c.role}-${c.position}-${i}`}
              spec={c}
              lighting={scene3d.lighting}
              lieFlat={lieFlat}
              lieHeight={lieFlat ? (() => { const st = evaluateActor3d(c, sceneFrame, durationFrames, fps); return surfaceHeightAt(scene3d.dressing ?? [], st.x, st.z); })() : 0}
              frame={gFrame}
              sceneFrame={sceneFrame}
              durationFrames={durationFrames}
              fps={fps}
              revealAt={revealAt}
              talking={isSpeaker ? talking : false}
              mouthShape={isSpeaker ? mouthShape : undefined}
            />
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
