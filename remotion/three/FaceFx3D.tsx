import React from "react";
import * as THREE from "three";
import type { CharacterSpec } from "../../src/script/scriptJson.js";
import { eyeGlintPosition, tearEyePositions, type FaceFxProfile } from "../lib/actor3d";

const INK = "#1D1D1F";
const Z = 0.06;

const glyphCache = new Map<string, THREE.CanvasTexture>();

/** Bold cartoon glyph ("?" or "!") with a thick ink outline, cached per glyph and colour. */
function glyphTexture(glyph: string, color: string): THREE.CanvasTexture {
  const key = `${glyph}:${color}`;
  const hit = glyphCache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.font = "900 112px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 18;
    ctx.strokeStyle = INK;
    ctx.strokeText(glyph, 64, 70);
    ctx.fillStyle = color;
    ctx.fillText(glyph, 64, 70);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  glyphCache.set(key, tex);
  return tex;
}

const Glyph: React.FC<{ glyph: string; color: string }> = ({ glyph, color }) => (
  <mesh position={[0, 0, Z]}>
    <planeGeometry args={[0.3, 0.3]} />
    <meshBasicMaterial map={glyphTexture(glyph, color)} transparent side={THREE.DoubleSide} depthWrite={false} />
  </mesh>
);

/** Flat filled shape with an ink rim (a slightly larger dark copy just behind it). */
const Blob: React.FC<{
  pos: [number, number];
  geo: React.ReactNode;
  inkGeo?: React.ReactNode;
  color: string;
  opacity?: number;
  rot?: number;
  scale?: [number, number];
}> = ({ pos, geo, inkGeo, color, opacity = 1, rot = 0, scale = [1, 1] }) => (
  <group position={[pos[0], pos[1], Z]} rotation={[0, 0, rot]} scale={[scale[0], scale[1], 1]}>
    {inkGeo && (
      <mesh position={[0, 0, -0.002]}>
        {inkGeo}
        <meshBasicMaterial color={INK} transparent={opacity < 1} opacity={opacity} side={THREE.DoubleSide} />
      </mesh>
    )}
    <mesh>
      {geo}
      <meshBasicMaterial color={color} transparent={opacity < 1} opacity={opacity} side={THREE.DoubleSide} depthWrite={opacity >= 1} />
    </mesh>
  </group>
);

const Stroke: React.FC<{ from: [number, number]; to: [number, number]; w?: number; color?: string }> = ({ from, to, w = 0.05, color = INK }) => {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const len = Math.hypot(dx, dy);
  return (
    <mesh position={[(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, Z]} rotation={[0, 0, Math.atan2(dy, dx)]}>
      <planeGeometry args={[len, w]} />
      <meshBasicMaterial color={color} side={THREE.DoubleSide} />
    </mesh>
  );
};

const fxTexCache = new Map<string, THREE.CanvasTexture>();

/**
 * Anatomically sculpted, rounded-head-clipped skin-surface overlay texture (512×512).
 * Always rendered at z = 0.011 (directly on the skin, behind eyes/brows/hair) so facial
 * features stay crisp and there are never any rectangular edges.
 */
export function softFaceOverlayTexture(color: string, mode: "cheeks" | "brow" | "dread"): THREE.CanvasTexture {
  const key = `soft_face_v2:${mode}:${color}`;
  const hit = fxTexCache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  if (ctx) {
    // Clip strictly inside the rounded head silhouette so tint never spills past the ink outline
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(42, 34, 428, 444, 175);
    ctx.clip();

    if (mode === "cheeks") {
      // Natural warm vascular flush across zygomatic cheeks + gentle nose-bridge warmth
      const drawGlow = (cx: number, cy: number, rx: number, ry: number, alpha: number) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, ry / rx);
        const g = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
        g.addColorStop(0, color);
        g.addColorStop(0.45, color);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = alpha;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      // Left & right cheekbones (anatomically below the eyes, never covering the forehead)
      drawGlow(138, 304, 108, 74, 0.72);
      drawGlow(374, 304, 108, 74, 0.72);
      // Warm inner-cheek core for realistic subsurface skin depth
      drawGlow(148, 302, 56, 38, 0.45);
      drawGlow(364, 302, 56, 38, 0.45);
      // Soft bridge warmth across the nose
      drawGlow(256, 294, 128, 46, 0.3);
      // Subtle specular cheek sheen (soft warm highlight)
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = "#FFF5F5";
      ctx.beginPath();
      ctx.ellipse(122, 292, 16, 8, -0.25, 0, Math.PI * 2);
      ctx.ellipse(390, 292, 16, 8, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // Smooth curved upper-forehead & temple shadow fading organically down past the brow ridge
      const grad = ctx.createLinearGradient(0, 34, 0, 315);
      grad.addColorStop(0, color);
      grad.addColorStop(0.55, color);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = mode === "dread" ? 0.62 : 0.82;
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 330);

      // Subtle vertical graphic-novel dread/intensity hatch lines along the upper brow
      ctx.strokeStyle = color;
      ctx.lineCap = "round";
      for (let i = 0; i < 19; i++) {
        const x = 92 + i * 18;
        const edgeDist = Math.abs(x - 256) / 180;
        const len = (1 - edgeDist * 0.45) * (mode === "dread" ? 135 : 155);
        ctx.globalAlpha = (1 - edgeDist * 0.5) * (mode === "dread" ? 0.24 : 0.34);
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(x, 48);
        ctx.lineTo(x, 48 + len);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  fxTexCache.set(key, tex);
  return tex;
}

/** Crisp comic-book shock/surprise burst rays with tapered spikes, bright yellow-gold gradient, bold ink outline & white glint. */
function shockLinesTexture(): THREE.CanvasTexture {
  const hit = fxTexCache.get("shock_lines");
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = 320;
  c.height = 180;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    // Center of head arc sits below the canvas bottom so rays fan cleanly above the hair with generous margin
    const cx = 160;
    const cy = 212;
    const rays: Array<{ angle: number; r0: number; r1: number; halfOuter: number; halfInner: number }> = [
      { angle: -0.92, r0: 112, r1: 156, halfOuter: 10.5, halfInner: 3.5 },
      { angle: -0.46, r0: 116, r1: 166, halfOuter: 11.5, halfInner: 3.8 },
      { angle: 0.0,   r0: 118, r1: 172, halfOuter: 12.5, halfInner: 4.0 },
      { angle: 0.46,  r0: 116, r1: 166, halfOuter: 11.5, halfInner: 3.8 },
      { angle: 0.92,  r0: 112, r1: 156, halfOuter: 10.5, halfInner: 3.5 },
    ];
    for (const r of rays) {
      const sinA = Math.sin(r.angle);
      const cosA = Math.cos(r.angle);
      const px = cosA;
      const py = sinA;
      const ix = cx + sinA * r.r0;
      const iy = cy - cosA * r.r0;
      const ox = cx + sinA * r.r1;
      const oy = cy - cosA * r.r1;

      ctx.beginPath();
      ctx.moveTo(ix - px * r.halfInner, iy - py * r.halfInner);
      ctx.lineTo(ox - px * r.halfOuter, oy - py * r.halfOuter);
      ctx.quadraticCurveTo(ox + sinA * 8, oy - cosA * 8, ox + px * r.halfOuter, oy + py * r.halfOuter);
      ctx.lineTo(ix + px * r.halfInner, iy + py * r.halfInner);
      ctx.closePath();

      const grad = ctx.createLinearGradient(ix, iy, ox, oy);
      grad.addColorStop(0, "#FFFDF0");
      grad.addColorStop(0.45, "#FDE047");
      grad.addColorStop(1, "#F59E0B");
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.lineWidth = 8.5;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Inner white highlight streak for crisp readability on dark and light backgrounds
      ctx.beginPath();
      ctx.moveTo(ix + sinA * 8, iy - cosA * 8);
      ctx.lineTo(ox - sinA * 10, oy + cosA * 10);
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.88)";
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  fxTexCache.set("shock_lines", tex);
  return tex;
}

/** Classic cartoon teardrop sweat drop with pointed tip, sky-blue gradient, bold ink outline & white specular shine. */
function sweatDropTexture(): THREE.CanvasTexture {
  const hit = fxTexCache.get("sweat_drop");
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.beginPath();
    ctx.moveTo(64, 12);
    ctx.bezierCurveTo(64, 12, 106, 62, 106, 84);
    ctx.bezierCurveTo(106, 108, 87, 118, 64, 118);
    ctx.bezierCurveTo(41, 118, 22, 108, 22, 84);
    ctx.bezierCurveTo(22, 62, 64, 12, 64, 12);
    ctx.closePath();

    const grad = ctx.createLinearGradient(40, 20, 92, 116);
    grad.addColorStop(0, "#E0F2FE");
    grad.addColorStop(0.45, "#7DD3FC");
    grad.addColorStop(1, "#0EA5E9");
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.lineWidth = 10;
    ctx.lineJoin = "round";
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Crisp cartoon white specular highlight along upper-left curve
    ctx.beginPath();
    ctx.moveTo(48, 66);
    ctx.quadraticCurveTo(38, 82, 46, 98);
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(255,255,255,0.92)";
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(54, 52, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  fxTexCache.set("sweat_drop", tex);
  return tex;
}

/** Iconic comic/anime 4-corner curved anger symbol (💢) with crisp dark ink outline and crimson pop. */
function angerSymbolTexture(): THREE.CanvasTexture {
  const hit = fxTexCache.get("anger_vein");
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.translate(64, 64);
    const drawCorner = () => {
      ctx.beginPath();
      ctx.moveTo(14, -46);
      ctx.quadraticCurveTo(14, -14, 46, -14);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = 24;
      ctx.strokeStyle = INK;
      ctx.stroke();

      ctx.lineWidth = 13;
      ctx.strokeStyle = "#EF4444";
      ctx.stroke();

      ctx.lineWidth = 4;
      ctx.strokeStyle = "#FCA5A5";
      ctx.stroke();
    };
    for (let i = 0; i < 4; i++) {
      drawCorner();
      ctx.rotate(Math.PI / 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  fxTexCache.set("anger_vein", tex);
  return tex;
}

/** Crisp cartoon 4-point sparkle star with bold ink outline, warm gold gradient & white glint. */
function sparkleTexture(): THREE.CanvasTexture {
  const hit = fxTexCache.get("sparkle");
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    const traceStar = (r: number) => {
      ctx.beginPath();
      ctx.moveTo(64, 64 - r);
      ctx.quadraticCurveTo(64, 64, 64 + r, 64);
      ctx.quadraticCurveTo(64, 64, 64, 64 + r);
      ctx.quadraticCurveTo(64, 64, 64 - r, 64);
      ctx.quadraticCurveTo(64, 64, 64, 64 - r);
      ctx.closePath();
    };

    traceStar(50);
    const grad = ctx.createRadialGradient(58, 56, 4, 64, 64, 52);
    grad.addColorStop(0, "#FEF9C3");
    grad.addColorStop(0.55, "#FACC15");
    grad.addColorStop(1, "#EAB308");
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.lineWidth = 11;
    ctx.lineJoin = "round";
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Inner bright highlight star
    traceStar(20);
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  fxTexCache.set("sparkle", tex);
  return tex;
}

/** Realistic illustrated cartoon lightbulb with glowing glass bulb, filament, metallic screw base, and light rays. */
function lightbulbTexture(): THREE.CanvasTexture {
  const hit = fxTexCache.get("lightbulb");
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    // Soft warm outer halo glow behind the glass bulb
    const halo = ctx.createRadialGradient(128, 108, 18, 128, 108, 108);
    halo.addColorStop(0, "rgba(254, 240, 138, 0.72)");
    halo.addColorStop(0.55, "rgba(250, 204, 21, 0.28)");
    halo.addColorStop(1, "rgba(250, 204, 21, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(128, 108, 108, 0, Math.PI * 2);
    ctx.fill();

    // Short radiating light rays around top/sides of the bulb
    const rayAngles = [-Math.PI * 0.85, -Math.PI * 0.68, -Math.PI * 0.5, -Math.PI * 0.32, -Math.PI * 0.15, Math.PI * 0.02, Math.PI * 0.98];
    for (const a of rayAngles) {
      const r0 = 78;
      const r1 = 104;
      const x0 = 128 + Math.cos(a) * r0;
      const y0 = 106 + Math.sin(a) * r0;
      const x1 = 128 + Math.cos(a) * r1;
      const y1 = 106 + Math.sin(a) * r1;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineWidth = 14;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 7;
      ctx.strokeStyle = "#FDE047";
      ctx.stroke();
    }

    // Bottom electrical contact tip
    ctx.beginPath();
    ctx.moveTo(112, 224);
    ctx.quadraticCurveTo(128, 240, 144, 224);
    ctx.closePath();
    ctx.fillStyle = "#475569";
    ctx.fill();
    ctx.lineWidth = 9;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Metallic threaded screw base (cylinder body + horizontal thread ridges)
    const baseGrad = ctx.createLinearGradient(98, 184, 158, 184);
    baseGrad.addColorStop(0, "#94A3B8");
    baseGrad.addColorStop(0.35, "#E2E8F0");
    baseGrad.addColorStop(0.75, "#94A3B8");
    baseGrad.addColorStop(1, "#64748B");
    ctx.beginPath();
    ctx.roundRect(98, 182, 60, 44, [6, 6, 12, 12]);
    ctx.fillStyle = baseGrad;
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Screw thread lines across metallic base
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    for (const ty of [195, 206, 217]) {
      ctx.beginPath();
      ctx.moveTo(100, ty);
      ctx.lineTo(156, ty - 3);
      ctx.stroke();
    }

    // Classic pear-shaped glass bulb silhouette
    ctx.beginPath();
    ctx.moveTo(100, 182);
    ctx.bezierCurveTo(100, 160, 68, 146, 68, 108);
    ctx.bezierCurveTo(68, 66, 95, 44, 128, 44);
    ctx.bezierCurveTo(161, 44, 188, 66, 188, 108);
    ctx.bezierCurveTo(188, 146, 156, 160, 156, 182);
    ctx.closePath();

    const bulbGrad = ctx.createRadialGradient(118, 94, 8, 128, 114, 82);
    bulbGrad.addColorStop(0, "#FFFDF0");
    bulbGrad.addColorStop(0.35, "#FEF08A");
    bulbGrad.addColorStop(0.75, "#FACC15");
    bulbGrad.addColorStop(1, "#EAB308");
    ctx.fillStyle = bulbGrad;
    ctx.fill();

    ctx.lineWidth = 11;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Inner glass stem & glowing tungsten filament coil
    ctx.strokeStyle = "#B45309";
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(116, 178);
    ctx.lineTo(112, 122);
    ctx.moveTo(140, 178);
    ctx.lineTo(144, 122);
    ctx.stroke();

    // Filament zigzag coil
    ctx.strokeStyle = "#EA580C";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(112, 122);
    ctx.lineTo(118, 108);
    ctx.lineTo(124, 122);
    ctx.lineTo(132, 108);
    ctx.lineTo(138, 122);
    ctx.lineTo(144, 112);
    ctx.stroke();

    // Bright white-gold core glow on filament
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Crisp curved glass specular highlight on upper-left of bulb
    ctx.beginPath();
    ctx.moveTo(92, 82);
    ctx.quadraticCurveTo(82, 104, 92, 126);
    ctx.lineWidth = 9;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(103, 68, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  fxTexCache.set("lightbulb", tex);
  return tex;
}

/** Crisp vector cartoon musical note (single eighth ♪ or beamed double eighth ♫) with bold ink outline. */
export function musicalNoteTexture(variant: "eighth" | "beamed", color: string): THREE.CanvasTexture {
  const key = `note:${variant}:${color}`;
  const hit = fxTexCache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    const drawHead = (cx: number, cy: number, rx: number, ry: number, pass: "stroke" | "fill") => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.38);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      if (pass === "stroke") {
        ctx.lineWidth = 16;
        ctx.strokeStyle = INK;
        ctx.stroke();
      } else {
        ctx.fillStyle = color;
        ctx.fill();
      }
      ctx.restore();
    };

    if (variant === "eighth") {
      // Outline pass first, then fill pass so ink never slices across the note join
      for (const pass of ["stroke", "fill"] as const) {
        ctx.beginPath();
        ctx.moveTo(62, 92);
        ctx.lineTo(62, 24);
        ctx.bezierCurveTo(86, 26, 100, 44, 92, 64);
        ctx.lineWidth = pass === "stroke" ? 24 : 11;
        ctx.strokeStyle = pass === "stroke" ? INK : color;
        ctx.stroke();
        drawHead(48, 94, 18, 13, pass);
      }
    } else {
      for (const pass of ["stroke", "fill"] as const) {
        ctx.beginPath();
        ctx.moveTo(42, 96);
        ctx.lineTo(42, 32);
        ctx.lineTo(100, 20);
        ctx.lineTo(100, 84);
        ctx.lineWidth = pass === "stroke" ? 22 : 10;
        ctx.strokeStyle = pass === "stroke" ? INK : color;
        ctx.stroke();
        // Thick top beam
        ctx.beginPath();
        ctx.moveTo(42, 32);
        ctx.lineTo(100, 20);
        ctx.lineWidth = pass === "stroke" ? 28 : 15;
        ctx.strokeStyle = pass === "stroke" ? INK : color;
        ctx.stroke();
        drawHead(30, 98, 16, 12, pass);
        drawHead(88, 86, 16, 12, pass);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  fxTexCache.set(key, tex);
  return tex;
}

/** Cartoon face/head effects in head space (head centre at y 0.42, radius ~0.42). */
export const FaceFx3D: React.FC<{ fx: CharacterSpec["fx"]; frame: number } & FaceFxProfile> = ({
  fx,
  frame,
  faceShiftX = 0,
  eyeSpacing = 0.17,
  isSide = false,
  isBack = false,
  showLeftEye = true,
  showRightEye = true,
}) => {
  if (!fx) return null;
  const bob = Math.sin(frame * 0.25) * 0.03;
  switch (fx) {
    case "sweat_drop": {
      const cycle = (frame % 24) / 24;
      const slide = cycle * 0.055;
      const stretchY = 1 + Math.sin(cycle * Math.PI) * 0.1;
      return (
        <mesh position={[0.39, 0.62 - slide, Z + 0.01]} scale={[1 / Math.sqrt(stretchY), stretchY, 1]}>
          <planeGeometry args={[0.21, 0.25]} />
          <meshBasicMaterial map={sweatDropTexture()} transparent side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      );
    }
    case "blush": {
      if (isBack) return null;
      if (isSide) {
        return <Blob pos={[faceShiftX - Math.sign(faceShiftX || 1) * 0.04, 0.32]} geo={<circleGeometry args={[0.07, 20]} />} color="#F472B6" opacity={0.55} scale={[1.2, 0.7]} />;
      }
      return (
        <>
          <Blob pos={[faceShiftX - 0.24, 0.32]} geo={<circleGeometry args={[0.07, 20]} />} color="#F472B6" opacity={0.55} scale={[1.4, 0.7]} />
          <Blob pos={[faceShiftX + 0.24, 0.32]} geo={<circleGeometry args={[0.07, 20]} />} color="#F472B6" opacity={0.55} scale={[1.4, 0.7]} />
        </>
      );
    }
    case "face_flush": {
      // Placed at z = 0.011 directly on the skin (behind eyes, nose, mouth, and hair) for realistic rosy warmth.
      const pulse = 0.48 + 0.14 * (0.5 + 0.5 * Math.sin(frame * 0.28));
      return (
        <mesh position={[0, 0.46, 0.011]}>
          <planeGeometry args={[0.92, 0.92]} />
          <meshBasicMaterial
            map={softFaceOverlayTexture("#E11D48", "cheeks")}
            transparent
            opacity={pulse}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      );
    }
    case "rage_purple": {
      // Comic purple rage brow-pulse + anger vein accent (shadow sits on skin behind eyes/brows).
      const pulse = 1 + Math.sin(frame * 0.5) * 0.16;
      return (
        <>
          <mesh position={[0, 0.46, 0.011]}>
            <planeGeometry args={[0.92, 0.92]} />
            <meshBasicMaterial
              map={softFaceOverlayTexture("#6B21A8", "brow")}
              transparent
              opacity={0.48}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0.33, 0.76, Z + 0.01]} scale={[pulse, pulse, 1]}>
            <planeGeometry args={[0.24, 0.24]} />
            <meshBasicMaterial map={angerSymbolTexture()} transparent side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
        </>
      );
    }
    case "rage_glow": {
      // Glowing crimson rage eyes + curved graphic-novel upper-brow shadow behind eyes (RicksClips3000 rage beat).
      const eyes = tearEyePositions({ faceShiftX, eyeSpacing, isSide, isBack, showLeftEye, showRightEye });
      if (eyes.length === 0) return null;
      const pulse = 1 + Math.sin(frame * 0.65) * 0.14;
      return (
        <group>
          {/* Soft rounded upper-brow shadow on skin behind eyes */}
          <mesh position={[0, 0.46, 0.011]}>
            <planeGeometry args={[0.92, 0.92]} />
            <meshBasicMaterial
              map={softFaceOverlayTexture("#18181B", "brow")}
              transparent
              opacity={0.58}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
          {eyes.map((eye, i) => (
            <group key={i} position={[eye.x, 0.46, Z + 0.02]} scale={[pulse, pulse, 1]}>
              <mesh>
                <circleGeometry args={[0.13, 18]} />
                <meshBasicMaterial color="#EF4444" transparent opacity={0.42} side={THREE.DoubleSide} depthWrite={false} />
              </mesh>
              <mesh position={[0, 0, 0.002]}>
                <circleGeometry args={[0.072, 16]} />
                <meshBasicMaterial color="#FF2A2A" transparent opacity={0.94} side={THREE.DoubleSide} depthWrite={false} />
              </mesh>
              <mesh position={[0, 0, 0.004]}>
                <circleGeometry args={[0.032, 12]} />
                <meshBasicMaterial color="#FFF7ED" side={THREE.DoubleSide} />
              </mesh>
            </group>
          ))}
        </group>
      );
    }
    case "eye_glint": {
      // Crisp 4-point cyan/white focus or sniper star glint anchored directly on the character's visible eye.
      const eye = eyeGlintPosition({ faceShiftX, eyeSpacing, isSide, isBack, showLeftEye, showRightEye });
      if (!eye) return null;
      const cyc = (frame * 0.08) % 1;
      const sc = 0.65 + Math.sin(cyc * Math.PI) * 0.75;
      const rot = Math.sin(frame * 0.14) * 0.18;
      return (
        <group position={[eye.x, eye.y, Z + 0.018]} rotation={[0, 0, rot]} scale={[sc, sc, 1]}>
          <mesh>
            <circleGeometry args={[0.14, 16]} />
            <meshBasicMaterial color="#38BDF8" transparent opacity={0.45} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
          {/* Horizontal & vertical tapered star rays */}
          <mesh position={[0, 0, 0.002]}>
            <planeGeometry args={[0.42, 0.042]} />
            <meshBasicMaterial color="#E0F2FE" transparent opacity={0.95} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
          <mesh position={[0, 0, 0.002]}>
            <planeGeometry args={[0.042, 0.42]} />
            <meshBasicMaterial color="#E0F2FE" transparent opacity={0.95} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
          <mesh position={[0, 0, 0.004]}>
            <circleGeometry args={[0.052, 12]} />
            <meshBasicMaterial color="#FFFFFF" side={THREE.DoubleSide} />
          </mesh>
        </group>
      );
    }
    case "steam_ears": {
      // Twin animated white cartoon steam clouds puffing out left and right from the temples.
      const puffs = [
        { side: -1, phase: 0.0, baseR: 0.14 },
        { side: -1, phase: 0.5, baseR: 0.11 },
        { side: 1, phase: 0.15, baseR: 0.14 },
        { side: 1, phase: 0.65, baseR: 0.11 },
      ];
      return (
        <group position={[0, 0, Z + 0.01]}>
          {puffs.map((pf, i) => {
            const cyc = (frame * 0.055 + pf.phase) % 1;
            const x = pf.side * (0.56 + cyc * 0.52);
            const y = 0.48 + cyc * 0.24 + Math.sin(cyc * Math.PI) * 0.04;
            const r = pf.baseR * (0.65 + cyc * 0.95);
            const op = cyc < 0.15 ? cyc / 0.15 : cyc > 0.7 ? (1 - cyc) / 0.3 : 0.95;
            return (
              <group key={i} position={[x, y, i * 0.001]}>
                <Blob
                  pos={[0, 0]}
                  geo={<circleGeometry args={[r, 18]} />}
                  inkGeo={<circleGeometry args={[r + 0.028, 18]} />}
                  color="#F8FAFC"
                  opacity={Math.max(0, Math.min(1, op))}
                />
                <Blob
                  pos={[pf.side * r * 0.55, r * 0.35]}
                  geo={<circleGeometry args={[r * 0.72, 16]} />}
                  inkGeo={<circleGeometry args={[r * 0.72 + 0.025, 16]} />}
                  color="#F1F5F9"
                  opacity={Math.max(0, Math.min(1, op))}
                />
              </group>
            );
          })}
        </group>
      );
    }
    case "anger_vein": {
      const pulse = 1 + Math.sin(frame * 0.45) * 0.14;
      return (
        <mesh position={[0.33, 0.76, Z + 0.01]} scale={[pulse, pulse, 1]}>
          <planeGeometry args={[0.24, 0.24]} />
          <meshBasicMaterial map={angerSymbolTexture()} transparent side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      );
    }
    case "tears": {
      // Animated glossy cartoon teardrops anchored directly under each visible eye across front, 3/4, and side profiles
      const eyes = tearEyePositions({ faceShiftX, eyeSpacing, isSide, isBack, showLeftEye, showRightEye });
      if (eyes.length === 0) return null;
      const dropOffsets = [
        { phase: 0.0, size: 0.125 },
        { phase: 0.52, size: 0.105 },
      ];
      return (
        <group position={[0, 0, Z + 0.012]}>
          {/* Glistening tear pools directly along each visible lower eyelid */}
          {eyes.map((eye, ei) => (
            <mesh key={`pool-${ei}`} position={[eye.x, 0.39, 0]}>
              <planeGeometry args={[isSide ? 0.085 : 0.105, 0.028]} />
              <meshBasicMaterial color="#BAE6FD" transparent opacity={0.85} side={THREE.DoubleSide} depthWrite={false} />
            </mesh>
          ))}
          {/* Streaming cartoon teardrops aligned directly beneath each eye */}
          {eyes.flatMap((eye, ei) =>
            dropOffsets.map((d, di) => {
              const idx = ei * 2 + di;
              const cycle = ((frame * 0.038 + d.phase + ei * 0.22) % 1);
              const x = eye.x + eye.driftDir * Math.sin(cycle * Math.PI) * 0.018;
              const y = 0.38 - cycle * 0.30;
              const op = cycle < 0.12 ? cycle / 0.12 : cycle > 0.78 ? (1 - cycle) / 0.22 : 1;
              const stretchY = 1 + Math.sin(cycle * Math.PI) * 0.16;
              return (
                <mesh
                  key={idx}
                  position={[x, y, 0.004 + idx * 0.001]}
                  scale={[1 / Math.sqrt(stretchY), stretchY, 1]}
                >
                  <planeGeometry args={[d.size, d.size * 1.2]} />
                  <meshBasicMaterial
                    map={sweatDropTexture()}
                    transparent
                    opacity={Math.max(0, Math.min(1, op))}
                    side={THREE.DoubleSide}
                    depthWrite={false}
                  />
                </mesh>
              );
            }),
          )}
        </group>
      );
    }
    case "shock_lines": {
      const pulse = 1 + Math.sin(frame * 0.45) * 0.06;
      return (
        <mesh position={[0, 1.05 + bob * 0.5, Z + 0.012]} scale={[pulse, pulse, 1]}>
          <planeGeometry args={[1.64, 0.92]} />
          <meshBasicMaterial map={shockLinesTexture()} transparent side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      );
    }
    case "gloom_lines":
      return (
        <>
          {[-0.3, -0.15, 0, 0.15, 0.3].map((x, i) => (
            <Stroke key={x} from={[x, 0.95 - (i % 2) * 0.05]} to={[x, 0.75 - (i % 2) * 0.05]} w={0.018} color="#475569" />
          ))}
        </>
      );
    case "exclamation": {
      // Positioned on the upper-right side of the head (matching anger_vein) so it never covers the middle of the head or tall headgear.
      return (
        <group position={[0.44, 0.82 + bob, 0.01]} rotation={[0, 0, -0.14]} scale={[1.25, 1.25, 1]}>
          <Glyph glyph="!" color="#EF4444" />
        </group>
      );
    }
    case "musical_notes": {
      // Animated musical notes drifting upward and gently swaying from the singer's mouth/head area
      const notes = [
        { variant: "eighth" as const, color: "#FFE14D", phase: 0.0, dir: 1, size: 0.24 },
        { variant: "beamed" as const, color: "#F6B94D", phase: 0.34, dir: -1, size: 0.27 },
        { variant: "eighth" as const, color: "#F7F4EC", phase: 0.67, dir: 1, size: 0.22 },
      ];
      return (
        <group position={[0, 0, Z + 0.015]}>
          {notes.map((n, i) => {
            const cycle = ((frame * 0.022 + n.phase) % 1);
            const nx = 0.24 * n.dir + Math.sin(cycle * Math.PI * 2 + i) * 0.14 + cycle * 0.22 * n.dir;
            const ny = 0.42 + cycle * 0.85;
            const op = cycle < 0.15 ? cycle / 0.15 : cycle > 0.78 ? (1 - cycle) / 0.22 : 1;
            const sc = 0.75 + Math.sin(cycle * Math.PI) * 0.35;
            const rot = Math.sin(frame * 0.12 + i * 2) * 0.18;
            return (
              <mesh key={i} position={[nx, ny, i * 0.004]} rotation={[0, 0, rot]} scale={[sc, sc, 1]}>
                <planeGeometry args={[n.size, n.size]} />
                <meshBasicMaterial
                  map={musicalNoteTexture(n.variant, n.color)}
                  transparent
                  opacity={Math.max(0, Math.min(1, op))}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
            );
          })}
        </group>
      );
    }
    case "zzz": {
      // Soft floating Zzz sleep marks drifting gently upward from the sleeper's head
      const zs = [
        { phase: 0.0, size: 0.2, color: "#E0F2FE" },
        { phase: 0.34, size: 0.25, color: "#BAE6FD" },
        { phase: 0.68, size: 0.3, color: "#F7F4EC" },
      ];
      return (
        <group position={[0, 0, Z + 0.015]}>
          {zs.map((z, i) => {
            const cycle = ((frame * 0.016 + z.phase) % 1);
            const zx = 0.28 + Math.sin(cycle * Math.PI * 2 + i) * 0.1 + cycle * 0.26;
            const zy = 0.56 + cycle * 0.78;
            const op = cycle < 0.16 ? cycle / 0.16 : cycle > 0.75 ? (1 - cycle) / 0.25 : 1;
            const sc = 0.65 + cycle * 0.55;
            const rot = Math.sin(cycle * Math.PI * 2 + i) * 0.14 - 0.12;
            return (
              <mesh key={i} position={[zx, zy, i * 0.004]} rotation={[0, 0, rot]} scale={[sc, sc, 1]}>
                <planeGeometry args={[z.size, z.size]} />
                <meshBasicMaterial
                  map={glyphTexture("Z", z.color)}
                  transparent
                  opacity={Math.max(0, Math.min(1, op))}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
            );
          })}
        </group>
      );
    }
    case "question_mark":
    case "lightbulb":
    case "sparkles": {
      const color = fx === "lightbulb" ? "#FDE047" : fx === "sparkles" ? "#FACC15" : "#F7F4EC";
      return (
        <group position={[0, 1.3 + bob, 0]} scale={[1.6, 1.6, 1]}>
          {fx === "question_mark" ? (
            <Glyph glyph="?" color={color} />
          ) : fx === "sparkles" ? (
            ([
              [-0.22, 0.02, 0.19],
              [0.2, 0.07, 0.14],
              [0.0, 0.18, 0.11],
            ] as const).map(([x, y, size], i) => {
              const twinkle = 0.88 + 0.18 * Math.sin(frame * 0.3 + i * 2.1);
              return (
                <mesh key={i} position={[x, y, Z]} scale={[twinkle, twinkle, 1]}>
                  <planeGeometry args={[size, size]} />
                  <meshBasicMaterial map={sparkleTexture()} transparent side={THREE.DoubleSide} depthWrite={false} />
                </mesh>
              );
            })
          ) : (
            <mesh
              position={[0, 0.04, Z + 0.01]}
              scale={[
                1 + Math.sin(frame * 0.28) * 0.06,
                1 + Math.sin(frame * 0.28) * 0.06,
                1,
              ]}
            >
              <planeGeometry args={[0.34, 0.34]} />
              <meshBasicMaterial map={lightbulbTexture()} transparent side={THREE.DoubleSide} depthWrite={false} />
            </mesh>
          )}
        </group>
      );
    }
  }
};
