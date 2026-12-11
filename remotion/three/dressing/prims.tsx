import React from "react";
import * as THREE from "three";
import { toonGradient } from "../toon";

export type V3 = [number, number, number];
export type KindProps = { color?: string; text?: string; frame?: number; fps?: number };

const Toon: React.FC<{ color: string; map?: THREE.Texture; emissive?: string }> = ({ color, map, emissive }) => (
  <meshToonMaterial
    color={map ? "#FFFFFF" : color}
    map={map}
    gradientMap={toonGradient(3)}
    {...(emissive ? { emissive, emissiveIntensity: 0.8 } : {})}
  />
);

/** Box sized [w,h,d] centred at p. */
export const Box: React.FC<{ s: V3; p: V3; c: string; map?: THREE.Texture; emissive?: string; r?: V3 }> = ({ s, p, c, map, emissive, r }) => (
  <mesh position={p} rotation={r} castShadow receiveShadow>
    <boxGeometry args={s} />
    <Toon color={c} map={map} emissive={emissive} />
  </mesh>
);

/** Vertical cylinder (top radius, bottom radius, height) centred at p. */
export const Cyl: React.FC<{ rt: number; rb?: number; h: number; p: V3; c: string; seg?: number; r?: V3 }> = ({ rt, rb, h, p, c, seg = 18, r }) => (
  <mesh position={p} rotation={r} castShadow receiveShadow>
    <cylinderGeometry args={[rt, rb ?? rt, h, seg]} />
    <Toon color={c} />
  </mesh>
);

export const Sph: React.FC<{ rad: number; p: V3; c: string; sc?: V3; seg?: number; emissive?: string }> = ({ rad, p, c, sc, seg = 16, emissive }) => (
  <mesh position={p} scale={sc} castShadow receiveShadow>
    <sphereGeometry args={[rad, seg, Math.max(8, seg - 4)]} />
    <Toon color={c} emissive={emissive} />
  </mesh>
);

export const Cone: React.FC<{ rad: number; h: number; p: V3; c: string; seg?: number; open?: boolean; emissive?: string }> = ({ rad, h, p, c, seg = 18, open, emissive }) => (
  <mesh position={p} castShadow receiveShadow>
    <coneGeometry args={[rad, h, seg, 1, open]} />
    <Toon color={c} emissive={emissive} />
  </mesh>
);

const textCache = new Map<string, THREE.CanvasTexture>();

/** Cached canvas texture with bold centred text (wraps to 2 lines), ink border optional. */
export function textTexture(text: string, bg: string, fg = "#1D1D1F", aspect = 1, border = true): THREE.CanvasTexture {
  const key = `${text}|${bg}|${fg}|${aspect}|${border}`;
  const hit = textCache.get(key);
  if (hit) return hit;
  const W = 512;
  const H = Math.max(64, Math.round(W / aspect));
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    if (border) {
      ctx.strokeStyle = "#1D1D1F";
      ctx.lineWidth = 16;
      ctx.strokeRect(8, 8, W - 16, H - 16);
    }
    ctx.fillStyle = fg;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const words = text.split(/\s+/);
    const lines = words.length > 2 && text.length > 10 ? [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")] : [text];
    const size = Math.min(H / (lines.length + 0.6), 120);
    ctx.font = `900 ${size}px sans-serif`;
    lines.forEach((l, i) => ctx.fillText(l, W / 2, H / 2 + (i - (lines.length - 1) / 2) * size * 1.05, W - 48));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  textCache.set(key, tex);
  return tex;
}
