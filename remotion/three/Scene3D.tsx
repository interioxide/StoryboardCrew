import React, { useEffect } from "react";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import type { CharacterSpec, Scene3dSpec } from "../../src/script/scriptJson.js";
import { camera3dPose } from "../lib/camera3d";
import { Environment3D } from "./Environments";
import { Props3D } from "./Props3D";
import { CharacterBillboard } from "./CharacterBillboard";

const CameraRig: React.FC<{ pose: ReturnType<typeof camera3dPose> }> = ({ pose }) => {
  const { camera } = useThree();
  // Apply synchronously so frame 0 and renderStill (thumbnail.png) paint with the exact camera pose.
  camera.position.set(...pose.pos);
  camera.lookAt(...pose.lookAt);
  if (camera instanceof THREE.PerspectiveCamera && camera.fov !== pose.fov) {
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
  }
  useEffect(() => {
    camera.position.set(...pose.pos);
    camera.lookAt(...pose.lookAt);
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
    }
  }, [camera, pose.pos[0], pose.pos[1], pose.pos[2], pose.lookAt[0], pose.lookAt[1], pose.lookAt[2], pose.fov]);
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
  staticMode?: boolean;
};

/** Full-canvas Three.js diorama renderer with 2D character billboards, cel-shaded 3D props, and gliding camera. */
export const Scene3D: React.FC<Scene3DProps> = ({
  scene3d, characters, globalFrame, revealAt, durationFrames, width, height, staticMode = false,
}) => {
  const rawFrame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sceneFrame = staticMode ? Math.max(revealAt + 20, 30) : rawFrame;
  const gFrame = staticMode ? 30 : globalFrame;
  const pose = camera3dPose(staticMode ? "static" : scene3d.camera, sceneFrame, durationFrames, revealAt);

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <ThreeCanvas width={width} height={height} shadows camera={{ position: pose.pos, fov: pose.fov }}>
        <CameraRig pose={pose} />
        <Environment3D
          environment={scene3d.environment}
          lighting={scene3d.lighting}
          accentColor={scene3d.accentColor}
          frame={gFrame}
        />
        <Props3D props={scene3d.props} frame={sceneFrame} fps={fps} revealAt={revealAt} />
        {characters.map((c, i) => (
          <CharacterBillboard
            key={`${c.role}-${c.position}-${i}`}
            spec={c}
            frame={gFrame}
            sceneFrame={sceneFrame}
            fps={fps}
            enterAt={revealAt + i * 6}
          />
        ))}
      </ThreeCanvas>
      {/* Subtle top & bottom gradient scrims so headlines and captions stay razor-legible over 3D */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background:
            "linear-gradient(180deg, rgba(15,18,28,0.48) 0%, rgba(15,18,28,0) 24%, rgba(15,18,28,0) 70%, rgba(15,18,28,0.42) 100%)",
        }}
      />
    </div>
  );
};
