/** Draws the TV, clock, fan and chandelier of `lib/realisticFixtures.ts`, and what moves or shines on them. */
import React, { useMemo } from "react";
import { GLOWS, SCREEN } from "../finish/lights";
import * as THREE from "three";
import type { DressingItemSpec, Scene3dSpec } from "../../../src/script/scriptJson.js";
import {
  buildChandelier, buildClock, buildFanBlades, buildFanHead, buildFanStand, buildTv, CANDLES, FAN_HEAD, type Fixture, FIXTURE_COLOR, hangFrom, TV_SCREEN,
} from "../../lib/realisticFixtures";
import { TvScreen } from "../dressing/furniture";
import { textTexture } from "../dressing/prims";
import { lampsOn } from "./Furniture";
import { BuiltParts } from "./House";

const faces = new Map<string, THREE.CanvasTexture>();
/** A printed dial: twelve numerals and sixty minute marks. */
function dial(color: string): THREE.CanvasTexture {
  const hit = faces.get(color);
  if (hit) return hit;
  const [N, R] = [1024, 512];
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const g = c.getContext("2d")!;
  g.fillStyle = color;
  g.fillRect(0, 0, N, N);
  const tint = new THREE.Color(color);
  const ink = tint.r * 0.3 + tint.g * 0.6 + tint.b * 0.1 < 0.2 ? "#EDEBE4" : "#1F2022";
  g.fillStyle = ink;
  g.translate(R, R);
  for (let i = 0; i < 60; i++) {
    g.save();
    g.rotate((i * Math.PI) / 30);
    if (i % 5) g.fillRect(-3.5, -474, 7, 26); else g.fillRect(-10, -474, 20, 50);
    g.restore();
  }
  g.font = "bold 116px Helvetica, Arial, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let h = 1; h <= 12; h++) g.fillText(String(h), Math.sin((h * Math.PI) / 6) * 350, -Math.cos((h * Math.PI) / 6) * 350 + 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  faces.set(color, tex);
  return tex;
}

/** A small teardrop of flame, blue at the wick and pale yellow above. */
function flameShape(): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry([[0, 0], [0.008, 0.006], [0.0125, 0.02], [0.0115, 0.036], [0.007, 0.055], [0.0028, 0.072], [0, 0.084]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
  const at = g.getAttribute("position");
  const c = new THREE.Color();
  const color = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) {
    const up = at.getY(i) / 0.084;
    c.set("#3D5E9E").lerp(new THREE.Color("#FFEFC0"), Math.min(1, up * 4.5)).lerp(new THREE.Color("#FFB24A"), Math.max(0, up - 0.45) * 1.5);
    c.toArray(color, i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(color, 3));
  return g;
}

const Chandelier: React.FC<{ color: string; t: number; lit: number; long: number }> = ({ color, t, lit, long }) => {
  const shape = useMemo(flameShape, []);
  const paint = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), []);
  // The candles waver a little, and so does the light they give.
  const waver = 1 + 0.04 * Math.sin(t * 9.1) + 0.03 * Math.sin(t * 14.7 + 1);
  return (
    <>
      <BuiltParts built={buildChandelier(color, long)} lit={0.4 + 0.6 * lit} indoors />
      {CANDLES.map((c, i) => {
        const k = 1 + 0.09 * Math.sin(t * 7.3 + i * 1.7) + 0.05 * Math.sin(t * 13.1 + i * 2.9);
        return <mesh key={i} geometry={shape} material={paint} position={[c.x, c.y + 0.004, c.z]} rotation={[0.05 * Math.sin(t * 3.1 + i), 0, 0.07 * Math.sin(t * 4.3 + i * 2.1)]} scale={[1.15, 1.15 * k, 1.15]} userData={{ ...GLOWS, ink: false }} />;
      })}
      {lit > 0 && <pointLight position={[0, 0.95, 0]} color="#FFB468" intensity={20 * lit * waver} distance={16} decay={1.6} />}
    </>
  );
};

export const RealisticFixture: React.FC<{ item: DressingItemSpec & { kind: Fixture }; lighting: Scene3dSpec["lighting"]; frame?: number | undefined; fps?: number | undefined; ceiling?: number | undefined }> = ({ item, lighting, frame = 0, fps = 30, ceiling }) => {
  const color = item.color ?? FIXTURE_COLOR[item.kind];
  const [t, lit] = [frame / Math.max(1, fps), lampsOn(lighting)];
  switch (item.kind) {
    case "tv":
      return (
        <>
          <BuiltParts built={buildTv(color)} indoors />
          <group position={[0, TV_SCREEN.y, TV_SCREEN.z]}>
            <TvScreen size={[TV_SCREEN.w, TV_SCREEN.h]} text={item.text} screenMotif={item.screenMotif} screenSubject={item.screenSubject} screenLines={item.screenLines} screenAccent={item.screenAccent} />
          </group>
          {lit > 0 && <pointLight position={[0, TV_SCREEN.y, 0.6]} color="#A9C6F2" intensity={2.6} distance={6} decay={1.7} />}
        </>
      );
    case "clock":
      return (
        <>
          <BuiltParts built={buildClock(Boolean(item.text))} indoors />
          {item.text ? (
            <mesh position={[0, 0, 0.097]} userData={{ ink: false, ...SCREEN }}><planeGeometry args={[0.43, 0.16]} /><meshBasicMaterial map={textTexture(item.text, "#0B0C0E", "#5BE3FF", 0.43 / 0.16, false)} /></mesh>
          ) : (
            <mesh position={[0, 0, 0.034]} receiveShadow userData={{ ink: false }}><circleGeometry args={[0.211, 56]} /><meshStandardMaterial map={dial(color)} roughness={0.8} /></mesh>
          )}
        </>
      );
    case "electric-fan":
      return (
        <>
          <BuiltParts built={buildFanStand(color)} indoors />
          <group position={[0, FAN_HEAD, 0]} rotation={[-0.06, Math.sin(t * 0.85) * 0.36, 0]}>
            <BuiltParts built={buildFanHead(color)} indoors />
            <group rotation={[0, 0, -t * 14]}><BuiltParts built={buildFanBlades(color)} indoors /></group>
          </group>
        </>
      );
    case "chandelier":
      return <Chandelier color={color} t={t} lit={lit} long={hangFrom(item.pos[1], ceiling, item.scale ?? 1).long} />;
  }
};
