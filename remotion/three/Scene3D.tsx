import React, { useEffect } from "react";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import type { CharacterSpec, Scene3dSpec } from "../../src/script/scriptJson.js";
import { evaluateActor3d } from "../lib/actor3d";
import { camera3dPose } from "../lib/camera3d";
import { Environment3D } from "./Environments";
import { Props3D } from "./Props3D";
import { SetPieces } from "./SetPieces";
import { Character2D3D } from "./Character2D3D";

const CameraRig: React.FC<{ pose: ReturnType<typeof camera3dPose> }> = ({ pose }) => {
  const { camera } = useThree();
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
  talking?: boolean;
  mouthShape?: string;
  staticMode?: boolean;
};

/** Unified Three.js renderer: stylized 3D environments, composable setPieces, GLB props, soft shadows, and 2D articulated characters. */
export const Scene3D: React.FC<Scene3DProps> = ({
  scene3d, characters, globalFrame, revealAt, durationFrames, width, height, talking = false, mouthShape, staticMode = false,
}) => {
  const rawFrame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sceneFrame = staticMode ? Math.max(revealAt + 20, 30) : rawFrame;
  const gFrame = staticMode ? 30 : globalFrame;
  const orientation = width > height ? "landscape" : "portrait";

  let targetPos: [number, number, number] | undefined;
  if (scene3d.camera === "follow-actor" || scene3d.camera === "chase-actor") {
    const targetChar = scene3d.followTarget
      ? characters.find(c => c.id === scene3d.followTarget || c.role === scene3d.followTarget) ?? characters[0]
      : characters[0];
    if (targetChar) {
      const st = evaluateActor3d(targetChar, sceneFrame, durationFrames, fps);
      targetPos = [st.x, st.y, st.z];
    }
  }

  const pose = camera3dPose(staticMode ? "static" : scene3d.camera, sceneFrame, durationFrames, revealAt, {
    orientation,
    targetPos,
  });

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
        {scene3d.setPieces && scene3d.setPieces.length > 0 && (
          <SetPieces setPieces={scene3d.setPieces} frame={sceneFrame} fps={fps} revealAt={revealAt} />
        )}
        {characters.map((c, i) => (
          <Character2D3D
            key={`${c.id ?? c.role}-${c.position}-${i}`}
            spec={c}
            frame={gFrame}
            sceneFrame={sceneFrame}
            durationFrames={durationFrames}
            fps={fps}
            revealAt={revealAt + i * 5}
            talking={talking}
            mouthShape={mouthShape}
          />
        ))}
      </ThreeCanvas>
      <div
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background:
            "linear-gradient(180deg, rgba(15,18,28,0.42) 0%, rgba(15,18,28,0) 24%, rgba(15,18,28,0) 70%, rgba(15,18,28,0.4) 100%)",
        }}
      />
    </div>
  );
};
