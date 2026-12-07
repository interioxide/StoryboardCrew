import React, { useMemo } from "react";
import * as THREE from "three";
import type { InfoBoardSpec, SetPieceSpec } from "../../src/script/scriptJson.js";
import { INFO_BOARD_FACE, infoBoardLift, infoBoardReveal, resolveInfoBoardPos } from "../lib/infoBoards";

export { INFO_BOARD_FACE, infoBoardLift, infoBoardReveal, resolveInfoBoardPos };

const INK = "#121318";

function isDark(hex: string): boolean {
  const n = parseInt(hex.replace("#", ""), 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) < 140;
}

function faceTexture(spec: InfoBoardSpec): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const { aspect } = INFO_BOARD_FACE[spec.variant];
  const H = 512;
  const W = Math.round(H * aspect);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const bg = spec.color ?? (spec.variant === "screen" ? "#0F1A24" : spec.variant === "tag" ? "#F4E9C8" : spec.variant === "billboard" ? "#F7F4EC" : "#2F4A3A");
  const accent = spec.accent ?? (spec.variant === "screen" ? "#4DE1FF" : "#FFE14D");
  const fg = isDark(bg) ? "#F7F4EC" : INK;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = spec.variant === "screen" ? accent : INK;
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, W - 14, H - 14);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const lines = spec.lines ?? [];
  if (spec.variant === "gauge") {
    const cx = W / 2, cy = H * 0.62, r = W * 0.38;
    ctx.lineWidth = 26;
    const segs = ["#3BB273", "#F2C14E", "#E5383B"];
    segs.forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.beginPath();
      ctx.arc(cx, cy, r, Math.PI + (i * Math.PI) / 3, Math.PI + ((i + 1) * Math.PI) / 3);
      ctx.stroke();
    });
    const a = Math.PI + (spec.value ?? 0.5) * Math.PI;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9);
    ctx.stroke();
    ctx.fillStyle = fg;
    ctx.font = "900 64px sans-serif";
    ctx.fillText(spec.title, cx, H * 0.86, W - 40);
  } else {
    const titlePx = lines.length ? 104 : 150;
    ctx.fillStyle = spec.variant === "screen" ? accent : fg;
    ctx.font = `900 ${titlePx}px sans-serif`;
    const titleY = lines.length ? H * 0.28 : H * 0.5;
    ctx.fillText(spec.title, W / 2, titleY, W - 60);
    ctx.fillStyle = fg;
    ctx.font = `800 ${Math.round(Math.min(64, ((H * 0.55) / Math.max(1, lines.length)) * 0.7))}px sans-serif`;
    lines.forEach((l, i) => {
      const y = H * 0.48 + ((H * 0.46) / Math.max(1, lines.length)) * (i + 0.5);
      ctx.fillText(l, W / 2, y, W - 60);
    });
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

const Board: React.FC<{
  spec: InfoBoardSpec;
  reveal: number;
  resolvedPos: [number, number, number];
}> = ({ spec, reveal, resolvedPos }) => {
  const tex = useMemo(() => faceTexture(spec), [spec.variant, spec.title, (spec.lines ?? []).join("|"), spec.color, spec.accent, spec.value]);
  const [w, h] = INFO_BOARD_FACE[spec.variant].size;
  const s = spec.scale ?? 1;
  const frameD = 0.08;
  const screen = spec.variant === "screen";
  const lift = infoBoardLift(spec);
  return (
    <group position={resolvedPos} rotation={[0, spec.rotY ?? 0, 0]} scale={[s, s, s]}>
      <group position={[0, lift + h / 2, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[w + 0.12, h + 0.12, frameD]} />
          <meshStandardMaterial color={INK} roughness={0.7} />
        </mesh>
        <mesh position={[0, 0, frameD / 2 + 0.002]}>
          <planeGeometry args={[w, h]} />
          {tex ? (
            screen
              ? <meshBasicMaterial map={tex} toneMapped={false} color={new THREE.Color(1, 1, 1).multiplyScalar(0.35 + 0.75 * reveal)} />
              : <meshStandardMaterial map={tex} roughness={0.85} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.12 * reveal} />
          ) : (
            <meshStandardMaterial color={spec.color ?? "#2F4A3A"} />
          )}
        </mesh>
        {screen && reveal > 0 && <pointLight position={[0, 0, 0.6]} intensity={1.2 * reveal} distance={3.5} color={spec.accent ?? "#4DE1FF"} />}
        {spec.variant === "tag" && (
          <mesh position={[0, h / 2 + 0.18, 0]}>
            <cylinderGeometry args={[0.006, 0.006, 0.36, 6]} />
            <meshBasicMaterial color={INK} />
          </mesh>
        )}
      </group>
      {lift > 0 && [-1, 1].map(k => (
        <mesh key={k} position={[k * w * 0.38, (lift + 0.05) / 2, 0]} castShadow>
          <boxGeometry args={[0.1, lift + 0.05, 0.1]} />
          <meshStandardMaterial color="#5B4636" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
};

/** In-world info displays: the scene's facts on a board, screen, billboard, price tag or gauge inside the set. */
export const InfoBoards3D: React.FC<{
  boards: InfoBoardSpec[];
  scenePct: number;
  durationFrames: number;
  fps: number;
  setPieces?: readonly SetPieceSpec[];
  characterFootprints?: readonly (readonly [number, number])[];
}> = ({ boards, scenePct, durationFrames, fps, setPieces, characterFootprints }) => (
  <>
    {boards.map((b, i) => (
      <Board
        key={i}
        spec={b}
        reveal={infoBoardReveal(b, scenePct, durationFrames, fps)}
        resolvedPos={resolveInfoBoardPos(b, setPieces, characterFootprints)}
      />
    ))}
  </>
);
