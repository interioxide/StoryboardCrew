/** Draws the garden, street and wall items of `lib/realisticSmall.ts`: what is printed on them, what sways and what shines. */
import React, { useMemo } from "react";
import * as THREE from "three";
import type { DressingItemSpec, Scene3dSpec } from "../../../src/script/scriptJson.js";
import {
  buildCalendar, buildFence, buildFlowerBed, buildFlowers, buildPumpkin, buildSign, buildStreetlight, buildTrashCan, buildWallPhone, PAGE, SIGN_FACE, type Small, SMALL_COLOR, STREET_LAMP,
} from "../../lib/realisticSmall";
import { textTexture } from "../dressing/prims";
import { lampsOn } from "./Furniture";
import { BuiltParts } from "./House";
import { lampBeam } from "../../lib/beams";
import { Beams } from "../finish/beams";
import { useRenderStyle } from "../RenderStyleContext";

const pages = new Map<string, THREE.CanvasTexture>();
/** One month on a wall calendar. */
function page(month: string, paper: string): THREE.CanvasTexture {
  const key = `${month}|${paper}`;
  const hit = pages.get(key);
  if (hit) return hit;
  const [W, H] = [1024, Math.round((1024 * PAGE.h) / PAGE.w)];
  const c = document.createElement("canvas");
  [c.width, c.height] = [W, H];
  const g = c.getContext("2d")!;
  g.fillStyle = paper;
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#B63A2B";
  g.fillRect(0, 0, W, 330);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#FBF7EE";
  g.font = "bold 210px Helvetica, Arial, sans-serif";
  g.fillText(month, W / 2, 182, W - 120);
  const [cell, top] = [(W - 100) / 7, 470];
  g.font = "bold 44px Helvetica, Arial, sans-serif";
  "SMTWTFS".split("").forEach((d, i) => { g.fillStyle = i === 0 ? "#B63A2B" : "#3A3C40"; g.fillText(d, 50 + cell * (i + 0.5), 400); });
  g.fillRect(50, 440, W - 100, 4);
  g.font = "68px Helvetica, Arial, sans-serif";
  for (let d = 1; d <= 30; d++) {
    const at = d + 2;
    g.fillStyle = at % 7 === 0 ? "#B63A2B" : "#26282B";
    g.fillText(String(d), 50 + cell * ((at % 7) + 0.5), top + 80 + Math.floor(at / 7) * 180);
  }
  g.fillStyle = "#C9C4B6";
  for (let r = 1; r < 5; r++) g.fillRect(50, top - 12 + r * 180, W - 100, 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  pages.set(key, tex);
  return tex;
}

/** A sheet of paper facing +z that lifts off the wall towards its foot. */
const Sheet: React.FC<{ w: number; h: number; lift: number; y?: number; z?: number; map: THREE.Texture }> = ({ w, h, lift, y = 0, z = 0, map }) => {
  const shape = useMemo(() => {
    const g = new THREE.PlaneGeometry(w, h, 12, 20);
    const at = g.getAttribute("position");
    for (let i = 0; i < at.count; i++) {
      const down = 0.5 - at.getY(i) / h;
      at.setZ(i, lift * down ** 3 * (1 + 0.5 * (at.getX(i) / w)));
    }
    g.computeVertexNormals();
    return g;
  }, [w, h, lift]);
  return <mesh geometry={shape} position={[0, y, z]} castShadow receiveShadow userData={{ ink: false }}><meshStandardMaterial map={map} roughness={0.92} side={THREE.DoubleSide} /></mesh>;
};

export const RealisticSmall: React.FC<{ item: DressingItemSpec & { kind: Small }; lighting: Scene3dSpec["lighting"]; indoors: boolean; seed: number; frame?: number | undefined; fps?: number | undefined }> = ({ item, lighting, indoors, seed, frame = 0, fps = 30 }) => {
  const { weatherKind } = useRenderStyle();
  const color = item.color ?? SMALL_COLOR[item.kind];
  const t = frame / Math.max(1, fps);
  switch (item.kind) {
    case "flowers":
      return (
        <>
          <BuiltParts built={buildFlowerBed()} indoors />
          {([0, 1] as const).map(half => (
            <group key={half} rotation={[Math.cos(t * 1.3 + half * 2 + seed) * 0.02, 0, Math.sin(t * 1.7 + half * 1.4 + seed) * 0.032]}><BuiltParts built={buildFlowers(color, half)} indoors /></group>
          ))}
        </>
      );
    case "pumpkin": return <BuiltParts built={buildPumpkin(color)} seed={seed} indoors />;
    case "fence": return <BuiltParts built={buildFence(color)} seed={seed} />;
    case "trash-can": return <BuiltParts built={buildTrashCan(color)} seed={seed} indoors={indoors} />;
    case "sign": {
      const { w, h, x, y, z } = SIGN_FACE;
      const words = textTexture(item.text ?? "FOR SALE", color, "#A8322A", w / h, false);
      return (
        <>
          <BuiltParts built={buildSign(color)} seed={seed} />
          {[0, 1].map(back => <mesh key={back} position={[x, y, back ? -z : z]} rotation={[0, back * Math.PI, 0]} receiveShadow userData={{ ink: false }}><planeGeometry args={[w, h]} /><meshStandardMaterial map={words} roughness={0.7} /></mesh>)}
        </>
      );
    }
    case "streetlight": {
      const lit = lampsOn(lighting);
      return (
        <>
          <BuiltParts built={buildStreetlight(color)} lit={lit} />
          {lit > 0 && <pointLight position={[STREET_LAMP[0], STREET_LAMP[1] - 0.45, STREET_LAMP[2]]} color="#FFCF8E" intensity={20} distance={13} decay={1.6} />}
          {lit > 0 && <Beams beams={[lampBeam([STREET_LAMP[0], STREET_LAMP[1] - 0.12, STREET_LAMP[2]], [STREET_LAMP[0], 0, STREET_LAMP[2]], 0.36, "#FFCF8E", weatherKind === "mist" || weatherKind === "rain" ? 0.34 : 0.18)]} t={t} />}
        </>
      );
    }
    case "calendar":
      return (
        <>
          <BuiltParts built={buildCalendar(color)} indoors />
          <Sheet w={PAGE.w} h={PAGE.h} y={PAGE.y} z={PAGE.z} lift={0.035} map={page(item.text ?? "OCT", color)} />
        </>
      );
    case "wall-phone": return <BuiltParts built={buildWallPhone(color)} indoors />;
    case "sticky-note": return <group rotation={[0, 0, 0.06]}><Sheet w={0.25} h={0.25} z={0.003} lift={0.03} map={textTexture(item.text || " ", color, "#2C3A66", 1, false)} /></group>;
  }
};
