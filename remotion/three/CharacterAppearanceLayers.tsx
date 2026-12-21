import React, { useMemo } from "react";
import * as THREE from "three";
import type {
  CharacterAccessorySpec,
  CharacterAppearanceSpec,
  CharacterCustomAccentSpec,
} from "../../src/script/scriptJson.js";
import type { CharacterProfileView } from "../lib/actor3d";
import { buildPrimitive2DShape, getPatternTexture } from "../lib/shape2d";
import { farSideHairPlacement, fitToTorso, FRONT_HAIR_OUTLINES, hairTransformForProfile, morphHeadOutline, SIDE_CAPE, THREE_QUARTER_HAIR_OUTLINES, type Pt, type TorsoFit } from "../lib/profileShapes";
import { beltBuckleWidth, garmentMaterialProps, isRearClothingView, lowerGarmentKinematics, upperGarmentFinish, type ClothingView, type GarmentFinish, type LowerLegPose } from "../lib/clothing";

const isRearProfileView = (view?: CharacterProfileView): boolean =>
  view === "back" || view === "back-left" || view === "back-right";
import { OutlinePart, sideHat, SideHairPart, Smooth } from "./ProfileParts";
import { getBadgeTexture } from "./sealTextures";
import { badgePlaneSize } from "../lib/badgesSeals";
import { tattoosForPlacement, type CharacterTattooSpec } from "../lib/tattoos";

export const INK = "#1D1D1F";
/** Uniform outline thickness around every 2D character body/garment part (sleek, refined movie-like line weight). */
export const OUTLINE_PAD = 0.025;
/** Z offset of a 2D part's ink silhouette behind its fill. Keep sibling outlined layers spaced by > |OUTLINE_Z| to prevent Z-fighting. */
export const OUTLINE_Z = -0.004;

export type TorsoVariant = "athletic" | "feminine" | "stocky";

/**
 * Anatomically sculpted 2D torso silhouette with sloped trapezius shoulders,
 * natural chest-to-waist taper, and gentle hip curve (uniform `pad` for crisp ink outlines).
 */
export function makeTorsoShape(
  torsoW: number,
  h = 1.06,
  variant: TorsoVariant = "athletic",
  pad = 0,
): THREE.Shape {
  const hh = h / 2 + pad;
  const neckW = torsoW * (variant === "feminine" ? 0.16 : 0.19) + pad * 0.6;
  const shoulderW = torsoW * (variant === "feminine" ? 0.48 : variant === "stocky" ? 0.56 : 0.55) + pad;
  const chestW = torsoW * (variant === "feminine" ? 0.46 : variant === "stocky" ? 0.54 : 0.50) + pad;
  const waistW = torsoW * (variant === "feminine" ? 0.35 : variant === "stocky" ? 0.50 : 0.41) + pad;
  const hipW = torsoW * (variant === "feminine" ? 0.49 : variant === "stocky" ? 0.52 : 0.46) + pad;

  const yTop = hh;
  const yShoulder = h * 0.37 + pad * 0.5;
  const yChest = h * 0.14;
  const yWaist = -h * 0.18;
  const yBot = -hh;
  const cornerR = 0.08 + pad * 0.5;

  const s = new THREE.Shape();
  // Start at top-center neckline
  s.moveTo(0, yTop);
  // Right trapezius slope from neck to rounded shoulder cap
  s.bezierCurveTo(neckW * 1.15, yTop, shoulderW * 0.78, yTop - 0.03, shoulderW, yShoulder);
  // Right deltoid / upper chest to ribcage
  s.bezierCurveTo(shoulderW * 1.05, yShoulder - 0.12, chestW * 1.02, yChest + 0.08, chestW, yChest);
  // Natural ribcage taper into waist
  s.bezierCurveTo(chestW * 0.98, yChest - 0.14, waistW * 1.04, yWaist + 0.12, waistW, yWaist);
  // Waist curve into hip & bottom hem
  s.bezierCurveTo(waistW * 0.98, yWaist - 0.12, hipW * 1.02, yBot + cornerR + 0.06, hipW, yBot + cornerR);
  s.quadraticCurveTo(hipW, yBot, hipW - cornerR, yBot);
  // Slightly curved natural hem across bottom
  s.quadraticCurveTo(0, yBot - 0.025, -hipW + cornerR, yBot);
  // Left bottom corner & hip up to waist
  s.quadraticCurveTo(-hipW, yBot, -hipW, yBot + cornerR);
  s.bezierCurveTo(-hipW * 1.02, yBot + cornerR + 0.06, -waistW * 0.98, yWaist - 0.12, -waistW, yWaist);
  // Left waist up to ribcage/chest
  s.bezierCurveTo(-waistW * 1.04, yWaist + 0.12, -chestW * 0.98, yChest - 0.14, -chestW, yChest);
  // Left chest up to rounded shoulder cap
  s.bezierCurveTo(-chestW * 1.02, yChest + 0.08, -shoulderW * 1.05, yShoulder - 0.12, -shoulderW, yShoulder);
  // Left trapezius slope back to top-center neckline
  s.bezierCurveTo(-shoulderW * 0.78, yTop - 0.03, -neckW * 1.15, yTop, 0, yTop);
  s.closePath();
  return s;
}

/** Curved right-edge directional cel-shadow clipped to the sculpted torso contour. */
function makeTorsoShadowShape(torsoW: number, h = 1.06, variant: TorsoVariant = "athletic"): THREE.Shape {
  const shoulderW = torsoW * (variant === "feminine" ? 0.49 : variant === "stocky" ? 0.56 : 0.54);
  const chestW = torsoW * (variant === "feminine" ? 0.47 : variant === "stocky" ? 0.55 : 0.51);
  const waistW = torsoW * (variant === "feminine" ? 0.37 : variant === "stocky" ? 0.52 : 0.44);
  const hipW = torsoW * (variant === "feminine" ? 0.50 : variant === "stocky" ? 0.53 : 0.48);

  const yShoulder = h * 0.35;
  const yChest = h * 0.14;
  const yWaist = -h * 0.18;
  const yBot = -h / 2 + 0.03;
  const inset = torsoW * 0.18;

  const s = new THREE.Shape();
  s.moveTo(shoulderW * 0.72, yShoulder + 0.06);
  s.quadraticCurveTo(shoulderW * 0.96, yShoulder + 0.02, shoulderW - 0.01, yShoulder - 0.02);
  s.bezierCurveTo(shoulderW * 1.02, yShoulder - 0.12, chestW, yChest + 0.08, chestW - 0.01, yChest);
  s.bezierCurveTo(chestW * 0.96, yChest - 0.14, waistW * 1.02, yWaist + 0.12, waistW - 0.01, yWaist);
  s.bezierCurveTo(waistW * 0.98, yWaist - 0.12, hipW, yBot + 0.1, hipW - 0.04, yBot);
  s.lineTo(hipW - inset, yBot);
  s.bezierCurveTo(waistW - inset * 0.7, yWaist - 0.08, waistW - inset * 0.8, yWaist + 0.12, chestW - inset * 0.85, yChest);
  s.quadraticCurveTo(shoulderW - inset * 0.9, yShoulder - 0.04, shoulderW * 0.72, yShoulder + 0.06);
  s.closePath();
  return s;
}

/** Tapered curved fabric-fold stroke shape (replaces blunt rectangular planeGeometry bars). */
function makeTaperedFoldShape(len: number, arch = 0.018, thickness = 0.013): THREE.Shape {
  const hl = len * 0.5;
  const ht = thickness * 0.5;
  const s = new THREE.Shape();
  s.moveTo(-hl, 0);
  s.quadraticCurveTo(0, arch + ht, hl, 0);
  s.quadraticCurveTo(0, arch - ht, -hl, 0);
  s.closePath();
  return s;
}

/** Sculpted anatomical 2D torso with uniform ink outline, rim light, directional cel core-shadow, and subtle curved fabric folds. */
export const Torso2DPart: React.FC<{
  torsoW: number;
  h?: number;
  variant?: TorsoVariant;
  color: string;
  rimColor?: string;
  rimX?: number;
  castShadow?: boolean;
  finish?: GarmentFinish;
  /** Optional left/right shoulder lift (radians) to subtly angle armpit tension folds. */
  armLiftL?: number;
  armLiftR?: number;
}> = ({ torsoW, h = 1.06, variant = "athletic", color, rimColor, rimX = -0.04, castShadow = true, finish, armLiftL = 0, armLiftR = 0 }) => {
  const shading = React.useContext(ShadingContext);
  const mat = garmentMaterialProps(finish);
  const emissive = useMemo(() => new THREE.Color(color).multiply(new THREE.Color(shading.tint)), [color, shading.tint]);
  const fillGeo = useMemo(() => new THREE.ShapeGeometry(makeTorsoShape(torsoW, h, variant, 0), 20), [torsoW, h, variant]);
  const inkGeo = useMemo(() => new THREE.ShapeGeometry(makeTorsoShape(torsoW, h, variant, OUTLINE_PAD), 20), [torsoW, h, variant]);
  const shadowGeo = useMemo(() => new THREE.ShapeGeometry(makeTorsoShadowShape(torsoW, h, variant), 16), [torsoW, h, variant]);
  const armpitFoldGeo = useMemo(() => new THREE.ShapeGeometry(makeTaperedFoldShape(torsoW * 0.16, 0.016, 0.012), 10), [torsoW]);
  const waistFoldGeo = useMemo(() => new THREE.ShapeGeometry(makeTaperedFoldShape(torsoW * 0.32, -0.016, 0.012), 12), [torsoW]);
  const shadowSide = rimX > 0 ? -1 : 1;
  const liftRotL = Math.max(-0.22, Math.min(0.28, -armLiftL * 0.18));
  const liftRotR = Math.max(-0.28, Math.min(0.22, -armLiftR * 0.18));

  return (
    <group>
      {rimColor && (
        <mesh geometry={fillGeo} position={[rimX, 0, -0.012]} castShadow={false}>
          <meshBasicMaterial color={rimColor} side={THREE.DoubleSide} />
        </mesh>
      )}
      <mesh geometry={inkGeo} position={[0, 0, OUTLINE_Z]} castShadow={false}>
        <meshBasicMaterial color={INK} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={2} polygonOffsetUnits={2} />
      </mesh>
      <mesh geometry={fillGeo} castShadow={castShadow}>
        <meshStandardMaterial
          color={color}
          emissive={emissive}
          emissiveIntensity={shading.emissiveIntensity}
          roughness={mat.roughness}
          metalness={mat.metalness}
          side={THREE.DoubleSide}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
        />
      </mesh>
      {/* Curved anatomical core shadow on the flank opposite the key light */}
      <mesh geometry={shadowGeo} position={[0, 0, 0.002]} scale={[shadowSide, 1, 1]} castShadow={false}>
        <meshBasicMaterial color="#1D1D1F" transparent opacity={0.11} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      {/* Tapered curved armpit & waist fabric fold creases */}
      <mesh geometry={armpitFoldGeo} position={[-torsoW * 0.28, 0.16, 0.003]} rotation={[0, 0, 0.36 + liftRotL]} castShadow={false}>
        <meshBasicMaterial color="#1D1D1F" transparent opacity={0.13} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={armpitFoldGeo} position={[torsoW * 0.28, 0.16, 0.003]} rotation={[0, 0, -0.36 + liftRotR]} scale={[-1, 1, 1]} castShadow={false}>
        <meshBasicMaterial color="#1D1D1F" transparent opacity={0.13} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={waistFoldGeo} position={[0, -0.22, 0.003]} rotation={[0, 0, 0.03]} castShadow={false}>
        <meshBasicMaterial color="#1D1D1F" transparent opacity={0.11} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

export function makeRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw, hh);
  const s = new THREE.Shape();
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

/** Mood self-light shared by every flat part of the character being drawn (set per render by Character2D3D). */
export const ShadingContext = React.createContext<{ emissiveIntensity: number; tint: string }>({
  emissiveIntensity: 0.12,
  tint: "#FFFFFF",
});

/** Set while drawing clothes on a turned torso: parts wrap onto its outline instead of staying flat. */
export const FitContext = React.createContext<TorsoFit | null>(null);

/** Neckwear and collars: sit at the neck, narrowed, instead of wrapping onto the torso. */
const AtNeck: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const fit = React.useContext(FitContext);
  if (!fit) return <>{children}</>;
  const side = fit.mode === "side";
  return (
    <FitContext.Provider value={null}>
      <group position={[side ? 0.05 : 0.06, 0, 0]} scale={[side ? 0.62 : 0.88, 1, 1]}>{children}</group>
    </FitContext.Provider>
  );
};

const FittedPart: React.FC<{ fit: TorsoFit; shape: THREE.Shape; x: number; y: number; z: number; rot: number; color: string; ink: number; castShadow: boolean; finish?: GarmentFinish }> = ({ fit, shape, x, y, z, rot, color, ink, castShadow, finish }) => {
  const pts = useMemo(() => {
    const raw = shape.getPoints(6).map(p => new THREE.Vector2(p.x, p.y));
    const out: Pt[] = [];
    raw.forEach((a, i) => {
      const b = raw[(i + 1) % raw.length]!;
      const steps = Math.ceil(a.distanceTo(b) / 0.08);
      for (let k = 0; k < steps; k++) {
        const p = a.clone().lerp(b, k / steps).rotateAround(new THREE.Vector2(0, 0), rot);
        const [px, py] = fitToTorso(fit, p.x + x, p.y + y);
        const last = out[out.length - 1];
        if (!last || Math.hypot(px - last[0], py - last[1]) > 1e-4) out.push([px, py]);
      }
    });
    return out;
  }, [fit, shape, x, y, rot]);
  return <OutlinePart pts={pts} color={color} position={[0, 0, z]} ink={ink} castShadow={castShadow} finish={finish} />;
};

type Flat2DPartProps = {
  w: number;
  h: number;
  r?: number;
  color: string;
  position?: [number, number, number];
  rotationZ?: number;
  outline?: boolean;
  outlinePad?: number;
  castShadow?: boolean;
  finish?: GarmentFinish;
  opacity?: number;
};

export const Flat2DPart: React.FC<Flat2DPartProps> = props => {
  const fit = React.useContext(FitContext);
  return fit ? <FittedFlat fit={fit} {...props} /> : <PlainFlat {...props} />;
};

const FittedFlat: React.FC<Flat2DPartProps & { fit: TorsoFit }> = ({ fit, w, h, r = 0.08, color, position = [0, 0, 0], rotationZ = 0, outline = true, outlinePad = OUTLINE_PAD, castShadow = true, finish }) => {
  const shape = useMemo(() => makeRoundedRectShape(w, h, r), [w, h, r]);
  return <FittedPart fit={fit} shape={shape} x={position[0]} y={position[1]} z={position[2]} rot={rotationZ} color={color} ink={outline ? outlinePad : 0} castShadow={castShadow} finish={finish} />;
};

const PlainFlat: React.FC<Flat2DPartProps> = ({ w, h, r = 0.08, color, position = [0, 0, 0], rotationZ = 0, outline = true, outlinePad = OUTLINE_PAD, castShadow = true, finish, opacity = 1 }) => {
  const shading = React.useContext(ShadingContext);
  const mat = garmentMaterialProps(finish);
  const emissive = useMemo(() => new THREE.Color(color).multiply(new THREE.Color(shading.tint)), [color, shading.tint]);
  const fillGeo = useMemo(() => new THREE.ShapeGeometry(makeRoundedRectShape(w, h, r)), [w, h, r]);
  const inkGeo = useMemo(
    () => (outline ? new THREE.ShapeGeometry(makeRoundedRectShape(w + outlinePad * 2, h + outlinePad * 2, r + outlinePad)) : null),
    [w, h, r, outline, outlinePad],
  );
  return (
    <group position={position} rotation={[0, 0, rotationZ]}>
      {inkGeo && (
        <mesh geometry={inkGeo} position={[0, 0, OUTLINE_Z]} castShadow={false}>
          <meshBasicMaterial color={INK} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={2} polygonOffsetUnits={2} />
        </mesh>
      )}
      <mesh geometry={fillGeo} castShadow={castShadow}>
        <meshStandardMaterial
          color={color}
          emissive={emissive}
          emissiveIntensity={shading.emissiveIntensity}
          roughness={mat.roughness}
          metalness={mat.metalness}
          transparent={opacity < 1}
          opacity={opacity}
          side={THREE.DoubleSide}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
        />
      </mesh>
    </group>
  );
};

/** Custom curved/pointed 2D vector shape with bold ink silhouette outline behind it. */
type Shape2DPartProps = {
  shape: THREE.Shape;
  color: string;
  position?: [number, number, number];
  rotationZ?: number;
  outline?: boolean;
  outlineScale?: [number, number];
  outlineOffset?: [number, number];
  castShadow?: boolean;
  finish?: GarmentFinish;
  opacity?: number;
};

export const Shape2DPart: React.FC<Shape2DPartProps> = props => {
  const fit = React.useContext(FitContext);
  if (!fit) return <PlainShape {...props} />;
  const { shape, color, position = [0, 0, 0], rotationZ = 0, outline = true, castShadow = true, finish } = props;
  return <FittedPart fit={fit} shape={shape} x={position[0]} y={position[1]} z={position[2]} rot={rotationZ} color={color} ink={outline ? OUTLINE_PAD : 0} castShadow={castShadow} finish={finish} />;
};

const PlainShape: React.FC<Shape2DPartProps> = ({ shape, color, position = [0, 0, 0], rotationZ = 0, outline = true, outlineScale = [1.08, 1.12], outlineOffset = [0, 0], castShadow = true, finish }) => {
  const shading = React.useContext(ShadingContext);
  const mat = garmentMaterialProps(finish);
  const emissive = useMemo(() => new THREE.Color(color).multiply(new THREE.Color(shading.tint)), [color, shading.tint]);
  const geo = useMemo(() => new THREE.ShapeGeometry(shape, 16), [shape]);
  return (
    <group position={position} rotation={[0, 0, rotationZ]}>
      {outline && (
        <mesh geometry={geo} position={[outlineOffset[0], outlineOffset[1], OUTLINE_Z]} scale={[outlineScale[0], outlineScale[1], 1]} castShadow={false}>
          <meshBasicMaterial color={INK} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={2} polygonOffsetUnits={2} />
        </mesh>
      )}
      <mesh geometry={geo} castShadow={castShadow}>
        <meshStandardMaterial
          color={color}
          emissive={emissive}
          emissiveIntensity={shading.emissiveIntensity}
          roughness={mat.roughness}
          metalness={mat.metalness}
          side={THREE.DoubleSide}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
        />
      </mesh>
    </group>
  );
};

function makeConeShape(w: number, h: number, flare = 0.08): THREE.Shape {
  const hw = w / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw, 0);
  s.quadraticCurveTo(-hw * 0.42, h * 0.52, 0, h);
  s.quadraticCurveTo(hw * 0.42, h * 0.52, hw, 0);
  s.quadraticCurveTo(0, -flare, -hw, 0);
  s.closePath();
  return s;
}

function makeMorionBrimShape(): THREE.Shape {
  // Classic 16th-century Spanish morion swept boat-shaped brim peaking upward at left & right tips
  const s = new THREE.Shape();
  s.moveTo(-0.62, 0.1);
  s.quadraticCurveTo(-0.32, -0.1, 0, -0.09);
  s.quadraticCurveTo(0.32, -0.1, 0.62, 0.1);
  s.quadraticCurveTo(0.36, -0.01, 0, -0.01);
  s.quadraticCurveTo(-0.36, -0.01, -0.62, 0.1);
  s.closePath();
  return s;
}

function makeMorionCombShape(): THREE.Shape {
  // Swept crescent comb crest crowning the morion skull
  const s = new THREE.Shape();
  s.moveTo(-0.22, 0);
  s.quadraticCurveTo(-0.18, 0.34, 0, 0.4);
  s.quadraticCurveTo(0.18, 0.34, 0.22, 0);
  s.closePath();
  return s;
}

function makeCrescentHornShape(): THREE.Shape {
  // Authentic Sengoku mikazuki (crescent moon) maedate: wide sweeping golden horns tapering to razor-sharp tips
  const s = new THREE.Shape();
  s.moveTo(-0.46, 0.56);
  s.quadraticCurveTo(-0.5, 0.12, 0, -0.02);
  s.quadraticCurveTo(0.5, 0.12, 0.46, 0.56);
  s.quadraticCurveTo(0.32, 0.2, 0, 0.12);
  s.quadraticCurveTo(-0.32, 0.2, -0.46, 0.56);
  s.closePath();
  return s;
}

function makeKabutoShikoroShape(): THREE.Shape {
  // Flared multi-tiered trapezoidal shikoro neck guard sweeping out behind the temples
  const s = new THREE.Shape();
  s.moveTo(-0.46, 0.08);
  s.lineTo(0.46, 0.08);
  s.lineTo(0.64, -0.32);
  s.quadraticCurveTo(0, -0.38, -0.64, -0.32);
  s.closePath();
  return s;
}

function makeCurvedKatanaShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.025, 0);
  s.quadraticCurveTo(0.035, 0.52, 0.1, 1.02);
  s.lineTo(0.055, 1.06);
  s.quadraticCurveTo(-0.01, 0.54, -0.055, 0);
  s.closePath();
  return s;
}

function makeKrisBladeShape(): THREE.Shape {
  // Traditional wavy Southeast Asian kris / keris blade tapering to a sharp point
  const s = new THREE.Shape();
  s.moveTo(-0.048, 0);
  s.quadraticCurveTo(-0.072, 0.14, -0.02, 0.26);
  s.quadraticCurveTo(0.025, 0.38, -0.035, 0.52);
  s.quadraticCurveTo(-0.06, 0.64, 0, 0.78);
  s.quadraticCurveTo(0.045, 0.64, 0.02, 0.52);
  s.quadraticCurveTo(-0.015, 0.38, 0.05, 0.26);
  s.quadraticCurveTo(0.075, 0.14, 0.048, 0);
  s.closePath();
  return s;
}

function makeKampilanBladeShape(): THREE.Shape {
  // Iconic pre-colonial Philippine kampilan: widens slightly toward the forked crocodile-jaw tip
  const s = new THREE.Shape();
  s.moveTo(-0.03, 0);
  s.lineTo(-0.042, 0.88);
  s.lineTo(-0.055, 1.06);
  s.lineTo(0.01, 0.96);
  s.lineTo(0.075, 1.02);
  s.lineTo(0.052, 0.76);
  s.lineTo(0.032, 0);
  s.closePath();
  return s;
}

function makeSpearHeadShape(): THREE.Shape {
  // Leaf-bladed spear / pike head
  const s = new THREE.Shape();
  s.moveTo(0, -0.04);
  s.quadraticCurveTo(0.085, 0.08, 0, 0.32);
  s.quadraticCurveTo(-0.085, 0.08, 0, -0.04);
  s.closePath();
  return s;
}

function makeHalberdHeadShape(): THREE.Shape {
  // Renaissance halberd: crescent axe blade + rear fluke spike + tall top spear point
  const s = new THREE.Shape();
  s.moveTo(-0.03, -0.1);
  s.lineTo(-0.03, 0.02);
  s.lineTo(-0.16, 0.08);
  s.lineTo(-0.03, 0.12);
  s.lineTo(0, 0.38);
  s.lineTo(0.035, 0.14);
  s.quadraticCurveTo(0.22, 0.18, 0.2, 0.02);
  s.quadraticCurveTo(0.18, -0.14, 0.035, -0.1);
  s.closePath();
  return s;
}

/** Hourglass figure-8 violin/fiddle wooden body with pinched C-bout waist. */
function makeViolinBodyShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, -0.22);
  s.bezierCurveTo(0.14, -0.22, 0.16, -0.07, 0.085, -0.02);
  s.bezierCurveTo(0.055, 0.0, 0.055, 0.04, 0.08, 0.06);
  s.bezierCurveTo(0.13, 0.10, 0.12, 0.21, 0, 0.21);
  s.bezierCurveTo(-0.12, 0.21, -0.13, 0.10, -0.08, 0.06);
  s.bezierCurveTo(-0.055, 0.04, -0.055, 0.0, -0.085, -0.02);
  s.bezierCurveTo(-0.16, -0.07, -0.14, -0.22, 0, -0.22);
  return s;
}

/** Pear-shaped Renaissance/medieval lute soundbox. */
function makeLuteBodyShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, -0.23);
  s.bezierCurveTo(0.19, -0.23, 0.21, -0.04, 0.12, 0.10);
  s.bezierCurveTo(0.07, 0.18, 0.03, 0.22, 0, 0.22);
  s.bezierCurveTo(-0.03, 0.22, -0.07, 0.18, -0.12, 0.10);
  s.bezierCurveTo(-0.21, -0.04, -0.19, -0.23, 0, -0.23);
  return s;
}

/** Classic waisted acoustic guitar body. */
function makeGuitarBodyShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, -0.26);
  s.bezierCurveTo(0.19, -0.26, 0.21, -0.08, 0.11, -0.01);
  s.bezierCurveTo(0.08, 0.02, 0.08, 0.06, 0.11, 0.09);
  s.bezierCurveTo(0.16, 0.14, 0.15, 0.24, 0, 0.24);
  s.bezierCurveTo(-0.15, 0.24, -0.16, 0.14, -0.11, 0.09);
  s.bezierCurveTo(-0.08, 0.06, -0.08, 0.02, -0.11, -0.01);
  s.bezierCurveTo(-0.21, -0.08, -0.19, -0.26, 0, -0.26);
  return s;
}

function makeBowStaveShape(): THREE.Shape {
  // Graceful recurve wooden bow stave
  const s = new THREE.Shape();
  s.moveTo(-0.04, -0.56);
  s.quadraticCurveTo(0.2, -0.28, 0.18, 0);
  s.quadraticCurveTo(0.2, 0.28, -0.04, 0.56);
  s.lineTo(-0.08, 0.53);
  s.quadraticCurveTo(0.12, 0.26, 0.11, 0);
  s.quadraticCurveTo(0.12, -0.26, -0.08, -0.53);
  s.closePath();
  return s;
}

function makeMusketStockShape(): THREE.Shape {
  // Contoured wooden matchlock / musket shoulder stock + forend
  const s = new THREE.Shape();
  s.moveTo(-0.075, -0.4);
  s.lineTo(0.055, -0.36);
  s.lineTo(0.04, -0.06);
  s.lineTo(0.032, 0.36);
  s.lineTo(-0.032, 0.36);
  s.lineTo(-0.04, -0.08);
  s.quadraticCurveTo(-0.055, -0.24, -0.075, -0.4);
  s.closePath();
  return s;
}

function makeFlameShape(w = 0.15, h = 0.24): THREE.Shape {
  // Teardrop cartoon flame silhouette
  const s = new THREE.Shape();
  s.moveTo(0, -h * 0.32);
  s.quadraticCurveTo(w * 0.65, -h * 0.22, w * 0.45, h * 0.12);
  s.quadraticCurveTo(w * 0.22, h * 0.44, 0, h * 0.68);
  s.quadraticCurveTo(-w * 0.22, h * 0.44, -w * 0.45, h * 0.12);
  s.quadraticCurveTo(-w * 0.65, -h * 0.22, 0, -h * 0.32);
  s.closePath();
  return s;
}

function makeKiteShieldShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.24, 0.32);
  s.quadraticCurveTo(0, 0.38, 0.24, 0.32);
  s.quadraticCurveTo(0.22, -0.06, 0, -0.4);
  s.quadraticCurveTo(-0.22, -0.06, -0.24, 0.32);
  s.closePath();
  return s;
}

function makeRuffCollarShape(): THREE.Shape {
  // Scalloped pleated 16th-century Spanish/Elizabethan ruff
  const s = new THREE.Shape();
  s.moveTo(-0.32, 0.02);
  for (let i = 0; i < 6; i++) {
    const x0 = -0.32 + (i * 0.64) / 6;
    const x1 = -0.32 + ((i + 1) * 0.64) / 6;
    const xm = (x0 + x1) / 2;
    s.quadraticCurveTo(xm, 0.11, x1, 0.02);
  }
  for (let i = 5; i >= 0; i--) {
    const x0 = -0.32 + (i * 0.64) / 6;
    const x1 = -0.32 + ((i + 1) * 0.64) / 6;
    const xm = (x0 + x1) / 2;
    s.quadraticCurveTo(xm, -0.11, x0, -0.02);
  }
  s.closePath();
  return s;
}

/** Soft rounded dome crown with side-swept parted bangs so female hairstyles never look like boxy male flat-tops. */
function makeSweptBangsShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.45, -0.2);
  s.quadraticCurveTo(-0.46, 0.16, 0, 0.17);
  s.quadraticCurveTo(0.46, 0.16, 0.45, -0.2);
  // Right side temple swoop curving up to a soft side-part notch
  s.quadraticCurveTo(0.32, -0.09, 0.16, -0.02);
  // Sweeping bangs across the forehead (stays cleanly above brows at y = -0.18)
  s.quadraticCurveTo(-0.14, -0.13, -0.45, -0.2);
  s.closePath();
  return s;
}

/** Graceful curved ponytail swoosh extending visibly past the side of the head. */
function makePonytailSwooshShape(len = 1): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 0.06);
  s.quadraticCurveTo(0.24, 0.12, 0.28, -0.12 * len);
  s.quadraticCurveTo(0.3, -0.44 * len, 0.16, -0.62 * len);
  s.quadraticCurveTo(0.06, -0.42 * len, 0.08, -0.16 * len);
  s.quadraticCurveTo(0.04, -0.02, -0.02, -0.02);
  s.closePath();
  return s;
}

const SWEPT_BANGS_SHAPE = makeSweptBangsShape();

/** Soft center-parted curtain bangs framing both temples cleanly above the brows. */
function makeCurtainBangsShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.46, -0.22);
  s.quadraticCurveTo(-0.48, 0.16, 0, 0.18);
  s.quadraticCurveTo(0.48, 0.16, 0.46, -0.22);
  s.quadraticCurveTo(0.28, -0.14, 0.04, -0.02);
  s.lineTo(0, 0.02);
  s.lineTo(-0.04, -0.02);
  s.quadraticCurveTo(-0.28, -0.14, -0.46, -0.22);
  s.closePath();
  return s;
}

/** Flowing untied long hair back silhouette flaring naturally past the shoulders with tapered tips. */
function makeLongFlowingHairShape(len = 1, wavy = false): THREE.Shape {
  const bot = -1.04 * len;
  const bulge = wavy ? 0.62 : 0.56;
  const s = new THREE.Shape();
  s.moveTo(-0.46, 0.06);
  s.quadraticCurveTo(-0.56, -0.28 * len, -bulge, -0.62 * len);
  s.quadraticCurveTo(wavy ? -0.64 : -0.58, -0.88 * len, -0.44, bot);
  s.quadraticCurveTo(-0.22, bot - (wavy ? 0.08 : 0.03), 0, bot + (wavy ? 0.03 : 0));
  s.quadraticCurveTo(0.22, bot - (wavy ? 0.08 : 0.03), 0.44, bot);
  s.quadraticCurveTo(wavy ? 0.64 : 0.58, -0.88 * len, bulge, -0.62 * len);
  s.quadraticCurveTo(0.56, -0.28 * len, 0.46, 0.06);
  s.quadraticCurveTo(0, 0.16, -0.46, 0.06);
  s.closePath();
  return s;
}

/** Chic short layered female pixie cut with soft asymmetrical swept fringe. */
function makePixieHairShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.44, -0.16);
  s.quadraticCurveTo(-0.46, 0.18, -0.04, 0.2);
  s.quadraticCurveTo(0.46, 0.2, 0.44, -0.12);
  s.quadraticCurveTo(0.28, -0.04, 0.12, -0.04);
  s.quadraticCurveTo(-0.18, -0.12, -0.44, -0.16);
  s.closePath();
  return s;
}

/** Sculpted swept-up male pompadour wave silhouette. */
function makePompadourShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.42, -0.06);
  s.quadraticCurveTo(-0.48, 0.18, -0.24, 0.28);
  s.quadraticCurveTo(0.14, 0.34, 0.46, 0.16);
  s.quadraticCurveTo(0.48, 0.0, 0.42, -0.08);
  s.quadraticCurveTo(0.16, -0.02, -0.12, -0.06);
  s.quadraticCurveTo(-0.3, -0.09, -0.42, -0.06);
  s.closePath();
  return s;
}

/** Neat executive / gentleman side-parted male haircut. */
function makeSidePartShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.43, -0.08);
  s.quadraticCurveTo(-0.44, 0.16, -0.16, 0.19);
  s.quadraticCurveTo(0.18, 0.22, 0.44, 0.08);
  s.lineTo(0.43, -0.08);
  s.quadraticCurveTo(0.3, -0.02, 0.22, 0.02);
  s.quadraticCurveTo(0.0, -0.08, -0.43, -0.08);
  s.closePath();
  return s;
}

/** Close-cropped military / modern buzz cut hugging the rounded skull contour. */
function makeBuzzCutShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.42, -0.08);
  s.quadraticCurveTo(-0.42, 0.13, 0, 0.14);
  s.quadraticCurveTo(0.42, 0.13, 0.42, -0.08);
  s.quadraticCurveTo(0, -0.03, -0.42, -0.08);
  s.closePath();
  return s;
}

/** Full rounded cloud-silhouette natural afro framing the head. */
function makeAfroShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.56, -0.22);
  s.quadraticCurveTo(-0.68, 0.06, -0.5, 0.26);
  s.quadraticCurveTo(-0.28, 0.42, 0, 0.4);
  s.quadraticCurveTo(0.28, 0.42, 0.5, 0.26);
  s.quadraticCurveTo(0.68, 0.06, 0.56, -0.22);
  s.quadraticCurveTo(0.46, -0.34, 0.36, -0.22);
  s.quadraticCurveTo(0.36, 0.02, 0, 0.02);
  s.quadraticCurveTo(-0.36, 0.02, -0.36, -0.22);
  s.quadraticCurveTo(-0.46, -0.34, -0.56, -0.22);
  s.closePath();
  return s;
}

/** Dramatic one-sided hairstyle sweeping heavily across one side of the forehead & cheek with tucked opposite side. */
function makeSideSweptShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.44, -0.1);
  s.quadraticCurveTo(-0.44, 0.16, -0.04, 0.2);
  s.quadraticCurveTo(0.46, 0.22, 0.48, -0.18);
  s.quadraticCurveTo(0.46, -0.36, 0.34, -0.32);
  s.quadraticCurveTo(0.24, -0.14, 0.02, -0.06);
  s.quadraticCurveTo(-0.24, -0.04, -0.44, -0.1);
  s.closePath();
  return s;
}

/** Iconic medium-short center-parted curtain hairstyle (swooping twin bangs framing both temples). */
function makeCurtainsHairShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.48, -0.26);
  s.quadraticCurveTo(-0.5, 0.16, -0.08, 0.22);
  s.quadraticCurveTo(0, 0.18, 0.08, 0.22);
  s.quadraticCurveTo(0.5, 0.16, 0.48, -0.26);
  s.quadraticCurveTo(0.36, -0.28, 0.26, -0.14);
  s.quadraticCurveTo(0.14, -0.02, 0, 0.06);
  s.quadraticCurveTo(-0.14, -0.02, -0.26, -0.14);
  s.quadraticCurveTo(-0.36, -0.28, -0.48, -0.26);
  s.closePath();
  return s;
}

/** Natural textured spiky haircut with curved, asymmetrically tapered tufts and feathered hairline. */
function makeSpikyHairShape(): THREE.Shape {
  const s = new THREE.Shape();
  // Left temple base
  s.moveTo(-0.43, -0.09);
  // Left side rising into outer-left angled tuft
  s.quadraticCurveTo(-0.46, 0.08, -0.35, 0.2);
  s.quadraticCurveTo(-0.28, 0.18, -0.24, 0.13);
  // Mid-left curved tuft
  s.quadraticCurveTo(-0.22, 0.24, -0.12, 0.28);
  s.quadraticCurveTo(-0.07, 0.22, -0.04, 0.16);
  // Center-right hero tuft sweeping slightly right
  s.quadraticCurveTo(0.01, 0.28, 0.11, 0.3);
  s.quadraticCurveTo(0.16, 0.22, 0.18, 0.15);
  // Outer-right angled tuft
  s.quadraticCurveTo(0.26, 0.23, 0.34, 0.21);
  s.quadraticCurveTo(0.38, 0.13, 0.37, 0.08);
  // Taper down to right temple
  s.quadraticCurveTo(0.45, 0.04, 0.43, -0.09);
  // Subtle natural feathered forehead hairline (breaks up the flat bar look)
  s.quadraticCurveTo(0.28, -0.04, 0.16, -0.07);
  s.quadraticCurveTo(0.05, -0.03, -0.06, -0.08);
  s.quadraticCurveTo(-0.22, -0.04, -0.43, -0.09);
  s.closePath();
  return s;
}

const CURTAIN_BANGS_SHAPE = makeCurtainBangsShape();
const PIXIE_HAIR_SHAPE = makePixieHairShape();
const POMPADOUR_SHAPE = makePompadourShape();
const SIDE_PART_SHAPE = makeSidePartShape();
const BUZZ_CUT_SHAPE = makeBuzzCutShape();
const AFRO_SHAPE = makeAfroShape();
const SIDE_SWEPT_SHAPE = makeSideSweptShape();
const CURTAINS_HAIR_SHAPE = makeCurtainsHairShape();
const SPIKY_HAIR_SHAPE = makeSpikyHairShape();

/** Sculpted domed baseball cap crown (rounded dome hugging the head, flat bottom seam). */
function makeCapCrownShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.44, -0.04);
  s.quadraticCurveTo(-0.44, 0.28, 0, 0.29);
  s.quadraticCurveTo(0.44, 0.28, 0.44, -0.04);
  s.quadraticCurveTo(0, -0.09, -0.44, -0.04);
  s.closePath();
  return s;
}

/** Curved baseball cap visor bill sweeping naturally forward/right. */
function makeCapBillShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.08, 0.02);
  s.quadraticCurveTo(0.32, 0.06, 0.64, -0.05);
  s.quadraticCurveTo(0.66, -0.11, 0.56, -0.13);
  s.quadraticCurveTo(0.24, -0.07, -0.08, -0.06);
  s.closePath();
  return s;
}

/** Sculpted drooping wool beret silhouette tilting organically to one side. */
function makeBeretShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.44, -0.02);
  s.quadraticCurveTo(-0.6, 0.14, -0.34, 0.28);
  s.quadraticCurveTo(0.06, 0.34, 0.46, 0.18);
  s.quadraticCurveTo(0.56, 0.06, 0.44, -0.03);
  s.quadraticCurveTo(0, -0.08, -0.44, -0.02);
  s.closePath();
  return s;
}

/** Classic tapered Victorian stovepipe top-hat crown (flares gently toward the top). */
function makeTopHatCrownShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.34, 0);
  s.lineTo(-0.4, 0.54);
  s.quadraticCurveTo(0, 0.59, 0.4, 0.54);
  s.lineTo(0.34, 0);
  s.closePath();
  return s;
}

/** Sweeping curved hat brim (curls subtly upward at the outer tips). */
function makeCurvedBrimShape(halfW = 0.64, dip = 0.04): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-halfW, dip);
  s.quadraticCurveTo(0, -dip * 1.4, halfW, dip);
  s.quadraticCurveTo(halfW * 0.96, -dip - 0.06, 0, -dip * 2.2 - 0.04);
  s.quadraticCurveTo(-halfW * 0.96, -dip - 0.06, -halfW, dip);
  s.closePath();
  return s;
}

/** Pinched crown for fedoras / wide-brim / cavalier hats. */
function makePinchedCrownShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.4, 0);
  s.quadraticCurveTo(-0.38, 0.32, -0.14, 0.34);
  s.quadraticCurveTo(0, 0.27, 0.14, 0.34);
  s.quadraticCurveTo(0.38, 0.32, 0.4, 0);
  s.closePath();
  return s;
}

/** Authentic 18th-century cocked tricorne silhouette with upturned folded side wings. */
function makeTricorneShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.62, 0.04);
  s.quadraticCurveTo(-0.38, 0.34, 0, 0.26);
  s.quadraticCurveTo(0.38, 0.34, 0.62, 0.04);
  s.quadraticCurveTo(0.42, -0.08, 0, -0.05);
  s.quadraticCurveTo(-0.42, -0.08, -0.62, 0.04);
  s.closePath();
  return s;
}

/** Flowing curved plume feather for cavalier / feathered hats and turbans. */
function makePlumeShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(0.18, 0.18, 0.36, 0.32);
  s.quadraticCurveTo(0.28, 0.42, 0.1, 0.36);
  s.quadraticCurveTo(-0.02, 0.22, -0.04, 0.04);
  s.closePath();
  return s;
}

/** Rounded domed soldier / tactical helmet with flared ear/neck rim. */
function makeHelmetDomeShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.5, -0.1);
  s.quadraticCurveTo(-0.48, 0.32, 0, 0.35);
  s.quadraticCurveTo(0.48, 0.32, 0.5, -0.1);
  s.quadraticCurveTo(0.36, -0.04, 0, -0.04);
  s.quadraticCurveTo(-0.36, -0.04, -0.5, -0.1);
  s.closePath();
  return s;
}

/** Draped headscarf / hijab shawl silhouette curving smoothly around the head and shoulders. */
function makeHijabDrapeShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.52, -0.78);
  s.quadraticCurveTo(-0.54, -0.16, -0.48, 0.12);
  s.quadraticCurveTo(-0.36, 0.24, 0, 0.24);
  s.quadraticCurveTo(0.36, 0.24, 0.48, 0.12);
  s.quadraticCurveTo(0.54, -0.16, 0.52, -0.78);
  s.quadraticCurveTo(0, -0.88, -0.52, -0.78);
  s.closePath();
  return s;
}

const CAP_CROWN_SHAPE = makeCapCrownShape();
const CAP_BILL_SHAPE = makeCapBillShape();
const BERET_SHAPE = makeBeretShape();
const TOP_HAT_CROWN_SHAPE = makeTopHatCrownShape();
const TOP_HAT_BRIM_SHAPE = makeCurvedBrimShape(0.56, 0.045);
const WIDE_HAT_BRIM_SHAPE = makeCurvedBrimShape(0.68, 0.05);
const PINCHED_CROWN_SHAPE = makePinchedCrownShape();
const TRICORNE_SHAPE = makeTricorneShape();
const PLUME_SHAPE = makePlumeShape();
const HELMET_DOME_SHAPE = makeHelmetDomeShape();
const HIJAB_DRAPE_SHAPE = makeHijabDrapeShape();

/** Hair long enough to hang and sway. */
export const SWAYING_HAIR = new Set(["long", "long-layered", "half-up", "wavy", "braid", "side-braid", "pigtails", "ponytail"]);

/** Dynamic modular hair layer (rendered at head crown [0, 0.78, 0.024]). */
export const DynamicHairLayer: React.FC<React.ComponentProps<typeof Hair> & { sway?: number }> = ({ sway = 0, ...props }) =>
  SWAYING_HAIR.has(props.hairStyle.style)
    ? <Sway sway={sway * 0.8} pinY={0.84}><Hair {...props} /></Sway>
    : <Hair {...props} />;

const Hair: React.FC<{
  hairStyle: NonNullable<CharacterAppearanceSpec["hairStyle"]>;
  fallbackColor: string;
  /** When true, suppresses tall above-crown volume (buns, topknots, spikes, pompadour/afro dome) so hair frames the face naturally under a hat without poking through the top. */
  underHat?: boolean;
  /** "right" draws the side view, "back" the back; set `threeQuarter` for 3/4 view fit. */
  view?: CharacterProfileView;
  threeQuarter?: boolean;
  /** Optional continuous abs(relYaw) so 3/4 hair fits the live morphed head silhouette. */
  absYawRad?: number;
  /** Cancel the parent head-group horizontal mirror (`flip = -1`) in front/3/4 views so asymmetric hair doesn't snap left↔right across relYaw=0°. */
  unflipX?: boolean;
}> = ({ hairStyle, fallbackColor, underHat = false, view = "front", threeQuarter = false, absYawRad, unflipX = false }) => {
  const col = hairStyle.color ?? fallbackColor;
  const len = hairStyle.length ?? 1;
  const s = hairStyle.style;
  if (s === "bald") return null;
  if (view === "right") return <SideHairPart style={s} len={len} color={col} underHat={underHat} />;

  if (isRearProfileView(view)) {
    const isLongBack =
      s === "long" || s === "long-layered" || s === "half-up" || s === "wavy" ||
      s === "braid" || s === "side-braid" || s === "pigtails";
    const isMediumBack = s === "bob" || s === "curly" || s === "afro";
    const hasRearBun = s === "bun" || s === "topknot";
    const hasRearPonytail = s === "ponytail";
    const capH = isLongBack ? 0.74 : isMediumBack ? 0.88 : s === "buzz" ? 0.62 : 0.72;
    return (
      <group position={[0, 0.78, 0.024]}>
        {isLongBack && (
          <Shape2DPart shape={makeLongFlowingHairShape(len * 1.04, s === "long-layered" || s === "wavy")} color={col} outlineScale={[1.05, 1.04]} castShadow={false} position={[0, 0.02, 0.004]} />
        )}
        <Flat2DPart w={s === "afro" ? 1.06 : 0.86} h={capH} r={0.36} color={col} position={[0, -0.26, 0.008]} />
        {!underHat && hasRearBun && (
          <Flat2DPart
            w={0.32}
            h={0.28}
            r={0.14}
            color={col}
            position={[0, s === "bun" ? -0.36 : 0.16, 0.014]}
          />
        )}
        {hasRearPonytail && (
          <group position={[0, -0.24, 0.014]}>
            <Flat2DPart w={0.14} h={0.08} r={0.04} color="#C83E2B" outline={false} castShadow={false} position={[0, 0.06, 0.004]} />
            <Flat2DPart w={0.24} h={0.54 * len} r={0.11} color={col} position={[0, -0.22 * len, 0]} />
          </group>
        )}
      </group>
    );
  }

  const hairOutlines = threeQuarter ? THREE_QUARTER_HAIR_OUTLINES : FRONT_HAIR_OUTLINES;
  const usesDedicatedTQ = threeQuarter && (s === "short" || s === "slick" || s === "topknot");
  const farHair = farSideHairPlacement(s, threeQuarter, absYawRad);
  const farLongZ = farHair === "behind" ? -0.072 : 0.004;
  const showLeftLock = unflipX ? farHair === "front" : true;
  const showRightLock = unflipX ? true : farHair === "front";
  const tqFit = threeQuarter && !usesDedicatedTQ
    ? hairTransformForProfile("three-quarter", absYawRad !== undefined ? morphHeadOutline(absYawRad) : undefined)
    : { offsetX: 0, scaleX: 1 };
  return (
    <group position={[tqFit.offsetX, 0.78, 0.024]} scale={[tqFit.scaleX * (unflipX ? -1 : 1), 1, 1]}>
      {s === "long" && (
        <>
          <Shape2DPart shape={makeLongFlowingHairShape(len, false)} color={col} outlineScale={[1.05, 1.04]} castShadow={false} position={[0, 0.02, -0.085]} />
          <Flat2DPart w={0.13} h={0.56 * len} r={0.065} color={col} position={[-0.42, -0.34, -0.012]} />
          <Flat2DPart w={0.13} h={0.56 * len} r={0.065} color={col} position={[0.42, -0.34, farLongZ]} />
          <Shape2DPart shape={SWEPT_BANGS_SHAPE} color={col} outlineScale={[1.06, 1.12]} castShadow={false} position={[0, 0.02, 0.004]} />
        </>
      )}
      {s === "long-layered" && (
        <>
          {/* Lush untied waist/chest-length layered hair with center-parted curtain bangs */}
          <Shape2DPart shape={makeLongFlowingHairShape(len * 1.12, true)} color={col} outlineScale={[1.05, 1.04]} castShadow={false} position={[0, 0.02, -0.085]} />
          <Flat2DPart w={0.15} h={0.68 * len} r={0.075} color={col} position={[-0.43, -0.38, -0.012]} rotationZ={0.05} />
          <Flat2DPart w={0.15} h={0.68 * len} r={0.075} color={col} position={[0.43, -0.38, farLongZ]} rotationZ={-0.05} />
          <Shape2DPart shape={CURTAIN_BANGS_SHAPE} color={col} outlineScale={[1.06, 1.12]} castShadow={false} position={[0, 0.02, 0.004]} />
        </>
      )}
      {s === "half-up" && (
        <>
          {/* Half-up gathered top knot with ribbon + untied flowing lower hair */}
          <Shape2DPart shape={makeLongFlowingHairShape(len * 0.96, true)} color={col} outlineScale={[1.05, 1.04]} castShadow={false} position={[0, 0.02, -0.085]} />
          {!underHat && (
            <>
              <Flat2DPart w={0.3} h={0.22} r={0.11} color={col} position={[0, 0.22, -0.014]} />
              <Flat2DPart w={0.22} h={0.05} r={0.025} color="#EF4444" outline={false} position={[0, 0.14, -0.004]} />
            </>
          )}
          <Flat2DPart w={0.13} h={0.5 * len} r={0.065} color={col} position={[-0.42, -0.32, -0.012]} />
          <Flat2DPart w={0.13} h={0.5 * len} r={0.065} color={col} position={[0.42, -0.32, farLongZ]} />
          <Shape2DPart shape={SWEPT_BANGS_SHAPE} color={col} outlineScale={[1.06, 1.12]} castShadow={false} position={[0, 0.02, 0.004]} />
        </>
      )}
      {s === "pixie" && (
        <>
          {/* Chic short layered female pixie cut with soft tapered temple wisps */}
          {showLeftLock && <Flat2DPart w={0.11} h={0.24} r={0.055} color={col} position={[-0.41, -0.22, 0.004]} rotationZ={0.08} />}
          {showRightLock && <Flat2DPart w={0.11} h={0.24} r={0.055} color={col} position={[0.41, -0.22, 0.004]} rotationZ={-0.08} />}
          <Shape2DPart shape={PIXIE_HAIR_SHAPE} color={col} outlineScale={[1.06, 1.12]} castShadow={false} position={[0, 0.02, 0.004]} />
        </>
      )}
      {s === "side-braid" && (
        <>
          {/* Thick single woven braid draped over the right shoulder with diagonal braid segments + ribbon */}
          <Flat2DPart w={0.18} h={0.86 * len} r={0.09} color={col} position={[0.45, -0.4 * len, -0.045]} rotationZ={0.08} />
          {([-0.14, -0.3, -0.46, -0.62] as const).map((by, bi) => (
            <Flat2DPart key={bi} w={0.12} h={0.018} r={0.009} color={INK} outline={false} position={[0.45 + bi * 0.01, by * len, -0.036]} rotationZ={bi % 2 === 0 ? 0.35 : -0.35} />
          ))}
          <Flat2DPart w={0.14} h={0.055} r={0.025} color="#EF4444" position={[0.48, -0.74 * len, -0.032]} />
          <Flat2DPart w={0.11} h={0.34} r={0.055} color={col} position={[-0.41, -0.26, -0.008]} />
          <Shape2DPart shape={SWEPT_BANGS_SHAPE} color={col} outlineScale={[1.06, 1.12]} castShadow={false} position={[0, 0.02, 0.004]} />
        </>
      )}
      {s === "topknot" && (
        <>
          {/* Seamless contoured pulled-back crown (uses THREE_QUARTER_HAIR_OUTLINES.slick in 3/4 so far eye stays 100% clear) */}
          <OutlinePart pts={hairOutlines.slick} color={col} position={[0, 0.02, 0]} castShadow={false} />
          {/* Sculpted topknot bun + tie cord */}
          {!underHat && (
            <>
              <Flat2DPart w={0.22} h={0.24 * len} r={0.1} color={col} position={[threeQuarter ? -0.03 : 0, 0.27, 0.004]} />
              <Flat2DPart w={0.24} h={0.05} r={0.02} color="#E6B84C" outline={false} position={[threeQuarter ? -0.03 : 0, 0.18, 0.008]} />
            </>
          )}
        </>
      )}
      {s === "braid" && (
        <>
          <Flat2DPart w={0.17} h={0.82 * len} r={0.085} color={col} position={[-0.45, -0.38 * len, -0.055]} rotationZ={-0.06} />
          <Flat2DPart w={0.17} h={0.82 * len} r={0.085} color={col} position={[0.45, -0.38 * len, -0.055]} rotationZ={0.06} />
          <Flat2DPart w={0.12} h={0.045} r={0.02} color="#E6B84C" outline={false} position={[-0.46, -0.68 * len, -0.04]} />
          <Flat2DPart w={0.12} h={0.045} r={0.02} color="#E6B84C" outline={false} position={[0.46, -0.68 * len, -0.04]} />
          <Shape2DPart shape={SWEPT_BANGS_SHAPE} color={col} outlineScale={[1.06, 1.12]} castShadow={false} position={[0, 0.02, 0.004]} />
        </>
      )}
      {s === "ponytail" && (
        <>
          {/* Visible sweeping side ponytail extending cleanly outside the head silhouette + scrunchy tie */}
          <Shape2DPart shape={makePonytailSwooshShape(len)} color={col} outlineScale={[1.14, 1.07]} castShadow={false} position={[0.38, 0.02, -0.06]} />
          <Flat2DPart w={0.11} h={0.12} r={0.055} color="#EF4444" position={[0.41, 0.04, -0.045]} />
          {/* Soft cheek-framing side locks + curved side-swept bangs */}
          {showLeftLock && <Flat2DPart w={0.11} h={0.34} r={0.055} color={col} position={[-0.41, -0.26, 0.004]} />}
          {showRightLock && <Flat2DPart w={0.11} h={0.34} r={0.055} color={col} position={[0.41, -0.26, 0.004]} />}
          <Shape2DPart shape={SWEPT_BANGS_SHAPE} color={col} outlineScale={[1.06, 1.12]} castShadow={false} position={[0, 0.02, 0.004]} />
        </>
      )}
      {s === "bun" && (
        <>
          {/* Full rounded high bun + golden hairband + soft cheek-framing strands + swept bangs */}
          {!underHat && (
            <>
              <Flat2DPart w={0.4} h={0.34} r={0.17} color={col} position={[0, 0.25, -0.015]} />
              <Flat2DPart w={0.32} h={0.05} r={0.025} color="#E6B84C" outline={false} position={[0, 0.14, -0.004]} />
            </>
          )}
          {showLeftLock && <Flat2DPart w={0.11} h={0.36} r={0.055} color={col} position={[-0.41, -0.26, 0.004]} />}
          {showRightLock && <Flat2DPart w={0.11} h={0.36} r={0.055} color={col} position={[0.41, -0.26, 0.004]} />}
          <Shape2DPart shape={SWEPT_BANGS_SHAPE} color={col} outlineScale={[1.06, 1.12]} castShadow={false} position={[0, 0.02, 0.004]} />
        </>
      )}
      {s === "pigtails" && (
        <>
          <Flat2DPart w={0.22} h={0.58 * len} r={0.11} color={col} position={[-0.48, -0.18 * len, -0.06]} rotationZ={-0.16} />
          <Flat2DPart w={0.22} h={0.58 * len} r={0.11} color={col} position={[0.48, -0.18 * len, -0.06]} rotationZ={0.16} />
          <Flat2DPart w={0.12} h={0.06} r={0.03} color="#EF4444" position={[-0.43, 0.02, -0.03]} />
          <Flat2DPart w={0.12} h={0.06} r={0.03} color="#EF4444" position={[0.43, 0.02, -0.03]} />
          <Shape2DPart shape={SWEPT_BANGS_SHAPE} color={col} outlineScale={[1.06, 1.12]} castShadow={false} position={[0, 0.02, 0.004]} />
        </>
      )}
      {s === "curly" && (
        <>
          <Flat2DPart w={0.96} h={0.42} r={0.2} color={col} position={[0, 0.08, 0]} />
          {showLeftLock && <Flat2DPart w={0.24} h={0.34} r={0.12} color={col} position={[-0.4, -0.12, -0.002]} />}
          {showRightLock && <Flat2DPart w={0.24} h={0.34} r={0.12} color={col} position={[0.4, -0.12, -0.002]} />}
        </>
      )}
      {s === "wavy" && (
        <>
          <Shape2DPart shape={makeLongFlowingHairShape(len * 0.88, true)} color={col} outlineScale={[1.05, 1.04]} castShadow={false} position={[0, 0.02, -0.082]} />
          <Flat2DPart w={0.15} h={0.48 * len} r={0.075} color={col} position={[-0.43, -0.32, -0.012]} rotationZ={0.06} />
          <Flat2DPart w={0.15} h={0.48 * len} r={0.075} color={col} position={[0.43, -0.32, farLongZ]} rotationZ={-0.06} />
          <Shape2DPart shape={SWEPT_BANGS_SHAPE} color={col} outlineScale={[1.06, 1.12]} castShadow={false} position={[0, 0.02, 0.004]} />
        </>
      )}
      {s === "bob" && (
        <>
          <Flat2DPart w={1.04} h={0.64} r={0.26} color={col} position={[0, -0.22, -0.078]} />
          <Flat2DPart w={0.14} h={0.44} r={0.07} color={col} position={[-0.42, -0.3, -0.012]} />
          <Flat2DPart w={0.14} h={0.44} r={0.07} color={col} position={[0.42, -0.3, farLongZ]} />
          <Shape2DPart shape={SWEPT_BANGS_SHAPE} color={col} outlineScale={[1.06, 1.12]} castShadow={false} position={[0, 0.02, 0.004]} />
        </>
      )}
      {s === "tonsure" && (
        <>
          <Flat2DPart w={0.88} h={0.18} r={0.08} color={col} position={[0, -0.06, -0.008]} />
          {showLeftLock && <Flat2DPart w={0.16} h={0.34} r={0.06} color={col} outline={false} position={[-0.38, -0.18, -0.002]} />}
          {showRightLock && <Flat2DPart w={0.16} h={0.34} r={0.06} color={col} outline={false} position={[0.38, -0.18, -0.002]} />}
        </>
      )}
      {s === "spiky" && (
        <>
          {/* Natural textured spiky silhouette with tapered temples and subtle sheen */}
          {showLeftLock && <Flat2DPart w={0.09} h={0.2} r={0.04} color={col} outline={false} position={[-0.38, -0.12, 0.002]} />}
          {showRightLock && <Flat2DPart w={0.09} h={0.2} r={0.04} color={col} outline={false} position={[0.38, -0.12, 0.002]} />}
          {!underHat ? (
            <>
              <Shape2DPart shape={SPIKY_HAIR_SHAPE} color={col} outlineScale={[1.05, 1.09]} castShadow={false} position={[0, 0.02, 0.004]} />
              <Flat2DPart w={0.22} h={0.024} r={0.012} color="#64748B" outline={false} position={[-0.08, 0.14, 0.01]} rotationZ={0.18} />
              <Flat2DPart w={0.18} h={0.022} r={0.011} color="#64748B" outline={false} position={[0.12, 0.13, 0.01]} rotationZ={-0.22} />
            </>
          ) : (
            <Flat2DPart w={0.84} h={0.2} r={0.1} color={col} position={[0, 0.01, 0]} />
          )}
        </>
      )}
      {s === "short" && (
        <>
          <OutlinePart pts={hairOutlines.short} color={col} position={[0, 0.01, 0]} castShadow={false} />
          <Flat2DPart w={0.3} h={0.04} r={0.02} color="#64748B" outline={false} castShadow={false} position={[-0.1, 0.15, 0.008]} rotationZ={0.1} />
        </>
      )}
      {s === "slick" && (
        <>
          <OutlinePart pts={hairOutlines.slick} color={col} position={[0, 0.02, 0]} castShadow={false} />
          <Flat2DPart w={0.32} h={0.026} r={0.012} color="#4B5563" outline={false} position={[-0.06, 0.14, 0.01]} rotationZ={-0.06} />
        </>
      )}
      {s === "pompadour" && (
        <>
          {/* Sculpted swept-up classic/modern pompadour wave + tapered faded sides + sheen */}
          {showLeftLock && <Flat2DPart w={0.09} h={0.2} r={0.04} color={col} outline={false} position={[-0.38, -0.12, 0.002]} />}
          {showRightLock && <Flat2DPart w={0.09} h={0.2} r={0.04} color={col} outline={false} position={[0.38, -0.12, 0.002]} />}
          {!underHat ? (
            <>
              <Shape2DPart shape={POMPADOUR_SHAPE} color={col} outlineScale={[1.06, 1.1]} castShadow={false} position={[0, 0.02, 0.004]} />
              <Flat2DPart w={0.34} h={0.03} r={0.015} color="#64748B" outline={false} position={[0.02, 0.18, 0.01]} rotationZ={-0.12} />
            </>
          ) : (
            <Flat2DPart w={0.84} h={0.2} r={0.1} color={col} position={[0, 0.01, 0]} />
          )}
        </>
      )}
      {s === "side-part" && (
        <>
          {/* Neat gentleman / executive side-parted haircut with crisp part notch & tapered temples */}
          {showLeftLock && <Flat2DPart w={0.11} h={0.22} r={0.04} color={col} outline={false} position={[-0.38, -0.13, 0.002]} />}
          {showRightLock && <Flat2DPart w={0.11} h={0.22} r={0.04} color={col} outline={false} position={[0.38, -0.13, 0.002]} />}
          <Shape2DPart shape={SIDE_PART_SHAPE} color={col} outlineScale={[1.06, 1.12]} castShadow={false} position={[0, 0.02, 0.004]} />
          <Flat2DPart w={0.016} h={0.13} r={0.008} color={INK} outline={false} position={[0.22, 0.08, 0.01]} rotationZ={0.2} />
        </>
      )}
      {s === "buzz" && (
        <>
          {/* Ultra-short military / modern buzz cut hugging the rounded upper skull */}
          <Shape2DPart shape={BUZZ_CUT_SHAPE} color={col} outlineScale={[1.05, 1.12]} castShadow={false} position={[0, 0.02, 0.004]} />
        </>
      )}
      {s === "afro" && (
        <>
          {/* Full rounded natural afro framing the head cleanly (or cozy side curls when wearing a hat) */}
          {!underHat ? (
            <Shape2DPart shape={AFRO_SHAPE} color={col} outlineScale={[1.05, 1.07]} castShadow={false} position={[0, 0.02, -0.012]} />
          ) : (
            <>
              {showLeftLock && <Flat2DPart w={0.26} h={0.38} r={0.13} color={col} position={[-0.42, -0.14, -0.002]} />}
              {showRightLock && <Flat2DPart w={0.26} h={0.38} r={0.13} color={col} position={[0.42, -0.14, -0.002]} />}
              <Flat2DPart w={0.88} h={0.22} r={0.1} color={col} position={[0, 0.01, 0]} />
            </>
          )}
        </>
      )}
      {s === "side-swept" && (
        <>
          {/* One-sided asymmetric hairstyle sweeping across the right temple/cheek with tucked left side */}
          <Flat2DPart w={0.18} h={0.62 * len} r={0.09} color={col} position={[0.42, -0.34 * len, farLongZ]} rotationZ={0.06} />
          <Flat2DPart w={0.09} h={0.22} r={0.04} color={col} outline={false} position={[-0.38, -0.13, -0.006]} />
          <Shape2DPart shape={SIDE_SWEPT_SHAPE} color={col} outlineScale={[1.06, 1.1]} castShadow={false} position={[0, 0.02, 0.004]} />
        </>
      )}
      {s === "curtains" && (
        <>
          {/* Iconic center-parted curtain hairstyle with swooping twin temple locks */}
          {showLeftLock && <Flat2DPart w={0.14} h={0.34 * len} r={0.07} color={col} position={[-0.42, -0.26, 0.002]} rotationZ={0.08} />}
          {showRightLock && <Flat2DPart w={0.14} h={0.34 * len} r={0.07} color={col} position={[0.42, -0.26, 0.002]} rotationZ={-0.08} />}
          <Shape2DPart shape={CURTAINS_HAIR_SHAPE} color={col} outlineScale={[1.06, 1.1]} castShadow={false} position={[0, 0.02, 0.004]} />
        </>
      )}
    </group>
  );
};

/** Dynamic modular headwear layer (rendered over hair at [0, 0.78, 0.036]). */
export const DynamicHeadwearLayer: React.FC<{
  headwear: NonNullable<CharacterAppearanceSpec["headwear"]>;
  fallbackColor: string;
  /** "right" draws the side view, "back" the back; the three-quarter view uses the front. */
  view?: CharacterProfileView;
}> = ({ headwear, fallbackColor, view = "front" }) => {
  const s = headwear.style;
  if (s === "none") return null;
  const col = headwear.color ?? fallbackColor;
  const trim = headwear.trimColor ?? "#E6B84C";
  const crest = headwear.crestColor ?? "#C83E2B";

  const morionBrim = useMemo(() => makeMorionBrimShape(), []);
  const morionComb = useMemo(() => makeMorionCombShape(), []);
  const jingasaCone = useMemo(() => makeConeShape(1.32, 0.44, 0.06), []);
  const salakotCone = useMemo(() => makeConeShape(1.24, 0.48, 0.04), []);
  const kabutoHorn = useMemo(() => makeCrescentHornShape(), []);
  const kabutoShikoro = useMemo(() => makeKabutoShikoroShape(), []);

  const sideArt = view === "right" ? sideHat(s, col, trim, crest) : null;
  if (sideArt) return <group position={[0, 0, 0.04]}>{sideArt}</group>;

  if (isRearProfileView(view) && (s === "cap" || s === "visor-helmet" || s === "cyber-visor")) {
    return (
      <group position={[0, 0.78, 0.04]}>
        <Flat2DPart w={0.86} h={0.34} r={0.17} color={col} position={[0, 0.04, 0.008]} />
        <Flat2DPart w={0.28} h={0.07} r={0.03} color={trim} outline={false} castShadow={false} position={[0, -0.08, 0.014]} />
      </group>
    );
  }

  return (
    <group position={[0, 0.78, 0.04]}>
      {s === "morion" && (
        <>
          {/* True 16th-c. Spanish steel morion: plume + crescent comb crest + domed skull + swept boat-brim (non-overlapping Z planes, all ahead of hair) */}
          <Flat2DPart w={0.1} h={0.24} r={0.05} color={crest} position={[-0.34, 0.24, -0.006]} rotationZ={0.42} />
          <Shape2DPart shape={morionComb} color={col} position={[0, 0.1, 0]} outlineScale={[1.14, 1.09]} />
          <Flat2DPart w={0.78} h={0.36} r={0.18} color={col} position={[0, 0.08, 0.006]} />
          <Shape2DPart shape={morionBrim} color={col} position={[0, -0.04, 0.012]} outlineScale={[1.05, 1.35]} />
          <Flat2DPart w={0.8} h={0.045} r={0.02} color={trim} outline={false} position={[0, -0.03, 0.016]} />
        </>
      )}
      {s === "kabuto" && (
        <>
          {/* 1. Shikoro: flared multi-tiered neck guard sweeping behind ears/nape with lacing lines */}
          <Shape2DPart shape={kabutoShikoro} color={col} position={[0, -0.02, -0.024]} outlineScale={[1.06, 1.1]} />
          <Flat2DPart w={1.06} h={0.03} r={0.01} color={crest} outline={false} position={[0, -0.14, -0.02]} />
          <Flat2DPart w={1.18} h={0.03} r={0.01} color={crest} outline={false} position={[0, -0.24, -0.02]} />
          {/* 2. Hachi: domed lacquered iron helmet bowl with suji-bachi vertical plate ridges */}
          <Flat2DPart w={0.88} h={0.44} r={0.22} color={col} position={[0, 0.1, 0]} />
          <Flat2DPart w={0.025} h={0.34} r={0.01} color={INK} outline={false} position={[-0.22, 0.12, 0.003]} />
          <Flat2DPart w={0.025} h={0.38} r={0.01} color={INK} outline={false} position={[0, 0.14, 0.003]} />
          <Flat2DPart w={0.025} h={0.34} r={0.01} color={INK} outline={false} position={[0.22, 0.12, 0.003]} />
          {/* 3. Fukigaeshi: outward-curling temple ear flanges with gold kamon studs */}
          <Flat2DPart w={0.18} h={0.22} r={0.06} color={col} position={[-0.48, -0.06, 0.006]} rotationZ={0.28} />
          <Flat2DPart w={0.18} h={0.22} r={0.06} color={col} position={[0.48, -0.06, 0.006]} rotationZ={-0.28} />
          <Flat2DPart w={0.07} h={0.07} r={0.035} color={trim} outline={false} position={[-0.48, -0.06, 0.009]} />
          <Flat2DPart w={0.07} h={0.07} r={0.035} color={trim} outline={false} position={[0.48, -0.06, 0.009]} />
          {/* 4. Mabisashi: brow visor plate above eyes with gold trim rim */}
          <Flat2DPart w={0.92} h={0.11} r={0.04} color={col} position={[0, -0.06, 0.015]} />
          <Flat2DPart w={0.86} h={0.032} r={0.015} color={trim} outline={false} position={[0, -0.08, 0.018]} />
          {/* 5. Mikazuki Maedate: sweeping golden crescent moon crest mounted at brow socket */}
          <Shape2DPart shape={kabutoHorn} color={trim} position={[0, 0.02, 0.024]} outlineScale={[1.07, 1.09]} />
          <Flat2DPart w={0.11} h={0.11} r={0.055} color={crest} outline={false} position={[0, 0.06, 0.028]} />
        </>
      )}
      {(s === "jingasa" || s === "conical-hat") && (
        <>
          {/* True conical Japanese jingasa war hat / East Asian sedge cone */}
          <Shape2DPart shape={jingasaCone} color={col} position={[0, -0.06, 0.006]} outlineScale={[1.05, 1.1]} />
          <Flat2DPart w={0.16} h={0.1} r={0.05} color={trim} outline={false} position={[0, 0.08, 0.012]} />
        </>
      )}
      {s === "salakot" && (
        <>
          {/* Traditional Filipino salakot wide-brim domed hat with woven ribs and silver/gold spire finial */}
          <Flat2DPart w={0.055} h={0.2} r={0.02} color={trim} position={[0, 0.45, 0]} />
          <Flat2DPart w={0.14} h={0.07} r={0.035} color={trim} position={[0, 0.36, 0.004]} />
          <Shape2DPart shape={salakotCone} color={col} position={[0, -0.06, 0.006]} outlineScale={[1.05, 1.1]} />
          {/* Subtle woven radial ribs */}
          <Flat2DPart w={0.014} h={0.38} r={0.007} color={INK} outline={false} position={[-0.22, 0.14, 0.01]} rotationZ={-0.68} />
          <Flat2DPart w={0.014} h={0.42} r={0.007} color={INK} outline={false} position={[0, 0.16, 0.01]} />
          <Flat2DPart w={0.014} h={0.38} r={0.007} color={INK} outline={false} position={[0.22, 0.14, 0.01]} rotationZ={0.68} />
          <Flat2DPart w={0.24} h={0.06} r={0.025} color={trim} outline={false} position={[0, 0.02, 0.012]} />
        </>
      )}
      {s === "laurel-wreath" && (
        <>
          <Flat2DPart w={0.16} h={0.22} r={0.07} color={trim} position={[-0.4, 0.12, 0]} rotationZ={0.35} />
          <Flat2DPart w={0.16} h={0.22} r={0.07} color={trim} position={[0.4, 0.12, 0]} rotationZ={-0.35} />
          <Flat2DPart w={0.92} h={0.1} r={0.05} color={trim} position={[0, 0.02, 0.008]} />
        </>
      )}
      {(s === "putong" || s === "headband") && (
        <>
          {/* Pre-colonial Filipino putong cloth wrap or martial headband */}
          {s === "putong" && (
            <Flat2DPart w={0.16} h={0.34} r={0.05} color={col} position={[0.42, -0.14, -0.006]} rotationZ={-0.25} />
          )}
          <Flat2DPart w={0.9} h={s === "putong" ? 0.2 : 0.12} r={0.06} color={col} position={[0, 0.02, 0.006]} />
          <Flat2DPart w={0.88} h={0.04} r={0.015} color={trim} outline={false} position={[0, 0.02, 0.01]} />
        </>
      )}
      {s === "turban" && (
        <>
          {/* Layered folded cloth turban wraps + jeweled central aigrette brooch & plume */}
          <Shape2DPart shape={PLUME_SHAPE} color={crest} position={[0.02, 0.24, -0.006]} outlineScale={[1.15, 1.12]} />
          <Flat2DPart w={0.94} h={0.38} r={0.19} color={col} position={[0, 0.14, 0]} />
          <Flat2DPart w={0.86} h={0.16} r={0.08} color={col} position={[-0.08, 0.08, 0.005]} rotationZ={0.18} />
          <Flat2DPart w={0.86} h={0.16} r={0.08} color={col} position={[0.08, 0.08, 0.009]} rotationZ={-0.18} />
          <Flat2DPart w={0.84} h={0.045} r={0.02} color={trim} outline={false} position={[0, 0.04, 0.012]} rotationZ={0.12} />
          <Flat2DPart w={0.14} h={0.18} r={0.07} color={trim} position={[0, 0.16, 0.016]} />
          <Flat2DPart w={0.08} h={0.1} r={0.04} color={crest} outline={false} position={[0, 0.16, 0.02]} />
        </>
      )}
      {s === "crown" && (
        <>
          {([-0.28, -0.14, 0, 0.14, 0.28] as const).map((sx, idx) => {
            const sh = idx === 2 ? 0.26 : 0.19;
            return <Flat2DPart key={idx} w={0.11} h={sh} r={0.03} color={col} position={[sx, 0.12 + sh / 2, 0]} />;
          })}
          <Flat2DPart w={0.78} h={0.15} r={0.03} color={col} position={[0, 0.06, 0.008]} />
          <Flat2DPart w={0.08} h={0.07} r={0.03} color={crest} outline={false} position={[0, 0.06, 0.012]} />
        </>
      )}
      {s === "tiara" && (
        <>
          <Flat2DPart w={0.68} h={0.52} r={0.22} color={col} position={[0, 0.24, 0]} />
          <Flat2DPart w={0.74} h={0.09} r={0.025} color={trim} position={[0, 0.04, 0.008]} />
          <Flat2DPart w={0.64} h={0.085} r={0.025} color={trim} position={[0, 0.2, 0.008]} />
          <Flat2DPart w={0.54} h={0.08} r={0.025} color={trim} position={[0, 0.35, 0.008]} />
        </>
      )}
      {s === "mitre" && (
        <>
          <Flat2DPart w={0.62} h={0.5} r={0.18} color={col} position={[0, 0.22, 0]} />
          <Flat2DPart w={0.66} h={0.09} r={0.02} color={trim} position={[0, 0.04, 0.008]} />
          <Flat2DPart w={0.07} h={0.42} r={0.015} color={trim} outline={false} position={[0, 0.22, 0.012]} />
        </>
      )}
      {s === "hood" && (
        <>
          <Flat2DPart w={1.04} h={0.96} r={0.34} color={col} position={[0, -0.26, -0.075]} />
          <Flat2DPart w={0.96} h={0.32} r={0.16} color={col} position={[0, 0.06, 0.004]} />
        </>
      )}
      {(s === "headscarf" || s === "hijab") && (
        <>
          {/* Sculpted draped headscarf / hijab flowing smoothly around the face and shoulders */}
          <Shape2DPart shape={HIJAB_DRAPE_SHAPE} color={col} position={[0, -0.02, -0.075]} outlineScale={[1.05, 1.04]} />
          <Flat2DPart w={0.92} h={0.22} r={0.11} color={col} position={[0, 0.08, 0.004]} />
          <Flat2DPart w={0.86} h={0.036} r={0.018} color={trim} outline={false} position={[0, 0.02, 0.01]} />
          {/* Draped chest fold under the chin */}
          <Flat2DPart w={0.78} h={0.16} r={0.08} color={col} position={[0, -0.76, -0.018]} />
          <Flat2DPart w={0.56} h={0.024} r={0.012} color={trim} outline={false} position={[0, -0.8, -0.012]} />
        </>
      )}
      {s === "tricorne" && (
        <>
          {/* Authentic 18th-century cocked tricorne with gold edge braid & side cockade */}
          <Shape2DPart shape={TRICORNE_SHAPE} color={col} position={[0, 0.01, 0.004]} outlineScale={[1.06, 1.14]} />
          <Flat2DPart w={0.96} h={0.036} r={0.018} color={trim} outline={false} position={[0, 0.04, 0.01]} />
          <Flat2DPart w={0.14} h={0.14} r={0.07} color={crest} position={[-0.26, 0.12, 0.014]} />
          <Flat2DPart w={0.06} h={0.06} r={0.03} color={trim} outline={false} position={[-0.26, 0.12, 0.018]} />
        </>
      )}
      {s === "gat" && (
        <>
          {/* Authentic Joseon Korean gat (heungnip): flat-topped cylindrical horsehair crown (jeong), wide flat brim (yangtae), manggeon brow band, and signature chin string (gatkkeun) tied under the chin */}
          <Flat2DPart w={0.56} h={0.44} r={0.03} color={col} position={[0, 0.25, 0]} />
          {/* Subtle translucent horsehair weave sheen on the cylindrical crown */}
          <Flat2DPart w={0.04} h={0.36} r={0.015} color="#4B5563" outline={false} position={[-0.14, 0.26, 0.004]} />
          <Flat2DPart w={0.03} h={0.36} r={0.015} color="#374151" outline={false} position={[0.12, 0.26, 0.004]} />
          {/* Wide, flat circular brim (yangtae) */}
          <Flat2DPart w={1.36} h={0.072} r={0.036} color={col} position={[0, 0.03, 0.009]} />
          {/* Manggeon headband under the brim */}
          <Flat2DPart w={0.62} h={0.05} r={0.015} color="#18181B" outline={false} position={[0, -0.02, 0.007]} />
          {/* Signature gatkkeun chin strings framing the outer cheeks cleanly down to meet under the chin (never crossing eyes) */}
          <Flat2DPart w={0.024} h={0.76} r={0.012} color={col} outline={false} position={[-0.31, -0.37, 0.014]} rotationZ={0.18} />
          <Flat2DPart w={0.024} h={0.76} r={0.012} color={col} outline={false} position={[0.31, -0.37, 0.014]} rotationZ={-0.18} />
          {/* Chin-tie knot + ornamental hanging gatkkeun cord/beads below the chin */}
          <Flat2DPart w={0.075} h={0.055} r={0.025} color={trim} position={[0, -0.76, 0.016]} />
          <Flat2DPart w={0.028} h={0.26} r={0.014} color={trim} outline={false} position={[-0.045, -0.9, 0.015]} rotationZ={0.12} />
          <Flat2DPart w={0.028} h={0.26} r={0.014} color={trim} outline={false} position={[0.045, -0.9, 0.015]} rotationZ={-0.12} />
        </>
      )}
      {(s === "wide-brim" || s === "feathered-hat") && (
        <>
          {/* Sculpted pinched fedora / cavalier crown + sweeping curved brim + optional curved plume */}
          {s === "feathered-hat" && (
            <Shape2DPart shape={PLUME_SHAPE} color={crest} position={[0.24, 0.16, -0.004]} outlineScale={[1.14, 1.1]} />
          )}
          <Shape2DPart shape={PINCHED_CROWN_SHAPE} color={col} position={[0, 0.02, 0]} outlineScale={[1.07, 1.1]} />
          <Flat2DPart w={0.76} h={0.065} r={0.02} color={trim} outline={false} position={[0, 0.06, 0.005]} />
          <Shape2DPart shape={WIDE_HAT_BRIM_SHAPE} color={col} position={[0, 0.02, 0.009]} outlineScale={[1.04, 1.24]} />
        </>
      )}
      {s === "top-hat" && (
        <>
          {/* Tapered Victorian stovepipe crown + silk ribbon & buckle + curved curled brim + sheen */}
          <Shape2DPart shape={TOP_HAT_CROWN_SHAPE} color={col} position={[0, 0.01, 0]} outlineScale={[1.07, 1.06]} />
          <Flat2DPart w={0.055} h={0.4} r={0.02} color="#F8FAFC" outline={false} position={[-0.2, 0.28, 0.005]} />
          <Flat2DPart w={0.7} h={0.09} r={0.02} color={trim} outline={false} position={[0, 0.07, 0.007]} />
          <Flat2DPart w={0.1} h={0.08} r={0.015} color="#E6B84C" position={[0, 0.07, 0.01]} />
          <Shape2DPart shape={TOP_HAT_BRIM_SHAPE} color={col} position={[0, 0.02, 0.013]} outlineScale={[1.05, 1.25]} />
        </>
      )}
      {s === "beret" && (
        <>
          {/* Sculpted drooping wool beret + classic top stem nib + snug headband */}
          <Flat2DPart w={0.04} h={0.09} r={0.02} color={col} position={[-0.04, 0.3, -0.004]} rotationZ={0.18} />
          <Shape2DPart shape={BERET_SHAPE} color={col} position={[0, 0.02, 0]} outlineScale={[1.06, 1.12]} />
          <Flat2DPart w={0.82} h={0.045} r={0.02} color={trim} outline={false} position={[0, -0.01, 0.008]} />
        </>
      )}
      {s === "cap" && (
        <>
          {/* Sculpted 6-panel domed baseball cap + top button + curved swept visor bill */}
          <Flat2DPart w={0.07} h={0.05} r={0.025} color={trim} position={[0, 0.31, -0.002]} />
          <Shape2DPart shape={CAP_CROWN_SHAPE} color={col} position={[0, 0.02, 0]} outlineScale={[1.06, 1.12]} />
          {/* Subtle crown panel seams */}
          <Flat2DPart w={0.014} h={0.26} r={0.007} color={INK} outline={false} position={[-0.14, 0.14, 0.004]} rotationZ={-0.18} />
          <Flat2DPart w={0.014} h={0.26} r={0.007} color={INK} outline={false} position={[0.14, 0.14, 0.004]} rotationZ={0.18} />
          <Shape2DPart shape={CAP_BILL_SHAPE} color={col} position={[0.04, 0.0, 0.01]} outlineScale={[1.06, 1.2]} />
        </>
      )}
      {s === "helmet" && (
        <>
          {/* Domed soldier / tactical helmet with flared neck rim, brow band & metallic highlight */}
          <Shape2DPart shape={HELMET_DOME_SHAPE} color={col} position={[0, 0.02, 0]} outlineScale={[1.06, 1.1]} />
          <Flat2DPart w={0.88} h={0.05} r={0.02} color={trim} outline={false} position={[0, -0.02, 0.008]} />
          <Flat2DPart w={0.2} h={0.04} r={0.02} color="#F8FAFC" outline={false} position={[-0.18, 0.2, 0.008]} rotationZ={0.32} />
        </>
      )}
      {s === "chinese-general-helmet" && (
        <>
          {/* Flowing white/colored horsehair plume cascading behind crown finial */}
          <Flat2DPart w={0.44} h={0.28} r={0.14} color={crest} outlinePad={0.018} position={[-0.08, 0.44, -0.028]} rotationZ={0.24} />
          <Flat2DPart w={0.34} h={0.62} r={0.15} color={crest} outlinePad={0.018} position={[-0.28, 0.08, -0.032]} rotationZ={0.18} />
          {/* Flared lamellar cheek-guards & neck-flaps framing the jawline down to shoulders */}
          <Flat2DPart w={0.24} h={0.56} r={0.06} color={col} finish="metal" outlinePad={0.018} position={[-0.44, -0.32, -0.01]} rotationZ={-0.18} />
          <Flat2DPart w={0.24} h={0.56} r={0.06} color={col} finish="metal" outlinePad={0.018} position={[0.44, -0.32, -0.01]} rotationZ={0.18} />
          <Flat2DPart w={0.34} h={0.12} r={0.04} color={col} finish="metal" outlinePad={0.016} position={[-0.56, -0.58, -0.008]} rotationZ={0.14} />
          <Flat2DPart w={0.34} h={0.12} r={0.04} color={col} finish="metal" outlinePad={0.016} position={[0.56, -0.58, -0.008]} rotationZ={-0.14} />
          <Flat2DPart w={0.3} h={0.035} r={0.015} color={trim} outline={false} finish="metal" position={[-0.56, -0.62, 0.002]} rotationZ={0.14} />
          <Flat2DPart w={0.3} h={0.035} r={0.015} color={trim} outline={false} finish="metal" position={[0.56, -0.62, 0.002]} rotationZ={-0.14} />
          {/* Engraved silver-steel dome & top golden finial spire */}
          <Shape2DPart shape={HELMET_DOME_SHAPE} color={col} position={[0, 0.04, 0]} outlineScale={[1.06, 1.1]} />
          <Flat2DPart w={0.16} h={0.2} r={0.05} color={trim} finish="metal" outlinePad={0.016} position={[0, 0.38, 0.004]} />
          {/* Tall winged/horned front brow-crests flaring upward on left and right */}
          <Flat2DPart w={0.16} h={0.46} r={0.04} color={col} finish="metal" outlinePad={0.018} position={[-0.36, 0.28, 0.012]} rotationZ={0.26} />
          <Flat2DPart w={0.16} h={0.46} r={0.04} color={col} finish="metal" outlinePad={0.018} position={[0.36, 0.28, 0.012]} rotationZ={-0.26} />
          <Flat2DPart w={0.06} h={0.38} r={0.02} color={trim} outline={false} finish="metal" position={[-0.34, 0.28, 0.018]} rotationZ={0.26} />
          <Flat2DPart w={0.06} h={0.38} r={0.02} color={trim} outline={false} finish="metal" position={[0.34, 0.28, 0.018]} rotationZ={-0.26} />
          {/* Ornate engraved gold brow band & central beast medallion */}
          <Flat2DPart w={0.86} h={0.08} r={0.03} color={trim} finish="metal" outlinePad={0.014} position={[0, 0.01, 0.016]} />
          <Flat2DPart w={0.18} h={0.18} r={0.06} color={trim} finish="metal" outlinePad={0.014} position={[0, 0.14, 0.02]} />
        </>
      )}
      {s === "visor-helmet" && (
        <>
          <Flat2DPart w={0.98} h={0.62} r={0.3} color={col} position={[0, -0.04, 0.004]} />
          <Flat2DPart w={0.7} h={0.24} r={0.1} color={trim} position={[0, -0.24, 0.016]} />
        </>
      )}
      {s === "cyber-visor" && (
        <Flat2DPart w={0.84} h={0.16} r={0.06} color={trim} position={[0, -0.32, 0.02]} />
      )}
    </group>
  );
};

/**
 * Anatomically sculpted breastplate / cuirass silhouette:
 * curved U-neckline, shoulder straps, scooped armholes, broad chest tapering to
 * a narrow armored waist, and a classic pointed V-keel bottom edge.
 */
export function makeCuirassShape(torsoW: number, pad = 0): THREE.Shape {
  const neckW = torsoW * 0.19 - pad * 0.35;
  const strapW = torsoW * 0.38 + pad * 0.7;
  const armW = torsoW * 0.44 + pad;
  const chestW = torsoW * 0.49 + pad;
  const waistW = torsoW * 0.39 + pad;

  const yNeckCenter = 0.33 - pad * 0.4;
  const yStrapTop = 0.45 + pad * 0.85;
  const yArmTop = 0.39 + pad * 0.4;
  const yArmBottom = 0.16;
  const yWaist = -0.26;
  const ySideHem = -0.34 - pad * 0.5;
  const yPointHem = -0.44 - pad;

  const s = new THREE.Shape();
  // Top-center U-neckline dip
  s.moveTo(0, yNeckCenter);
  // Right neckline curving up to right armored shoulder strap
  s.quadraticCurveTo(neckW * 0.95, yNeckCenter + 0.01, neckW, yStrapTop);
  // Right shoulder strap top sloping outward
  s.quadraticCurveTo((neckW + strapW) * 0.5, yStrapTop + 0.015, strapW, yArmTop);
  // Scooped right armhole curving cleanly to broad chest flank
  s.bezierCurveTo(armW * 0.96, yArmTop - 0.08, chestW * 1.02, yArmBottom + 0.09, chestW, yArmBottom);
  // Broad chest tapering down to narrow armored waist
  s.bezierCurveTo(chestW * 0.98, yArmBottom - 0.14, waistW * 1.05, yWaist + 0.12, waistW, yWaist);
  // Waist curving to side hem and sweeping down to pointed V-keel bottom
  s.quadraticCurveTo(waistW * 1.04, ySideHem + 0.03, waistW * 1.02, ySideHem);
  s.quadraticCurveTo(waistW * 0.52, ySideHem - 0.06, 0, yPointHem);
  // Mirror left half: pointed V-keel up to left side hem & waist
  s.quadraticCurveTo(-waistW * 0.52, ySideHem - 0.06, -waistW * 1.02, ySideHem);
  s.quadraticCurveTo(-waistW * 1.04, ySideHem + 0.03, -waistW, yWaist);
  // Left waist up to broad chest flank
  s.bezierCurveTo(-waistW * 1.05, yWaist + 0.12, -chestW * 0.98, yArmBottom - 0.14, -chestW, yArmBottom);
  // Scooped left armhole up to left shoulder strap
  s.bezierCurveTo(-chestW * 1.02, yArmBottom + 0.09, -armW * 0.96, yArmTop - 0.08, -strapW, yArmTop);
  // Left shoulder strap back to U-neckline
  s.quadraticCurveTo(-(neckW + strapW) * 0.5, yStrapTop + 0.015, -neckW, yStrapTop);
  s.quadraticCurveTo(-neckW * 0.95, yNeckCenter + 0.01, 0, yNeckCenter);
  s.closePath();
  return s;
}

/** Curved diagonal metallic sheen + right-side contour shadow for sculpted cuirass volume. */
function makeCuirassHighlightShape(torsoW: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-torsoW * 0.34, 0.32);
  s.quadraticCurveTo(-torsoW * 0.16, 0.24, -torsoW * 0.04, 0.08);
  s.quadraticCurveTo(-torsoW * 0.18, 0.14, -torsoW * 0.38, 0.18);
  s.closePath();
  return s;
}

function makeCuirassShadowShape(torsoW: number): THREE.Shape {
  const chestW = torsoW * 0.48;
  const waistW = torsoW * 0.38;
  const s = new THREE.Shape();
  s.moveTo(chestW * 0.58, 0.32);
  s.quadraticCurveTo(chestW * 0.96, 0.24, chestW - 0.01, 0.15);
  s.bezierCurveTo(chestW * 0.96, 0.02, waistW * 1.02, -0.14, waistW, -0.26);
  s.quadraticCurveTo(waistW * 0.5, -0.37, 0.01, -0.43);
  s.lineTo(0.01, -0.35);
  s.quadraticCurveTo(waistW * 0.55, -0.28, waistW * 0.65, -0.18);
  s.bezierCurveTo(chestW * 0.72, -0.02, chestW * 0.72, 0.14, chestW * 0.58, 0.32);
  s.closePath();
  return s;
}

/** Sculpted armored breastplate with V-keel, pectoral arcs, center metallic ridge, rivets, and gleam. */
const Cuirass2DPart: React.FC<{
  torsoW: number;
  color: string;
  trim: string;
}> = ({ torsoW, color, trim }) => {
  const shading = React.useContext(ShadingContext);
  const emissive = useMemo(() => new THREE.Color(color).multiply(new THREE.Color(shading.tint)), [color, shading.tint]);
  const fillGeo = useMemo(() => new THREE.ShapeGeometry(makeCuirassShape(torsoW, 0), 20), [torsoW]);
  const inkGeo = useMemo(() => new THREE.ShapeGeometry(makeCuirassShape(torsoW, OUTLINE_PAD * 0.68), 20), [torsoW]);
  const hiGeo = useMemo(() => new THREE.ShapeGeometry(makeCuirassHighlightShape(torsoW), 12), [torsoW]);
  const shGeo = useMemo(() => new THREE.ShapeGeometry(makeCuirassShadowShape(torsoW), 14), [torsoW]);

  // Curved pectoral under-lines (left & right sculpted muscle-cuirass arcs)
  const pecL = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-torsoW * 0.36, 0.14);
    s.quadraticCurveTo(-torsoW * 0.2, 0.05, -0.025, 0.10);
    s.quadraticCurveTo(-torsoW * 0.2, 0.085, -torsoW * 0.36, 0.165);
    s.closePath();
    return new THREE.ShapeGeometry(s, 12);
  }, [torsoW]);
  const pecR = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(torsoW * 0.36, 0.14);
    s.quadraticCurveTo(torsoW * 0.2, 0.05, 0.025, 0.10);
    s.quadraticCurveTo(torsoW * 0.2, 0.085, torsoW * 0.36, 0.165);
    s.closePath();
    return new THREE.ShapeGeometry(s, 12);
  }, [torsoW]);

  // Sculpted U-shaped neckline trim rim
  const neckRim = useMemo(() => {
    const nw = torsoW * 0.20;
    const s = new THREE.Shape();
    s.moveTo(-nw, 0.44);
    s.quadraticCurveTo(-nw * 0.85, 0.31, 0, 0.30);
    s.quadraticCurveTo(nw * 0.85, 0.31, nw, 0.44);
    s.lineTo(nw - 0.04, 0.44);
    s.quadraticCurveTo(nw * 0.7, 0.35, 0, 0.345);
    s.quadraticCurveTo(-nw * 0.7, 0.35, -nw + 0.04, 0.44);
    s.closePath();
    return new THREE.ShapeGeometry(s, 14);
  }, [torsoW]);

  // Tapered center medial ridge (wider at chest, tapering cleanly into the V-keel point)
  const fit = React.useContext(FitContext);
  const plate = useMemo(() => makeCuirassShape(torsoW, 0), [torsoW]);
  const ridgeGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.30);
    s.lineTo(0.024, 0.12);
    s.lineTo(0.012, -0.41);
    s.lineTo(0, -0.43);
    s.lineTo(-0.012, -0.41);
    s.lineTo(-0.024, 0.12);
    s.closePath();
    return new THREE.ShapeGeometry(s);
  }, []);

  if (fit) {
    return (
      <>
        <Shape2DPart shape={plate} color={color} position={[0, 0.02, 0.004]} />
        <Flat2DPart w={torsoW * 0.7} h={0.04} r={0.02} color={trim} outline={false} position={[0, 0.36, 0.01]} />
        <Flat2DPart w={0.036} h={0.64} r={0.015} color={trim} outline={false} position={[0, -0.02, 0.01]} />
        <Flat2DPart w={torsoW * 0.6} h={0.022} r={0.01} color={INK} outline={false} castShadow={false} position={[0, 0.1, 0.009]} />
      </>
    );
  }

  return (
    <group position={[0, 0.02, 0.004]}>
      <mesh geometry={inkGeo} position={[0, 0, OUTLINE_Z]} castShadow={false}>
        <meshBasicMaterial color={INK} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={2} polygonOffsetUnits={2} />
      </mesh>
      <mesh geometry={fillGeo} castShadow>
        <meshStandardMaterial
          color={color}
          emissive={emissive}
          emissiveIntensity={shading.emissiveIntensity}
          roughness={0.42}
          metalness={0.34}
          side={THREE.DoubleSide}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
        />
      </mesh>
      {/* Metallic specular gleam + right-side forged shadow */}
      <mesh geometry={hiGeo} position={[0, 0, 0.003]} castShadow={false}>
        <meshBasicMaterial color="#FFFBEB" transparent opacity={0.22} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={shGeo} position={[0, 0, 0.003]} castShadow={false}>
        <meshBasicMaterial color="#1D1D1F" transparent opacity={0.18} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      {/* Sculpted pectoral arcs */}
      <mesh geometry={pecL} position={[0, 0, 0.005]} castShadow={false}>
        <meshBasicMaterial color="#1D1D1F" transparent opacity={0.28} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={pecR} position={[0, 0, 0.005]} castShadow={false}>
        <meshBasicMaterial color="#1D1D1F" transparent opacity={0.28} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      {/* Curved neckline trim & tapered center keel ridge */}
      <mesh geometry={neckRim} position={[0, 0, 0.006]} castShadow={false}>
        <meshStandardMaterial color={trim} roughness={0.35} metalness={0.45} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={ridgeGeo} position={[0, 0, 0.006]} castShadow={false}>
        <meshStandardMaterial color={trim} roughness={0.35} metalness={0.45} side={THREE.DoubleSide} />
      </mesh>
      {/* Forged brass strap rivets */}
      {([-1, 1] as const).map(side => (
        <mesh key={side} position={[side * torsoW * 0.28, 0.38, 0.007]} castShadow={false}>
          <circleGeometry args={[0.028, 12]} />
          <meshStandardMaterial color={trim} roughness={0.3} metalness={0.55} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
};

/** Dynamic modular torso upper-clothing overlay (rendered inside torso group at [0, 0, 0.008]). */
/** Sculpted necktie Windsor knot polygon (centered near top of shirt V-opening). */
function makeNecktieKnotShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.044, 0.032);
  s.lineTo(0.044, 0.032);
  s.lineTo(0.028, -0.032);
  s.lineTo(-0.028, -0.032);
  s.closePath();
  return s;
}

/** Sculpted tapered necktie blade hanging from the knot downward (y = 0 at knot bottom). */
function makeNecktieBladeShape(length = 0.36): THREE.Shape {
  const tipY = -length;
  const shoulderY = -length + 0.068;
  const s = new THREE.Shape();
  s.moveTo(-0.026, 0);
  s.lineTo(0.026, 0);
  s.lineTo(0.048, shoulderY);
  s.lineTo(0, tipY);
  s.lineTo(-0.048, shoulderY);
  s.closePath();
  return s;
}

/** Sculpted notched jacket lapel polygon (dir = -1 left lapel, +1 right lapel). */
function makeNotchedLapelShape(dir: -1 | 1, scaleX = 1): THREE.Shape {
  const s = new THREE.Shape();
  const sx = dir * scaleX;
  s.moveTo(0, 0.24);
  s.lineTo(sx * 0.12, 0.19);
  s.lineTo(sx * 0.085, 0.09);
  s.lineTo(sx * 0.13, 0.04);
  s.lineTo(sx * 0.03, -0.2);
  s.lineTo(0, -0.2);
  s.closePath();
  return s;
}

/** Sculpted arched Philippine terno / filipiniana butterfly sleeve silhouette. */
function makeButterflySleeveShape(dir: -1 | 1): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 0.14);
  s.quadraticCurveTo(dir * 0.16, 0.28, dir * 0.28, 0.14);
  s.quadraticCurveTo(dir * 0.32, -0.02, dir * 0.22, -0.16);
  s.quadraticCurveTo(dir * 0.1, -0.18, 0, -0.08);
  s.closePath();
  return s;
}

/** Curved U-chain shape for necklaces, pendants, and medallions. */
function makeNecklaceChainShape(w = 0.34, drop = 0.12): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const t = 0.018;
  s.moveTo(-hw, 0.06);
  s.quadraticCurveTo(0, -drop, hw, 0.06);
  s.lineTo(hw - t * 0.6, 0.06 - t);
  s.quadraticCurveTo(0, -drop + t, -hw + t * 0.6, 0.06 - t);
  s.closePath();
  return s;
}

export const DynamicUpperClothingLayer: React.FC<{
  upper: NonNullable<CharacterAppearanceSpec["upperClothing"]>;
  torsoW: number;
  view?: ClothingView;
  skin?: string;
}> = ({ upper, torsoW, view = "front", skin }) => {
  const fit = React.useContext(FitContext);
  const effectiveView: ClothingView =
    isRearClothingView(view)
      ? view
      : fit?.mode === "side"
        ? "side"
        : fit?.mode === "back-three-quarter"
          ? "back-three-quarter"
          : fit?.mode === "three-quarter"
            ? "three-quarter"
            : view;
  const side = effectiveView === "side";
  const isBack = isRearClothingView(effectiveView);
  const isBackThreeQuarter = effectiveView === "back-three-quarter";
  const isThreeQuarter = effectiveView === "three-quarter";
  const spineShiftX = isBackThreeQuarter ? -torsoW * 0.08 : 0;
  const ruff = useMemo(() => makeRuffCollarShape(), []);
  const lapelL = useMemo(() => makeNotchedLapelShape(-1, 1), []);
  const lapelR = useMemo(() => makeNotchedLapelShape(1, isThreeQuarter ? 0.62 : 1), [isThreeQuarter]);
  const tieKnot = useMemo(() => makeNecktieKnotShape(), []);
  const tieBladeJacket = useMemo(() => makeNecktieBladeShape(0.36), []);
  const tieBladeShirt = useMemo(() => makeNecktieBladeShape(0.68), []);
  const bflyL = useMemo(() => makeButterflySleeveShape(-1), []);
  const bflyR = useMemo(() => makeButterflySleeveShape(1), []);
  const s = upper.style;
  const sec = upper.secondaryColor ?? "#D8D2C5";
  const trim = upper.trimColor ?? "#E6B84C";
  const finish = upperGarmentFinish(s);
  const buckleW = beltBuckleWidth(effectiveView);

  if (isBack) {
    return (
      <group position={[spineShiftX, 0, 0.012]}>
        {/* Back collar wrap / yoke seam */}
        <Flat2DPart w={torsoW * 0.8} h={0.024} r={0.01} color={INK} outline={false} castShadow={false} position={[0, 0.35, 0.002]} />
        {s === "hoodie" && (
          <>
            {/* Draped hoodie hood resting over upper back */}
            <Flat2DPart w={torsoW * 0.72} h={0.3} r={0.14} color={upper.color} finish="fabric" position={[0, 0.36, 0.008]} />
            <Flat2DPart w={torsoW * 0.56} h={0.14} r={0.07} color={sec} outline={false} finish="fabric" position={[0, 0.32, 0.011]} />
          </>
        )}
        {(s === "blazer" || s === "coat" || s === "uniform-jacket") && (
          <>
            {/* Center-back seam & lower tail vent */}
            <Flat2DPart w={0.016} h={0.74} r={0.008} color={INK} outline={false} castShadow={false} position={[0, -0.02, 0.004]} />
            <Flat2DPart w={0.04} h={0.22} r={0.01} color={INK} outline={false} castShadow={false} position={[0, -0.38, 0.005]} />
            <Flat2DPart w={0.32} h={0.09} r={0.03} color={upper.color} finish={finish} position={[0, 0.47, 0.01]} />
          </>
        )}
        {(s === "kimono" || s === "hanfu") && (
          <>
            {/* Wide rear obi sash + traditional knotted obi bow */}
            <Flat2DPart w={torsoW * 0.96} h={0.18} r={0.03} color={upper.beltColor ?? trim} outline={false} finish="silk" position={[0, -0.34, 0.008]} />
            <Flat2DPart w={0.34} h={0.22} r={0.06} color={upper.beltColor ?? trim} finish="silk" position={[0, -0.32, 0.014]} />
            <Flat2DPart w={0.12} h={0.12} r={0.04} color={trim} outline={false} finish="silk" position={[0, -0.32, 0.018]} />
          </>
        )}
        {s === "samurai-do" && (
          <>
            {([-0.26, -0.08, 0.1, 0.28] as const).map((py, idx) => (
              <Flat2DPart key={idx} w={torsoW * 0.86} h={0.13} r={0.03} color={idx % 2 === 0 ? upper.color : sec} finish="metal" outlinePad={0.016} position={[0, py, 0.006]} />
            ))}
            <Flat2DPart w={0.07} h={0.76} r={0.02} color={trim} outline={false} position={[-0.2, 0.04, 0.012]} />
            <Flat2DPart w={0.07} h={0.76} r={0.02} color={trim} outline={false} position={[0.2, 0.04, 0.012]} />
          </>
        )}
        {s === "filipiniana" && (
          <>
            <Shape2DPart shape={bflyL} color={sec} finish="silk" position={[-torsoW * 0.44, 0.32, -0.004]} />
            <Shape2DPart shape={bflyR} color={sec} finish="silk" position={[torsoW * 0.44, 0.32, -0.004]} />
          </>
        )}
        {upper.beltColor && (
          <>
            <Flat2DPart w={torsoW * 0.96} h={0.1} r={0.025} color={upper.beltColor} outline={false} finish="leather" position={[0, -0.43, 0.008]} />
            <Flat2DPart w={0.04} h={0.11} r={0.01} color={upper.color} outline={false} position={[-torsoW * 0.24, -0.43, 0.011]} />
            <Flat2DPart w={0.04} h={0.11} r={0.01} color={upper.color} outline={false} position={[torsoW * 0.24, -0.43, 0.011]} />
          </>
        )}
      </group>
    );
  }

  return (
    <group position={[0, 0, 0.008]}>
      {s === "cuirass" && <Cuirass2DPart torsoW={torsoW} color={upper.color} trim={trim} />}
      {s === "chinese-general-armor" && (
        <>
          {/* Layered silver-steel & gold scale chest armor visible on upper torso and armored right shoulder */}
          <Cuirass2DPart torsoW={torsoW} color={upper.color} trim={trim} />
          {/* Flared ornate armored right shoulder pauldron */}
          <Flat2DPart w={torsoW * 0.36} h={0.2} r={0.08} color={upper.color} finish="metal" outlinePad={0.016} position={[-torsoW * 0.38, 0.32, 0.012]} rotationZ={0.28} />
          <Flat2DPart w={torsoW * 0.3} h={0.045} r={0.02} color={trim} outline={false} finish="metal" position={[-torsoW * 0.38, 0.26, 0.016]} rotationZ={0.28} />
          {/* Diagonal cross-wrapped ivory/white war-robe draped across torso over the scale armor */}
          <Flat2DPart w={torsoW * 0.78} h={0.62} r={0.08} color={sec} finish="silk" outlinePad={0.016} position={[torsoW * 0.08, -0.04, 0.014]} rotationZ={-0.32} />
          {/* Gold brocade embroidery trim along the diagonal robe lapel */}
          <Flat2DPart w={torsoW * 0.68} h={0.055} r={0.02} color={trim} outline={false} finish="metal" position={[torsoW * 0.04, 0.14, 0.018]} rotationZ={-0.38} />
          {/* Dark leather war-belt + iconic gold beast-head waist plaque (shou-mian) */}
          <Flat2DPart w={torsoW * 0.88} h={0.095} r={0.025} color="#26201D" outlinePad={0.014} position={[0, -0.22, 0.02]} />
          <Flat2DPart w={0.22} h={0.24} r={0.07} color={trim} finish="metal" outlinePad={0.016} position={[-0.08, -0.2, 0.026]} />
          <Flat2DPart w={0.11} h={0.11} r={0.04} color="#7A5C28" outline={false} finish="metal" position={[-0.08, -0.21, 0.029]} />
          {/* Flowing steel-blue / indigo waist sash bow + twin hanging gold-tipped sash tails */}
          <Flat2DPart w={torsoW * 0.84} h={0.09} r={0.04} color={upper.beltColor ?? "#3A5F8A"} finish="fabric" outlinePad={0.014} position={[0, -0.31, 0.022]} />
          <Flat2DPart w={0.14} h={0.14} r={0.05} color={upper.beltColor ?? "#3A5F8A"} finish="fabric" outlinePad={0.014} position={[-0.04, -0.33, 0.028]} />
          <Flat2DPart w={0.11} h={0.34} r={0.03} color={upper.beltColor ?? "#3A5F8A"} finish="fabric" outlinePad={0.014} position={[-0.14, -0.5, 0.024]} rotationZ={-0.18} />
          <Flat2DPart w={0.11} h={0.34} r={0.03} color={upper.beltColor ?? "#3A5F8A"} finish="fabric" outlinePad={0.014} position={[0.06, -0.5, 0.024]} rotationZ={0.14} />
          <Flat2DPart w={0.1} h={0.05} r={0.015} color={trim} outline={false} finish="metal" position={[-0.17, -0.65, 0.026]} rotationZ={-0.18} />
          <Flat2DPart w={0.1} h={0.05} r={0.015} color={trim} outline={false} finish="metal" position={[0.08, -0.65, 0.026]} rotationZ={0.14} />
        </>
      )}
      {s === "samurai-do" && (
        <>
          {/* Laced Sengoku lamellar armor plates (dō) + shoulder cords */}
          {([-0.26, -0.08, 0.1, 0.28] as const).map((py, idx) => (
            <Flat2DPart
              key={idx}
              w={torsoW * 0.88}
              h={0.13}
              r={0.03}
              color={idx % 2 === 0 ? upper.color : sec}
              finish="metal"
              outlinePad={0.016}
              position={[0, py, 0.005]}
            />
          ))}
          <Flat2DPart w={0.08} h={0.78} r={0.02} color={trim} outline={false} position={[-0.22, 0.04, 0.012]} />
          {!side && <Flat2DPart w={0.08} h={0.78} r={0.02} color={trim} outline={false} position={[0.22, 0.04, 0.012]} />}
        </>
      )}
      {s === "doublet" && (
        <>
          {/* Renaissance Spanish/European buttoned doublet with slashed/gold trim */}
          <Flat2DPart w={0.055} h={0.82} r={0.02} color={trim} outline={false} finish="silk" position={[0, 0.02, 0.006]} />
          {([0.28, 0.12, -0.04, -0.2] as const).map((by, idx) => (
            <Flat2DPart key={idx} w={0.06} h={0.05} r={0.025} color={trim} outline={false} finish="metal" position={[0, by, 0.012]} />
          ))}
        </>
      )}
      {s === "baro" && (
        <>
          {/* Pre-colonial / traditional Filipino baro with woven chest panel */}
          <Flat2DPart w={0.28} h={0.68} r={0.03} color={sec} outline={false} finish="silk" position={[0, 0.08, 0.005]} />
          <Flat2DPart w={0.04} h={0.62} r={0.01} color={trim} outline={false} finish="silk" position={[-0.08, 0.08, 0.009]} />
          {!side && <Flat2DPart w={0.04} h={0.62} r={0.01} color={trim} outline={false} finish="silk" position={[0.08, 0.08, 0.009]} />}
        </>
      )}
      {(s === "coat" || s === "blazer" || s === "uniform-jacket") && (
        <>
          {/* Inner shirt V-opening */}
          <Flat2DPart w={side ? 0.14 : 0.22} h={0.48} r={0.04} color={sec} outline={false} finish="fabric" position={[0, 0.22, 0.004]} />
          {/* Built-in necktie centered in the V-opening (behind lapels & front arms) */}
          {upper.tieColor && (
            <group position={[side ? 0.02 : 0, 0, 0]} scale={[side ? 0.72 : 1, 1, 1]}>
              <Shape2DPart shape={tieBladeJacket} color={upper.tieColor} outlineScale={[1.18, 1.03]} castShadow={false} finish="silk" position={[0, 0.382, 0.0068]} />
              <Shape2DPart shape={tieKnot} color={upper.tieColor} outlineScale={[1.22, 1.18]} castShadow={false} finish="silk" position={[0, 0.41, 0.0082]} />
            </group>
          )}
          {/* Sculpted notched lapels + subtle under-lapel shadow (single leading lapel in side view) */}
          {side ? (
            <>
              <Shape2DPart shape={lapelR} color={INK} outline={false} castShadow={false} position={[0.01, 0.22, 0.006]} />
              <Shape2DPart shape={lapelR} color={trim} outline={false} castShadow={false} finish={finish} position={[0, 0.23, 0.009]} />
            </>
          ) : (
            <>
              <Shape2DPart shape={lapelL} color={INK} outline={false} castShadow={false} position={[-0.08, 0.21, 0.006]} />
              <Shape2DPart shape={lapelL} color={trim} outline={false} castShadow={false} finish={finish} position={[-0.07, 0.22, 0.009]} />
              <Shape2DPart shape={lapelR} color={INK} outline={false} castShadow={false} position={[0.08, 0.21, 0.006]} />
              <Shape2DPart shape={lapelR} color={trim} outline={false} castShadow={false} finish={finish} position={[0.07, 0.22, 0.009]} />
            </>
          )}
        </>
      )}
      {s === "vest" && (
        <>
          <Flat2DPart w={torsoW * 0.62} h={0.82} r={0.08} color={sec} outline={false} position={[0, 0.02, 0.004]} />
          <Flat2DPart w={0.04} h={0.78} r={0.015} color={trim} outline={false} position={[0, 0.02, 0.008]} />
        </>
      )}
      {upper.tieColor && s !== "coat" && s !== "blazer" && s !== "uniform-jacket" && (
        <group position={[side ? 0.02 : 0, 0, 0]} scale={[side ? 0.72 : 1, 1, 1]}>
          <Shape2DPart shape={tieBladeShirt} color={upper.tieColor} outlineScale={[1.18, 1.02]} castShadow={false} finish="silk" position={[0, 0.382, 0.0098]} />
          <Shape2DPart shape={tieKnot} color={upper.tieColor} outlineScale={[1.22, 1.18]} castShadow={false} finish="silk" position={[0, 0.41, 0.0112]} />
        </group>
      )}
      {s === "hoodie" && (
        <>
          <Flat2DPart w={0.46} h={0.24} r={0.06} color={sec} outline={false} position={[0, -0.24, 0.005]} />
          <Flat2DPart w={0.03} h={0.24} r={0.01} color={trim} outline={false} position={[-0.08, 0.26, 0.008]} />
          <Flat2DPart w={0.03} h={0.24} r={0.01} color={trim} outline={false} position={[0.08, 0.26, 0.008]} />
        </>
      )}
      {(s === "spacesuit" || s === "exo-suit") && (
        <>
          <Flat2DPart w={torsoW * 0.72} h={0.34} r={0.06} color={sec} position={[0, 0.14, 0.006]} />
          <Flat2DPart w={0.14} h={0.1} r={0.02} color={trim} outline={false} position={[-0.12, 0.16, 0.012]} />
          <Flat2DPart w={0.12} h={0.06} r={0.02} color={trim} outline={false} position={[0.12, 0.16, 0.012]} />
          <Flat2DPart w={torsoW * 0.9} h={0.07} r={0.02} color={trim} outline={false} position={[0, -0.22, 0.008]} />
        </>
      )}
      {(s === "robe" || s === "toga") && (
        <Flat2DPart w={0.14} h={0.94} r={0.03} color={trim} outline={false} position={[0.04, 0, 0.006]} rotationZ={s === "toga" ? -0.34 : 0} />
      )}
      {(s === "kimono" || s === "hanfu") && (
        <>
          {/* Authentic diagonal left-over-right Y-collar wrap + wide obi sash */}
          <Flat2DPart w={0.11} h={0.62} r={0.02} color={trim} outline={false} position={[-0.08, 0.22, 0.008]} rotationZ={0.42} />
          <Flat2DPart w={0.11} h={0.56} r={0.02} color={sec} outline={false} position={[0.1, 0.24, 0.006]} rotationZ={-0.42} />
          <Flat2DPart w={torsoW * 0.96} h={0.18} r={0.03} color={upper.beltColor ?? trim} outline={false} position={[0, -0.36, 0.012]} />
        </>
      )}
      {s === "tunic" && (
        <>
          {/* Woven tunic true-skin neckline split + embroidered hem trim */}
          <Flat2DPart w={0.16} h={0.14} r={0.05} color={skin ?? sec} outline={false} position={[0, 0.41, 0.005]} />
          <Flat2DPart w={0.045} h={0.22} r={0.015} color={trim} outline={false} position={[0, 0.28, 0.007]} />
          <Flat2DPart w={torsoW * 0.92} h={0.06} r={0.015} color={trim} outline={false} position={[0, -0.46, 0.006]} />
        </>
      )}
      {s === "shirt" && (
        <>
          {/* Tailored button-down shirt placket + subtle buttons */}
          <Flat2DPart w={0.05} h={0.82} r={0.015} color={sec} outline={false} position={[0, 0.02, 0.005]} />
          {([0.24, 0.06, -0.12] as const).map((by, idx) => (
            <Flat2DPart key={idx} w={0.036} h={0.036} r={0.018} color={trim} outline={false} position={[0, by, 0.008]} />
          ))}
        </>
      )}
      {s === "blouse" && (
        <>
          {/* Soft rounded scoop/V true-skin neckline + delicate placket & collar trim */}
          <Flat2DPart w={0.24} h={0.14} r={0.07} color={skin ?? sec} outline={false} position={[0, 0.4, 0.006]} />
          <Flat2DPart w={0.035} h={0.68} r={0.015} color={trim} outline={false} position={[0, -0.02, 0.006]} />
          <Flat2DPart w={torsoW * 0.92} h={0.045} r={0.015} color={trim} outline={false} position={[0, -0.44, 0.008]} />
        </>
      )}
      {s === "dress" && (
        <>
          {/* Seamless bodice + true-skin scoop neckline + waist sash accent */}
          <Flat2DPart w={0.26} h={0.15} r={0.075} color={skin ?? sec} outline={false} position={[0, 0.39, 0.006]} />
          <Flat2DPart w={torsoW * 0.96} h={0.1} r={0.03} color={upper.beltColor ?? trim} outline={false} finish="silk" position={[0, -0.34, 0.01]} />
          <Flat2DPart w={0.12} h={0.08} r={0.04} color={sec} outline={false} finish="silk" position={[0, -0.34, 0.014]} />
        </>
      )}
      {s === "filipiniana" && (
        <>
          {/* Iconic Philippine sculpted arched butterfly-sleeve terno / baro't saya */}
          {side ? (
            <Shape2DPart shape={bflyR} color={sec} finish="silk" position={[-torsoW * 0.24, 0.34, 0.014]} />
          ) : (
            <>
              <Shape2DPart shape={bflyL} color={sec} finish="silk" position={[-torsoW * 0.44, 0.32, -0.008]} />
              <Shape2DPart shape={bflyR} color={sec} finish="silk" position={[torsoW * 0.44, 0.32, -0.008]} />
            </>
          )}
          {/* Decorative pañuelo / embroidered chest panel */}
          <Flat2DPart w={0.34} h={0.28} r={0.08} color={sec} outline={false} finish="silk" position={[0, 0.24, 0.006]} />
          <Flat2DPart w={0.22} h={0.045} r={0.015} color={trim} outline={false} finish="silk" position={[0, 0.26, 0.01]} />
          <Flat2DPart w={0.16} h={0.04} r={0.015} color={trim} outline={false} finish="silk" position={[0, 0.16, 0.01]} />
          <Flat2DPart w={torsoW * 0.94} h={0.07} r={0.02} color={upper.beltColor ?? trim} outline={false} finish="silk" position={[0, -0.38, 0.01]} />
        </>
      )}

      <AtNeck>
      {/* Collar styles (torso z = 0.028..0.030, cleanly in front of neck at z = 0.024 with ink >= 0.027) */}
      {upper.collar === "ruff" && (
        <Shape2DPart shape={ruff} color="#F5EFE0" position={[0, 0.48, 0.022]} outlineScale={[1.07, 1.24]} />
      )}
      {upper.collar === "high" && (
        <Flat2DPart w={0.36} h={0.14} r={0.04} color={trim} position={[0, 0.47, 0.022]} />
      )}
      {upper.collar === "mandarin" && (
        <Flat2DPart w={0.34} h={0.12} r={0.03} color={sec} position={[0, 0.46, 0.022]} />
      )}
      </AtNeck>
      {upper.collar === "y-wrap" && (
        <>
          <Flat2DPart w={0.09} h={0.44} r={0.02} color={trim} outline={false} position={[-0.08, 0.3, 0.022]} rotationZ={0.44} />
          {!side && <Flat2DPart w={0.09} h={0.42} r={0.02} color={sec} outline={false} position={[0.08, 0.3, 0.02]} rotationZ={-0.44} />}
        </>
      )}
      {upper.collar === "lapel" && (
        <>
          <Flat2DPart w={0.16} h={0.1} r={0.02} color={sec} outline={false} position={[side ? 0.08 : -0.12, 0.42, 0.02]} rotationZ={side ? 0.24 : -0.28} />
          {!side && <Flat2DPart w={0.16} h={0.1} r={0.02} color={sec} outline={false} position={[0.12, 0.42, 0.02]} rotationZ={0.28} />}
        </>
      )}

      {/* Belt + under-belt shadow + profile-aware buckle */}
      {upper.beltColor && (
        <>
          <Flat2DPart w={torsoW * 0.96} h={0.03} r={0.01} color={INK} outline={false} castShadow={false} position={[0, -0.48, 0.008]} />
          <Flat2DPart w={torsoW * 0.96} h={0.1} r={0.025} color={upper.beltColor} outline={false} finish="leather" position={[0, -0.43, 0.01]} />
          {buckleW > 0 && (
            <Flat2DPart w={buckleW} h={0.08} r={0.02} color={trim} outline={false} finish="metal" position={[0, -0.43, 0.014]} />
          )}
        </>
      )}
    </group>
  );
};

/** Sculpted flowing cloak/cape silhouette: narrow at the shoulders, flaring gracefully into a gently scalloped billowing hem. */
function makeCapeShape(torsoW: number): THREE.Shape {
  const topW = torsoW * 0.54;
  const botW = torsoW * 0.86;
  const topY = 0.50;
  const botY = -0.96;
  const s = new THREE.Shape();
  // Start at left shoulder clasp, arch softly across the neck
  s.moveTo(-topW, topY);
  s.quadraticCurveTo(0, topY + 0.06, topW, topY);
  // Right outer edge flares smoothly outward from shoulder down to billowing hem
  s.bezierCurveTo(
    topW + 0.08, topY - 0.36,
    botW - 0.04, botY + 0.42,
    botW, botY,
  );
  // Softly scalloped 3-fold draped hem across the bottom
  s.quadraticCurveTo(botW * 0.62, botY - 0.11, botW * 0.28, botY - 0.02);
  s.quadraticCurveTo(0, botY - 0.09, -botW * 0.28, botY - 0.02);
  s.quadraticCurveTo(-botW * 0.62, botY - 0.11, -botW, botY);
  // Left outer edge tapers smoothly back up to left shoulder
  s.bezierCurveTo(
    -botW + 0.04, botY + 0.42,
    -topW - 0.08, topY - 0.36,
    -topW, topY,
  );
  s.closePath();
  return s;
}

/** Leans its children sideways by `sway` radians, held still at height `pinY` and moving most at the free end. */
export const Sway: React.FC<{ sway: number; pinY: number; children: React.ReactNode }> = ({ sway, pinY, children }) => {
  const matrix = useMemo(() => {
    const k = -Math.tan(sway);
    const m = new THREE.Matrix4().makeShear(0, 0, k, 0, 0, 0);
    return m.setPosition(-k * pinY, 0, 0);
  }, [sway, pinY]);
  return <group matrixAutoUpdate={false} matrix={matrix}>{children}</group>;
};

/** Dynamic modular outerwear layer (cape/sash/mantle/bandolier/pauldron/apron). */
export const DynamicOuterwearLayer: React.FC<{
  outerwear: NonNullable<CharacterAppearanceSpec["outerwear"]>;
  torsoW: number;
  view?: CharacterProfileView;
  sway?: number;
}> = ({ outerwear, torsoW, view = "front", sway = 0 }) => {
  const fit = React.useContext(FitContext);
  const side = fit?.mode === "side";
  const isBack = isRearProfileView(view);
  const sideCape = useMemo(() => SIDE_CAPE.map(([x, y]): Pt => [(x * torsoW) / 0.88, y]), [torsoW]);
  const s = outerwear.style;
  if (s === "none") return null;
  const col = outerwear.color;
  const trim = outerwear.trimColor ?? "#E6B84C";
  const capeShape = useMemo(() => makeCapeShape(torsoW), [torsoW]);

  return (
    <group>
      {s === "cape" && side && (
        <Sway sway={sway} pinY={0.46}>
          <Smooth points={sideCape} color={col} z={-0.055} />
          <Smooth points={[[0.1, 0.5], [-0.2, 0.52], [-0.32, 0.42], [-0.2, 0.43], [0.1, 0.44]]} color={trim} z={0.016} ink={0.02} />
        </Sway>
      )}
      {s === "cape" && !side && (
        <FitContext.Provider value={null}>
        <Sway sway={sway} pinY={0.46}>
        <group position={[0, 0, isBack ? 0.026 : -0.055]}>
          <Shape2DPart shape={capeShape} color={col} outlineScale={[1.05, 1.04]} castShadow={false} position={[0, 0, 0]} />
          {/* Subtle vertical fabric drape folds near the outer flare */}
          <mesh position={[-torsoW * 0.62, -0.36, 0.006]} rotation={[0, 0, -0.14]}>
            <planeGeometry args={[0.028, 0.82]} />
            <meshBasicMaterial color={INK} transparent opacity={0.18} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
          <mesh position={[torsoW * 0.62, -0.36, 0.006]} rotation={[0, 0, 0.14]}>
            <planeGeometry args={[0.028, 0.82]} />
            <meshBasicMaterial color={INK} transparent opacity={0.18} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
          {/* Cloak collar/mantle trim band resting neatly across the shoulders */}
          <Flat2DPart w={torsoW * 1.06} h={0.07} r={0.035} color={trim} outline={false} position={[0, 0.46, 0.008]} />
        </group>
        </Sway>
        </FitContext.Provider>
      )}
      {s === "sash" && (
        <Flat2DPart w={0.12} h={0.96} r={0.03} color={col} outline={false} finish="silk" position={[isBack ? -0.02 : 0.02, 0, isBack ? 0.018 : 0.033]} rotationZ={isBack ? 0.36 : -0.36} />
      )}
      {s === "bandolier" && (
        <>
          <Flat2DPart w={0.11} h={0.96} r={0.025} color={col} outline={false} finish="leather" position={[isBack ? 0.02 : -0.02, 0, isBack ? 0.018 : 0.033]} rotationZ={isBack ? -0.38 : 0.38} />
          {!isBack && ([-0.22, -0.04, 0.14] as const).map((py, idx) => (
            <Flat2DPart key={idx} w={0.07} h={0.1} r={0.02} color={trim} outline={false} finish="metal" position={[py * 0.35, py, 0.035]} />
          ))}
        </>
      )}
      {s === "shoulder-mantle" && (
        <>
          <Flat2DPart w={torsoW * 1.06} h={0.28} r={0.09} color={col} finish="fabric" position={[0, 0.36, isBack ? 0.02 : 0.034]} />
          {!isBack && <Flat2DPart w={0.12} h={0.12} r={0.06} color={trim} outline={false} finish="metal" position={[0, 0.34, 0.037]} />}
        </>
      )}
      {s === "pauldron" && (
        <>
          <Flat2DPart w={0.28} h={0.22} r={0.09} color={col} finish="metal" position={[side ? -torsoW * 0.32 : -torsoW * 0.48, 0.34, isBack ? 0.02 : 0.034]} rotationZ={side ? 0 : 0.2} />
          {!side && <Flat2DPart w={0.28} h={0.22} r={0.09} color={col} finish="metal" position={[torsoW * 0.48, 0.34, isBack ? 0.02 : 0.034]} rotationZ={-0.2} />}
        </>
      )}
      {s === "apron" && isBack && (
        <>
          {/* Crossed rear apron straps + tied waist bow */}
          <Flat2DPart w={0.06} h={0.54} r={0.02} color={col} outline={false} position={[0, 0.14, 0.018]} rotationZ={0.52} />
          <Flat2DPart w={0.06} h={0.54} r={0.02} color={col} outline={false} position={[0, 0.14, 0.019]} rotationZ={-0.52} />
          <Flat2DPart w={torsoW * 0.88} h={0.065} r={0.02} color={trim} outline={false} position={[0, -0.14, 0.02]} />
          <Flat2DPart w={0.18} h={0.11} r={0.04} color={trim} position={[0, -0.15, 0.022]} />
        </>
      )}
      {s === "apron" && view !== "back" && (
        <>
          {/* Shoulder straps */}
          <Flat2DPart w={0.065} h={0.26} r={0.02} color={col} position={[-torsoW * 0.22, 0.26, 0.025]} />
          <Flat2DPart w={0.065} h={0.26} r={0.02} color={col} position={[torsoW * 0.22, 0.26, 0.025]} />
          {/* Tapered bib & lower skirt */}
          <Flat2DPart w={torsoW * 0.56} h={0.34} r={0.04} color={col} position={[0, 0.02, 0.027]} />
          <Sway sway={sway} pinY={-0.14}>
            <Flat2DPart w={torsoW * 0.72} h={0.44} r={0.05} color={col} position={[0, -0.34, 0.027]} />
            <Flat2DPart w={torsoW * 0.36} h={0.16} r={0.03} color={trim} position={[0, -0.32, 0.032]} />
          </Sway>
          {/* Waist tie band + stitched front utility pocket */}
          <Flat2DPart w={torsoW * 0.86} h={0.065} r={0.02} color={trim} position={[0, -0.14, 0.031]} />
        </>
      )}
    </group>
  );
};

/** Helper: build a centered symmetric trapezoid THREE.Shape (topW at +h/2, botW at -h/2). */
function makeTrapezoidShape(topW: number, botW: number, h: number): THREE.Shape {
  const sh = new THREE.Shape();
  const hh = h / 2;
  sh.moveTo(-topW / 2, hh);
  sh.lineTo(topW / 2, hh);
  sh.lineTo(botW / 2, -hh);
  sh.lineTo(-botW / 2, -hh);
  sh.closePath();
  return sh;
}

/** Lower garments loose enough to sway. */
const SWAYING_LOWER = new Set(["hakama", "robe-skirt", "sarong", "skirt"]);

const LowerClothing: React.FC<{
  lower: NonNullable<CharacterAppearanceSpec["lowerClothing"]>;
  torsoW: number;
  isSeated: boolean;
  /** Seen from the side: which way the character faces, so the front of the garment sits on that side. */
  sideDir?: -1 | 0 | 1;
  view?: ClothingView;
  widthScale?: number;
  strideFlare?: number;
  /** Live two-bone leg pose so articulated lower garments (tassets, greaves, shorts, breeches, skirts, bahag) follow running/walking legs. */
  legPose?: LowerLegPose;
}> = ({ lower, torsoW, isSeated, sideDir = 0, view = "front", widthScale = 1, strideFlare = 0, legPose }) => {
  const isBack = isRearClothingView(view);
  const isSide = view === "side";
  const effW = torsoW * widthScale;
  const kin = lowerGarmentKinematics(isSeated ? undefined : legPose, strideFlare / 0.45);
  const flare = 1 + Math.max(strideFlare, kin.skirtFlare);
  const frontX = isBack ? 0 : sideDir * effW * 0.26;
  const s = lower.style;
  const trim = lower.trimColor ?? "#E6B84C";
  const garmentH = isSeated ? 0.64 : 0.62;
  const leftHipX = legPose?.leftHipX ?? -effW * 0.24;
  const rightHipX = legPose?.rightHipX ?? effW * 0.24;
  const leftLegZ = (legPose?.leftLegZ ?? -0.014) + 0.008;
  const rightLegZ = (legPose?.rightLegZ ?? -0.014) + 0.008;
  const skirtTilt = isSeated ? 0 : kin.skirtTiltRot;
  const flapRot = isSeated ? 0 : kin.flapSwingRot;

  const hakamaShape = useMemo(() => {
    const sh = new THREE.Shape();
    const hh = garmentH / 2;
    const topHalf = effW * 0.44;
    const botHalf = effW * 0.64 * flare;
    sh.moveTo(-topHalf, hh);
    sh.lineTo(topHalf, hh);
    sh.lineTo(botHalf, -hh);
    sh.lineTo(0.035, -hh);
    sh.lineTo(0, -hh + 0.08);
    sh.lineTo(-0.035, -hh);
    sh.lineTo(-botHalf, -hh);
    sh.closePath();
    return sh;
  }, [effW, garmentH, flare]);

  const robeTrapezoid = useMemo(
    () => makeTrapezoidShape(effW * 0.86, effW * 1.16 * flare, garmentH),
    [effW, garmentH, flare],
  );

  const sarongTrapezoid = useMemo(
    () => makeTrapezoidShape(effW * 0.88, effW * 1.06 * flare, garmentH),
    [effW, garmentH, flare],
  );

  // 16th-century Filipino warrior woven loincloth (bahag): wrapped hip band + tapered trapezoid front/rear flaps
  const bahagWaistShape = useMemo(
    () => makeTrapezoidShape(effW * 0.88, effW * 0.94, 0.16),
    [effW],
  );
  const bahagFlapShape = useMemo(
    () => makeTrapezoidShape(effW * 0.46, effW * 0.3, isSeated ? 0.42 : 0.48),
    [effW, isSeated],
  );

  const tassetShape = useMemo(
    () => makeTrapezoidShape(effW * 0.38, effW * 0.5, 0.34),
    [effW],
  );

  if (s === "hakama") {
    return (
      <group position={[0, 0.92, 0]} rotation={[0, 0, skirtTilt]}>
        <group position={[0, 0.58 - 0.92, isSeated ? 0.0 : -0.02]}>
          {/* Flared A-line trapezoid pleated hakama with divided center hem */}
          <Shape2DPart shape={hakamaShape} color={lower.color} finish="fabric" outlineScale={[1.07, 1.1]} />
          {/* Center division seam + angled vertical pleats (hida) */}
          <Flat2DPart w={0.028} h={garmentH * 0.84} r={0.01} color={INK} outline={false} position={[0, 0.03, 0.01]} />
          <Flat2DPart w={0.02} h={garmentH * 0.84} r={0.008} color={INK} outline={false} position={[-effW * 0.24, 0, 0.01]} rotationZ={-0.13} />
          <Flat2DPart w={0.02} h={garmentH * 0.84} r={0.008} color={INK} outline={false} position={[effW * 0.24, 0, 0.01]} rotationZ={0.13} />
          {/* Trim bands along left & right flared hems */}
          <Flat2DPart w={effW * 0.52 * flare} h={0.048} r={0.015} color={trim} outline={false} position={[-effW * 0.31, -garmentH / 2 + 0.055, 0.012]} />
          <Flat2DPart w={effW * 0.52 * flare} h={0.048} r={0.015} color={trim} outline={false} position={[effW * 0.31, -garmentH / 2 + 0.055, 0.012]} />
        </group>
      </group>
    );
  }
  if (s === "bahag") {
    const flapH = isSeated ? 0.42 : 0.48;
    return (
      <group position={[0, 0.86, isSeated ? 0.012 : -0.004]}>
        {/* Woven waist wrap band */}
        <Shape2DPart shape={bahagWaistShape} color={lower.color} finish="fabric" outlineScale={[1.08, 1.18]} />
        <Flat2DPart w={effW * 0.86} h={0.035} r={0.01} color={trim} outline={false} position={[0, 0.02, 0.01]} />
        {/* Front flap (front, 3/4, side) pivoted at waist so it swings with the stride */}
        {!isBack && (
          <group position={[frontX, -0.05, 0.008]} rotation={[0, 0, flapRot]}>
            <group position={[0, -flapH / 2, 0]}>
              <Shape2DPart shape={bahagFlapShape} color={lower.color} finish="fabric" outlineScale={[1.1, 1.09]} />
              <Flat2DPart w={effW * 0.32} h={0.045} r={0.012} color={trim} outline={false} position={[0, -flapH / 2 + 0.08, 0.01]} />
              <Flat2DPart w={effW * 0.29} h={0.024} r={0.008} color="#F7F4EC" outline={false} position={[0, -flapH / 2 + 0.14, 0.01]} />
            </group>
          </group>
        )}
        {/* Rear hanging flap (side and back views) */}
        {(isBack || isSide) && (
          <group position={[isSide ? -frontX : 0, -0.05, isBack ? 0.008 : -0.006]} rotation={[0, 0, -flapRot * 0.8]}>
            <group position={[0, -flapH / 2, 0]}>
              <Shape2DPart shape={bahagFlapShape} color={lower.color} finish="fabric" outlineScale={[1.1, 1.09]} />
              <Flat2DPart w={effW * 0.32} h={0.045} r={0.012} color={trim} outline={false} position={[0, -flapH / 2 + 0.08, 0.01]} />
            </group>
          </group>
        )}
      </group>
    );
  }
  if (s === "robe-skirt") {
    return (
      <group position={[0, 0.92, 0]} rotation={[0, 0, skirtTilt]}>
        <group position={[0, 0.58 - 0.92, isSeated ? 0.0 : -0.02]}>
          <Shape2DPart shape={robeTrapezoid} color={lower.color} finish="fabric" outlineScale={[1.07, 1.1]} />
          <Flat2DPart w={0.018} h={garmentH * 0.82} r={0.008} color={INK} outline={false} position={[-effW * 0.2, 0, 0.01]} rotationZ={-0.1} />
          <Flat2DPart w={0.018} h={garmentH * 0.82} r={0.008} color={INK} outline={false} position={[effW * 0.2, 0, 0.01]} rotationZ={0.1} />
          <Flat2DPart w={effW * 1.04 * flare} h={0.052} r={0.015} color={trim} outline={false} position={[0, -garmentH / 2 + 0.055, 0.012]} />
        </group>
      </group>
    );
  }
  if (s === "sarong") {
    return (
      <group position={[0, 0.92, 0]} rotation={[0, 0, skirtTilt]}>
        <group position={[0, 0.58 - 0.92, isSeated ? 0.0 : -0.02]}>
          <Shape2DPart shape={sarongTrapezoid} color={lower.color} finish="silk" outlineScale={[1.07, 1.1]} />
          {/* Diagonal wrap overlap fold */}
          <Flat2DPart w={0.022} h={garmentH * 0.86} r={0.008} color={INK} outline={false} position={[effW * 0.12, 0, 0.01]} rotationZ={0.08} />
          <Flat2DPart w={effW * 0.96 * flare} h={0.052} r={0.015} color={trim} outline={false} position={[0, -garmentH / 2 + 0.055, 0.012]} />
        </group>
      </group>
    );
  }
  if (s === "skirt") {
    // Knee-length flared A-line / pleated skirt leaving lower legs and shoes visible below
    const skirtH = isSeated ? 0.42 : 0.48;
    const skirtShape = makeTrapezoidShape(effW * 0.92, effW * 1.16 * flare, skirtH);
    return (
      <group position={[0, 0.92, 0]} rotation={[0, 0, skirtTilt]}>
        <group position={[0, 0.68 - 0.92, isSeated ? 0.006 : -0.014]}>
          <Shape2DPart shape={skirtShape} color={lower.color} finish="fabric" outlineScale={[1.07, 1.1]} />
          <Flat2DPart w={0.016} h={skirtH * 0.72} r={0.008} color={INK} outline={false} position={[-effW * 0.2, -0.02, 0.01]} rotationZ={-0.12} />
          <Flat2DPart w={0.016} h={skirtH * 0.72} r={0.008} color={INK} outline={false} position={[effW * 0.2, -0.02, 0.01]} rotationZ={0.12} />
          <Flat2DPart w={effW * 1.06 * flare} h={0.044} r={0.015} color={trim} outline={false} position={[0, -skirtH / 2 + 0.045, 0.012]} />
        </group>
      </group>
    );
  }
  if (s === "armor-tassets") {
    if (isSeated) {
      return (
        <group position={[0, 0.8, -0.008]}>
          <group position={[-effW * 0.24, 0, 0]}>
            <Shape2DPart shape={tassetShape} color={lower.color} finish="metal" outlineScale={[1.1, 1.12]} />
            <Flat2DPart w={effW * 0.4} h={0.026} r={0.008} color={trim} outline={false} finish="metal" position={[0, -0.06, 0.01]} />
            <Flat2DPart w={effW * 0.44} h={0.026} r={0.008} color={trim} outline={false} finish="metal" position={[0, -0.14, 0.01]} />
          </group>
          {!isSide && (
            <group position={[effW * 0.24, 0, 0]}>
              <Shape2DPart shape={tassetShape} color={lower.color} finish="metal" outlineScale={[1.1, 1.12]} />
              <Flat2DPart w={effW * 0.4} h={0.026} r={0.008} color={trim} outline={false} finish="metal" position={[0, -0.06, 0.01]} />
              <Flat2DPart w={effW * 0.44} h={0.026} r={0.008} color={trim} outline={false} finish="metal" position={[0, -0.14, 0.01]} />
            </group>
          )}
        </group>
      );
    }
    return (
      <group>
        {/* Left & right thigh tassets pivoted at each hip joint so they swing directly with the thighs */}
        <group position={[leftHipX, 0.92, leftLegZ]} rotation={[0, 0, kin.leftLegRot]}>
          <group position={[0, -0.13, 0]}>
            <Shape2DPart shape={tassetShape} color={lower.color} finish="metal" outlineScale={[1.1, 1.12]} />
            <Flat2DPart w={effW * 0.4} h={0.026} r={0.008} color={trim} outline={false} finish="metal" position={[0, -0.06, 0.01]} />
            <Flat2DPart w={effW * 0.44} h={0.026} r={0.008} color={trim} outline={false} finish="metal" position={[0, -0.14, 0.01]} />
          </group>
        </group>
        <group position={[rightHipX, 0.92, rightLegZ]} rotation={[0, 0, kin.rightLegRot]}>
          <group position={[0, -0.13, 0]}>
            <Shape2DPart shape={tassetShape} color={lower.color} finish="metal" outlineScale={[1.1, 1.12]} />
            <Flat2DPart w={effW * 0.4} h={0.026} r={0.008} color={trim} outline={false} finish="metal" position={[0, -0.06, 0.01]} />
            <Flat2DPart w={effW * 0.44} h={0.026} r={0.008} color={trim} outline={false} finish="metal" position={[0, -0.14, 0.01]} />
          </group>
        </group>
      </group>
    );
  }
  if (s === "shorts") {
    const shortsH = isSeated ? 0.34 : 0.36;
    if (isSeated || !legPose) {
      const shortsShape = makeTrapezoidShape(effW * 0.88, effW * 0.96, shortsH);
      return (
        <group position={[0, 0.74, isSeated ? 0.006 : -0.014]}>
          <Shape2DPart shape={shortsShape} color={lower.color} finish="fabric" outlineScale={[1.08, 1.12]} />
          {isBack ? (
            <>
              {/* Center-back seam + rear pockets */}
              <Flat2DPart w={0.016} h={shortsH * 0.7} r={0.008} color={INK} outline={false} position={[0, 0, 0.01]} />
              <Flat2DPart w={effW * 0.24} h={0.08} r={0.02} color={INK} outline={false} position={[-effW * 0.22, 0.02, 0.01]} />
              <Flat2DPart w={effW * 0.24} h={0.08} r={0.02} color={INK} outline={false} position={[effW * 0.22, 0.02, 0.01]} />
            </>
          ) : (
            <Flat2DPart w={0.026} h={shortsH * 0.56} r={0.01} color={INK} outline={false} position={[frontX, -0.06, 0.01]} />
          )}
          <Flat2DPart w={effW * 0.9} h={0.036} r={0.01} color={trim} outline={false} position={[0, -shortsH / 2 + 0.04, 0.01]} />
        </group>
      );
    }
    const legTubeW = Math.max(0.24, effW * 0.42);
    return (
      <group>
        <Flat2DPart w={effW * 0.86} h={0.14} r={0.03} color={lower.color} finish="fabric" position={[0, 0.88, -0.012]} />
        <group position={[leftHipX, 0.92, leftLegZ]} rotation={[0, 0, kin.leftLegRot]}>
          <Flat2DPart w={legTubeW} h={shortsH} r={0.04} color={lower.color} finish="fabric" position={[0, -shortsH / 2 + 0.02, 0]} />
          <Flat2DPart w={legTubeW * 0.92} h={0.036} r={0.01} color={trim} outline={false} position={[0, -shortsH + 0.055, 0.008]} />
        </group>
        <group position={[rightHipX, 0.92, rightLegZ]} rotation={[0, 0, kin.rightLegRot]}>
          <Flat2DPart w={legTubeW} h={shortsH} r={0.04} color={lower.color} finish="fabric" position={[0, -shortsH / 2 + 0.02, 0]} />
          <Flat2DPart w={legTubeW * 0.92} h={0.036} r={0.01} color={trim} outline={false} position={[0, -shortsH + 0.055, 0.008]} />
        </group>
      </group>
    );
  }
  if (s === "breeches") {
    const breechH = isSeated ? 0.42 : 0.46;
    if (isSeated || !legPose) {
      const breechShape = makeTrapezoidShape(effW * 0.94, effW * 0.86, breechH);
      return (
        <group position={[0, 0.71, isSeated ? 0.006 : -0.014]}>
          {/* Fuller Renaissance / colonial knee-breeches with knee garter bands */}
          <Shape2DPart shape={breechShape} color={lower.color} finish="fabric" outlineScale={[1.08, 1.1]} />
          <Flat2DPart w={isBack ? 0.016 : 0.026} h={breechH * 0.62} r={0.01} color={INK} outline={false} position={[isBack ? 0 : frontX, -0.06, 0.01]} />
          <Flat2DPart w={effW * 0.36} h={0.048} r={0.015} color={trim} outline={false} position={[-effW * 0.22, -breechH / 2 + 0.04, 0.012]} />
          {!isSide && <Flat2DPart w={effW * 0.36} h={0.048} r={0.015} color={trim} outline={false} position={[effW * 0.22, -breechH / 2 + 0.04, 0.012]} />}
        </group>
      );
    }
    const legTubeW = Math.max(0.25, effW * 0.44);
    return (
      <group>
        <Flat2DPart w={effW * 0.88} h={0.14} r={0.03} color={lower.color} finish="fabric" position={[0, 0.88, -0.012]} />
        <group position={[leftHipX, 0.92, leftLegZ]} rotation={[0, 0, kin.leftLegRot]}>
          <Flat2DPart w={legTubeW} h={breechH} r={0.05} color={lower.color} finish="fabric" position={[0, -breechH / 2 + 0.02, 0]} />
          <Flat2DPart w={legTubeW * 0.86} h={0.048} r={0.015} color={trim} outline={false} position={[0, -breechH + 0.06, 0.008]} />
        </group>
        <group position={[rightHipX, 0.92, rightLegZ]} rotation={[0, 0, kin.rightLegRot]}>
          <Flat2DPart w={legTubeW} h={breechH} r={0.05} color={lower.color} finish="fabric" position={[0, -breechH / 2 + 0.02, 0]} />
          <Flat2DPart w={legTubeW * 0.86} h={0.048} r={0.015} color={trim} outline={false} position={[0, -breechH + 0.06, 0.008]} />
        </group>
      </group>
    );
  }
  if (s === "trousers") {
    return (
      <group position={[0, 0.88, isSeated ? 0.004 : -0.016]}>
        {/* Tailored trouser waistband + front fly (or rear pockets in back view) */}
        <Flat2DPart w={effW * 0.84} h={0.14} r={0.03} color={lower.color} outline={false} finish="fabric" />
        {isBack ? (
          <>
            <Flat2DPart w={0.014} h={0.12} r={0.006} color={INK} outline={false} position={[0, -0.01, 0.008]} />
            <Flat2DPart w={effW * 0.22} h={0.045} r={0.012} color={INK} outline={false} position={[-effW * 0.2, -0.02, 0.008]} />
            <Flat2DPart w={effW * 0.22} h={0.045} r={0.012} color={INK} outline={false} position={[effW * 0.2, -0.02, 0.008]} />
          </>
        ) : (
          <Flat2DPart w={0.022} h={0.12} r={0.008} color={INK} outline={false} position={[frontX, -0.02, 0.008]} />
        )}
      </group>
    );
  }
  if (s === "leggings") {
    return (
      <group position={[0, 0.86, isSeated ? 0.004 : -0.016]}>
        {/* Sleek fitted waistband with athletic side trim */}
        <Flat2DPart w={effW * 0.82} h={0.12} r={0.03} color={lower.color} outline={false} finish="fabric" />
        <Flat2DPart w={effW * 0.8} h={0.03} r={0.01} color={trim} outline={false} position={[0, 0.03, 0.008]} />
      </group>
    );
  }
  if (s === "exo-greaves") {
    if (isSeated || !legPose) {
      return (
        <group position={[0, 0.68, isSeated ? 0.006 : -0.012]}>
          {/* Segmented sci-fi exo-armor hip & knee plates */}
          <Flat2DPart w={effW * 0.88} h={0.18} r={0.04} color={lower.color} finish="metal" position={[0, 0.16, 0]} />
          <Flat2DPart w={0.22} h={0.22} r={0.05} color={lower.color} finish="metal" position={[-effW * 0.24, -0.14, 0.006]} />
          {!isSide && <Flat2DPart w={0.22} h={0.22} r={0.05} color={lower.color} finish="metal" position={[effW * 0.24, -0.14, 0.006]} />}
          <Flat2DPart w={0.14} h={0.045} r={0.015} color={trim} outline={false} finish="metal" position={[-effW * 0.24, -0.14, 0.012]} />
          {!isSide && <Flat2DPart w={0.14} h={0.045} r={0.015} color={trim} outline={false} finish="metal" position={[effW * 0.24, -0.14, 0.012]} />}
        </group>
      );
    }
    return (
      <group>
        {/* Hip belt plate + knee/shin greaves that follow each articulated knee and shin */}
        <Flat2DPart w={effW * 0.88} h={0.18} r={0.04} color={lower.color} finish="metal" position={[0, 0.84, -0.012]} />
        <group position={[kin.leftKneePos[0], kin.leftKneePos[1], leftLegZ + 0.004]} rotation={[0, 0, kin.leftShinRot]}>
          <Flat2DPart w={0.22} h={0.24} r={0.05} color={lower.color} finish="metal" position={[0, -0.04, 0]} />
          <Flat2DPart w={0.14} h={0.045} r={0.015} color={trim} outline={false} finish="metal" position={[0, -0.04, 0.006]} />
        </group>
        <group position={[kin.rightKneePos[0], kin.rightKneePos[1], rightLegZ + 0.004]} rotation={[0, 0, kin.rightShinRot]}>
          <Flat2DPart w={0.22} h={0.24} r={0.05} color={lower.color} finish="metal" position={[0, -0.04, 0]} />
          <Flat2DPart w={0.14} h={0.045} r={0.015} color={trim} outline={false} finish="metal" position={[0, -0.04, 0.006]} />
        </group>
      </group>
    );
  }
  return null;
};

/** Dynamic modular lower clothing skirt/hakama/bahag/tassets overlay (trapezoid silhouettes, zero boxy rectangles). */
export const DynamicLowerClothingLayer: React.FC<React.ComponentProps<typeof LowerClothing> & { sway?: number }> = ({ sway = 0, ...props }) =>
  !props.isSeated && SWAYING_LOWER.has(props.lower.style)
    ? <Sway sway={sway} pinY={0.89}><LowerClothing {...props} /></Sway>
    : <LowerClothing {...props} />;

/** Realistic contoured 2D surgical / face mask with horizontal pleats and elastic ear-loop strings connecting to the ears. */
export const DynamicFaceMaskLayer: React.FC<{
  color?: string;
  strapColor?: string;
  /** "right" for the side view. */
  view?: CharacterProfileView;
}> = ({ color = "#CFE8EE", strapColor = "#F1F5F9", view = "front" }) => {
  const isSide = view === "right";

  const maskShape = useMemo(() => {
    const s = new THREE.Shape();
    if (isSide) {
      // Side profile: contoured nose bridge & chin cup on leading edge
      s.moveTo(0.02, 0.30);
      s.quadraticCurveTo(0.24, 0.34, 0.43, 0.28);
      s.quadraticCurveTo(0.45, 0.16, 0.38, 0.08);
      s.quadraticCurveTo(0.22, 0.04, 0.02, 0.11);
      s.closePath();
    } else {
      // Front view: contoured arched nose-bridge top & curved chin-cup bottom
      s.moveTo(-0.24, 0.28);
      s.quadraticCurveTo(0, 0.36, 0.24, 0.28);
      s.quadraticCurveTo(0.26, 0.18, 0.21, 0.11);
      s.quadraticCurveTo(0, 0.03, -0.21, 0.11);
      s.quadraticCurveTo(-0.26, 0.18, -0.24, 0.28);
      s.closePath();
    }
    return s;
  }, [isSide]);

  const pleatColor = new THREE.Color(color).multiplyScalar(0.8).getStyle();
  const strap = (x1: number, y1: number, x2: number, y2: number, key: string) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    return (
      <group key={key} position={[(x1 + x2) / 2, (y1 + y2) / 2, -0.004]} rotation={[0, 0, angle]}>
        <Flat2DPart w={len} h={0.028} r={0.012} color={INK} outline={false} castShadow={false} position={[0, 0, -0.001]} />
        <Flat2DPart w={len} h={0.014} r={0.006} color={strapColor} outline={false} castShadow={false} position={[0, 0, 0.001]} />
      </group>
    );
  };

  return (
    <group position={[0, 0, 0.046]}>
      {/* Elastic ear-loop strings connecting mask corners directly to the ears */}
      {isSide ? (
        <>
          {strap(0.03, 0.28, -0.12, 0.43, "s-top")}
          {strap(0.03, 0.12, -0.12, 0.36, "s-bot")}
        </>
      ) : (
        <>
          {strap(-0.23, 0.27, -0.40, 0.43, "l-top")}
          {strap(-0.20, 0.12, -0.40, 0.36, "l-bot")}
          {strap(0.23, 0.27, 0.40, 0.43, "r-top")}
          {strap(0.20, 0.12, 0.40, 0.36, "r-bot")}
        </>
      )}

      {/* Contoured pleated mask body with bold ink outline */}
      <Shape2DPart shape={maskShape} color={color} />

      {/* Subtle nose-bridge wire strip */}
      <Flat2DPart
        w={isSide ? 0.22 : 0.20}
        h={0.018}
        r={0.009}
        color="#F8FAFC"
        outline={false}
        castShadow={false}
        position={[isSide ? 0.24 : 0, 0.295, 0.006]}
      />

      {/* Three realistic horizontal pleat folds */}
      {[0.24, 0.185, 0.13].map((py, i) => (
        <Flat2DPart
          key={i}
          w={isSide ? 0.30 : 0.34 - i * 0.02}
          h={0.014}
          r={0.006}
          color={pleatColor}
          outline={false}
          castShadow={false}
          position={[isSide ? 0.22 : 0, py, 0.006]}
        />
      ))}
    </group>
  );
};

/**
 * Full-width wrapped cloth blindfold anchored to the character's head.
 * Covers edge-to-edge across the entire upper face (x ∈ [-0.435, 0.435], y ∈ [0.33, 0.61])
 * in front/3/4 views, wraps continuously from brow to skull-back with a tied knot and tails
 * in side profile, and shows the tied knot at the rear in back view.
 */
export const DynamicBlindfoldLayer: React.FC<{
  color?: string;
  accentColor?: string;
  view?: CharacterProfileView;
}> = ({ color = "#F2EFE6", accentColor, view = "front" }) => {
  const isSide = view === "right";
  const isBack = isRearProfileView(view);

  const bandShape = useMemo(() => {
    const s = new THREE.Shape();
    if (isSide) {
      // Wraps continuously from the front brow/nose bridge (+0.41) around to the back of the skull (-0.445)
      s.moveTo(-0.445, 0.56);
      s.quadraticCurveTo(0.0, 0.61, 0.395, 0.58);
      s.quadraticCurveTo(0.425, 0.46, 0.405, 0.35);
      s.quadraticCurveTo(0.0, 0.33, -0.445, 0.39);
      s.quadraticCurveTo(-0.465, 0.475, -0.445, 0.56);
      s.closePath();
    } else if (isBack) {
      // Full-width wrap across the back of the cranium
      s.moveTo(-0.435, 0.57);
      s.quadraticCurveTo(0, 0.59, 0.435, 0.57);
      s.quadraticCurveTo(0.45, 0.47, 0.435, 0.37);
      s.quadraticCurveTo(0, 0.35, -0.435, 0.37);
      s.quadraticCurveTo(-0.45, 0.47, -0.435, 0.57);
      s.closePath();
    } else {
      // Front & three-quarter: full edge-to-edge wrap past the ±0.41 head silhouette, covering brows & eyes completely
      s.moveTo(-0.435, 0.59);
      s.quadraticCurveTo(0, 0.625, 0.435, 0.59);
      s.quadraticCurveTo(0.455, 0.47, 0.43, 0.345);
      s.quadraticCurveTo(0, 0.315, -0.43, 0.345);
      s.quadraticCurveTo(-0.455, 0.47, -0.435, 0.59);
      s.closePath();
    }
    return s;
  }, [isSide, isBack]);

  const foldColor = accentColor ?? new THREE.Color(color).multiplyScalar(0.82).getStyle();
  const knotShade = new THREE.Color(color).multiplyScalar(0.9).getStyle();

  return (
    <group position={[0, 0, isBack ? 0.036 : 0.056]}>
      {/* Subtle cloth knot tails peeking behind the temple in front view */}
      {!isSide && !isBack && (
        <group position={[-0.43, 0.45, -0.068]}>
          <Flat2DPart w={0.11} h={0.055} r={0.022} color={knotShade} position={[-0.03, 0.02, 0]} rotationZ={0.35} />
          <Flat2DPart w={0.13} h={0.05} r={0.02} color={color} position={[-0.04, -0.035, 0.002]} rotationZ={-0.42} />
        </group>
      )}

      {/* Soft cast shadow underneath the cloth band on the cheeks */}
      {!isBack && (
        <Flat2DPart
          w={isSide ? 0.78 : 0.80}
          h={0.024}
          r={0.012}
          color={INK}
          outline={false}
          castShadow={false}
          position={[isSide ? -0.01 : 0, 0.325, -0.004]}
        />
      )}

      {/* Contoured full-width blindfold cloth body with bold ink outline */}
      <Shape2DPart shape={bandShape} color={color} />

      {/* Realistic fabric tension creases across the cloth */}
      <Flat2DPart
        w={isSide ? 0.72 : 0.76}
        h={0.015}
        r={0.007}
        color={foldColor}
        outline={false}
        castShadow={false}
        position={[isSide ? -0.02 : 0, 0.515, 0.005]}
      />
      <Flat2DPart
        w={isSide ? 0.68 : 0.74}
        h={0.014}
        r={0.007}
        color={foldColor}
        outline={false}
        castShadow={false}
        position={[isSide ? -0.01 : 0, 0.415, 0.005]}
      />

      {/* Tied knot + draped tails at back of head in side profile */}
      {isSide && (
        <group position={[-0.46, 0.47, 0.004]}>
          <Flat2DPart w={0.17} h={0.058} r={0.022} color={knotShade} position={[-0.07, -0.05, -0.003]} rotationZ={0.62} />
          <Flat2DPart w={0.15} h={0.055} r={0.022} color={color} position={[-0.08, -0.01, -0.001]} rotationZ={0.22} />
          <Flat2DPart w={0.095} h={0.095} r={0.045} color={color} position={[0, 0, 0.002]} />
        </group>
      )}

      {/* Centered tied knot + draped tails in back view */}
      {isBack && (
        <group position={[0, 0.47, 0.006]}>
          <Flat2DPart w={0.07} h={0.2} r={0.024} color={knotShade} position={[-0.055, -0.09, -0.002]} rotationZ={-0.32} />
          <Flat2DPart w={0.07} h={0.22} r={0.024} color={color} position={[0.055, -0.1, -0.001]} rotationZ={0.28} />
          <Flat2DPart w={0.13} h={0.11} r={0.05} color={color} position={[0, 0, 0.002]} />
        </group>
      )}
    </group>
  );
};

/** Dynamic wearable accessories layer (rendered on torso/neck/waist). */
export const DynamicAccessoriesLayer: React.FC<{
  accessories: CharacterAccessorySpec[];
  torsoW: number;
  view?: CharacterProfileView;
  sway?: number;
}> = ({ accessories, torsoW, view = "front", sway = 0 }) => {
  const side = React.useContext(FitContext)?.mode === "side";
  const isBack = isRearProfileView(view);
  const chainShape = useMemo(() => makeNecklaceChainShape(0.34, 0.12), []);
  if (!accessories.length) return null;
  return (
    <group position={[0, 0, isBack ? 0.022 : 0.044]}>
      {accessories.map((acc, idx) => {
        const col = acc.color ?? "#E6B84C";
        const accent = acc.accentColor ?? "#C83E2B";
        const zOff = idx * 0.006;
        switch (acc.style) {
          case "necklace":
          case "pendant":
          case "rosary":
          case "medallion":
            if (isBack) {
              return (
                <Flat2DPart key={idx} w={0.26} h={0.024} r={0.012} color={col} outline={false} finish="metal" position={[0, 0.44, zOff]} />
              );
            }
            return (
              <AtNeck key={idx}><group position={[side ? 0.08 : 0, 0.36, zOff]}>
                <Shape2DPart shape={chainShape} color={col} outline={false} finish="metal" castShadow={false} position={[0, 0.04, 0]} />
                <Flat2DPart w={acc.style === "medallion" ? 0.14 : 0.1} h={acc.style === "rosary" ? 0.18 : 0.12} r={0.04} color={accent} finish="metal" position={[0, -0.07, 0.004]} />
              </group></AtNeck>
            );
          case "scarf":
            return (
              <AtNeck key={idx}><group position={[0, 0.44, zOff]}>
                <Flat2DPart w={0.54} h={0.15} r={0.07} color={col} finish="fabric" />
                <Sway sway={sway} pinY={-0.02}>
                  <Flat2DPart w={0.14} h={0.38} r={0.05} color={col} finish="fabric" position={[isBack ? -0.14 : 0.16, -0.2, 0.004]} rotationZ={isBack ? 0.12 : -0.12} />
                </Sway>
              </group></AtNeck>
            );
          case "brooch":
            if (isBack) return null;
            return (
              <Flat2DPart key={idx} w={0.11} h={0.11} r={0.055} color={col} finish="metal" position={[-0.18, 0.22, zOff + 0.004]} />
            );
          case "badge": {
            if (isBack) return null;
            const shape = acc.badgeShape ?? "round";
            const motif = acc.badgeMotif ?? "star";
            const [bw, bh] = badgePlaneSize(shape);
            return (
              <mesh key={idx} position={[side ? 0.1 : -0.12 * (view === "front" ? 1.5 : 1), 0.22, zOff + 0.008]} scale={[view === "left" ? -1 : 1, 1, 1]}>
                <planeGeometry args={[bw, bh]} />
                <meshBasicMaterial
                  map={getBadgeTexture(col, acc.accentColor ?? "#1B365D", shape, motif)}
                  transparent
                  alphaTest={0.08}
                  side={THREE.DoubleSide}
                />
              </mesh>
            );
          }
          case "epaulettes":
            return (
              <group key={idx} position={[0, 0, zOff + 0.004]}>
                <Flat2DPart w={0.22} h={0.09} r={0.03} color={col} finish="metal" position={[-torsoW * 0.42, side ? 0.36 : 0.44, 0]} />
                {!side && <Flat2DPart w={0.22} h={0.09} r={0.03} color={col} finish="metal" position={[torsoW * 0.42, 0.44, 0]} />}
              </group>
            );
          case "belt-pouch":
          case "satchel":
            return (
              <group key={idx} position={[0, 0, zOff]}>
                {acc.style === "satchel" && (
                  <Flat2DPart
                    w={0.065}
                    h={0.96}
                    r={0.02}
                    color={col}
                    outline={false}
                    finish="leather"
                    position={[0, 0.02, 0.001]}
                    rotationZ={isBack ? -0.42 : 0.42}
                  />
                )}
                <Flat2DPart
                  w={acc.style === "satchel" ? 0.24 : 0.16}
                  h={acc.style === "satchel" ? 0.22 : 0.15}
                  r={0.04}
                  color={col}
                  finish="leather"
                  position={[side ? -torsoW * 0.3 : isBack ? -torsoW * 0.34 : torsoW * 0.36, -0.44, 0.004]}
                />
              </group>
            );
          default:
            return null;
        }
      })}
    </group>
  );
};

/** Dynamic weapon or held prop in the character's right hand. */
/** A straight flat segment from a to b (string, shaft). */
const Segment2D: React.FC<{ a: [number, number]; b: [number, number]; w: number; color: string; z: number; outline?: boolean }> = ({ a, b, w, color, z, outline = false }) => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.max(0.001, Math.hypot(dx, dy));
  return <Flat2DPart w={w} h={len} r={w / 2} color={color} outline={outline} position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z]} rotationZ={Math.atan2(dy, dx) - Math.PI / 2} />;
};

/** Bowstring pulled back to the nock (the archer's string hand), with an arrow nocked and pointing past the bow. */
const DrawnBowString: React.FC<{ nock: [number, number]; shaft: string }> = ({ nock, shaft }) => {
  // Keep the nock inside a believable draw (never past ~0.9 behind the grip, never above/below the limbs).
  const nx = Math.max(-0.95, Math.min(-0.12, nock[0]));
  const ny = Math.max(-0.3, Math.min(0.3, nock[1]));
  const n: [number, number] = [nx, ny];
  const top: [number, number] = [-0.055, 0.53];
  const bottom: [number, number] = [-0.055, -0.53];
  const tipX = 0.36;
  const dir = Math.atan2(-ny, tipX - nx);
  const head: [number, number] = [tipX, ny + Math.tan(dir) * (tipX - nx)];
  return (
    <group>
      <Segment2D a={top} b={n} w={0.016} color="#E2E8F0" z={0.004} />
      <Segment2D a={n} b={bottom} w={0.016} color="#E2E8F0" z={0.004} />
      <Segment2D a={n} b={head} w={0.026} color="#8B6A45" z={0.008} outline />
      <Flat2DPart w={0.07} h={0.06} r={0.012} color={shaft} position={[head[0] + 0.03 * Math.cos(dir), head[1] + 0.03 * Math.sin(dir), 0.009]} rotationZ={dir} />
      <Segment2D a={[n[0] + 0.02, n[1] + 0.035]} b={[n[0] + 0.13, n[1]]} w={0.02} color="#D9D2C3" z={0.0085} />
      <Segment2D a={[n[0] + 0.02, n[1] - 0.035]} b={[n[0] + 0.13, n[1]]} w={0.02} color="#D9D2C3" z={0.0085} />
    </group>
  );
};

export const DynamicWeaponLayer: React.FC<{
  weapon: NonNullable<CharacterAppearanceSpec["weaponOrProp"]>;
  isAiming?: boolean;
  frame?: number;
  fps?: number;
  /** Bow at full draw: the nock point (string hand) in the weapon's local frame. Bends the string to it and nocks an arrow. */
  bowNock?: [number, number];
}> = ({ weapon, isAiming = false, frame = 0, fps = 30, bowNock }) => {
  const s = weapon.style;
  if (s === "none") return null;
  const col = weapon.color ?? "#CBD5E1";
  const accent = weapon.accentColor ?? "#8B5E3C";
  const sc = weapon.scale ?? 1;
  const fireCycle = ((frame / Math.max(1, fps)) % 1.0);
  const flashVisible = isAiming && fireCycle < 0.13;
  const flashScale = flashVisible ? Math.sin((fireCycle / 0.13) * Math.PI) : 0;

  return (
    <group scale={[sc, sc, 1]}>
      {s === "katana" && (
        <group position={[0.02, 0.16, 0]}>
          {/* Curved Japanese single-edged katana blade + round tsuba handguard + wrapped hilt */}
          <Shape2DPart shape={makeCurvedKatanaShape()} color={col} position={[0, 0, 0]} outlineScale={[1.25, 1.03]} />
          <Flat2DPart w={0.18} h={0.045} r={0.02} color="#E6B84C" position={[-0.02, -0.02, 0.005]} />
          <Flat2DPart w={0.06} h={0.28} r={0.02} color={accent} position={[-0.03, -0.17, 0]} />
        </group>
      )}
      {s === "kampilan" && (
        <group position={[0, 0.21, 0]}>
          {/* Pre-colonial Philippine kampilan: flared blade with forked crocodile-jaw tip */}
          <Shape2DPart shape={makeKampilanBladeShape()} color={col} position={[0, -0.04, 0]} outlineScale={[1.24, 1.04]} />
          <Flat2DPart w={0.22} h={0.055} r={0.02} color="#E6B84C" position={[0, -0.06, 0.005]} />
          <Flat2DPart w={0.065} h={0.28} r={0.02} color={accent} position={[0, -0.22, 0]} />
        </group>
      )}
      {s === "kris" && (
        <group position={[0, 0.18, 0]}>
          {/* Traditional wavy Southeast Asian kris / keris blade */}
          <Shape2DPart shape={makeKrisBladeShape()} color={col} position={[0, -0.04, 0]} outlineScale={[1.24, 1.05]} />
          <Flat2DPart w={0.18} h={0.055} r={0.02} color="#E6B84C" position={[0, -0.05, 0.005]} />
          <Flat2DPart w={0.06} h={0.24} r={0.02} color={accent} position={[0, -0.19, 0]} />
        </group>
      )}
      {s === "rapier" && (
        <group position={[0, 0.24, 0]}>
          <Flat2DPart w={0.04} h={0.98} r={0.015} color={col} position={[0, 0.36, 0]} />
          <Flat2DPart w={0.18} h={0.12} r={0.06} color="#E6B84C" position={[0, -0.12, 0.004]} />
          <Flat2DPart w={0.055} h={0.2} r={0.02} color={accent} position={[0, -0.24, 0]} />
        </group>
      )}
      {(s === "pike" || s === "spear" || s === "halberd") && (
        <group position={[0, 0.24, 0]} rotation={[0, 0, -0.1]}>
          <Flat2DPart w={0.065} h={1.85} r={0.025} color={accent} position={[0, 0.25, 0]} />
          {s === "halberd" ? (
            <Shape2DPart shape={makeHalberdHeadShape()} color={col} position={[0, 1.18, 0.005]} outlineScale={[1.14, 1.1]} />
          ) : (
            <Shape2DPart shape={makeSpearHeadShape()} color={col} position={[0, 1.16, 0.005]} outlineScale={[1.22, 1.1]} />
          )}
        </group>
      )}
      {(s === "matchlock" || s === "musket") && (
        <group position={[0.02, 0.08, 0]} rotation={[0, 0, -0.55]}>
          <Shape2DPart shape={makeMusketStockShape()} color={accent} position={[0, 0.02, 0]} outlineScale={[1.18, 1.05]} />
          <Flat2DPart w={0.054} h={0.96} r={0.018} color={col} position={[0.01, 0.49, 0.005]} />
          {/* Trigger guard + bolt receiver + front sight post */}
          <Flat2DPart w={0.085} h={0.045} r={0.015} color="#333842" outline={false} position={[0.045, -0.08, 0.008]} />
          <Flat2DPart w={0.065} h={0.14} r={0.016} color="#4A525E" outline={false} position={[0.005, 0.05, 0.009]} />
          <Flat2DPart w={0.04} h={0.055} r={0.01} color="#262A30" outline={false} position={[-0.022, 0.93, 0.008]} />
          {/* Muzzle flash + drifting gunsmoke puffs locked to the exact barrel tip during aim_weapon */}
          {isAiming && (
            <group position={[0.01, 0.99, 0.014]}>
              {flashVisible && (
                <group scale={[flashScale, flashScale, 1]}>
                  <mesh position={[0, 0.11, 0.004]}>
                    <circleGeometry args={[0.16, 8]} />
                    <meshBasicMaterial color="#FF7A2F" transparent opacity={0.92} side={THREE.DoubleSide} />
                  </mesh>
                  <mesh position={[0, 0.09, 0.008]}>
                    <circleGeometry args={[0.095, 8]} />
                    <meshBasicMaterial color="#FFF3A1" side={THREE.DoubleSide} />
                  </mesh>
                  <Flat2DPart w={0.05} h={0.28} r={0.02} color="#FFE14D" outline={false} position={[0, 0.14, 0.006]} />
                  <Flat2DPart w={0.04} h={0.22} r={0.018} color="#FF9E3D" outline={false} position={[-0.06, 0.11, 0.005]} rotationZ={0.55} />
                  <Flat2DPart w={0.04} h={0.22} r={0.018} color="#FF9E3D" outline={false} position={[0.06, 0.11, 0.005]} rotationZ={-0.55} />
                </group>
              )}
              {[0, 0.25, 0.5, 0.75].map((phaseOff, i) => {
                const p = (fireCycle + phaseOff) % 1.0;
                const radius = 0.055 + p * 0.16;
                const opacity = Math.max(0, (1 - p) * 0.62);
                const driftFwd = 0.06 + p * 0.58;
                const driftSide = (i % 2 === 0 ? -1 : 1) * (0.04 + p * 0.12);
                return (
                  <mesh key={i} position={[driftSide, driftFwd, 0.002 - i * 0.0005]}>
                    <circleGeometry args={[radius, 12]} />
                    <meshBasicMaterial color={i % 2 === 0 ? "#E2E8F0" : "#CBD5E1"} transparent opacity={opacity} side={THREE.DoubleSide} depthWrite={false} />
                  </mesh>
                );
              })}
            </group>
          )}
        </group>
      )}
      {s === "bow" && (
        <group position={[0.01, 0, 0]}>
          <Shape2DPart shape={makeBowStaveShape()} color={accent} outlineScale={[1.16, 1.04]} />
          {bowNock
            ? <DrawnBowString nock={[bowNock[0] / sc - 0.01, bowNock[1] / sc]} shaft={col} />
            : <Flat2DPart w={0.018} h={1.06} r={0.008} color="#E2E8F0" outline={false} position={[-0.055, 0, 0.004]} />}
        </group>
      )}
      {s === "baton" && (
        <group position={[0, 0.14, 0]}>
          <Flat2DPart w={0.07} h={0.54} r={0.035} color={accent} />
          <Flat2DPart w={0.09} h={0.07} r={0.03} color="#E6B84C" position={[0, 0.26, 0.004]} />
        </group>
      )}
      {s === "staff" && (
        <group position={[0, 0.14, 0]}>
          {/* Long crimson-iron / wood Bo staff shaft */}
          <Flat2DPart w={0.068} h={1.72} r={0.03} color={col} />
          {/* Gleaming gold end hoops at both ends + decorative rings */}
          <Flat2DPart w={0.088} h={0.18} r={0.025} color={accent} position={[0, 0.77, 0.004]} />
          <Flat2DPart w={0.088} h={0.18} r={0.025} color={accent} position={[0, -0.77, 0.004]} />
          <Flat2DPart w={0.082} h={0.055} r={0.02} color={accent} position={[0, 0.62, 0.005]} />
          <Flat2DPart w={0.082} h={0.055} r={0.02} color={accent} position={[0, -0.62, 0.005]} />
        </group>
      )}
      {s === "dagger" && (
        <group position={[0, 0.12, 0]}>
          <Flat2DPart w={0.05} h={0.36} r={0.02} color={col} position={[0, 0.14, 0]} />
          <Flat2DPart w={0.14} h={0.04} r={0.015} color="#E6B84C" position={[0, -0.04, 0.004]} />
          <Flat2DPart w={0.05} h={0.16} r={0.02} color={accent} position={[0, -0.12, 0]} />
        </group>
      )}
      {s === "scroll" && (
        <group position={[0.02, 0.16, 0]}>
          <Flat2DPart w={0.3} h={0.36} r={0.02} color="#F5EFE0" />
          <Flat2DPart w={0.36} h={0.065} r={0.03} color={accent} position={[0, 0.18, 0.005]} />
          <Flat2DPart w={0.36} h={0.065} r={0.03} color={accent} position={[0, -0.18, 0.005]} />
          <Flat2DPart w={0.2} h={0.03} r={0.01} color="#94A3B8" outline={false} position={[0, 0.05, 0.007]} />
          <Flat2DPart w={0.16} h={0.03} r={0.01} color="#94A3B8" outline={false} position={[0, -0.03, 0.007]} />
        </group>
      )}
      {(s === "document" || s === "book") && (
        <group position={[0.02, 0.13, 0]}>
          <Flat2DPart w={0.32} h={0.38} r={0.03} color={s === "book" ? accent : "#F5EFE0"} />
          <Flat2DPart w={0.22} h={0.04} r={0.01} color="#94A3B8" outline={false} position={[0, 0.06, 0.006]} />
          <Flat2DPart w={0.18} h={0.04} r={0.01} color="#94A3B8" outline={false} position={[0, -0.04, 0.006]} />
        </group>
      )}
      {(s === "crozier" || s === "scepter") && (
        <group position={[0, 0.24, 0]}>
          <Flat2DPart w={0.06} h={s === "crozier" ? 1.65 : 0.72} r={0.025} color="#E6B84C" position={[0, s === "crozier" ? 0.2 : 0.18, 0]} />
          <Flat2DPart w={0.2} h={0.2} r={0.1} color="#FDE047" position={[0, s === "crozier" ? 1.06 : 0.56, 0.004]} />
        </group>
      )}
      {(s === "lantern" || s === "astrolabe") && (
        <group position={[0, -0.16, 0]}>
          <Flat2DPart w={0.1} h={0.08} r={0.03} color="#475569" position={[0, 0.15, -0.004]} />
          <Flat2DPart w={0.22} h={0.26} r={s === "astrolabe" ? 0.11 : 0.04} color={s === "lantern" ? "#FDE68A" : "#E6B84C"} />
        </group>
      )}
      {(s === "smartphone" || s === "tablet" || s === "laptop" || s === "hologram-pad") && (() => {
        const w = s === "smartphone" ? 0.14 : s === "tablet" ? 0.28 : 0.36;
        const h = s === "smartphone" ? 0.26 : s === "tablet" ? 0.22 : 0.24;
        const sw = w - 0.04;
        const sh = h - 0.05;
        return (
          <group position={[0.01, s === "smartphone" ? 0.06 : 0.1, 0]}>
            {/* Outer chassis / bezel */}
            <Flat2DPart w={w} h={h} r={0.03} color={s === "hologram-pad" ? "#0284C7" : "#1E293B"} />
            {/* Crisp display screen */}
            <Flat2DPart
              w={sw}
              h={sh}
              r={0.015}
              color={s === "hologram-pad" ? "#BAE6FD" : "#F1F5F9"}
              outline={false}
              position={[0, 0.004, 0.006]}
            />
            {/* Top camera notch / status header bar */}
            <Flat2DPart
              w={sw * 0.45}
              h={0.014}
              r={0.006}
              color="#334155"
              outline={false}
              position={[0, sh / 2 - 0.008, 0.01]}
            />
            {/* Miniature UI content lines & accent card on screen */}
            <Flat2DPart w={sw * 0.72} h={0.022} r={0.006} color="#2563EB" outline={false} position={[0, 0.025, 0.01]} />
            <Flat2DPart w={sw * 0.65} h={0.014} r={0.005} color="#94A3B8" outline={false} position={[-sw * 0.04, -0.008, 0.01]} />
            <Flat2DPart w={sw * 0.48} h={0.014} r={0.005} color="#94A3B8" outline={false} position={[-sw * 0.12, -0.032, 0.01]} />
            {/* Bottom home indicator bar */}
            <Flat2DPart w={sw * 0.36} h={0.01} r={0.004} color="#475569" outline={false} position={[0, -sh / 2 + 0.012, 0.01]} />
            {/* Hinged keyboard deck for laptop */}
            {s === "laptop" && (
              <Flat2DPart w={w + 0.06} h={0.045} r={0.015} color="#475569" position={[0, -h / 2 - 0.02, 0.004]} />
            )}
          </group>
        );
      })()}
      {s === "laser-tool" && (
        <group position={[0, 0.08, 0]}>
          <Flat2DPart w={0.1} h={0.38} r={0.04} color={col} />
          <Flat2DPart w={0.05} h={0.22} r={0.02} color="#38BDF8" outline={false} position={[0, 0.26, 0.004]} />
        </group>
      )}
      {s === "briefcase" && (
        <group position={[0, -0.17, 0]}>
          <Flat2DPart w={0.42} h={0.3} r={0.04} color={accent} />
          <Flat2DPart w={0.17} h={0.075} r={0.03} color="#D4A373" position={[0, 0.17, -0.008]} />
        </group>
      )}
      {s === "gavel" && (
        <group position={[0, 0.14, 0]}>
          <Flat2DPart w={0.075} h={0.38} r={0.02} color={accent} />
          <Flat2DPart w={0.26} h={0.14} r={0.03} color={col} position={[0, 0.16, 0.008]} />
        </group>
      )}
      {s === "quill" && (
        <Flat2DPart w={0.08} h={0.36} r={0.04} color={accent} position={[0, 0.12, 0]} />
      )}
      {s === "violin" && (
        <group position={[0.02, 0.16, 0]} rotation={[0, 0, -0.32]}>
          {/* Hourglass wooden violin/fiddle body */}
          <Shape2DPart shape={makeViolinBodyShape()} color={col} outlineScale={[1.1, 1.06]} />
          {/* Ebony fingerboard neck + pegbox scroll + tuning pegs */}
          <Flat2DPart w={0.055} h={0.34} r={0.015} color="#26201D" position={[0, 0.31, 0.004]} />
          <Flat2DPart w={0.085} h={0.09} r={0.035} color={accent} position={[0, 0.49, 0.004]} />
          <Flat2DPart w={0.14} h={0.018} r={0.006} color="#1E1918" outline={false} position={[0, 0.48, 0.007]} />
          <Flat2DPart w={0.13} h={0.018} r={0.006} color="#1E1918" outline={false} position={[0, 0.44, 0.007]} />
          {/* Twin dark f-holes, wooden bridge, ebony tailpiece & chinrest */}
          <Flat2DPart w={0.018} h={0.1} r={0.008} color="#261812" outline={false} position={[-0.058, -0.02, 0.006]} rotationZ={0.14} />
          <Flat2DPart w={0.018} h={0.1} r={0.008} color="#261812" outline={false} position={[0.058, -0.02, 0.006]} rotationZ={-0.14} />
          <Flat2DPart w={0.085} h={0.022} r={0.008} color="#F3E2C1" outline={false} position={[0, -0.04, 0.008]} />
          <Flat2DPart w={0.055} h={0.11} r={0.016} color="#1E1918" outline={false} position={[0, -0.14, 0.007]} />
          <Flat2DPart w={0.095} h={0.065} r={0.03} color="#26201D" outline={false} position={[-0.065, -0.17, 0.008]} />
          {/* Fine strings */}
          <Flat2DPart w={0.024} h={0.52} r={0.004} color="#E2E8F0" outline={false} position={[0, 0.14, 0.01]} />
          {/* Crossed horsehair violin bow */}
          <group position={[0.04, -0.01, 0.016]} rotation={[0, 0, -1.25]}>
            <Flat2DPart w={0.022} h={0.68} r={0.008} color="#78350F" />
            <Flat2DPart w={0.01} h={0.62} r={0.004} color="#F8FAFC" outline={false} position={[0.016, 0, 0.003]} />
            <Flat2DPart w={0.032} h={0.06} r={0.008} color="#1E1918" outline={false} position={[0.008, -0.3, 0.004]} />
          </group>
        </group>
      )}
      {s === "drum" && (
        <group position={[0.04, 0.08, 0]}>
          {/* Wooden hand/parade snare drum shell */}
          <Flat2DPart w={0.44} h={0.28} r={0.04} color={col} />
          {/* Top & bottom wooden counter-hoops + pale calfskin drumhead */}
          <Flat2DPart w={0.47} h={0.055} r={0.02} color={accent} position={[0, 0.125, 0.005]} />
          <Flat2DPart w={0.47} h={0.055} r={0.02} color={accent} position={[0, -0.125, 0.005]} />
          <Flat2DPart w={0.41} h={0.045} r={0.02} color="#F2E6CC" outline={false} position={[0, 0.155, 0.003]} />
          {/* Crisscross rope tension lacing across the barrel */}
          {[-0.14, -0.05, 0.05, 0.14].map((rx, i) => (
            <React.Fragment key={i}>
              <Flat2DPart w={0.018} h={0.22} r={0.006} color="#E6D5B0" outline={false} position={[rx, 0, 0.007]} rotationZ={0.34} />
              <Flat2DPart w={0.018} h={0.22} r={0.006} color="#E6D5B0" outline={false} position={[rx, 0, 0.007]} rotationZ={-0.34} />
            </React.Fragment>
          ))}
          {/* Twin wooden drumsticks poised above the drumhead */}
          <group position={[-0.08, 0.24, 0.012]} rotation={[0, 0, -0.68]}>
            <Flat2DPart w={0.024} h={0.38} r={0.01} color="#D8B884" />
            <Flat2DPart w={0.042} h={0.042} r={0.02} color="#F5E6C8" outline={false} position={[0, 0.19, 0.003]} />
          </group>
          <group position={[0.09, 0.24, 0.012]} rotation={[0, 0, 0.68]}>
            <Flat2DPart w={0.024} h={0.38} r={0.01} color="#D8B884" />
            <Flat2DPart w={0.042} h={0.042} r={0.02} color="#F5E6C8" outline={false} position={[0, 0.19, 0.003]} />
          </group>
        </group>
      )}
      {(s === "lute" || s === "guitar") && (
        <group position={[0.02, 0.14, 0]} rotation={[0, 0, -0.45]}>
          <Shape2DPart
            shape={s === "lute" ? makeLuteBodyShape() : makeGuitarBodyShape()}
            color={col}
            outlineScale={[1.09, 1.06]}
          />
          {/* Rosette ring + dark soundhole */}
          <Flat2DPart w={0.14} h={0.14} r={0.07} color="#E6C994" outline={false} position={[0, 0.01, 0.005]} />
          <Flat2DPart w={0.105} h={0.105} r={0.052} color="#1E1714" outline={false} position={[0, 0.01, 0.007]} />
          {/* Bridge + fretted neck + headstock */}
          <Flat2DPart w={0.13} h={0.034} r={0.01} color="#26201D" outline={false} position={[0, -0.12, 0.007]} />
          <Flat2DPart w={0.062} h={0.44} r={0.014} color={accent} position={[0, 0.36, 0.004]} />
          <Flat2DPart w={0.095} h={0.11} r={0.022} color="#26201D" position={[0, 0.59, 0.005]} />
          <Flat2DPart w={0.028} h={0.62} r={0.004} color="#E2E8F0" outline={false} position={[0, 0.2, 0.009]} />
        </group>
      )}
      {s === "flute" && (
        <group position={[0.06, 0.12, 0]} rotation={[0, 0, -1.25]}>
          <Flat2DPart w={0.044} h={0.64} r={0.02} color={col} />
          <Flat2DPart w={0.054} h={0.03} r={0.01} color="#E6B84C" outline={false} position={[0, 0.22, 0.004]} />
          <Flat2DPart w={0.054} h={0.03} r={0.01} color="#E6B84C" outline={false} position={[0, -0.24, 0.004]} />
          {[-0.14, -0.06, 0.02, 0.1].map((hy, i) => (
            <Flat2DPart key={i} w={0.022} h={0.022} r={0.011} color="#1E1918" outline={false} position={[0, hy, 0.006]} />
          ))}
        </group>
      )}
      {s === "trumpet" && (
        <group position={[0.04, 0.14, 0]} rotation={[0, 0, -1.25]}>
          {/* Brass tubing + valve loop + flared conical bell */}
          <Flat2DPart w={0.046} h={0.52} r={0.018} color="#E2B248" />
          <Flat2DPart w={0.11} h={0.18} r={0.04} color="#C89328" position={[0.045, -0.02, -0.003]} />
          <Flat2DPart w={0.19} h={0.12} r={0.045} color="#F3CB64" position={[0, 0.28, 0.004]} />
          <Flat2DPart w={0.14} h={0.045} r={0.02} color="#8C5E14" outline={false} position={[0, 0.32, 0.007]} />
        </group>
      )}
      {s === "tambourine" && (
        <group position={[0.03, 0.14, 0]}>
          <Flat2DPart w={0.34} h={0.34} r={0.17} color={accent} />
          <Flat2DPart w={0.26} h={0.26} r={0.13} color="#F5EBD4" outline={false} position={[0, 0, 0.005]} />
          {[0, 1, 2, 3, 4, 5].map(i => {
            const ang = (i * Math.PI) / 3;
            return (
              <Flat2DPart
                key={i}
                w={0.055}
                h={0.035}
                r={0.015}
                color="#F3CB64"
                outline={false}
                position={[Math.cos(ang) * 0.15, Math.sin(ang) * 0.15, 0.008]}
                rotationZ={ang}
              />
            );
          })}
        </group>
      )}
    </group>
  );
};

/** Dynamic offhand item (shield / kalasag / lantern / torch / scabbard / holo-shield) in left hand. */
export const DynamicOffhandLayer: React.FC<{
  offhand: NonNullable<CharacterAppearanceSpec["offhand"]>;
}> = ({ offhand }) => {
  const s = offhand.style;
  if (s === "none") return null;
  const col = offhand.color ?? "#7C5230";
  const trim = offhand.trimColor ?? "#E6B84C";

  return (
    <group position={[0, 0, 0]}>
      {s === "kalasag" && (
        <>
          {/* Pre-colonial Filipino rectangular carved wooden shield */}
          <Flat2DPart w={0.34} h={0.78} r={0.07} color={col} />
          <Flat2DPart w={0.08} h={0.66} r={0.02} color={trim} outline={false} position={[0, 0, 0.006]} />
          <Flat2DPart w={0.24} h={0.06} r={0.02} color={trim} outline={false} position={[0, 0.18, 0.006]} />
          <Flat2DPart w={0.24} h={0.06} r={0.02} color={trim} outline={false} position={[0, -0.18, 0.006]} />
        </>
      )}
      {(s === "round-shield" || s === "buckler" || s === "holo-shield") && (
        <>
          <Flat2DPart
            w={s === "buckler" ? 0.36 : 0.54}
            h={s === "buckler" ? 0.36 : 0.54}
            r={s === "buckler" ? 0.18 : 0.27}
            color={s === "holo-shield" ? "#38BDF8" : col}
          />
          <Flat2DPart w={0.14} h={0.14} r={0.07} color={trim} outline={false} position={[0, 0, 0.006]} />
        </>
      )}
      {s === "kite-shield" && (
        <>
          <Shape2DPart shape={makeKiteShieldShape()} color={col} outlineScale={[1.1, 1.07]} />
          <Flat2DPart w={0.07} h={0.5} r={0.02} color={trim} outline={false} position={[0, -0.02, 0.006]} />
          <Flat2DPart w={0.28} h={0.07} r={0.02} color={trim} outline={false} position={[0, 0.1, 0.006]} />
        </>
      )}
      {s === "torch" && (
        <>
          <Flat2DPart w={0.07} h={0.46} r={0.02} color={col} position={[0, 0.12, 0]} />
          <Flat2DPart w={0.14} h={0.07} r={0.02} color="#475569" position={[0, 0.34, 0.004]} />
          <Shape2DPart shape={makeFlameShape(0.18, 0.28)} color="#F59E0B" position={[0, 0.44, 0.005]} outlineScale={[1.15, 1.12]} />
          <Shape2DPart shape={makeFlameShape(0.1, 0.16)} color="#FDE047" outline={false} position={[0, 0.42, 0.009]} />
        </>
      )}
      {(s === "lantern" || s === "scroll" || s === "scabbard" || s === "tablet") && (
        <Flat2DPart
          w={s === "scabbard" ? 0.07 : 0.24}
          h={s === "scabbard" ? 0.68 : 0.28}
          r={0.04}
          color={col}
          position={[0, s === "lantern" ? -0.14 : 0.06, 0]}
        />
      )}
    </group>
  );
};

const SingleCustomAccent: React.FC<{ accent: CharacterCustomAccentSpec }> = ({ accent }) => {
  const shading = React.useContext(ShadingContext);
  const [w, h] = accent.size ?? [0.3, 0.3];
  const shape = useMemo(
    () => buildPrimitive2DShape(accent.shape, w, h, accent.points, accent.path),
    [accent.shape, w, h, accent.points, accent.path],
  );
  const geo = useMemo(() => (shape ? new THREE.ShapeGeometry(shape, 16) : null), [shape]);
  const patternTex = useMemo(
    () => (accent.pattern && accent.pattern !== "none" ? getPatternTexture(accent.color, accent.fill2 ?? "#E6B84C", accent.pattern) : null),
    [accent.color, accent.fill2, accent.pattern],
  );
  const emissiveCol = useMemo(
    () => new THREE.Color(accent.emissive ?? accent.color).multiply(new THREE.Color(accent.emissive ? "#FFFFFF" : shading.tint)),
    [accent.emissive, accent.color, shading.tint],
  );
  if (!geo) return null;

  const [ox, oy] = accent.offset ?? [0, 0];
  const rotZ = accent.rotZ ?? 0;
  const opacity = accent.opacity ?? 1;
  const isTransparent = opacity < 0.99;
  const outline = accent.outline ?? true;
  const strokeCol = accent.strokeColor ?? INK;
  const sw = accent.strokeWidth ?? 1;
  const outScaleX = 1 + 0.08 * sw;
  const outScaleY = 1 + 0.1 * sw;
  const count = accent.repeat?.count ?? 1;
  const stepX = accent.repeat?.stepX ?? 0;
  const stepY = accent.repeat?.stepY ?? 0;
  const stepRotZ = accent.repeat?.stepRotZ ?? 0;
  const sides = accent.mirrorX ? [1, -1] : [1];

  return (
    <>
      {sides.map(sx => (
        <group key={sx} scale={[sx, 1, 1]}>
          {Array.from({ length: count }, (_, ri) => (
            <group
              key={ri}
              position={[ox + ri * stepX, oy + ri * stepY, ri * 0.0004]}
              rotation={[0, 0, rotZ + ri * stepRotZ]}
            >
              {outline && !isTransparent && (
                <mesh geometry={geo} position={[0, 0, OUTLINE_Z]} scale={[outScaleX, outScaleY, 1]} castShadow={false}>
                  <meshBasicMaterial color={strokeCol} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={2} polygonOffsetUnits={2} />
                </mesh>
              )}
              <mesh geometry={geo} castShadow={!isTransparent}>
                <meshStandardMaterial
                  color={patternTex ? "#FFFFFF" : accent.color}
                  map={patternTex ?? undefined}
                  emissive={emissiveCol}
                  emissiveIntensity={accent.emissive ? 0.65 : shading.emissiveIntensity}
                  transparent={isTransparent}
                  opacity={opacity}
                  roughness={0.78}
                  metalness={0.02}
                  side={THREE.DoubleSide}
                  polygonOffset
                  polygonOffsetFactor={-2}
                  polygonOffsetUnits={-2}
                />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </>
  );
};

/** Optional custom 2D vector shapes anchored to any body slot (24 primitives + polygon + curved path + pattern + mirrorX + repeat). */
export const DynamicCustomAccentsLayer: React.FC<{
  accents?: CharacterCustomAccentSpec[];
  anchor: CharacterCustomAccentSpec["anchor"];
  zLayer?: "behind" | "front";
  z?: number;
}> = ({ accents, anchor, zLayer, z = 0.036 }) => {
  if (!accents?.length) return null;
  const items = accents.filter(a => {
    if (a.anchor !== anchor) return false;
    if (!zLayer) return true;
    const effectiveLayer = a.zLayer ?? (anchor === "back" ? "behind" : "front");
    return effectiveLayer === zLayer;
  });
  if (!items.length) return null;
  return (
    <group position={[0, 0, z]}>
      {items.map((a, idx) => (
        <group key={idx} position={[0, 0, idx * 0.006]}>
          <SingleCustomAccent accent={a} />
        </group>
      ))}
    </group>
  );
};

/** Procedural 2D neck tattoos (centered on neck [0, 0, 0] inside neckW × 0.20). */
export const DynamicNeckTattooLayer: React.FC<{
  tattoos?: readonly CharacterTattooSpec[];
  neckW?: number;
  isSide?: boolean;
  isBack?: boolean;
}> = ({ tattoos, neckW = 0.23, isSide = false, isBack = false }) => {
  const items = tattoosForPlacement(tattoos, "neck");
  if (!items.length || isBack) return null;
  const wScale = neckW / 0.23;
  return (
    <group scale={[wScale * (isSide ? 0.85 : 1), 1, 1]}>
      {items.map((t, idx) => {
        const col = t.color ?? "#1C2228";
        const op = t.opacity ?? 0.84;
        const st = t.style ?? "blackwork";
        return (
          <group key={idx} position={[0, 0, idx * 0.0005]}>
            {st === "blackwork" && (
              <>
                {/* Central throat crest + symmetrical side-neck wing patterns */}
                <Flat2DPart w={0.075} h={0.09} r={0.025} color={col} opacity={op} outline={false} castShadow={false} position={[0, -0.02, 0]} />
                <Flat2DPart w={0.06} h={0.075} r={0.02} color={col} opacity={op * 0.92} outline={false} castShadow={false} position={[-0.068, 0.005, 0]} rotationZ={0.34} />
                <Flat2DPart w={0.06} h={0.075} r={0.02} color={col} opacity={op * 0.92} outline={false} castShadow={false} position={[0.068, 0.005, 0]} rotationZ={-0.34} />
                <Flat2DPart w={0.036} h={0.055} r={0.014} color={col} opacity={op * 0.85} outline={false} castShadow={false} position={[-0.088, 0.038, 0]} rotationZ={0.18} />
                <Flat2DPart w={0.036} h={0.055} r={0.014} color={col} opacity={op * 0.85} outline={false} castShadow={false} position={[0.088, 0.038, 0]} rotationZ={-0.18} />
              </>
            )}
            {(st === "tribal" || st === "batok") && (
              <>
                <Flat2DPart w={0.18} h={0.026} r={0.01} color={col} opacity={op} outline={false} castShadow={false} position={[0, -0.01, 0]} />
                <Flat2DPart w={0.14} h={0.022} r={0.009} color={col} opacity={op * 0.88} outline={false} castShadow={false} position={[0, 0.028, 0]} />
                <Flat2DPart w={0.055} h={0.055} r={0.012} color={col} opacity={op} outline={false} castShadow={false} position={[0, -0.038, 0]} rotationZ={0.785} />
              </>
            )}
            {(st === "band" || st === "sleeve" || st === "minimal") && (
              <Flat2DPart
                w={st === "minimal" ? 0.045 : 0.19}
                h={st === "minimal" ? 0.045 : 0.032}
                r={st === "minimal" ? 0.02 : 0.012}
                color={col}
                opacity={op}
                outline={false}
                castShadow={false}
                position={[st === "minimal" ? -0.06 : 0, 0, 0]}
              />
            )}
          </group>
        );
      })}
    </group>
  );
};

/** Procedural 2D arm tattoos rendered on exposed upper/lower arm segments in local limb space (-Y along limb). */
export const DynamicArmTattooLayer: React.FC<{
  tattoos?: readonly CharacterTattooSpec[];
  side: "left-arm" | "right-arm";
  coverage: "none" | "forearm" | "full";
  segment: "upper" | "forearm";
  limbW?: number;
}> = ({ tattoos, side, coverage, segment, limbW = 0.12 }) => {
  if (coverage === "none") return null;
  if (segment === "upper" && coverage !== "full") return null;
  const items = tattoosForPlacement(tattoos, side);
  if (!items.length) return null;
  const w = Math.max(0.06, limbW * 0.82);
  const segLen = segment === "upper" ? 0.34 : 0.38;
  return (
    <group position={[0, -segLen * 0.5, 0]}>
      {items.map((t, idx) => {
        const col = t.color ?? "#1C2228";
        const op = t.opacity ?? 0.84;
        const st = t.style ?? "blackwork";
        if (st === "band") {
          return <Flat2DPart key={idx} w={w} h={0.038} r={0.012} color={col} opacity={op} outline={false} castShadow={false} position={[0, 0, 0]} />;
        }
        if (st === "minimal") {
          return <Flat2DPart key={idx} w={w * 0.65} h={0.055} r={0.02} color={col} opacity={op} outline={false} castShadow={false} position={[0, 0.02, 0]} />;
        }
        return (
          <group key={idx}>
            <Flat2DPart w={w * 0.88} h={segLen * 0.78} r={w * 0.32} color={col} opacity={op * 0.58} outline={false} castShadow={false} position={[0, 0, 0]} />
            <Flat2DPart w={w * 0.96} h={0.034} r={0.01} color={col} opacity={op} outline={false} castShadow={false} position={[0, segLen * 0.22, 0.0005]} />
            <Flat2DPart w={w * 0.96} h={0.034} r={0.01} color={col} opacity={op} outline={false} castShadow={false} position={[0, -segLen * 0.18, 0.0005]} />
          </group>
        );
      })}
    </group>
  );
};

/** Procedural 2D chest / back tattoos. */
export const DynamicTorsoTattooLayer: React.FC<{
  tattoos?: readonly CharacterTattooSpec[];
  isBack?: boolean;
  torsoW?: number;
}> = ({ tattoos, isBack = false, torsoW = 0.68 }) => {
  const items = tattoosForPlacement(tattoos, isBack ? "back" : "chest");
  if (!items.length) return null;
  return (
    <group position={[0, 0.14, isBack ? 0.026 : 0.034]}>
      {items.map((t, idx) => {
        const col = t.color ?? "#1C2228";
        const op = t.opacity ?? 0.8;
        const st = t.style ?? "blackwork";
        return (
          <group key={idx}>
            <Flat2DPart w={torsoW * 0.42} h={st === "minimal" ? 0.1 : 0.22} r={0.04} color={col} opacity={op * 0.72} outline={false} castShadow={false} position={[0, 0, 0]} />
            {st !== "minimal" && (
              <>
                <Flat2DPart w={torsoW * 0.28} h={0.032} r={0.012} color={col} opacity={op} outline={false} castShadow={false} position={[0, 0.07, 0.0005]} />
                <Flat2DPart w={torsoW * 0.22} h={0.032} r={0.012} color={col} opacity={op} outline={false} castShadow={false} position={[0, -0.05, 0.0005]} />
              </>
            )}
          </group>
        );
      })}
    </group>
  );
};

/** Procedural 2D facial tattoos (batok / tribal / minimal cheek & temple ink). */
export const DynamicFaceTattooLayer: React.FC<{
  tattoos?: readonly CharacterTattooSpec[];
  isBack?: boolean;
}> = ({ tattoos, isBack = false }) => {
  const items = tattoosForPlacement(tattoos, "face");
  if (!items.length || isBack) return null;
  return (
    <group position={[0, -0.02, 0.042]}>
      {items.map((t, idx) => {
        const col = t.color ?? "#1C2228";
        const op = t.opacity ?? 0.78;
        return (
          <group key={idx}>
            <Flat2DPart w={0.055} h={0.022} r={0.008} color={col} opacity={op} outline={false} castShadow={false} position={[-0.22, -0.06, 0]} rotationZ={-0.25} />
            <Flat2DPart w={0.055} h={0.022} r={0.008} color={col} opacity={op} outline={false} castShadow={false} position={[0.22, -0.06, 0]} rotationZ={0.25} />
          </group>
        );
      })}
    </group>
  );
};
