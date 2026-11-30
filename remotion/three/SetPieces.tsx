import React, { useMemo } from "react";
import * as THREE from "three";
import { toonGradient } from "./toon";
import { Inked } from "./Inked";
import type { SetPiecePartSpec, SetPieceSpec } from "../../src/script/scriptJson.js";

const INK = "#1D1D1F";

function wrapSignLines(text: string): string[] {
  const clean = text.trim();
  if (clean.length <= 18 || !clean.includes(" ")) return [clean];
  const words = clean.split(/\s+/);
  let bestIdx = 1;
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const l1 = words.slice(0, i).join(" ").length;
    const l2 = words.slice(i).join(" ").length;
    const diff = Math.abs(l1 - l2);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }
  return [words.slice(0, bestIdx).join(" "), words.slice(bestIdx).join(" ")];
}

/** True when a #RRGGBB background is dark enough to need crisp light text. */
function isDarkHex(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return false;
  const n = parseInt(m[1]!, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) < 135;
}

function makeSignTexture(text: string, bg: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const dark = isDarkHex(bg);
    const fg = dark ? "#F8FAFC" : INK;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = dark ? "rgba(248,250,252,0.55)" : INK;
    ctx.lineWidth = 18;
    ctx.strokeRect(9, 9, canvas.width - 18, canvas.height - 18);
    ctx.fillStyle = fg;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const lines = wrapSignLines(text);
    const maxW = canvas.width - 72;
    if (lines.length === 1) {
      ctx.font = "900 72px sans-serif";
      ctx.fillText(lines[0]!, canvas.width / 2, canvas.height / 2, maxW);
    } else {
      ctx.font = "900 54px sans-serif";
      ctx.fillText(lines[0]!, canvas.width / 2, canvas.height * 0.36, maxW);
      ctx.fillText(lines[1]!, canvas.width / 2, canvas.height * 0.68, maxW);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const SetPiecePart: React.FC<{ part: SetPiecePartSpec }> = ({ part }) => {
  const [w, h, d] = part.size;
  const outline = part.inkOutline !== false;

  const signTex = useMemo(
    () => (part.shape === "sign" && part.text ? makeSignTexture(part.text, part.color) : null),
    [part.shape, part.text, part.color],
  );

  const matProps = {
    color: part.color,
    ...(part.emissive ? { emissive: part.emissive, emissiveIntensity: 0.75 } : {}),
  };

  const body = (
    <>
      {part.shape === "box" && (
        <>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[w, h, d]} />
            <meshToonMaterial gradientMap={toonGradient(3)} {...matProps} />
          </mesh>
        </>
      )}

      {part.shape === "cylinder" && (
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[w / 2, w / 2, h, 20]} />
          <meshToonMaterial gradientMap={toonGradient(3)} {...matProps} />
        </mesh>
      )}

      {part.shape === "cone" && (
        <mesh castShadow receiveShadow>
          <coneGeometry args={[w / 2, h, 16]} />
          <meshToonMaterial gradientMap={toonGradient(3)} {...matProps} />
        </mesh>
      )}

      {part.shape === "sphere" && (
        <mesh castShadow receiveShadow scale={[1, h / Math.max(0.01, w), d / Math.max(0.01, w)]}>
          <sphereGeometry args={[w / 2, 18, 14]} />
          <meshToonMaterial gradientMap={toonGradient(3)} {...matProps} />
        </mesh>
      )}

      {part.shape === "arch" && (
        <group>
          <mesh position={[-w * 0.36, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.24, h, d]} />
            <meshToonMaterial gradientMap={toonGradient(3)} {...matProps} />
          </mesh>
          <mesh position={[w * 0.36, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.24, h, d]} />
            <meshToonMaterial gradientMap={toonGradient(3)} {...matProps} />
          </mesh>
          <mesh position={[0, h * 0.42, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, h * 0.2, d]} />
            <meshToonMaterial gradientMap={toonGradient(3)} {...matProps} />
          </mesh>
        </group>
      )}

      {part.shape === "sign" && (
        <mesh castShadow receiveShadow>
          <boxGeometry args={[w, h, Math.max(0.08, d)]} />
          {signTex ? (
            <meshToonMaterial gradientMap={toonGradient(3)} map={signTex} />
          ) : (
            <meshToonMaterial gradientMap={toonGradient(3)} {...matProps} />
          )}
        </mesh>
      )}
    </>
  );
  return (
    <group position={part.pos} rotation={[0, part.rotY ?? 0, 0]}>
      {outline ? <Inked>{body}</Inked> : body}
    </group>
  );
};

export const SetPieces: React.FC<{
  setPieces: SetPieceSpec[];
  frame: number;
  durationFrames?: number;
  fps: number;
  revealAt: number;
}> = ({ setPieces, frame, durationFrames = 1 }) => {
  const pct = durationFrames > 1 ? frame / (durationFrames - 1) : 0;
  return (
    <>
      {setPieces.map((piece, i) => {
        if (piece.revealAtPct !== undefined && pct < piece.revealAtPct) return null;
        if (piece.hideAtPct !== undefined && pct >= piece.hideAtPct) return null;
        const sc = Math.max(0.001, piece.scale ?? 1);
        let sy = sc;
        if (piece.revealAtPct !== undefined) {
          const startF = piece.revealAtPct * Math.max(1, durationFrames - 1);
          const t = Math.max(0, Math.min(1, (frame - startF) / 10));
          // Smooth cubic ease-out rise from the ground on cue
          const ease = 1 - Math.pow(1 - t, 3);
          sy = Math.max(0.001, sc * ease);
        }
        return (
          <group
            key={`${piece.name}-${i}`}
            position={piece.pos}
            rotation={[0, piece.rotY ?? 0, 0]}
            scale={[sc, sy, sc]}
          >
            {piece.parts.map((part, pi) => (
              <SetPiecePart key={pi} part={part} />
            ))}
          </group>
        );
      })}
    </>
  );
};
