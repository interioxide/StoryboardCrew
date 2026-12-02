import React from "react";
import * as THREE from "three";
import type { CharacterSpec } from "../../src/script/scriptJson.js";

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
export const FaceFx3D: React.FC<{ fx: CharacterSpec["fx"]; frame: number }> = ({ fx, frame }) => {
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
    case "blush":
      return (
        <>
          <Blob pos={[-0.24, 0.32]} geo={<circleGeometry args={[0.07, 20]} />} color="#F472B6" opacity={0.55} scale={[1.4, 0.7]} />
          <Blob pos={[0.24, 0.32]} geo={<circleGeometry args={[0.07, 20]} />} color="#F472B6" opacity={0.55} scale={[1.4, 0.7]} />
        </>
      );
    case "face_flush": {
      const pulse = 0.35 + 0.2 * (0.5 + 0.5 * Math.sin(frame * 0.3));
      return (
        <Blob pos={[0, 0.6]} geo={<planeGeometry args={[0.78, 0.46]} />} color="#EF4444" opacity={pulse} />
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
    case "tears":
      return (
        <>
          <Blob pos={[-0.17, 0.3]} geo={<planeGeometry args={[0.05, 0.2]} />} color="#60A5FA" />
          <Blob pos={[0.17, 0.3]} geo={<planeGeometry args={[0.05, 0.2]} />} color="#60A5FA" />
        </>
      );
    case "shock_lines":
      return (
        <>
          {[-0.9, -0.45, 0, 0.45, 0.9].map(a => (
            <Stroke key={a} from={[Math.sin(a) * 0.62, 0.42 + Math.cos(a) * 0.62]} to={[Math.sin(a) * 0.86, 0.42 + Math.cos(a) * 0.86]} />
          ))}
        </>
      );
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
            <Blob
              pos={[0, 0]}
              geo={<circleGeometry args={[0.1, 24]} />}
              inkGeo={<circleGeometry args={[0.122, 24]} />}
              color={color}
            />
          )}
        </group>
      );
    }
  }
};
