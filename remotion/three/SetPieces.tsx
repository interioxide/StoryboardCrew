import { made } from "./realistic/made";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { SCREEN } from "./finish/lights";
import { useThree } from "@react-three/fiber";
import { continueRender, delayRender, staticFile } from "remotion";
import { explodeAmount, explodeOffsets } from "../lib/explode";
import * as THREE from "three";
import { getBeveledBoxGeometry } from "../lib/bevelGeo";
import {
  getBeveledGableRoofGeometry,
  getBeveledStairsGeometry,
  getChamferedConeGeometry,
  getChamferedCylinderGeometry,
} from "../lib/geo/chamfer";
import { getLathePresetGeometry } from "../lib/geo/latheProfiles";
import { getBoatHullGeometry } from "../lib/geo/hull";
import { getOrganicMeshGeometry } from "../lib/geo/organic";
import { scaleBoxUvs } from "../lib/geo/uv";
import { SurfaceMaterial } from "./materials";
import { useRenderStyle } from "./RenderStyleContext";
import { ContactShadow } from "./ContactShadow";
import { Inked } from "./Inked";
import { getOrganicTexture } from "./Animals3D";
import { getCoinTextures } from "./coinTextures";
import { getSealBumpTexture, getSealTexture } from "./sealTextures";
import { getPaintingTexture } from "./paintingTex";
import { getScreenTexture } from "./screenTextures";
import { LibraryObject3D } from "./LibraryObject3D";
import { DrawnPart, type PartContext } from "./DrawnPart";
import { patternFor } from "../lib/realisticSurface";
import { surfaceFor } from "../lib/objects/drawing";
import { roundedBox } from "../lib/objects/shapes";
import { Shoe3D } from "./Shoe3D";
import { shoeLayout } from "../lib/shoeGeometry";
import { Drum3D } from "./Drum3D";
import { Starfruit3D } from "./Starfruit3D";
import { GrainPatch3D, GrainStalk3D } from "./Grain3D";
import { Crocodile3D, CrocodileSkeleton3D } from "./Crocodile3D";
import { SmallObjects3D } from "./SmallObjects3D";
import { footrestParts, motorcycleFit } from "../lib/rideFit";
import { MOTORCYCLE } from "../lib/realisticVehicles";
import { RiddenMotorcycle } from "./realistic/Vehicles";
import { isSmallObjectShape } from "../lib/smallObjects";
import { getMembraneTexture, getTissueTexture } from "./bioMaterials";
import { getBuildingWallTexture, getRoofTexture } from "./textures";
import type { SetPiecePartSpec, SetPieceSpec } from "../../src/script/scriptJson.js";
import { parsePath2D } from "../lib/shape2d";
import { evaluateSetPiecePartAnimate } from "../lib/setPieceAnim";
import { portalDoorAngleRad } from "../lib/portalDoors";
import { isHouse } from "../lib/realisticHouse";
import { RealisticHouse } from "./realistic/House";

const INK = "#1D1D1F";

const sealImageTexCache = new Map<string, THREE.Texture>();

const SealImagePlane: React.FC<{ imageFile: string; width: number; height: number }> = ({ imageFile, width, height }) => {
  const { advance } = useThree();
  const cached = sealImageTexCache.get(imageFile);
  const [tex, setTex] = useState<THREE.Texture | null>(() => cached ?? null);
  const [done, setDone] = useState<boolean>(() => Boolean(cached));
  const [handle] = useState<number | null>(() => (cached ? null : delayRender(`load seal image ${imageFile}`)));
  const releasedRef = useRef(false);

  useEffect(() => {
    if (cached) return;
    let active = true;
    const loader = new THREE.TextureLoader();
    loader.load(
      staticFile(`images/${imageFile}`),
      loaded => {
        if (!active) return;
        loaded.colorSpace = THREE.SRGBColorSpace;
        loaded.needsUpdate = true;
        sealImageTexCache.set(imageFile, loaded);
        setTex(loaded);
        setDone(true);
      },
      undefined,
      err => {
        console.error(`[SealImagePlane] Failed to load images/${imageFile}:`, err);
        if (active) setDone(true);
      },
    );
    return () => { active = false; };
  }, [imageFile, cached]);

  useEffect(() => {
    if (!done || handle === null || releasedRef.current) return;
    releasedRef.current = true;
    const raf = requestAnimationFrame(() => {
      advance(Date.now());
      continueRender(handle);
    });
    return () => cancelAnimationFrame(raf);
  }, [done, tex, handle, advance]);

  if (!tex) return null;
  return (
    <mesh position={[0, 0, 0.02]}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={tex} transparent alphaTest={0.05} side={THREE.DoubleSide} />
    </mesh>
  );
};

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

function makeTalismanTexture(bg: string, ink: string, text?: string): THREE.CanvasTexture {
  const w = 384;
  const h = 896;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx) {
    // Warm aged golden mulberry-paper base (no waffle/fabric grid)
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, bg || "#F5D061");
    grad.addColorStop(0.5, "#EFC146");
    grad.addColorStop(1, "#DFA62C");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle organic mulberry-paper fibers & aged edge vignette
    ctx.strokeStyle = "rgba(130, 82, 18, 0.08)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 42; i++) {
      const fy = (i * 23) % h;
      ctx.beginPath();
      ctx.moveTo(0, fy);
      ctx.bezierCurveTo(w * 0.3, fy + ((i % 3) - 1) * 8, w * 0.7, fy - ((i % 3) - 1) * 8, w, fy + 3);
      ctx.stroke();
    }
    const edgeGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.25, w * 0.5, h * 0.5, h * 0.58);
    edgeGrad.addColorStop(0, "rgba(0,0,0,0)");
    edgeGrad.addColorStop(1, "rgba(92, 52, 10, 0.24)");
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(0, 0, w, h);

    // Traditional crimson double-line talisman border + corner fretwork
    const red = ink || "#A61C1C";
    ctx.strokeStyle = red;
    ctx.lineWidth = 10;
    ctx.strokeRect(24, 26, w - 48, h - 52);
    ctx.lineWidth = 4;
    ctx.strokeRect(40, 42, w - 80, h - 84);

    // Decorative corner brackets
    const cs = 26;
    for (const [cx, cy, sx, sy] of [
      [40, 42, 1, 1],
      [w - 40, 42, -1, 1],
      [40, h - 42, 1, -1],
      [w - 40, h - 42, -1, -1],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + sy * cs);
      ctx.lineTo(cx + sx * cs, cy + sy * cs);
      ctx.lineTo(cx + sx * cs, cy);
      ctx.stroke();
    }

    // Ornate sacred cloud/lotus header motif (top of talisman)
    ctx.fillStyle = red;
    ctx.beginPath();
    ctx.arc(w * 0.5, 92, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - 88, 108);
    ctx.quadraticCurveTo(w * 0.5 - 48, 70, w * 0.5, 92);
    ctx.quadraticCurveTo(w * 0.5 + 48, 70, w * 0.5 + 88, 108);
    ctx.stroke();

    // Vertical crimson brush calligraphy: authentic Six-Syllable Buddhist Mantra ("唵嘛呢叭咪吽")
    const chars = (text && text.trim().length > 0 ? text.trim() : "唵嘛呢叭咪吽").split("");
    ctx.fillStyle = red;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const startY = 186;
    const endY = 735;
    const step = chars.length > 1 ? (endY - startY) / (chars.length - 1) : 0;
    const fontSize = Math.min(92, Math.max(54, Math.floor(540 / Math.max(4, chars.length))));
    ctx.font = `900 ${fontSize}px "Songti SC", "STSong", "Noto Serif CJK SC", "Hiragino Mincho ProN", serif`;
    chars.forEach((ch, idx) => {
      const cy = chars.length === 1 ? (startY + endY) * 0.5 : startY + idx * step;
      // Subtle brush shadow for ink depth
      ctx.fillStyle = "rgba(80, 12, 12, 0.22)";
      ctx.fillText(ch, w * 0.5 + 2, cy + 2);
      ctx.fillStyle = red;
      ctx.fillText(ch, w * 0.5, cy);
    });

    // Vermilion square Buddhist seal stamp (yinzhang) at bottom
    const stampSize = 68;
    const sx = w * 0.5 - stampSize / 2;
    const sy = h - 122;
    ctx.fillStyle = "#B8221D";
    ctx.fillRect(sx, sy, stampSize, stampSize);
    ctx.strokeStyle = "#F5D061";
    ctx.lineWidth = 4;
    ctx.strokeRect(sx + 7, sy + 7, stampSize - 14, stampSize - 14);
    ctx.beginPath();
    ctx.moveTo(w * 0.5, sy + 12);
    ctx.lineTo(w * 0.5, sy + stampSize - 12);
    ctx.moveTo(sx + 12, sy + stampSize * 0.5);
    ctx.lineTo(sx + stampSize - 12, sy + stampSize * 0.5);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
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

const matTexCache = new Map<string, THREE.CanvasTexture>();

function getProceduralMaterialTex(kind: NonNullable<SetPiecePartSpec["material"]>, color: string): THREE.CanvasTexture | null {
  if (kind === "fur" || kind === "feather" || kind === "scales") return getOrganicTexture(kind, color);
  if (kind === "tissue") return getTissueTexture(color);
  if (kind === "membrane") return getMembraneTexture(color);
  if (typeof document === "undefined") return null;
  if (kind === "roof-tile") return getRoofTexture("tile", color);
  if (kind === "thatch") return getRoofTexture("thatch", color);
  if (kind === "brick") return getBuildingWallTexture("brick", color);
  if (kind === "stucco" || kind === "plaster") return getBuildingWallTexture("stucco", color);
  if (
    kind === "matte" ||
    kind === "water" ||
    kind === "rock" ||
    kind === "bark" ||
    kind === "asphalt" ||
    kind === "snow" ||
    kind === "sand" ||
    kind === "foliage" ||
    kind === "ceramic" ||
    kind === "plastic"
  ) {
    return null;
  }
  const key = `${kind}:${color}`;
  const hit = matTexCache.get(key);
  if (hit) return hit;

  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);

  if (kind === "wood") {
    ctx.fillStyle = "rgba(29,29,31,0.16)";
    for (let y = 0; y < size; y += 24) ctx.fillRect(0, y, size, 2);
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    for (let y = 6; y < size; y += 24) ctx.fillRect(0, y, size, 3);
  } else if (kind === "stone") {
    ctx.strokeStyle = "rgba(29,29,31,0.18)";
    ctx.lineWidth = 3;
    for (let row = 0; row < 4; row++) {
      const y = row * 32;
      ctx.strokeRect(0, y, size, 32);
      const off = (row % 2) * 32;
      for (let x = off; x < size; x += 64) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 32); ctx.stroke();
      }
    }
  } else if (kind === "fabric") {
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    for (let i = 0; i < size; i += 8) {
      ctx.fillRect(i, 0, 2, size);
      ctx.fillRect(0, i, size, 2);
    }
  } else if (kind === "metal") {
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, "rgba(255,255,255,0.32)");
    g.addColorStop(0.28, "rgba(255,255,255,0.06)");
    g.addColorStop(0.52, "rgba(255,255,255,0.26)");
    g.addColorStop(0.7, "rgba(0,0,0,0.08)");
    g.addColorStop(1, "rgba(0,0,0,0.22)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    // Crisp cartoon diagonal specular band
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.beginPath();
    ctx.moveTo(size * 0.15, 0);
    ctx.lineTo(size * 0.34, 0);
    ctx.lineTo(0, size * 0.34);
    ctx.lineTo(0, size * 0.15);
    ctx.closePath();
    ctx.fill();
  } else if (kind === "glass") {
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, "rgba(255,255,255,0.38)");
    g.addColorStop(0.45, "rgba(255,255,255,0.08)");
    g.addColorStop(1, "rgba(186,230,253,0.18)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = "rgba(255,255,255,0.52)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(size * 0.18, size * 0.82);
    ctx.lineTo(size * 0.82, size * 0.18);
    ctx.moveTo(size * 0.42, size * 0.88);
    ctx.lineTo(size * 0.88, size * 0.42);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  matTexCache.set(key, tex);
  return tex;
}

function makeWedgeGeo(w: number, h: number, d: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, -h / 2);
  s.lineTo(w / 2, -h / 2);
  s.lineTo(-w / 2, h / 2);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d / 2);
  return geo;
}

function makeGableRoofGeo(w: number, h: number, d: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, -h / 2);
  s.lineTo(0, h / 2);
  s.lineTo(w / 2, -h / 2);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d / 2);
  return geo;
}

function makeRoundedBoxGeo(w: number, h: number, d: number, bevel = 0.08): THREE.ExtrudeGeometry {
  const b = Math.min(bevel, w * 0.28, h * 0.28, d * 0.28);
  const iw = Math.max(0.01, w - b * 2);
  const ih = Math.max(0.01, h - b * 2);
  const id = Math.max(0.01, d - b * 2);
  const hw = iw / 2;
  const hh = ih / 2;
  const r = Math.min(b, hw, hh);
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: id,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -id / 2);
  return geo;
}

function makeHipRoofGeo(w: number, h: number, d: number, ridgeFrac = 0.55): THREE.BufferGeometry {
  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;
  const rh = hw * Math.max(0.05, Math.min(0.95, ridgeFrac));
  // 4 base corners + 2 ridge endpoints
  const positions = new Float32Array([
    -hw, -hh,  hd, // 0 front-left
     hw, -hh,  hd, // 1 front-right
     hw, -hh, -hd, // 2 back-right
    -hw, -hh, -hd, // 3 back-left
    -rh,  hh,   0, // 4 left ridge
     rh,  hh,   0, // 5 right ridge
  ]);
  const indices = [
    // front slope
    0, 1, 5, 0, 5, 4,
    // back slope
    2, 3, 4, 2, 4, 5,
    // left hip
    3, 0, 4,
    // right hip
    1, 2, 5,
    // bottom cap
    0, 3, 2, 0, 2, 1,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  const nonIndexed = geo.toNonIndexed();
  geo.dispose();
  nonIndexed.computeVertexNormals();
  return nonIndexed;
}

function makeCurvedRoofGeo(w: number, h: number, d: number): THREE.ExtrudeGeometry {
  // Sweeping concave pagoda / traditional East/SE Asian roof with gently upturned eaves
  const hw = w / 2;
  const hh = h / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw, -hh + h * 0.14);
  s.quadraticCurveTo(-hw * 0.42, -hh + h * 0.1, 0, hh);
  s.quadraticCurveTo(hw * 0.42, -hh + h * 0.1, hw, -hh + h * 0.14);
  s.lineTo(hw * 0.94, -hh);
  s.lineTo(-hw * 0.94, -hh);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d / 2);
  return geo;
}

function makeStairsGeo(w: number, h: number, d: number, steps = 5): THREE.ExtrudeGeometry {
  // Stepped staircase ascending from front (+d/2, -h/2) to back (-d/2, +h/2) across width w
  const n = Math.max(2, Math.min(16, Math.round(steps)));
  const s = new THREE.Shape();
  const hd = d / 2;
  const hh = h / 2;
  s.moveTo(-hd, -hh);
  s.lineTo(hd, -hh);
  for (let i = 0; i < n; i++) {
    const zStart = hd - (i / n) * d;
    const zEnd = hd - ((i + 1) / n) * d;
    const yTop = -hh + ((i + 1) / n) * h;
    s.lineTo(zStart, yTop);
    s.lineTo(zEnd, yTop);
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
  geo.translate(0, 0, -w / 2);
  geo.rotateY(Math.PI / 2);
  return geo;
}

/** The plain geometry of a basic shape (rounded where hard-edged), or null for shapes with their own model. */
function basicGeometry(part: SetPiecePartSpec, custom: THREE.BufferGeometry | null): THREE.BufferGeometry[] | null {
  const [w, h, d] = part.size;
  const step = Math.max(0.18, Math.max(w, h, d) / 16);
  const box = (bw: number, bh: number, bd: number, radius: number) => roundedBox(bw, bh, bd, radius, step);
  switch (part.shape) {
    case "box": return [box(w, h, d, 0.032)];
    case "rounded-box": return part.organicPreset ? [custom!] : [box(w, h, d, part.bevel ?? 0.05)];
    case "cylinder":
      return [Math.min(w, h) >= 0.05
        ? getChamferedCylinderGeometry((w / 2) * (part.topScale ?? 1), w / 2, h, 20)
        : new THREE.CylinderGeometry((w / 2) * (part.topScale ?? 1), w / 2, h, 20)];
    case "cone": return [Math.min(w, h) >= 0.06 ? getChamferedConeGeometry(w / 2, h, 18) : new THREE.ConeGeometry(w / 2, h, 16)];
    case "pyramid": return [new THREE.ConeGeometry(w * 0.707, h, 4).rotateY(Math.PI / 4)];
    case "sphere": return [new THREE.SphereGeometry(w / 2, 24, 18).scale(1, h / Math.max(0.01, w), d / Math.max(0.01, w))];
    case "dome": return [new THREE.SphereGeometry(w / 2, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, h / Math.max(0.01, w / 2), d / Math.max(0.01, w))];
    case "capsule": return [new THREE.CapsuleGeometry(w / 2, Math.max(0.01, h - w), 8, 16)];
    case "torus": return [new THREE.TorusGeometry(w / 2, Math.max(0.02, h / 2), 12, 24, Math.PI * 2 * Math.min(1, Math.max(0.1, d)))];
    case "ring": return [new THREE.TorusGeometry(Math.max(0.05, w / 2), Math.max(0.02, Math.min(h / 2, w * 0.2)), 14, 32)];
    case "arch":
      return [
        box(w * 0.24, h, d, 0.03).translate(-w * 0.36, 0, 0),
        box(w * 0.24, h, d, 0.03).translate(w * 0.36, 0, 0),
        box(w, h * 0.2, d, 0.03).translate(0, h * 0.42, 0),
      ];
    case "wedge": case "gable-roof": case "hip-roof": case "curved-roof": case "stairs":
    case "prism": case "extrude-path": case "lathe": case "tube": case "boat-hull":
      return custom ? [custom] : null;
    default: return null;
  }
}

const contextCache = new WeakMap<SetPiecePartSpec[], Map<string, PartContext[]>>();

/** Shading context for each hand-built part of a piece, worked out once rather than on every frame. */
export function partContexts(parts: SetPiecePartSpec[], scale: number, night?: boolean): PartContext[] {
  const byLook = contextCache.get(parts) ?? contextCache.set(parts, new Map()).get(parts)!;
  const look = `${scale}:${night ? 1 : 0}`;
  const hit = byLook.get(look);
  if (hit) return hit;
  const matrix = (p: SetPiecePartSpec) =>
    new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(p.rotX ?? 0, p.rotY ?? 0, p.rotZ ?? 0)).setPosition(...p.pos);
  const floor = Math.min(...parts.map(p => p.pos[1] - p.size[1] / 2));
  const height = Math.max(...parts.map(p => p.pos[1] + p.size[1] / 2)) - floor;
  const boxes = parts.map(p =>
    p.shape === "box" || p.shape === "rounded-box"
      ? new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(), new THREE.Vector3(...p.size)).applyMatrix4(matrix(p))
      : null,
  );
  const made = parts.map((p, i) => {
    const lower = new THREE.Matrix4().makeTranslation(0, -floor, 0);
    const neighbours = boxes.filter((b, j): b is THREE.Box3 => j !== i && b !== null).map(b => b.clone().applyMatrix4(lower));
    const toObject = lower.multiply(matrix(p));
    return { toObject, neighbours, height, scale, night, key: JSON.stringify([height, scale, toObject.elements, neighbours]) };
  });
  byLook.set(look, made);
  return made;
}

const SetPiecePart: React.FC<{ part: SetPiecePartSpec; pct: number; tSec: number; context: PartContext }> = ({ part, pct, tSec, context }) => {
  const [w, h, d] = part.size;
  const matKind = part.material ?? "matte";
  const opacity = part.opacity ?? (matKind === "glass" || matKind === "membrane" ? 0.42 : matKind === "water" ? 0.72 : 1);
  const isTransparent = opacity < 0.99;
  const outline = part.inkOutline !== false && !isTransparent;

  const signTex = useMemo(
    () => (part.shape === "sign" && part.text ? makeSignTexture(part.text, part.color) : null),
    [part.shape, part.text, part.color],
  );
  const talismanTex = useMemo(
    () => (part.shape === "talisman" ? makeTalismanTexture(part.color, part.secondaryColor ?? "#A61C1C", part.text) : null),
    [part.shape, part.color, part.secondaryColor, part.text],
  );
  const coinTex = useMemo(
    () => (part.shape === "coin" ? getCoinTextures(part.coinMotif ?? "generic", part.color, part.text) : null),
    [part.shape, part.coinMotif, part.color, part.text],
  );
  const { look, shadingMode, worldUvScale } = useRenderStyle();
  const useWorldUv = worldUvScale ?? true;
  const sealTex = useMemo(
    () => (part.shape === "seal" && !part.image ? getSealTexture(part.sealMotif ?? "eagle", part.color, part.sealAccent ?? "#1B365D", part.text ?? "", part.sealSubtitle ?? "") : null),
    [part.shape, part.image, part.sealMotif, part.color, part.sealAccent, part.text, part.sealSubtitle],
  );
  const sealBumpTex = useMemo(
    () => (part.shape === "seal" && !part.image && shadingMode === "pbr" ? getSealBumpTexture(part.sealMotif ?? "eagle", part.text ?? "", part.sealSubtitle ?? "") : null),
    [part.shape, part.image, shadingMode, part.sealMotif, part.text, part.sealSubtitle],
  );
  const screenLinesKey = part.screenLines?.join("||") ?? "";
  const screenTex = useMemo(
    () =>
      part.shape === "screen"
        ? getScreenTexture(
            part.screenMotif ?? "generic",
            part.color,
            part.screenAccent ?? part.emissive ?? "#2A9D8F",
            part.text ?? "",
            part.screenLines ?? [],
            w / Math.max(0.05, h),
            part.screenSubject,
          )
        : null,
    [part.shape, part.screenMotif, part.screenSubject, part.color, part.screenAccent, part.emissive, part.text, screenLinesKey, w, h],
  );
  const paintingTex = useMemo(
    () =>
      part.shape === "painting"
        ? getPaintingTexture(
            part.paintingMotif ?? "landscape",
            part.paintingStyle ?? "fresco",
            part.color,
            part.text ?? "",
          )
        : null,
    [part.shape, part.paintingMotif, part.paintingStyle, part.color, part.text],
  );
  const matTex = useMemo(
    () => getProceduralMaterialTex(matKind, part.color),
    [matKind, part.color],
  );

  const customGeo = useMemo(() => {
    const bevelOpt = part.bevel
      ? { bevelEnabled: true, bevelThickness: part.bevel, bevelSize: part.bevel, bevelSegments: 4 }
      : { bevelEnabled: false };
    if (part.organicPreset) {
      return getOrganicMeshGeometry(part.organicPreset, [w, h, d], Math.round((part.pos[0] * 13 + part.pos[2] * 31) * 10));
    }
    if (part.shape === "rounded-box") {
      return getBeveledBoxGeometry(w, h, d, part.bevel ?? 0.05, useWorldUv);
    }
    if (part.shape === "wedge") return makeWedgeGeo(w, h, d);
    if (part.shape === "gable-roof") {
      return shadingMode === "pbr" ? getBeveledGableRoofGeometry(w, h, d, useWorldUv) : makeGableRoofGeo(w, h, d);
    }
    if (part.shape === "hip-roof") return makeHipRoofGeo(w, h, d, part.topScale ?? 0.55);
    if (part.shape === "curved-roof") return makeCurvedRoofGeo(w, h, d);
    if (part.shape === "stairs") {
      return shadingMode === "pbr" ? getBeveledStairsGeometry(w, h, d, part.steps ?? 5, useWorldUv) : makeStairsGeo(w, h, d, part.steps ?? 5);
    }
    if (part.shape === "prism" && part.points && part.points.length >= 3) {
      const s = new THREE.Shape();
      part.points.forEach(([px, py], i) => (i === 0 ? s.moveTo(px, py) : s.lineTo(px, py)));
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: d, ...bevelOpt });
      geo.translate(0, 0, -d / 2);
      if (useWorldUv) scaleBoxUvs(geo, 1.0);
      return geo;
    }
    if (part.shape === "extrude-path" && part.path) {
      const s = parsePath2D(part.path, 12);
      if (!s) return null;
      const geo = new THREE.ExtrudeGeometry(s, { depth: d, ...bevelOpt });
      geo.translate(0, 0, -d / 2);
      if (useWorldUv) scaleBoxUvs(geo, 1.0);
      return geo;
    }
    if (part.shape === "lathe" && part.lathePreset) {
      return getLathePresetGeometry(part.lathePreset, w / 2, h);
    }
    if (part.shape === "lathe" && part.points && part.points.length >= 3) {
      const pts = part.points.map(([r, y]) => new THREE.Vector2(Math.max(0, r), y));
      return new THREE.LatheGeometry(pts, 18);
    }
    if (part.shape === "tube" && part.points3d && part.points3d.length >= 2) {
      const curve = new THREE.CatmullRomCurve3(part.points3d.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      return new THREE.TubeGeometry(curve, 24, Math.max(0.02, w / 2), 10, false);
    }
    if (part.shape === "boat-hull") {
      return getBoatHullGeometry({
        style: part.hullStyle ?? "skiff",
        length: w,
        height: h,
        beam: d,
        hollow: part.hollow,
      });
    }
    return null;
  }, [part.shape, part.organicPreset, part.lathePreset, part.hullStyle, part.hollow, part.pos, w, h, d, part.points, part.points3d, part.path, part.topScale, part.bevel, part.steps, shadingMode, useWorldUv]);

  const anim = evaluateSetPiecePartAnimate(part, pct, tSec);

  const realistic = look === "realistic";
  // The realistic surfaces draw their own grain, sharper than a painted picture of it.
  const partTex = realistic && patternFor(matKind) ? null : matTex;
  const surface = realistic || isTransparent || anim.colorShifted ? null : surfaceFor(part.material);
  const basics = useMemo(
    () => (surface ? basicGeometry(part, customGeo) : null),
    [surface, part.shape, part.size, part.topScale, part.bevel, part.organicPreset, customGeo], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const renderMaterial = () => {
    const common = {
      color: anim.colorShifted ? anim.color : partTex ? "#FFFFFF" : anim.color,
      finish: part.finish,
      map: anim.colorShifted ? undefined : (partTex ?? undefined),
      transparent: isTransparent,
      opacity,
      ...(anim.emissive ? { emissive: anim.emissive, emissiveIntensity: anim.emissiveIntensity } : {}),
    };
    if (matKind === "membrane") {
      return (
        <SurfaceMaterial
          kind="membrane"
          {...common}
          emissive={anim.emissive ?? part.color}
          emissiveIntensity={anim.emissive ? anim.emissiveIntensity : 0.24}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      );
    }
    if (matKind === "metal" || matKind === "glass" || matKind === "water") {
      return (
        <SurfaceMaterial
          kind={matKind}
          {...common}
          side={isTransparent ? THREE.DoubleSide : THREE.FrontSide}
        />
      );
    }
    return <SurfaceMaterial kind={matKind} {...common} proceduralMaps={true} />;
  };

  const body = (
    <>
      {part.organicPreset && customGeo && (
        <mesh geometry={customGeo} castShadow={!isTransparent} receiveShadow>
          {renderMaterial()}
        </mesh>
      )}

      {!part.organicPreset && part.shape === "box" && (() => {
        const useBevel = shadingMode === "pbr" && Math.min(w, h, d) >= 0.04;
        return (
          <mesh castShadow={!isTransparent} receiveShadow geometry={useBevel ? getBeveledBoxGeometry(w, h, d, 0.032, useWorldUv) : undefined}>
            {!useBevel && <boxGeometry args={[w, h, d]} />}
            {renderMaterial()}
          </mesh>
        );
      })()}

      {!part.organicPreset && part.shape === "cylinder" && (() => {
        const useChamfer = shadingMode === "pbr" && Math.min(w, h) >= 0.05;
        return (
          <mesh
            castShadow={!isTransparent}
            receiveShadow
            geometry={useChamfer ? getChamferedCylinderGeometry((w / 2) * (part.topScale ?? 1), w / 2, h, 20) : undefined}
          >
            {!useChamfer && <cylinderGeometry args={[(w / 2) * (part.topScale ?? 1), w / 2, h, 20]} />}
            {renderMaterial()}
          </mesh>
        );
      })()}

      {!part.organicPreset && part.shape === "cone" && (() => {
        const useChamfer = shadingMode === "pbr" && Math.min(w, h) >= 0.06;
        return (
          <mesh
            castShadow={!isTransparent}
            receiveShadow
            geometry={useChamfer ? getChamferedConeGeometry(w / 2, h, 18) : undefined}
          >
            {!useChamfer && <coneGeometry args={[w / 2, h, 16]} />}
            {renderMaterial()}
          </mesh>
        );
      })()}

      {part.shape === "pyramid" && (
        <mesh castShadow={!isTransparent} receiveShadow rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[w * 0.707, h, 4]} />
          {renderMaterial()}
        </mesh>
      )}

      {part.shape === "sphere" && (
        <mesh castShadow={!isTransparent} receiveShadow scale={[1, h / Math.max(0.01, w), d / Math.max(0.01, w)]}>
          <sphereGeometry args={[w / 2, 18, 14]} />
          {renderMaterial()}
        </mesh>
      )}

      {part.shape === "dome" && (
        <mesh castShadow={!isTransparent} receiveShadow scale={[1, h / Math.max(0.01, w / 2), d / Math.max(0.01, w)]}>
          <sphereGeometry args={[w / 2, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
          {renderMaterial()}
        </mesh>
      )}

      {part.shape === "capsule" && (
        <mesh castShadow={!isTransparent} receiveShadow>
          <capsuleGeometry args={[w / 2, Math.max(0.01, h - w), 8, 16]} />
          {renderMaterial()}
        </mesh>
      )}

      {part.shape === "torus" && (
        <mesh castShadow={!isTransparent} receiveShadow>
          <torusGeometry args={[w / 2, Math.max(0.02, h / 2), 12, 24, Math.PI * 2 * Math.min(1, Math.max(0.1, d))]} />
          {renderMaterial()}
        </mesh>
      )}

      {part.shape === "ring" && (
        <mesh castShadow={!isTransparent} receiveShadow>
          <torusGeometry args={[Math.max(0.05, w / 2), Math.max(0.02, Math.min(h / 2, w * 0.2)), 14, 32]} />
          {renderMaterial()}
        </mesh>
      )}

      {(part.shape === "rounded-box" || part.shape === "wedge" || part.shape === "gable-roof" || part.shape === "hip-roof" || part.shape === "curved-roof" || part.shape === "stairs" || part.shape === "prism" || part.shape === "extrude-path" || part.shape === "lathe" || part.shape === "tube" || part.shape === "boat-hull") && customGeo && (
        <mesh geometry={customGeo} castShadow={!isTransparent} receiveShadow>
          {renderMaterial()}
        </mesh>
      )}

      {part.shape === "arch" && (
        <group>
          <mesh position={[-w * 0.36, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.24, h, d]} />
            {renderMaterial()}
          </mesh>
          <mesh position={[w * 0.36, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[w * 0.24, h, d]} />
            {renderMaterial()}
          </mesh>
          <mesh position={[0, h * 0.42, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, h * 0.2, d]} />
            {renderMaterial()}
          </mesh>
        </group>
      )}

      {part.shape === "sign" && (
        <mesh castShadow receiveShadow>
          <boxGeometry args={[w, h, Math.max(0.08, d)]} />
          {signTex ? (
            <SurfaceMaterial kind="paper" color="#FFFFFF" map={signTex} proceduralMaps={false} />
          ) : (
            renderMaterial()
          )}
        </mesh>
      )}

      {part.shape === "talisman" && (
        <group>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[w, h, Math.max(0.025, d)]} />
            {talismanTex ? (
              <SurfaceMaterial kind="paper" color="#FFFFFF" map={talismanTex} proceduralMaps={false} />
            ) : (
              renderMaterial()
            )}
          </mesh>
          {/* Small crimson wax/wooden seal pin at the top of the talisman */}
          <mesh position={[0, h * 0.48, Math.max(0.025, d) * 0.5 + 0.01]} castShadow>
            <boxGeometry args={[w * 0.28, h * 0.045, 0.03]} />
            <meshStandardMaterial {...made("wood")} color="#8F2620" roughness={0.65} metalness={0.1} />
          </mesh>
        </group>
      )}

      {part.shape === "screen" && (
        <group>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[w, h, Math.max(0.02, d)]} />
            <meshStandardMaterial {...made("plastic")} color="#1B1F26" roughness={0.75} metalness={0.15} />
          </mesh>
          <mesh position={[0, 0, Math.max(0.02, d) / 2 + 0.004]} userData={screenTex ? SCREEN : {}}>
            <planeGeometry args={[w * 0.96, h * 0.94]} />
            {screenTex ? (
              <meshBasicMaterial map={screenTex} toneMapped={false} />
            ) : (
              renderMaterial()
            )}
          </mesh>
        </group>
      )}

      {part.shape === "painting" && (
        <group>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[w, h, Math.max(0.04, d)]} />
            <meshStandardMaterial {...made("wood")}
              color={part.paintingStyle === "oil" || part.paintingStyle === "icon" ? "#9C7B38" : "#8F8575"}
              roughness={part.paintingStyle === "oil" || part.paintingStyle === "icon" ? 0.38 : 0.88}
              metalness={part.paintingStyle === "oil" || part.paintingStyle === "icon" ? 0.45 : 0.04}
            />
          </mesh>
          <mesh position={[0, 0, Math.max(0.04, d) / 2 + 0.005]}>
            <planeGeometry args={[w * 0.94, h * 0.92]} />
            {paintingTex ? (
              <meshStandardMaterial {...made("fabric")} map={paintingTex} roughness={part.paintingStyle === "oil" ? 0.42 : 0.92} metalness={0.02} />
            ) : (
              renderMaterial()
            )}
          </mesh>
        </group>
      )}

      {part.shape === "coin" && (
        <group>
          {/* Smooth 64-segment hammered metallic coin rim */}
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[w / 2, w / 2, Math.max(0.04, d), 64, 1, true]} />
            <meshStandardMaterial {...made("metal")}
              color={anim.color}
              roughness={0.32}
              metalness={0.82}
              {...(anim.emissive ? { emissive: anim.emissive, emissiveIntensity: anim.emissiveIntensity * 0.45 } : {})}
            />
          </mesh>
          {/* Front embossed coin face (+Z) */}
          <mesh position={[0, 0, Math.max(0.04, d) / 2]} castShadow receiveShadow>
            <circleGeometry args={[w / 2, 64]} />
            <meshStandardMaterial {...made("metal")}
              color="#FFFFFF"
              map={coinTex?.map}
              bumpMap={coinTex?.bumpMap}
              bumpScale={0.055}
              roughness={0.30}
              metalness={0.76}
              {...(anim.emissive ? { emissive: anim.emissive, emissiveIntensity: anim.emissiveIntensity * 0.28 } : {})}
            />
          </mesh>
          {/* Back embossed coin face (-Z) */}
          <mesh position={[0, 0, -Math.max(0.04, d) / 2]} rotation={[0, Math.PI, 0]} castShadow receiveShadow>
            <circleGeometry args={[w / 2, 64]} />
            <meshStandardMaterial {...made("metal")}
              color="#FFFFFF"
              map={coinTex?.map}
              bumpMap={coinTex?.bumpMap}
              bumpScale={0.055}
              roughness={0.30}
              metalness={0.76}
              {...(anim.emissive ? { emissive: anim.emissive, emissiveIntensity: anim.emissiveIntensity * 0.28 } : {})}
            />
          </mesh>
        </group>
      )}

      {part.shape === "seal" && part.image && <SealImagePlane imageFile={part.image} width={w} height={h} />}
      {part.shape === "seal" && !part.image && (() => {
        const isWax = part.sealMotif === "wax";
        const sealDepth = Math.max(0.05, d);
        const rimTube = Math.min(0.04, Math.max(0.012, w * 0.022));
        const faceMat = shadingMode === "pbr" ? (
          <meshPhysicalMaterial {...made(isWax ? "matte" : "metal")}
            map={sealTex ?? undefined}
            bumpMap={sealBumpTex ?? undefined}
            bumpScale={isWax ? 0.05 : 0.035}
            metalness={isWax ? 0.04 : 0.52}
            roughness={isWax ? 0.48 : 0.32}
            clearcoat={isWax ? 0.28 : 0.65}
            clearcoatRoughness={isWax ? 0.35 : 0.18}
            envMapIntensity={isWax ? 0.65 : 1.15}
            {...(isWax ? { transparent: true, alphaTest: 0.1 } : {})}
          />
        ) : (
          <meshBasicMaterial map={sealTex ?? undefined} transparent={isWax} {...(isWax ? { alphaTest: 0.1 } : {})} />
        );
        return (
          <group>
            {/* Smooth 64-segment metallic gold or matte-wax seal edge */}
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[w / 2, w / 2, sealDepth, 64, 1, true]} />
              <meshStandardMaterial {...made(isWax ? "matte" : "metal")}
                color={isWax && anim.color === "#E9C46A" ? "#7F1D1D" : anim.color}
                roughness={isWax ? 0.52 : 0.3}
                metalness={isWax ? 0.04 : 0.8}
                envMapIntensity={isWax ? 0.6 : 1.2}
                {...(anim.emissive ? { emissive: anim.emissive, emissiveIntensity: anim.emissiveIntensity * 0.4 } : {})}
              />
            </mesh>
            {/* Sculpted 3D metallic torus bezel rings framing front & back faces */}
            {!isWax && (
              <>
                <mesh position={[0, 0, sealDepth / 2]} castShadow receiveShadow>
                  <torusGeometry args={[w / 2 - rimTube * 0.3, rimTube, 12, 64]} />
                  <meshPhysicalMaterial {...made("brushed-metal")} color={anim.color} metalness={0.82} roughness={0.26} clearcoat={0.5} clearcoatRoughness={0.18} envMapIntensity={1.25} />
                </mesh>
                <mesh position={[0, 0, -sealDepth / 2]} castShadow receiveShadow>
                  <torusGeometry args={[w / 2 - rimTube * 0.3, rimTube, 12, 64]} />
                  <meshPhysicalMaterial {...made("brushed-metal")} color={anim.color} metalness={0.82} roughness={0.26} clearcoat={0.5} clearcoatRoughness={0.18} envMapIntensity={1.25} />
                </mesh>
              </>
            )}
            {/* Front illustrated heraldic seal face (+Z) */}
            <mesh position={[0, 0, sealDepth / 2 + 0.002]} castShadow receiveShadow>
              <circleGeometry args={[w / 2, 64]} />
              {faceMat}
            </mesh>
            {/* Back illustrated heraldic seal face (-Z) */}
            <mesh position={[0, 0, -sealDepth / 2 - 0.002]} rotation={[0, Math.PI, 0]} castShadow receiveShadow>
              <circleGeometry args={[w / 2, 64]} />
              {faceMat}
            </mesh>
          </group>
        );
      })()}

      {part.shape === "shoe" && (
        (() => {
          const shoe = shoeLayout([w, h, d], part.rotY);
          return (
            // The shoe stands on the bottom of the authored box.
            <group position={[0, (shoe.size[1] - h) / 2, 0]} rotation={[0, shoe.yaw, 0]}>
              <Shoe3D size={shoe.size} color={anim.color} kind={part.material === "wood" ? "clog" : "leather"} />
            </group>
          );
        })()
      )}

      {part.shape === "drum" && (
        <Drum3D size={[w, h, d]} color={anim.color} />
      )}

      {part.shape === "starfruit" && (
        <Starfruit3D size={[w, h, d]} />
      )}

      {part.shape === "grain-stalk" && (
        <GrainStalk3D size={[w, h, d]} color={anim.color} grainStyle={part.grainStyle} />
      )}

      {isSmallObjectShape(part.shape) && (
        <SmallObjects3D
          shape={part.shape}
          size={[w, h, d]}
          color={anim.color}
          secondaryColor={part.secondaryColor}
          labelText={part.text}
          material={part.material}
          finish={part.finish}
          inkOutline={part.inkOutline !== false}
        />
      )}

      {part.shape === "grain-patch" && (
        <GrainPatch3D size={[w, h, d]} color={anim.color} grainStyle={part.grainStyle} frame={tSec * 30} />
      )}

      {part.shape === "crocodile" && (
        <Crocodile3D size={[w, h, d]} color={anim.color} frame={tSec * 30} creatureState={part.creatureState} />
      )}

      {part.shape === "crocodile-skeleton" && (
        <CrocodileSkeleton3D size={[w, h, d]} color={anim.color} />
      )}

      {part.shape === "portal-doors" && (() => {
        const frameThick = Math.max(0.14, Math.min(w, h) * 0.09);
        const innerW = Math.max(0.4, w - frameThick * 2);
        const innerH = Math.max(0.6, h - frameThick);
        const leafW = innerW / 2 - 0.02;
        const leafD = Math.max(0.08, d * 0.45);
        const hingeAng = portalDoorAngleRad(pct, {
          openAtPct: part.openAtPct,
          openDurationPct: part.openDurationPct,
          openAngleDeg: part.openAngleDeg,
        });
        const frameColor = part.secondaryColor ?? "#5C544B";
        const leafColor = anim.color;
        const accentColor = "#C99A49";
        return (
          <group>
            {/* Left & right stone/wood jambs + top lintel */}
            <mesh position={[-w / 2 + frameThick / 2, 0, 0]} castShadow receiveShadow>
              <boxGeometry args={[frameThick, h, d]} />
              <SurfaceMaterial color={frameColor} kind="stone" />
            </mesh>
            <mesh position={[w / 2 - frameThick / 2, 0, 0]} castShadow receiveShadow>
              <boxGeometry args={[frameThick, h, d]} />
              <SurfaceMaterial color={frameColor} kind="stone" />
            </mesh>
            <mesh position={[0, h / 2 - frameThick / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[w + frameThick * 0.4, frameThick, d * 1.15]} />
              <SurfaceMaterial color={frameColor} kind="stone" />
            </mesh>
            {/* Left hinged door leaf */}
            <group position={[-innerW / 2, -frameThick / 2, 0]} rotation={[0, -hingeAng, 0]}>
              <mesh position={[leafW / 2, 0, 0]} castShadow receiveShadow>
                <boxGeometry args={[leafW, innerH, leafD]} />
                <SurfaceMaterial color={leafColor} kind={part.material ?? "wood"} />
              </mesh>
              <mesh position={[leafW * 0.82, 0, leafD / 2 + 0.03]} castShadow>
                <torusGeometry args={[Math.min(0.11, leafW * 0.14), 0.022, 8, 16]} />
                <SurfaceMaterial color={accentColor} kind="metal" />
              </mesh>
            </group>
            {/* Right hinged door leaf */}
            <group position={[innerW / 2, -frameThick / 2, 0]} rotation={[0, hingeAng, 0]}>
              <mesh position={[-leafW / 2, 0, 0]} castShadow receiveShadow>
                <boxGeometry args={[leafW, innerH, leafD]} />
                <SurfaceMaterial color={leafColor} kind={part.material ?? "wood"} />
              </mesh>
              <mesh position={[-leafW * 0.82, 0, leafD / 2 + 0.03]} castShadow>
                <torusGeometry args={[Math.min(0.11, leafW * 0.14), 0.022, 8, 16]} />
                <SurfaceMaterial color={accentColor} kind="metal" />
              </mesh>
            </group>
          </group>
        );
      })()}
    </>
  );

  const shapeKey = useMemo(() => JSON.stringify([part.shape, part.size, part.topScale, part.bevel, part.steps, part.points, part.points3d, part.path, part.lathePreset, part.organicPreset, part.hullStyle, part.hollow, part.pos]), [part]);
  const wrapped = basics && surface ? (
    <DrawnPart
      geometries={basics}
      shapeKey={shapeKey}
      surface={surface}
      kind={matKind}
      color={part.color}
      finish={part.finish}
      emissive={anim.emissive}
      emissiveIntensity={anim.emissiveIntensity}
      outline={outline}
      context={context}
    />
  ) : outline ? <Inked>{body}</Inked> : body;
  const count = part.repeat?.count ?? 1;
  const [sx, sy, sz] = part.repeat?.step ?? [0, 0, 0];
  const stepRotY = part.repeat?.stepRotY ?? 0;
  const sides = part.mirrorX ? [1, -1] : [1];
  const [px0, py0, pz0] = part.pos;
  const px = px0 + anim.offset[0];
  const py = py0 + anim.offset[1];
  const pz = pz0 + anim.offset[2];
  const osc = part.oscillate
    ? Math.sin(tSec * part.oscillate.freq * Math.PI * 2 + (part.oscillate.phase ?? 0)) * part.oscillate.amp
    : 0;
  const rx = (part.rotX ?? 0) + (part.oscillate?.axis === "x" ? osc : 0) + anim.rotation[0];
  const ry = (part.rotY ?? 0) + (part.oscillate?.axis === "y" ? osc : 0) + anim.rotation[1];
  const rz = (part.rotZ ?? 0) + (part.oscillate?.axis === "z" ? osc : 0) + anim.rotation[2];
  const [pvx, pvy, pvz] = part.pivot ?? [0, 0, 0];

  return (
    <>
      {sides.map(side => (
        <group key={side} scale={[side, 1, 1]}>
          {Array.from({ length: count }, (_, ri) => (
            <group
              key={ri}
              position={[px + ri * sx + pvx, py + ri * sy + pvy, pz + ri * sz + pvz]}
              rotation={[rx, ry + ri * stepRotY, rz]}
            >
              <group position={[-pvx, -pvy, -pvz]}>
                {wrapped}
              </group>
            </group>
          ))}
        </group>
      ))}
    </>
  );
};

export interface AttachedActorTransform {
  x: number;
  y: number;
  z: number;
  jumpCrouch?: number;
  jumpPhase?: number;
  /** -1 when the actor faces left. */
  dir?: number;
}

export const SetPieces: React.FC<{
  setPieces: SetPieceSpec[];
  frame: number;
  durationFrames?: number;
  fps: number;
  revealAt: number;
  actorPositions?: ReadonlyMap<string, AttachedActorTransform>;
  /** After dark, library objects are lifted so they stay readable. */
  night?: boolean;
  /** Height of the surface under each piece, for its contact shadow (from restSetPieces). */
  supports?: (number | null)[];
}> = ({ setPieces, frame, durationFrames = 1, fps, actorPositions, night, supports }) => {
  const { look } = useRenderStyle();
  const pct = durationFrames > 1 ? frame / (durationFrames - 1) : 0;
  const tSec = frame / Math.max(1, fps);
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

        let [x, y, z] = piece.pos;
        const attached = piece.attachTo ? actorPositions?.get(piece.attachTo) : undefined;
        let rx = piece.rotX ?? 0;
        let ry = piece.rotY ?? 0;
        let rz = piece.rotZ ?? 0;
        if (attached) {
          x += attached.x;
          y += attached.y;
          z += attached.z;
          // Physics-aware compression under takeoff crouch weight and subtle forward aerodynamic bank in flight.
          if (attached.jumpCrouch && attached.jumpCrouch > 0) {
            y -= attached.jumpCrouch * 0.12;
            sy *= 1 - attached.jumpCrouch * 0.18;
          }
          if (attached.jumpPhase && attached.jumpPhase > 0) {
            rz -= attached.jumpPhase * 0.08;
          }
        }

        if (piece.anim && piece.anim.kind !== "none") {
          const amp = piece.anim.amp ?? 0.25;
          const freq = piece.anim.freq ?? 1.0;
          const phase = piece.anim.phase ?? i * 0.9;
          const axis = piece.anim.axis ?? "y";
          const w = tSec * freq * Math.PI * 2 + phase;
          if (piece.anim.kind === "bob") {
            y += Math.sin(w) * amp;
          } else if (piece.anim.kind === "sway") {
            const s = Math.sin(w) * amp;
            if (axis === "x") rx += s;
            else if (axis === "y") ry += s;
            else rz += s;
          } else if (piece.anim.kind === "spin") {
            const a = tSec * freq * Math.PI * 2 + phase;
            if (axis === "x") rx += a;
            else if (axis === "y") ry += a;
            else rz += a;
          } else if (piece.anim.kind === "orbit") {
            const rad = piece.anim.radius ?? 1.8;
            const ang = tSec * freq + phase;
            x += Math.cos(ang) * rad;
            z += Math.sin(ang) * rad * 0.72;
            ry = Math.atan2(-Math.sin(ang) * rad, Math.cos(ang) * rad * 0.72);
            rz -= 0.22; // natural bank into turn
          } else if (piece.anim.kind === "flyby") {
            x += Math.sin(ry) * tSec * (amp * 3 + 1.2);
            z += Math.cos(ry) * tSec * (amp * 3 + 1.2);
            y += Math.sin(w) * 0.12;
          }
        }

        return (
          <group
            key={`${piece.name}-${i}`}
            position={[x, y, z]}
            rotation={[rx, ry, rz]}
            scale={[sc, sy, sc]}
          >
            {(() => {
              const ex = piece.explode;
              const amount = ex ? explodeAmount(tSec, ((ex.atPct ?? 0) * Math.max(1, durationFrames - 1)) / Math.max(1, fps), ex.holdS ?? 1.5) : 0;
              const offs = explodeOffsets(piece.parts, amount, ex?.spread ?? 1);
              if (piece.object) {
                // The stand-in part carries the resolved size and colour.
                const stand = piece.parts[0]!;
                if (look === "realistic" && isHouse(piece.object.name)) {
                  const on = piece.object.lightsOn?.atPct;
                  const lit = on !== undefined ? THREE.MathUtils.clamp((pct - on) * Math.max(1, durationFrames) / (0.25 * fps), 0, 1) : (piece.object.lit ?? night) ? 1 : 0;
                  return <RealisticHouse style={piece.object.name} size={stand.size} color={stand.color} roofColor={piece.object.secondaryColor} seed={piece.object.seed ?? i} lit={lit} />;
                }
                return <LibraryObject3D name={piece.object.name} size={stand.size} color={stand.color} secondaryColor={piece.object.secondaryColor} seed={piece.object.seed ?? i} scale={piece.scale ?? 1} night={night} />;
              }
              const bike = look === "realistic" && amount === 0 ? motorcycleFit(piece, MOTORCYCLE.peg, 2.1, attached?.dir) : undefined;
              if (bike) return <group position={[bike.x, 0, 0]} rotation={[0, bike.dir < 0 ? Math.PI : 0, 0]} scale={bike.scale}><RiddenMotorcycle color={bike.color} gone={(bike.dir * (attached?.x ?? 0)) / (bike.scale * sc)} /></group>;
              const contexts = partContexts(piece.parts, piece.scale ?? 1, night);
              return piece.parts.map((part, pi) => (
                amount > 0 ? (
                  <group key={pi} position={offs[pi]}>
                    <SetPiecePart part={part} pct={pct} tSec={tSec} context={contexts[pi]!} />
                  </group>
                ) : (
                  <SetPiecePart key={pi} part={part} pct={pct} tSec={tSec} context={contexts[pi]!} />
                )
              ));
            })()}
            {piece.footrest && (() => {
              const parts = footrestParts(piece.footrest, attached?.x ?? 0);
              const contexts = partContexts(parts, piece.scale ?? 1, night);
              return parts.map((part, pi) => <SetPiecePart key={`footrest-${pi}`} part={part} pct={pct} tSec={tSec} context={contexts[pi]!} />);
            })()}
            {(supports ? supports[i] !== null : piece.pos[1] <= 1.6) && piece.anim?.kind !== "orbit" && piece.anim?.kind !== "flyby" && (() => {
              let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
              for (const p of piece.parts) {
                const hw = (p.size[0] ?? 1) / 2;
                const hd = (p.size[2] ?? 1) / 2;
                minX = Math.min(minX, p.pos[0] - hw);
                maxX = Math.max(maxX, p.pos[0] + hw);
                minZ = Math.min(minZ, p.pos[2] - hd);
                maxZ = Math.max(maxZ, p.pos[2] + hd);
              }
              if (!Number.isFinite(minX)) return null;
              return (
                <ContactShadow
                  width={Math.min(6, Math.max(0.5, maxX - minX))}
                  depth={Math.min(6, Math.max(0.5, maxZ - minZ))}
                  // The shadow sits in the piece's own space, on whatever the piece rests on.
                  position={[(minX + maxX) / 2, ((supports?.[i] ?? 0) - piece.pos[1]) / sc + 0.005, (minZ + maxZ) / 2]}
                  opacity={piece.pos[1] > 0.15 ? 0.3 : 0.38}
                />
              );
            })()}
          </group>
        );
      })}
    </>
  );
};
