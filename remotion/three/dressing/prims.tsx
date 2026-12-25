import React from "react";
import * as THREE from "three";
import { getBeveledBoxGeometry } from "../../lib/bevelGeo";
import { getChamferedConeGeometry, getChamferedCylinderGeometry } from "../../lib/geo/chamfer";
import { SurfaceMaterial, type SurfaceMaterialKind } from "../materials";
import { useRenderStyle } from "../RenderStyleContext";

import type { ScreenMotif, ScreenSubject } from "../screenTextures";

export type V3 = [number, number, number];
export type KindProps = {
  color?: string;
  text?: string;
  frame?: number;
  fps?: number;
  screenMotif?: ScreenMotif;
  screenSubject?: ScreenSubject;
  screenLines?: string[];
  screenAccent?: string;
};

const Surface: React.FC<{ color: string; kind?: SurfaceMaterialKind; map?: THREE.Texture; emissive?: string; flatSign?: boolean }> = ({
  color, kind = "matte", map, emissive, flatSign = false,
}) => (
  <SurfaceMaterial
    color={color}
    kind={kind}
    map={map}
    emissive={emissive}
    emissiveIntensity={emissive ? 0.8 : undefined}
    proceduralMaps={!flatSign && (!map || kind !== "matte")}
  />
);

/** Box sized [w,h,d] centred at p (beveled in PBR mode so edges catch light). */
export const Box: React.FC<{ s: V3; p: V3; c: string; kind?: SurfaceMaterialKind; map?: THREE.Texture; emissive?: string; r?: V3 }> = ({ s, p, c, kind, map, emissive, r }) => {
  const { shadingMode, worldUvScale } = useRenderStyle();
  const useBevel = shadingMode === "pbr" && Math.min(s[0], s[1], s[2]) >= 0.03;
  // Preserve 0..1 UVs when a custom diffuse texture (sign/screen/painting) is mapped onto the box
  const useWorldUv = Boolean(worldUvScale ?? true) && !map;
  return (
    <mesh position={p} rotation={r} geometry={useBevel ? getBeveledBoxGeometry(s[0], s[1], s[2], 0.032, useWorldUv) : undefined} castShadow receiveShadow>
      {!useBevel && <boxGeometry args={s} />}
      <Surface color={c} kind={kind} map={map} emissive={emissive} />
    </mesh>
  );
};

/** Vertical cylinder (top radius, bottom radius, height) centred at p (chamfered in PBR mode). */
export const Cyl: React.FC<{ rt: number; rb?: number; h: number; p: V3; c: string; kind?: SurfaceMaterialKind; seg?: number; r?: V3 }> = ({ rt, rb, h, p, c, kind, seg = 18, r }) => {
  const { shadingMode } = useRenderStyle();
  const useChamfer = shadingMode === "pbr" && Math.min(rt, rb ?? rt, h) >= 0.04;
  return (
    <mesh
      position={p}
      rotation={r}
      geometry={useChamfer ? getChamferedCylinderGeometry(rt, rb ?? rt, h, seg) : undefined}
      castShadow
      receiveShadow
    >
      {!useChamfer && <cylinderGeometry args={[rt, rb ?? rt, h, seg]} />}
      <Surface color={c} kind={kind} />
    </mesh>
  );
};

export const Sph: React.FC<{ rad: number; p: V3; c: string; kind?: SurfaceMaterialKind; sc?: V3; seg?: number; emissive?: string }> = ({ rad, p, c, kind, sc, seg = 16, emissive }) => (
  <mesh position={p} scale={sc} castShadow receiveShadow>
    <sphereGeometry args={[rad, seg, Math.max(8, seg - 4)]} />
    <Surface color={c} kind={kind} emissive={emissive} />
  </mesh>
);

export const Cone: React.FC<{ rad: number; h: number; p: V3; c: string; kind?: SurfaceMaterialKind; seg?: number; open?: boolean; emissive?: string }> = ({ rad, h, p, c, kind, seg = 18, open, emissive }) => {
  const { shadingMode } = useRenderStyle();
  const useChamfer = shadingMode === "pbr" && !open && Math.min(rad, h) >= 0.05;
  return (
    <mesh
      position={p}
      geometry={useChamfer ? getChamferedConeGeometry(rad, h, seg) : undefined}
      castShadow
      receiveShadow
    >
      {!useChamfer && <coneGeometry args={[rad, h, seg, 1, open]} />}
      <Surface color={c} kind={kind} emissive={emissive} />
    </mesh>
  );
};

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
