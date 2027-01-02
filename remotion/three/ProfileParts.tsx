import React, { useContext, useMemo } from "react";
import * as THREE from "three";
import { earPlacement, HEAD_OUTLINES, morphHeadOutline, outline, SIDE_FACE, SIDE_BEARD_LOCKS, SIDE_FACIAL_HAIR, SIDE_HATS, sideTorso, type ProfileMode, type Pt } from "../lib/profileShapes";
import { lock } from "../lib/beardShapes";
import { isSculptedStyle, sculptedHair, type HairPiece } from "../lib/hairShapes";
import { garmentMaterialProps, type GarmentFinish } from "../lib/clothing";
import { makeEarConchaShape, makeEarShape, type NoseShapeKind } from "../lib/anatomyShapes";
import { useInkWeight } from "./RenderStyleContext";
import { Flat2DPart, INK, OUTLINE_PAD, OUTLINE_Z, ShadingContext, Shape2DPart, type TorsoVariant } from "./CharacterAppearanceLayers";

/** An even-width ink line around an outline. */
function inkGeometry(pts: Pt[], pad: number): THREE.BufferGeometry {
  const n = pts.length;
  const area = pts.reduce((a, [x, y], i) => a + x * pts[(i + 1) % n]![1] - pts[(i + 1) % n]![0] * y, 0);
  const out = area > 0 ? 1 : -1;
  const pos: number[] = [];
  const idx: number[] = [];
  pts.forEach(([x, y], i) => {
    const [ax, ay] = pts[(i + n - 1) % n]!;
    const [bx, by] = pts[(i + 1) % n]!;
    const l = Math.hypot(bx - ax, by - ay) || 1;
    pos.push(x, y, 0, x + (out * (by - ay) * pad) / l, y - (out * (bx - ax) * pad) / l, 0);
    const j = (i + 1) % n;
    idx.push(i * 2, i * 2 + 1, j * 2, i * 2 + 1, j * 2 + 1, j * 2);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

const fillGeoCache = new WeakMap<Pt[], THREE.ShapeGeometry>();
const inkGeoCache = new WeakMap<Pt[], Map<number, THREE.BufferGeometry>>();

function cachedFillGeo(pts: Pt[]): THREE.ShapeGeometry {
  let g = fillGeoCache.get(pts);
  if (!g) {
    g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))));
    fillGeoCache.set(pts, g);
  }
  return g;
}

function cachedInkGeo(pts: Pt[], pad: number): THREE.BufferGeometry {
  let byPad = inkGeoCache.get(pts);
  if (!byPad) {
    byPad = new Map();
    inkGeoCache.set(pts, byPad);
  }
  let g = byPad.get(pad);
  if (!g) {
    g = inkGeometry(pts, pad);
    byPad.set(pad, g);
  }
  return g;
}

/** A filled shape with a bold, even ink outline. `pts` must keep its identity between renders. */
export const OutlinePart: React.FC<{ pts: Pt[]; color: string; position?: [number, number, number]; ink?: number; castShadow?: boolean; finish?: GarmentFinish }> = ({ pts, color, position = [0, 0, 0], ink: fullInk = OUTLINE_PAD, castShadow = false, finish }) => {
  const ink = fullInk * useInkWeight();
  const shading = useContext(ShadingContext);
  const mat = garmentMaterialProps(finish);
  const emissive = useMemo(() => new THREE.Color(color).multiply(new THREE.Color(shading.tint)), [color, shading.tint]);
  const geo = useMemo(() => cachedFillGeo(pts), [pts]);
  const inkGeo = useMemo(() => (ink > 0 ? cachedInkGeo(pts, ink) : null), [pts, ink]);
  return (
    <group position={position}>
      {inkGeo && (
        <mesh geometry={inkGeo} position={[0, 0, OUTLINE_Z]}>
          <meshBasicMaterial color={INK} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={2} polygonOffsetUnits={2} />
        </mesh>
      )}
      <mesh geometry={geo} castShadow={castShadow}>
        <meshStandardMaterial color={color} emissive={emissive} emissiveIntensity={shading.emissiveIntensity} roughness={mat.roughness} metalness={mat.metalness} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </mesh>
    </group>
  );
};

/** A part given as a few points, smoothed. */
export const Smooth: React.FC<{ points: Pt[]; color: string; z?: number; ink?: number }> = ({ points, color, z = 0, ink }) => {
  const key = JSON.stringify(points);
  const pts = useMemo(() => outline(points), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return <OutlinePart pts={pts} color={color} position={[0, 0, z]} {...(ink !== undefined ? { ink } : {})} />;
};

const SIDE_EAR_SHAPE = makeEarShape(1, "side");
const TQ_EAR_SHAPE = makeEarShape(-1, "front");
const SIDE_CONCHA_SHAPE = makeEarConchaShape(-1);

/** Head silhouette and anatomical contoured ear, facing right. Morphs continuously when `absYawRad` is provided. */
export const ProfileHead: React.FC<{ mode: ProfileMode; skin: string; earShade: string; rimColor: string; rimX: number; earHidden?: boolean; absYawRad?: number }> = ({ mode, skin, earShade, rimColor, rimX, earHidden = false, absYawRad }) => {
  const headPts = absYawRad !== undefined ? morphHeadOutline(absYawRad) : HEAD_OUTLINES[mode];
  const ear = earPlacement(mode, earHidden, headPts);
  return (
    <>
      {!earHidden && (mode === "side" ? (
        <group position={[ear.x, ear.y, ear.z]}>
          <Shape2DPart shape={SIDE_EAR_SHAPE} color={skin} outlineScale={[1.18, 1.12]} castShadow={false} />
          <Shape2DPart shape={SIDE_CONCHA_SHAPE} color={earShade} outline={false} castShadow={false} position={[-0.012, 0, 0.005]} />
        </group>
      ) : (
        <group position={[ear.x, ear.y, ear.z]}>
          <Shape2DPart shape={TQ_EAR_SHAPE} color={skin} outlineScale={[1.2, 1.12]} castShadow={false} />
          <Shape2DPart shape={SIDE_CONCHA_SHAPE} color={earShade} outline={false} castShadow={false} position={[-0.014, 0, 0.005]} />
        </group>
      ))}
      <OutlinePart pts={headPts} color={rimColor} ink={0} position={[rimX, 0, -0.012]} />
      <OutlinePart pts={headPts} color={skin} castShadow />
    </>
  );
};

/** A nose turned to the right, drawn as a clean sculpted ink contour + subtle nostril dot, projected continuously by `absYawRad`. */
const NOSE_CURVES: Record<NoseShapeKind, THREE.CatmullRomCurve3> = {
  straight: new THREE.CatmullRomCurve3([[0, 0.42], [0.03, 0.38], [0.075, 0.325], [0.06, 0.3], [0.01, 0.3]].map(([x, y]) => new THREE.Vector3(x!, y!, 0))),
  button: new THREE.CatmullRomCurve3([[0, 0.405], [0.022, 0.37], [0.062, 0.33], [0.052, 0.308], [0.012, 0.308]].map(([x, y]) => new THREE.Vector3(x!, y!, 0))),
  aquiline: new THREE.CatmullRomCurve3([[0, 0.43], [0.044, 0.388], [0.088, 0.322], [0.062, 0.296], [0.008, 0.298]].map(([x, y]) => new THREE.Vector3(x!, y!, 0))),
  broad: new THREE.CatmullRomCurve3([[0, 0.415], [0.032, 0.376], [0.072, 0.32], [0.064, 0.295], [0.004, 0.296]].map(([x, y]) => new THREE.Vector3(x!, y!, 0))),
};
const NOSE_GEOS: Record<NoseShapeKind, THREE.TubeGeometry> = {
  straight: new THREE.TubeGeometry(NOSE_CURVES.straight, 20, 0.0105, 5),
  button: new THREE.TubeGeometry(NOSE_CURVES.button, 20, 0.0102, 5),
  aquiline: new THREE.TubeGeometry(NOSE_CURVES.aquiline, 20, 0.0105, 5),
  broad: new THREE.TubeGeometry(NOSE_CURVES.broad, 20, 0.0112, 5),
};

export const ThreeQuarterNose: React.FC<{ absYawRad?: number; noseShape?: NoseShapeKind }> = ({ absYawRad, noseShape = "straight" }) => {
  // Smoothly project protrusion from slight 3/4 (22.5° → ~0.58) through classic 3/4 (45° → 1.0) to steep 3/4 (67.5° → ~1.22)
  const yaw = absYawRad ?? Math.PI / 4;
  const proj = Math.max(0.45, Math.min(1.25, Math.sin(yaw) / Math.sin(Math.PI / 4)));
  const offsetX = 0.006 + 0.018 * proj;
  return (
    <group position={[offsetX, 0, 0.016]} scale={[proj, 1, 1]}>
      <mesh geometry={NOSE_GEOS[noseShape]} scale={[1, 1, 0.1]}>
        <meshBasicMaterial color={INK} />
      </mesh>
      <Flat2DPart w={0.018} h={0.011} r={0.005} color={INK} outline={false} castShadow={false} position={[0.032, 0.308, 0.002]} rotationZ={-0.18} />
    </group>
  );
};

const shade = (hex: string, factor: number) => `#${new THREE.Color(hex).multiplyScalar(factor).getHexString()}`;

/** Sculpted hair: inked silhouette with darker and lighter locks for volume. */
export const SculptedHair: React.FC<{ piece: HairPiece; color: string; backZ?: number; z?: number }> = ({ piece, color, backZ = -0.085, z = 0.002 }) => (
  <group>
    {piece.back?.map((pts, i) => <Smooth key={`b${i}`} points={pts} color={shade(color, 0.86)} z={backZ + i * 0.001} />)}
    <Smooth points={piece.cap} color={color} z={z} />
    {piece.shadows.map((pts, i) => <OutlinePart key={`s${i}`} pts={pts} color={shade(color, 0.78)} ink={0} position={[0, 0, z + 0.003]} />)}
    {piece.lights.map((pts, i) => <OutlinePart key={`l${i}`} pts={pts} color={shade(color, 1.3)} ink={0} position={[0, 0, z + 0.005]} />)}
    {piece.over?.map((pts, i) => <Smooth key={`o${i}`} points={pts} color={color} z={z + 0.016} />)}
    {piece.detail?.map((pts, i) => <OutlinePart key={`d${i}`} pts={pts} color={shade(color, 0.72)} ink={0} position={[0, 0, z + 0.02]} />)}
    {piece.ties?.map((t, i) => <Smooth key={`t${i}`} points={t.pts} color={t.color} z={z + 0.024} />)}
  </group>
);

/** Hair from the side, facing right (head units). */
export const SideHairPart: React.FC<{ style: string; len?: number; color: string; underHat?: boolean }> = ({ style, len = 1, color, underHat = false }) => {
  if (!isSculptedStyle(style)) return null;
  return (
    <group position={[0, 0, 0.024]}>
      <SculptedHair piece={sculptedHair(style, "side", len, underHat)} color={color} backZ={-0.075} />
    </group>
  );
};

/** Beard or mustache from the side, facing right (head units). */
export const SideFacialHair: React.FC<{ style: string; color: string; dark: string; stubble: string }> = ({ style, color, dark, stubble }) => {
  if (style === "stubble") return <group position={[0, 0, 0.007]}><Smooth points={SIDE_FACIAL_HAIR.stubble} color={stubble} ink={0} /></group>;
  const full = style === "beard" || style === "full-beard";
  const drooping = style === "drooping-mustache" || style === "long-beard";
  const beard = style === "beard" ? "beard" : style === "full-beard" ? "full" : style === "long-beard" ? "long" : style === "goatee" ? "goatee" : null;
  return (
    <group position={[0, 0, 0.014]}>
      {beard && <Smooth points={SIDE_FACIAL_HAIR[beard]} color={color} ink={0.016} />}
      {beard && SIDE_BEARD_LOCKS[beard].map(([from, to, bend, width], i) => (
        <OutlinePart key={i} pts={lock(from, to, bend, width)} color={dark} ink={0} position={[0, 0, 0.002]} />
      ))}
      <Smooth points={drooping ? SIDE_FACIAL_HAIR.drooping : SIDE_FACIAL_HAIR.mustache} color={full ? dark : color} z={0.004} ink={0.016} />
    </group>
  );
};

/** Hats with a front and a back, from the side, facing right (head units). Returns null for hats that look the same all round. */
export function sideHat(style: string, color: string, trim: string, crest: string): React.ReactNode | null {
  switch (style) {
    case "cap":
      return (
        <>
          <Smooth points={SIDE_HATS.capBill} color={color} />
          <Smooth points={SIDE_HATS.capDome} color={color} z={0.005} />
          <Flat2DPart w={0.07} h={0.05} r={0.025} color={trim} castShadow={false} position={[-0.05, 1.04, 0.004]} />
        </>
      );
    case "hood":
    case "headscarf":
    case "hijab":
      return (
        <>
          <Smooth points={SIDE_HATS.hood} color={color} />
          {style !== "hood" && <Flat2DPart w={0.3} h={0.03} r={0.015} color={trim} outline={false} castShadow={false} position={[0.14, 0.76, 0.006]} rotationZ={0.45} />}
        </>
      );
    case "visor-helmet":
      return (
        <>
          <Flat2DPart w={0.98} h={0.62} r={0.3} color={color} position={[-0.04, 0.74, 0.004]} />
          <Flat2DPart w={0.46} h={0.24} r={0.1} color={trim} position={[0.22, 0.54, 0.016]} />
        </>
      );
    case "cyber-visor":
      return (
        <>
          <Flat2DPart w={0.4} h={0.05} r={0.02} color={trim} outline={false} castShadow={false} position={[-0.1, 0.47, 0.01]} />
          <Flat2DPart w={0.32} h={0.16} r={0.06} color={trim} position={[0.23, 0.46, 0.02]} />
        </>
      );
    case "kabuto":
      return (
        <>
          <Smooth points={SIDE_HATS.neckGuard} color={color} z={-0.01} />
          <Smooth points={SIDE_HATS.capDome} color={color} />
          <Flat2DPart w={0.36} h={0.09} r={0.04} color={color} position={[0.34, 0.71, 0.008]} rotationZ={-0.1} />
          <Flat2DPart w={0.16} h={0.2} r={0.06} color={color} position={[0.02, 0.66, 0.012]} />
          <Flat2DPart w={0.07} h={0.07} r={0.035} color={trim} outline={false} position={[0.02, 0.66, 0.016]} />
          <Flat2DPart w={0.07} h={0.46} r={0.035} color={trim} position={[0.44, 0.98, 0.004]} rotationZ={-0.2} />
        </>
      );
    case "turban":
      return (
        <>
          <Flat2DPart w={0.94} h={0.38} r={0.19} color={color} position={[-0.02, 0.92, 0]} />
          <Flat2DPart w={0.86} h={0.16} r={0.08} color={color} position={[-0.04, 0.86, 0.005]} rotationZ={0.2} />
          <Flat2DPart w={0.07} h={0.3} r={0.035} color={crest} position={[0.38, 1.08, 0.004]} rotationZ={-0.1} />
          <Flat2DPart w={0.1} h={0.16} r={0.05} color={trim} position={[0.38, 0.92, 0.014]} />
        </>
      );
    case "putong":
    case "headband":
      return (
        <>
          <Flat2DPart w={0.1} h={style === "putong" ? 0.34 : 0.24} r={0.04} color={color} position={[-0.5, 0.62, -0.006]} rotationZ={-0.3} />
          <Flat2DPart w={0.88} h={style === "putong" ? 0.2 : 0.12} r={0.06} color={color} position={[-0.04, 0.78, 0.006]} rotationZ={0.04} />
          <Flat2DPart w={0.86} h={0.04} r={0.015} color={trim} outline={false} position={[-0.04, 0.78, 0.01]} rotationZ={0.04} />
        </>
      );
    case "helmet":
      return (
        <>
          <Smooth points={SIDE_HATS.neckGuard} color={color} z={-0.01} />
          <Smooth points={SIDE_HATS.capDome} color={color} z={0.004} />
          <Flat2DPart w={0.86} h={0.05} r={0.02} color={trim} outline={false} castShadow={false} position={[0.02, 0.75, 0.01]} />
          <Flat2DPart w={0.22} h={0.04} r={0.02} color="#F8FAFC" outline={false} castShadow={false} position={[0.08, 0.96, 0.01]} rotationZ={-0.22} />
        </>
      );
    case "chinese-general-helmet":
      return (
        <>
          {/* Flowing white/colored horsehair plume sweeping back from the crown finial */}
          <Flat2DPart w={0.46} h={0.24} r={0.12} color={crest} position={[-0.32, 1.12, -0.024]} rotationZ={0.34} />
          <Flat2DPart w={0.32} h={0.62} r={0.14} color={crest} position={[-0.56, 0.78, -0.028]} rotationZ={0.24} />
          {/* Flared lamellar neck-guard sweeping down the back of the head (face stays 100% unobstructed) */}
          <Smooth points={SIDE_HATS.neckGuard} color={color} z={-0.012} />
          <Flat2DPart w={0.32} h={0.04} r={0.015} color={trim} outline={false} castShadow={false} position={[-0.38, 0.34, -0.006]} rotationZ={0.14} />
          {/* Engraved silver-steel dome & top golden finial spire */}
          <Smooth points={SIDE_HATS.capDome} color={color} z={0.004} />
          <Flat2DPart w={0.15} h={0.2} r={0.05} color={trim} position={[-0.02, 1.12, 0.006]} />
          {/* Near-side cheek/ear guard sitting cleanly behind the jawline (never over eyes/nose/mouth) */}
          <Flat2DPart w={0.22} h={0.38} r={0.06} color={color} position={[-0.14, 0.54, 0.009]} rotationZ={-0.12} />
          <Flat2DPart w={0.18} h={0.035} r={0.015} color={trim} outline={false} castShadow={false} position={[-0.16, 0.37, 0.013]} rotationZ={-0.12} />
          {/* Forward-sweeping winged brow-crest & gold brow band + front medallion */}
          <Flat2DPart w={0.16} h={0.46} r={0.04} color={color} position={[0.3, 1.04, 0.012]} rotationZ={-0.28} />
          <Flat2DPart w={0.06} h={0.38} r={0.02} color={trim} outline={false} castShadow={false} position={[0.31, 1.04, 0.016]} rotationZ={-0.28} />
          <Flat2DPart w={0.84} h={0.075} r={0.03} color={trim} position={[0.04, 0.77, 0.014]} />
          <Flat2DPart w={0.14} h={0.16} r={0.05} color={trim} position={[0.38, 0.87, 0.018]} />
        </>
      );
    default:
      return null;
  }
}

/** Silhouette-clipped rear-flank cel shadow for `SideTorsoPart`. */
function makeSideTorsoShadowShape(torsoW: number, variant: TorsoVariant): THREE.Shape {
  const k = torsoW / 0.88;
  const seat = variant === "feminine" ? 0.31 : variant === "stocky" ? 0.3 : 0.27;
  const waist = variant === "feminine" ? 0.17 : variant === "stocky" ? 0.35 : 0.23;
  const s = new THREE.Shape();
  s.moveTo(-0.08 * k, 0.48);
  s.quadraticCurveTo(-0.22 * k, 0.4, -0.27 * k, 0.24);
  s.bezierCurveTo(-0.28 * k, 0.08, (-waist * 0.9 - 0.02) * k, -0.15, (-seat + 0.02) * k, -0.34);
  s.quadraticCurveTo(-seat * k, -0.45, (-seat + 0.08) * k, -0.52);
  s.lineTo((-seat + 0.2) * k, -0.52);
  s.bezierCurveTo((-waist * 0.55) * k, -0.22, -0.14 * k, 0.1, -0.08 * k, 0.48);
  s.closePath();
  return s;
}

function makeSideWaistFoldShape(k: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.08 * k, 0);
  s.quadraticCurveTo(0.02 * k, -0.018, 0.11 * k, -0.004);
  s.quadraticCurveTo(0.02 * k, -0.006, -0.08 * k, 0);
  s.closePath();
  return s;
}

/** Torso from the side, facing right, with silhouette-clipped rear-flank core shadow and curved waist crease. */
export const SideTorsoPart: React.FC<{ torsoW: number; variant: TorsoVariant; color: string; rimColor: string; rimX: number; finish?: GarmentFinish }> = ({ torsoW, variant, color, rimColor, rimX, finish }) => {
  const pts = useMemo(() => sideTorso(torsoW, variant), [torsoW, variant]);
  const k = torsoW / 0.88;
  const shadowGeo = useMemo(() => new THREE.ShapeGeometry(makeSideTorsoShadowShape(torsoW, variant), 14), [torsoW, variant]);
  const foldGeo = useMemo(() => new THREE.ShapeGeometry(makeSideWaistFoldShape(k), 10), [k]);
  return (
    <>
      <OutlinePart pts={pts} color={rimColor} ink={0} position={[rimX, 0, -0.012]} />
      <OutlinePart pts={pts} color={color} castShadow finish={finish} />
      {/* Silhouette-clipped directional rear-flank core shadow + tapered curved waist fold */}
      <mesh geometry={shadowGeo} position={[0, 0, 0.002]} castShadow={false}>
        <meshBasicMaterial color="#1D1D1F" transparent opacity={0.1} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={foldGeo} position={[0, -0.18, 0.003]} castShadow={false}>
        <meshBasicMaterial color="#1D1D1F" transparent opacity={0.14} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </>
  );
};
