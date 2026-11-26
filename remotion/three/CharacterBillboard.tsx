import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import type { CharacterSpec } from "../../src/script/scriptJson.js";
import { characterEntrance } from "../lib/illustration";
import { isBlinking } from "../lib/motion";

const INK = "#1D1D1F";
const ROLE_COLORS: Record<CharacterSpec["role"], { skin: string; hair: string; outfit: string }> = {
  founder: { skin: "#F3C39B", hair: "#2B2D34", outfit: "#23262E" },
  executive: { skin: "#F0C5A2", hair: "#3B3E47", outfit: "#2C3E66" },
  worker: { skin: "#E5B28A", hair: "#4E342E", outfit: "#4A8FE7" },
  scientist: { skin: "#F5CBA7", hair: "#6B7280", outfit: "#F5F7FA" },
  soldier: { skin: "#E2B18C", hair: "#3A312A", outfit: "#4B644A" },
  leader: { skin: "#F1C29B", hair: "#4B4F58", outfit: "#3B2F63" },
  citizen: { skin: "#DDA67E", hair: "#2E2421", outfit: "#E76F51" },
  narrator: { skin: "#F2C6A0", hair: "#3E2723", outfit: "#2A9D8F" },
};

function drawCharacterCanvas(spec: CharacterSpec, blink: boolean): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const base = ROLE_COLORS[spec.role];
  const skin = spec.palette?.skin ?? base.skin;
  const hair = spec.palette?.hair ?? base.hair;
  const outfit = spec.palette?.outfit ?? base.outfit;

  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Legs
  ctx.strokeStyle = INK;
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(215, 480); ctx.lineTo(208, 595);
  ctx.moveTo(297, 480); ctx.lineTo(304, 595);
  ctx.stroke();

  // Arms
  ctx.strokeStyle = INK;
  ctx.lineWidth = 38;
  ctx.beginPath();
  ctx.moveTo(165, 325);
  ctx.quadraticCurveTo(115, 395, 130, 465);
  ctx.moveTo(347, 325);
  if (spec.action === "pointing" || spec.action === "celebrating") {
    ctx.quadraticCurveTo(405, 275, 435, 225);
  } else {
    ctx.quadraticCurveTo(395, 395, 382, 465);
  }
  ctx.stroke();

  ctx.strokeStyle = outfit;
  ctx.lineWidth = 24;
  ctx.stroke();

  // Torso
  ctx.fillStyle = outfit;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.roundRect(160, 290, 192, 205, 42);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.roundRect(172, 96, 168, 184, 74);
  ctx.fill();
  ctx.stroke();

  // Hair cap
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(256, 152, 86, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Eyes
  ctx.fillStyle = INK;
  const ry = blink ? 3 : spec.expression === "surprised" ? 15 : 12;
  ctx.beginPath();
  ctx.ellipse(226, 184, 11, ry, 0, 0, Math.PI * 2);
  ctx.ellipse(286, 184, 11, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Mouth
  ctx.strokeStyle = INK;
  ctx.lineWidth = 10;
  ctx.beginPath();
  if (spec.expression === "surprised") {
    ctx.fillStyle = INK;
    ctx.ellipse(256, 232, 16, 20, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (spec.expression === "worried") {
    ctx.arc(256, 248, 24, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else {
    ctx.arc(256, 222, 24, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }

  // Optional label pill
  if (spec.label) {
    ctx.fillStyle = INK;
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(96, 560, 320, 62, 31);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 32px Nunito, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(spec.label.slice(0, 20), 256, 592);
  }

  return canvas;
}

const POS_X: Record<CharacterSpec["position"], number> = { left: -1.18, center: 0, right: 1.18 };

/** 2D cartoon character standing on a camera-facing billboard inside the 3D diorama world. */
export const CharacterBillboard: React.FC<{
  spec: CharacterSpec;
  frame: number;
  sceneFrame: number;
  fps: number;
  enterAt: number;
}> = ({ spec, frame, sceneFrame, fps, enterAt }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const { camera } = useThree();
  const blink = isBlinking(frame + (spec.position === "left" ? 17 : 0));

  const texture = useMemo(() => {
    const t = new THREE.CanvasTexture(drawCharacterCanvas(spec, blink));
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  }, [spec.role, spec.expression, spec.action, spec.label, spec.palette?.skin, spec.palette?.hair, spec.palette?.outfit, blink]);

  useEffect(() => () => texture.dispose(), [texture]);

  if (meshRef.current) {
    meshRef.current.lookAt(camera.position.x, meshRef.current.position.y, camera.position.z);
  }

  const enter = characterEntrance(sceneFrame, enterAt, fps);
  const scale = Math.max(0.001, enter);
  const bob = Math.sin(frame / 10) * 0.05;

  return (
    <group position={[POS_X[spec.position], 0, 1.4]} scale={[scale, scale, scale]}>
      <mesh ref={meshRef} position={[0, 1.28 + bob, 0]}>
        <planeGeometry args={[1.85, 2.32]} />
        <meshStandardMaterial map={texture} transparent alphaTest={0.1} roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <circleGeometry args={[0.64, 24]} />
        <meshBasicMaterial color={INK} transparent opacity={0.28} />
      </mesh>
    </group>
  );
};
