import React, { useMemo } from "react";
import { GLOWS, SCREEN } from "./finish/lights";
import * as THREE from "three";
import type { SceneEra } from "../../src/script/scriptJson.js";
import { getBeveledBoxGeometry } from "../lib/bevelGeo";
import { getScreenTexture, type ScreenMotif, type ScreenSubject } from "./screenTextures";
import { buildDesk } from "../lib/realisticFurniture";
import { BuiltParts } from "./realistic/House";
import { ContactShadow } from "./ContactShadow";
import { useRenderStyle } from "./RenderStyleContext";
import { SurfaceMaterial, type SurfaceMaterialKind } from "./materials";

export type DeskStyle = "executive" | "modern-table" | "study" | "conference";

interface Desk3DProps {
  color?: string;
  era?: SceneEra;
  deskStyle?: DeskStyle;
  hasComputer?: boolean;
  screenMotif?: ScreenMotif;
  screenSubject?: ScreenSubject;
  screenTitle?: string;
  screenLines?: string[];
  screenAccent?: string;
}

const METAL_DARK = "#262B36";
const BRASS = "#D4A037";
const LEATHER = "#1E293B";

/** Shifts a hex color darker/lighter by a fixed delta for wood trim, drawer faces, and plinths. */
function shadeHex(hex: string, delta: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1]!, 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, v + delta));
  const r = clamp((n >> 16) & 255);
  const g = clamp((n >> 8) & 255);
  const b = clamp(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

const Part: React.FC<{
  size: [number, number, number];
  pos: [number, number, number];
  rot?: [number, number, number];
  color: string;
  kind?: SurfaceMaterialKind;
}> = ({ size, pos, rot, color, kind = "wood" }) => {
  const { shadingMode } = useRenderStyle();
  const useBevel = shadingMode === "pbr" && Math.min(size[0], size[1], size[2]) >= 0.03;
  return (
    <mesh position={pos} rotation={rot} geometry={useBevel ? getBeveledBoxGeometry(size[0], size[1], size[2]) : undefined} castShadow receiveShadow>
      {!useBevel && <boxGeometry args={size} />}
      <SurfaceMaterial color={color} kind={kind} />
    </mesh>
  );
};

/** 3-drawer cabinet pedestal with recessed drawer fronts, shadow reveals, and metallic pulls. */
const DrawerPedestal: React.FC<{
  x: number;
  bodyColor: string;
  drawerColor: string;
  pullColor: string;
}> = ({ x, bodyColor, drawerColor, pullColor }) => (
  <group position={[x, 0, 0]}>
    {/* Main cabinet carcase */}
    <Part size={[0.62, 1.06, 1.08]} pos={[0, 0.61, 0]} color={bodyColor} />
    {/* Recessed plinth foot */}
    <Part size={[0.56, 0.08, 1.0]} pos={[0, 0.04, 0]} color={shadeHex(bodyColor, -22)} />
    {/* 3 layered drawer fronts on front (+z) and back (-z) faces */}
    {[0.28, 0.61, 0.94].map((dy, i) => (
      <group key={i} position={[0, dy, 0]}>
        <Part size={[0.52, 0.25, 0.04]} pos={[0, 0, 0.55]} color={drawerColor} />
        <Part size={[0.16, 0.035, 0.04]} pos={[0, 0.02, 0.585]} color={pullColor} kind="metal" />
      </group>
    ))}
  </group>
);

/** Optional desktop computer workstation (modern widescreen or vintage CRT). */
const ComputerWorkstation: React.FC<{
  era?: SceneEra;
  screenMotif?: ScreenMotif;
  screenSubject?: ScreenSubject;
  screenTitle?: string;
  screenLines?: string[];
  screenAccent?: string;
}> = ({ era, screenMotif, screenSubject, screenTitle, screenLines, screenAccent }) => {
  const isVintage = era === "vintage";
  const linesKey = screenLines?.join("||") ?? "";
  const screenTex = useMemo(
    () =>
      getScreenTexture(
        screenMotif ?? (isVintage ? "terminal" : "code"),
        isVintage ? "#0B1F14" : "#0F172A",
        screenAccent ?? (isVintage ? "#4ADE80" : "#38BDF8"),
        screenTitle ?? (screenLines?.length ? "" : (isVintage ? "OFFICE RECORDS" : "OFFICE DESK")),
        screenLines?.length ? screenLines : (isVintage ? ["LEDGER OPEN", "FILE READY", "SAVED"] : ["DAILY REPORT", "SCHEDULE", "FILES READY"]),
        isVintage ? 1.25 : 1.65,
        screenSubject,
      ),
    [isVintage, screenMotif, screenSubject, screenTitle, linesKey, screenAccent],
  );

  if (isVintage) {
    return (
      <group position={[-0.32, 1.32, -0.06]}>
        {/* Beige retro desktop tower base + CRT monitor */}
        <Part size={[0.78, 0.14, 0.56]} pos={[0, 0.07, -0.04]} color="#DDD6C7" />
        <Part size={[0.18, 0.02, 0.04]} pos={[0.22, 0.08, 0.25]} color="#334155" />
        <Part size={[0.62, 0.52, 0.48]} pos={[0, 0.4, -0.04]} color="#E7E1D3" />
        <mesh position={[0, 0.41, 0.205]} userData={SCREEN}>
          <planeGeometry args={[0.48, 0.38]} />
          <meshBasicMaterial map={screenTex} />
        </mesh>
        {/* Chunky retro keyboard */}
        <Part size={[0.64, 0.045, 0.22]} pos={[0, 0.025, 0.36]} rot={[0.08, 0, 0]} color="#DDD6C7" />
        <Part size={[0.56, 0.02, 0.15]} pos={[0, 0.052, 0.36]} rot={[0.08, 0, 0]} color="#B8B0A0" />
      </group>
    );
  }

  return (
    <group position={[-0.28, 1.32, -0.04]}>
      {/* Dark desk mat */}
      <Part size={[1.18, 0.012, 0.58]} pos={[0.06, 0.006, 0.18]} color={LEATHER} />
      {/* Monitor stand base & angled neck */}
      <Part size={[0.34, 0.02, 0.24]} pos={[0, 0.015, -0.14]} color="#475569" />
      <Part size={[0.09, 0.28, 0.05]} pos={[0, 0.16, -0.18]} rot={[-0.14, 0, 0]} color="#64748B" />
      {/* Thin-bezel widescreen monitor housing */}
      <Part size={[0.98, 0.58, 0.045]} pos={[0, 0.48, -0.15]} color="#1E293B" />
      {/* Illuminated illustrated UI screen */}
      <mesh position={[0, 0.485, -0.124]} userData={SCREEN}>
        <planeGeometry args={[0.9, 0.5]} />
        <meshBasicMaterial map={screenTex} />
      </mesh>
      {/* Slim modern keyboard + keycap grid */}
      <Part size={[0.58, 0.02, 0.2]} pos={[-0.04, 0.02, 0.22]} rot={[0.06, 0, 0]} color="#334155" />
      <Part size={[0.52, 0.012, 0.14]} pos={[-0.04, 0.032, 0.22]} rot={[0.06, 0, 0]} color="#94A3B8" />
      {/* Ergonomic wireless mouse */}
      <mesh position={[0.42, 0.028, 0.22]} scale={[0.9, 0.5, 1.35]} castShadow>
        <sphereGeometry args={[0.052, 10, 8]} />
        <SurfaceMaterial kind="metal" color="#475569" />
      </mesh>
    </group>
  );
};

/**
 * Illustrated 3D table/desk supporting 4 architectural silhouettes ("executive", "modern-table",
 * "study", "conference") with beveled tops, drawer pulls, legs/stretchers, era-aware accessories,
 * and an OPTIONAL computer workstation (controlled by `hasComputer`).
 */
export const Desk3D: React.FC<Desk3DProps> = ({
  color,
  era,
  deskStyle,
  hasComputer = false,
  screenMotif,
  screenSubject,
  screenTitle,
  screenLines,
  screenAccent,
}) => {
  const isHistorical = era === "ancient" || era === "medieval" || era === "renaissance" || era === "early-modern";
  const isVintage = era === "vintage";
  const isModern = era === "modern" || era === "futuristic";

  const resolvedStyle: DeskStyle =
    deskStyle ?? (isModern ? "modern-table" : isHistorical ? "conference" : "executive");

  /** The realistic look builds the desks with drawers in full; the plain tables already have their true shape. */
  const built = useRenderStyle().look === "realistic" && (resolvedStyle === "executive" || resolvedStyle === "study");
  const topColor = color ?? (isModern ? "#C89D6C" : isHistorical ? "#7C4A22" : "#8B4513");
  const edgeColor = shadeHex(topColor, -20);
  const bodyColor = shadeHex(topColor, -14);
  const drawerColor = shadeHex(topColor, 8);
  const legColor = isModern ? METAL_DARK : shadeHex(topColor, -24);
  const pullColor = isModern ? "#CBD5E1" : BRASS;

  return (
    <group>
      <ContactShadow width={2.9} depth={1.4} opacity={0.44} />
      {built && <BuiltParts built={buildDesk(topColor, [2.86, 1.32, 1.34])} indoors />}
      {!built && (<>
      {/* Beveled tabletop slab + recessed under-apron lip (top surface at y = 1.32) */}
      <Part size={[2.86, 0.11, 1.34]} pos={[0, 1.265, 0]} color={topColor} />
      <Part size={[2.76, 0.07, 1.24]} pos={[0, 1.18, 0]} color={edgeColor} />

      {/* Style-specific lower frame / pedestals / legs */}
      {resolvedStyle === "executive" && (
        <group>
          <DrawerPedestal x={-1.0} bodyColor={bodyColor} drawerColor={drawerColor} pullColor={pullColor} />
          <DrawerPedestal x={1.0} bodyColor={bodyColor} drawerColor={drawerColor} pullColor={pullColor} />
          {/* Framed modesty panel with decorative inset */}
          <Part size={[1.44, 0.9, 0.08]} pos={[0, 0.68, -0.44]} color={bodyColor} />
          <Part size={[1.22, 0.68, 0.04]} pos={[0, 0.68, -0.39]} color={drawerColor} />
          {/* Center slim pencil drawer */}
          <Part size={[1.3, 0.12, 0.85]} pos={[0, 1.12, 0.06]} color={bodyColor} />
          <Part size={[0.18, 0.03, 0.04]} pos={[0, 1.12, 0.5]} color={pullColor} />
        </group>
      )}

      {resolvedStyle === "modern-table" && (
        <group>
          {/* Sleek angled steel A-frame legs on left & right + crossbar stretcher */}
          {([-1.22, 1.22] as const).map(lx => (
            <group key={lx} position={[lx, 0, 0]}>
              <Part size={[0.08, 1.18, 0.08]} pos={[0, 0.58, 0.46]} rot={[0.08, 0, 0]} color={legColor} />
              <Part size={[0.08, 1.18, 0.08]} pos={[0, 0.58, -0.46]} rot={[-0.08, 0, 0]} color={legColor} />
              {/* Lower side tie rail */}
              <Part size={[0.06, 0.06, 0.96]} pos={[0, 0.24, 0]} color={legColor} />
            </group>
          ))}
          {/* Longitudinal stability crossbar */}
          <Part size={[2.44, 0.06, 0.06]} pos={[0, 0.24, -0.34]} color={legColor} />
          {/* Slim under-desk tray drawer */}
          <Part size={[1.15, 0.1, 0.58]} pos={[0.52, 1.1, 0.12]} color={edgeColor} />
          <Part size={[0.24, 0.025, 0.03]} pos={[0.52, 1.1, 0.42]} color={pullColor} />
        </group>
      )}

      {resolvedStyle === "study" && (
        <group>
          {/* Right 3-drawer cabinet + left tapered legs + back rail */}
          <DrawerPedestal x={0.98} bodyColor={bodyColor} drawerColor={drawerColor} pullColor={pullColor} />
          <Part size={[0.09, 1.16, 0.09]} pos={[-1.24, 0.58, 0.48]} color={legColor} />
          <Part size={[0.09, 1.16, 0.09]} pos={[-1.24, 0.58, -0.48]} color={legColor} />
          <Part size={[0.06, 0.08, 0.96]} pos={[-1.24, 0.28, 0]} color={legColor} />
          <Part size={[1.88, 0.44, 0.07]} pos={[-0.28, 0.9, -0.46]} color={bodyColor} />
        </group>
      )}

      {resolvedStyle === "conference" && (
        <group>
          {/* Sculptural 4-leg timber/conference table with recessed apron & lower stretcher */}
          {([-1.2, 1.2] as const).map(lx =>
            ([-0.48, 0.48] as const).map(lz => (
              <Part
                key={`${lx}:${lz}`}
                size={[0.13, 1.16, 0.13]}
                pos={[lx, 0.58, lz]}
                color={legColor}
              />
            )),
          )}
          {/* Side & center stretchers */}
          <Part size={[0.09, 0.09, 0.96]} pos={[-1.2, 0.26, 0]} color={legColor} />
          <Part size={[0.09, 0.09, 0.96]} pos={[1.2, 0.26, 0]} color={legColor} />
          <Part size={[2.4, 0.09, 0.1]} pos={[0, 0.26, 0]} color={legColor} />
        </group>
      )}

      </>)}

      {/* Optional computer workstation — ONLY when storyline sets hasComputer: true */}
      {hasComputer ? (
        <ComputerWorkstation
          era={era}
          screenMotif={screenMotif}
          screenSubject={screenSubject}
          screenTitle={screenTitle}
          screenLines={screenLines}
          screenAccent={screenAccent}
        />
      ) : isHistorical ? (
        /* Historical desk surface: parchment scroll, open folio, brass inkwell & warm candle */
        <group position={[0, 1.32, 0]}>
          <mesh position={[-0.65, 0.07, 0.08]} rotation={[0, 0.18, Math.PI / 2]} castShadow receiveShadow>
            <cylinderGeometry args={[0.065, 0.065, 0.68, 10]} />
            <SurfaceMaterial kind="paper" color="#EAD9B7" />
          </mesh>
          <Part size={[0.56, 0.025, 0.44]} pos={[0.05, 0.015, 0.1]} color="#F5EBD4" />
          {/* Brass candle holder + wax taper + warm flame */}
          <mesh position={[0.88, 0.07, -0.18]} castShadow receiveShadow>
            <cylinderGeometry args={[0.09, 0.14, 0.14, 10]} />
            <SurfaceMaterial kind="metal" color={BRASS} />
          </mesh>
          <mesh position={[0.88, 0.28, -0.18]} castShadow receiveShadow>
            <cylinderGeometry args={[0.045, 0.05, 0.28, 8]} />
            <SurfaceMaterial kind="paper" color="#FFF8E7" />
          </mesh>
          <mesh position={[0.88, 0.47, -0.18]} userData={GLOWS}>
            <sphereGeometry args={[0.052, 8, 8]} />
            <meshBasicMaterial color="#FFD86B" />
          </mesh>
        </group>
      ) : isVintage ? (
        /* Vintage desk surface: leather blotter, manila case folders & green banker's lamp */
        <group position={[0, 1.32, 0]}>
          <Part size={[1.05, 0.012, 0.62]} pos={[-0.1, 0.006, 0.08]} color="#1E3A2F" />
          <Part size={[0.52, 0.05, 0.66]} pos={[-0.78, 0.025, 0.06]} color="#E6C994" />
          <Part size={[0.48, 0.05, 0.62]} pos={[-0.75, 0.075, 0.04]} rot={[0, 0.14, 0]} color="#F7F4EC" />
          <mesh position={[0.82, 0.16, -0.2]} castShadow receiveShadow>
            <cylinderGeometry args={[0.04, 0.13, 0.32, 10]} />
            <SurfaceMaterial kind="metal" color={BRASS} />
          </mesh>
          <Part size={[0.42, 0.14, 0.22]} pos={[0.82, 0.38, -0.2]} color="#15803D" />
        </group>
      ) : (
        /* Clean modern table/desk surface (no computer): subtle blotter pad, tidy notebook stack & ceramic mug */
        <group position={[0, 1.32, 0]}>
          <Part size={[0.96, 0.01, 0.56]} pos={[-0.15, 0.005, 0.08]} color="#334155" />
          <Part size={[0.44, 0.035, 0.58]} pos={[-0.86, 0.018, 0.08]} color="#E2E8F0" />
          <Part size={[0.4, 0.03, 0.54]} pos={[-0.84, 0.048, 0.06]} rot={[0, 0.1, 0]} color="#F8FAFC" />
          {/* Ceramic coffee mug */}
          <mesh position={[0.82, 0.09, 0.12]} castShadow receiveShadow>
            <cylinderGeometry args={[0.075, 0.068, 0.18, 12]} />
            <SurfaceMaterial kind="ceramic" color="#F8FAFC" />
          </mesh>
          <mesh position={[0.9, 0.09, 0.12]} receiveShadow>
            <torusGeometry args={[0.045, 0.015, 6, 12]} />
            <SurfaceMaterial kind="ceramic" color="#F8FAFC" />
          </mesh>
        </group>
      )}
    </group>
  );
};
