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

/** Cartoon face/head effects in head space (head centre at y 0.42, radius ~0.42). */
export const FaceFx3D: React.FC<{ fx: CharacterSpec["fx"]; frame: number }> = ({ fx, frame }) => {
  if (!fx) return null;
  const bob = Math.sin(frame * 0.25) * 0.03;
  switch (fx) {
    case "sweat_drop": {
      const slide = ((frame % 20) / 20) * 0.04;
      return (
        <Blob
          pos={[0.38, 0.62 - slide]}
          geo={<circleGeometry args={[0.085, 20]} />}
          inkGeo={<circleGeometry args={[0.105, 20]} />}
          color="#7DD3FC"
          scale={[0.8, 1.25]}
        />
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
    case "anger_vein":
      return (
        <group position={[0.3, 0.75, 0]}>
          <Stroke from={[-0.06, -0.06]} to={[0.06, 0.06]} color="#DC2626" w={0.035} />
          <Stroke from={[-0.06, 0.06]} to={[0.06, -0.06]} color="#DC2626" w={0.035} />
        </group>
      );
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
    case "question_mark":
    case "exclamation":
    case "lightbulb":
    case "sparkles": {
      const color = fx === "lightbulb" ? "#FDE047" : fx === "sparkles" ? "#FACC15" : fx === "exclamation" ? "#EF4444" : "#F7F4EC";
      return (
        <group position={[0, 1.3 + bob, 0]} scale={[1.6, 1.6, 1]}>
          {fx === "exclamation" || fx === "question_mark" ? (
            <Glyph glyph={fx === "exclamation" ? "!" : "?"} color={color} />
          ) : fx === "sparkles" ? (
            [[-0.2, 0], [0.18, 0.08], [0.02, 0.16]].map(([x, y], i) => (
              <Blob key={i} pos={[x!, y!]} geo={<circleGeometry args={[0.05, 4]} />} inkGeo={<circleGeometry args={[0.065, 4]} />} color={color} rot={Math.PI / 4} />
            ))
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
