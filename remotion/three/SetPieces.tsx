import React, { useMemo } from "react";
import * as THREE from "three";
import { spring } from "remotion";
import type { SetPiecePartSpec, SetPieceSpec } from "../../src/script/scriptJson.js";

const INK = "#1D1D1F";

function makeSignTexture(text: string, bg: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, canvas.width - 14, canvas.height - 14);
    ctx.fillStyle = INK;
    ctx.font = "900 54px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, canvas.width / 2, canvas.height / 2, canvas.width - 48);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const SetPiecePart: React.FC<{ part: SetPiecePartSpec }> = ({ part }) => {
  const [w, h, d] = part.size;
  const outline = part.inkOutline !== false;

  const boxEdges = useMemo(
    () => (outline && part.shape === "box" ? new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)) : null),
    [outline, part.shape, w, h, d],
  );
  const signTex = useMemo(
    () => (part.shape === "sign" && part.text ? makeSignTexture(part.text, part.color) : null),
    [part.shape, part.text, part.color],
  );

  const matProps = {
    color: part.color,
    roughness: 0.78,
    metalness: 0.05,
    ...(part.emissive ? { emissive: part.emissive, emissiveIntensity: 0.75 } : {}),
  };

  return (
    <group position={part.pos} rotation={[0, part.rotY ?? 0, 0]}>
      {part.shape === "box" && (
        <>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[w, h, d]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          {boxEdges && (
            <lineSegments geometry={boxEdges}>
              <lineBasicMaterial color={INK} />
            </lineSegments>
          )}
        </>
      )}

      {part.shape === "cylinder" && (
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[w / 2, w / 2, h, 20]} />
          <meshStandardMaterial {...matProps} />
        </mesh>
      )}

      {part.shape === "cone" && (
        <mesh castShadow receiveShadow>
          <coneGeometry args={[w / 2, h, 16]} />
          <meshStandardMaterial {...matProps} />
        </mesh>
      )}

      {part.shape === "sphere" && (
        <mesh castShadow receiveShadow scale={[1, h / Math.max(0.01, w), d / Math.max(0.01, w)]}>
          <sphereGeometry args={[w / 2, 18, 14]} />
          <meshStandardMaterial {...matProps} />
        </mesh>
      )}

      {part.shape === "arch" && (
        <group>
          <mesh position={[-w * 0.36, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.24, h, d]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          <mesh position={[w * 0.36, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.24, h, d]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          <mesh position={[0, h * 0.42, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, h * 0.2, d]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
        </group>
      )}

      {part.shape === "sign" && (
        <mesh castShadow receiveShadow>
          <boxGeometry args={[w, h, Math.max(0.08, d)]} />
          {signTex ? (
            <meshStandardMaterial map={signTex} roughness={0.65} />
          ) : (
            <meshStandardMaterial {...matProps} />
          )}
        </mesh>
      )}
    </group>
  );
};

export const SetPieces: React.FC<{
  setPieces: SetPieceSpec[];
  frame: number;
  fps: number;
  revealAt: number;
}> = ({ setPieces, frame, fps, revealAt }) => (
  <>
    {setPieces.map((piece, i) => {
      const enterAt = revealAt + i * 4;
      const s = frame < enterAt ? 0 : spring({ frame: frame - enterAt, fps, config: { damping: 12, stiffness: 150 } });
      const baseScale = piece.scale ?? 1;
      const sc = Math.max(0.001, baseScale * s);
      return (
        <group
          key={`${piece.name}-${i}`}
          position={piece.pos}
          rotation={[0, piece.rotY ?? 0, 0]}
          scale={[sc, sc, sc]}
        >
          {piece.parts.map((part, pi) => (
            <SetPiecePart key={pi} part={part} />
          ))}
        </group>
      );
    })}
  </>
);
