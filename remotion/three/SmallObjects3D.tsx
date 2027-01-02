import React, { useMemo } from "react";
import * as THREE from "three";
import type { SmallObjectShape } from "../../src/script/scriptJson.js";
import { getLathePresetGeometry } from "../lib/geo/latheProfiles";
import { getOrganicMeshGeometry } from "../lib/geo/organic";
import { getChamferedCylinderGeometry } from "../lib/geo/chamfer";
import { smallObjectDefaultMaterial } from "../lib/smallObjects";
import type { SurfaceFinish, SurfaceMaterialKind } from "../lib/materials";
import { SurfaceMaterial } from "./materials";
import { Inked } from "./Inked";

const bottleLabelCache = new Map<string, THREE.CanvasTexture>();

function getBottleLabelTexture(text: string, bg: string, borderColor: string): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `blabel:${text}:${bg}:${borderColor}`;
  const hit = bottleLabelCache.get(key);
  if (hit) return hit;

  const w = 512;
  const h = 160;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle vintage top & bottom crimson pinstripes
  ctx.fillStyle = borderColor;
  ctx.fillRect(0, 10, w, 8);
  ctx.fillRect(0, h - 18, w, 8);

  // Repeat label text twice around the cylinder circumference so it reads cleanly from front & angled camera views
  const words = text.trim().split(/\s+/);
  const line1 = words.length > 1 ? words.slice(0, Math.ceil(words.length / 2)).join(" ") : text;
  const line2 = words.length > 1 ? words.slice(Math.ceil(words.length / 2)).join(" ") : "";

  ctx.fillStyle = "#1D1D1F";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const cx of [w * 0.25, w * 0.75]) {
    if (line2) {
      ctx.font = "900 34px Georgia, serif";
      ctx.fillText(line1.toUpperCase(), cx, h * 0.38);
      ctx.fillStyle = borderColor;
      ctx.font = "900 38px Georgia, serif";
      ctx.fillText(line2.toUpperCase(), cx, h * 0.67);
      ctx.fillStyle = "#1D1D1F";
    } else {
      ctx.font = "900 40px Georgia, serif";
      ctx.fillText(line1.toUpperCase(), cx, h * 0.52);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  bottleLabelCache.set(key, tex);
  return tex;
}

export type SmallObject3DProps = {
  shape: SmallObjectShape;
  size: readonly [number, number, number];
  color: string;
  secondaryColor?: string;
  labelText?: string;
  material?: SurfaceMaterialKind;
  finish?: SurfaceFinish;
  inkOutline?: boolean;
  seed?: number;
};

/**
 * Multi-part, bottom-grounded (y = 0..h) procedural 3D builders for foods, utensils,
 * tableware, cookware, and small lab/craft objects with cached geometry and PBR materials.
 */
export const SmallObjects3D: React.FC<SmallObject3DProps> = ({
  shape,
  size,
  color,
  secondaryColor,
  labelText,
  material,
  finish,
  inkOutline = true,
  seed = 1,
}) => {
  const [w, h, d] = size;
  const matKind = material ?? smallObjectDefaultMaterial(shape);
  const accent = secondaryColor ?? (
    shape === "food-banana-bunch" ? "#5B7A3E"
      : shape === "bottle-labeled" ? "#F4EFE4"
      : shape === "dropper-vial" ? "#3A3533"
      : shape === "food-plate-meal" ? "#C98B3E"
      : shape === "tableware-mug" ? "#4A2E1B"
      : shape === "mortar-pestle" ? "#C9A44C"
      : "#E9B949"
  );

  // Pre-build cached geometries needed for this shape
  const geos = useMemo(() => {
    switch (shape) {
      case "food-banana-bunch":
        return {
          banana: getOrganicMeshGeometry("fruit-curved", [w * 0.82, h * 0.34, Math.min(w, d) * 0.24], seed),
        };
      case "food-plate-meal":
        return {
          plate: getLathePresetGeometry("plate", Math.min(w, d) * 0.5, Math.max(0.02, h * 0.32), 24),
          rice: getOrganicMeshGeometry("food-mound", [w * 0.44, h * 0.62, d * 0.42], seed + 3),
          entree: getOrganicMeshGeometry("loaf", [w * 0.24, h * 0.34, d * 0.16], seed + 7),
        };
      case "cookware-pot":
        return {
          pot: getLathePresetGeometry("pot", Math.min(w, d) * 0.5, h * 0.72, 24),
        };
      case "tableware-mug":
        return {
          cup: getLathePresetGeometry("cup", Math.min(w, d) * 0.46, h, 22),
        };
      case "bottle-labeled":
        return {
          bottle: getLathePresetGeometry("bottle", Math.min(w, d) * 0.5, h * 0.9, 24),
          liquid: getLathePresetGeometry("bottle", Math.min(w, d) * 0.44, h * 0.58, 18),
          cap: getChamferedCylinderGeometry(Math.min(w, d) * 0.21, Math.min(w, d) * 0.22, h * 0.11, 16),
        };
      case "dropper-vial":
        return {
          vial: getLathePresetGeometry("bottle", Math.min(w, d) * 0.5, h * 0.72, 20),
          liquid: getLathePresetGeometry("bottle", Math.min(w, d) * 0.42, h * 0.46, 16),
          collar: getChamferedCylinderGeometry(Math.min(w, d) * 0.24, Math.min(w, d) * 0.24, h * 0.1, 16),
        };
      case "mortar-pestle":
        return {
          mortar: getLathePresetGeometry("mortar", Math.min(w, d) * 0.5, h * 0.68, 22),
          pestle: getLathePresetGeometry("pestle", Math.min(w, d) * 0.16, h * 0.85, 16),
          mash: getOrganicMeshGeometry("food-mound", [w * 0.52, h * 0.26, d * 0.52], seed + 11),
        };
      default:
        return {};
    }
  }, [shape, w, h, d, seed]);

  const wrap = (children: React.ReactNode) => (inkOutline ? <Inked>{children}</Inked> : <>{children}</>);

  if (shape === "food-banana-bunch") {
    const count = 5;
    const len = w * 0.82;
    const arc = len * 0.28;
    const stemX = -len * 0.48;
    const stemY = h * 0.52 + arc * 0.48;
    const tipX = len * 0.5;
    const tipY = arc * 0.48;
    return wrap(
      <group>
        {/* Shared curved woody crown pad joining all banana stems */}
        <mesh position={[stemX - w * 0.04, stemY + h * 0.04, 0]} rotation={[Math.PI / 2, 0.15, 0.25]} castShadow receiveShadow>
          <cylinderGeometry args={[w * 0.075, w * 0.095, d * 0.72, 10]} />
          <SurfaceMaterial color={accent} kind="wood" finish={finish} />
        </mesh>
        {/* Cut woody top stalk */}
        <mesh position={[stemX - w * 0.1, stemY + h * 0.14, 0]} rotation={[0, 0, 0.65]} castShadow>
          <cylinderGeometry args={[w * 0.04, w * 0.06, h * 0.18, 8]} />
          <SurfaceMaterial color="#4A5D32" kind="wood" finish={finish} />
        </mesh>
        {Array.from({ length: count }).map((_, idx) => {
          const frac = (idx - (count - 1) / 2) / Math.max(1, count - 1);
          const lift = (1 - Math.abs(frac)) * h * 0.08;
          return (
            <group
              key={idx}
              position={[0, h * 0.48 + lift, frac * d * 0.62]}
              rotation={[frac * 0.18, -frac * 0.16, -0.06]}
            >
              <mesh geometry={geos.banana} castShadow receiveShadow>
                <SurfaceMaterial color={color} kind={matKind} finish={finish} />
              </mesh>
              {/* Green neck transition near stem */}
              <mesh position={[stemX + w * 0.03, tipY - h * 0.02, 0]} rotation={[0, 0, -0.6]}>
                <cylinderGeometry args={[w * 0.035, w * 0.048, w * 0.09, 8]} />
                <SurfaceMaterial color={accent} kind="food-fruit" finish={finish} />
              </mesh>
              {/* Dark brown blossom tip */}
              <mesh position={[tipX, tipY, 0]}>
                <sphereGeometry args={[w * 0.026, 8, 6]} />
                <SurfaceMaterial color="#3E2719" kind="wood" finish={finish} />
              </mesh>
            </group>
          );
        })}
      </group>,
    );
  }

  if (shape === "food-plate-meal") {
    const plateH = Math.max(0.02, h * 0.32);
    return wrap(
      <group>
        <mesh geometry={geos.plate} position={[0, plateH * 0.5, 0]} castShadow receiveShadow>
          <SurfaceMaterial color={color} kind={matKind} finish={finish} />
        </mesh>
        {/* Steamed rice mound */}
        <mesh geometry={geos.rice} position={[-w * 0.14, plateH * 0.72, -d * 0.04]} castShadow receiveShadow>
          <SurfaceMaterial color="#F7F4EC" kind="food-grain" finish={finish} />
        </mesh>
        {/* Savory baked/fried food pieces */}
        {[-0.12, 0, 0.12].map((oz, idx) => (
          <mesh
            key={idx}
            geometry={geos.entree}
            position={[w * 0.16, plateH * 0.72 + h * 0.12, oz * d]}
            rotation={[0, 0.22 + idx * 0.14, 0]}
            castShadow
            receiveShadow
          >
            <SurfaceMaterial color={accent} kind="food-baked" finish={finish} />
          </mesh>
        ))}
      </group>,
    );
  }

  if (shape === "utensil-spoon") {
    const len = Math.max(w, d);
    const thick = Math.max(0.008, h * 0.5);
    return wrap(
      <group position={[0, thick, 0]}>
        {/* Tapered handle */}
        <mesh position={[0, 0, -len * 0.16]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[w * 0.16, w * 0.26, len * 0.66, 10]} />
          <SurfaceMaterial color={color} kind={matKind} finish={finish} />
        </mesh>
        {/* Spoon bowl */}
        <mesh position={[0, -thick * 0.15, len * 0.3]} scale={[1, 0.38, 1.45]} castShadow>
          <sphereGeometry args={[w * 0.44, 14, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55]} />
          <SurfaceMaterial color={color} kind={matKind} finish={finish} side={THREE.DoubleSide} />
        </mesh>
      </group>,
    );
  }

  if (shape === "utensil-fork") {
    const len = Math.max(w, d);
    const thick = Math.max(0.008, h * 0.5);
    return wrap(
      <group position={[0, thick, 0]}>
        <mesh position={[0, 0, -len * 0.18]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[w * 0.14, w * 0.24, len * 0.62, 10]} />
          <SurfaceMaterial color={color} kind={matKind} finish={finish} />
        </mesh>
        {/* Fork shoulder */}
        <mesh position={[0, 0, len * 0.18]} castShadow>
          <boxGeometry args={[w * 0.84, thick * 0.9, len * 0.1]} />
          <SurfaceMaterial color={color} kind={matKind} finish={finish} />
        </mesh>
        {/* Four tines */}
        {[-0.32, -0.11, 0.11, 0.32].map((tx, idx) => (
          <mesh key={idx} position={[tx * w, 0, len * 0.35]} castShadow>
            <boxGeometry args={[w * 0.11, thick * 0.75, len * 0.26]} />
            <SurfaceMaterial color={color} kind={matKind} finish={finish} />
          </mesh>
        ))}
      </group>,
    );
  }

  if (shape === "utensil-knife") {
    const len = Math.max(w, d);
    const thick = Math.max(0.008, h * 0.5);
    return wrap(
      <group position={[0, thick, 0]}>
        {/* Grip handle */}
        <mesh position={[0, 0, -len * 0.24]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[w * 0.28, w * 0.32, len * 0.44, 10]} />
          <SurfaceMaterial color={secondaryColor ?? "#5C3D28"} kind="wood" finish={finish} />
        </mesh>
        {/* Metal bolster */}
        <mesh position={[0, 0, -len * 0.01]} castShadow>
          <boxGeometry args={[w * 0.52, thick * 1.1, len * 0.06]} />
          <SurfaceMaterial color={color} kind={matKind} finish={finish} />
        </mesh>
        {/* Flat blade */}
        <mesh position={[w * 0.06, 0, len * 0.24]} castShadow>
          <boxGeometry args={[w * 0.58, thick * 0.42, len * 0.48]} />
          <SurfaceMaterial color={color} kind={matKind} finish={finish} />
        </mesh>
      </group>,
    );
  }

  if (shape === "utensil-ladle") {
    const bowlR = Math.min(w, d) * 0.44;
    return wrap(
      <group>
        <mesh position={[0, bowlR * 0.65, d * 0.22]} castShadow>
          <sphereGeometry args={[bowlR, 16, 12, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58]} />
          <SurfaceMaterial color={color} kind={matKind} finish={finish} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, h * 0.52, -d * 0.14]} rotation={[0.52, 0, 0]} castShadow>
          <cylinderGeometry args={[bowlR * 0.16, bowlR * 0.2, h * 0.92, 10]} />
          <SurfaceMaterial color={color} kind={matKind} finish={finish} />
        </mesh>
      </group>,
    );
  }

  if (shape === "utensil-chopsticks") {
    const len = Math.max(w, d);
    const r = Math.max(0.006, h * 0.35);
    return wrap(
      <group>
        {/* Small ceramic chopstick rest */}
        <mesh position={[0, r * 0.9, -len * 0.16]} castShadow>
          <boxGeometry args={[w * 0.7, r * 1.6, r * 2.2]} />
          <SurfaceMaterial color={accent} kind="ceramic-glazed" finish={finish} />
        </mesh>
        {[-w * 0.18, w * 0.18].map((ox, idx) => (
          <mesh key={idx} position={[ox, r * 1.9, 0]} rotation={[Math.PI / 2, 0, idx === 0 ? 0.025 : -0.025]} castShadow>
            <cylinderGeometry args={[r * 0.55, r * 1.05, len, 8]} />
            <SurfaceMaterial color={color} kind={matKind} finish={finish} />
          </mesh>
        ))}
      </group>,
    );
  }

  if (shape === "cookware-pot") {
    const potH = h * 0.72;
    const rad = Math.min(w, d) * 0.5;
    return wrap(
      <group>
        <mesh geometry={geos.pot} position={[0, potH * 0.5, 0]} castShadow receiveShadow>
          <SurfaceMaterial color={color} kind={matKind} finish={finish} />
        </mesh>
        {/* Twin side handles */}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * rad * 0.95, potH * 0.68, 0]} rotation={[0, 0, side * 0.2]} castShadow>
            <torusGeometry args={[rad * 0.2, rad * 0.065, 8, 16, Math.PI]} />
            <SurfaceMaterial color={color} kind={matKind} finish={finish} />
          </mesh>
        ))}
        {/* Flush domed lid + top knob */}
        <mesh position={[0, potH * 0.94, 0]} scale={[1, (h * 0.24) / Math.max(0.01, rad * 0.84), 1]} castShadow>
          <sphereGeometry args={[rad * 0.84, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <SurfaceMaterial color={secondaryColor ?? color} kind={matKind} finish={finish} />
        </mesh>
        <mesh position={[0, h * 0.96, 0]} castShadow>
          <sphereGeometry args={[rad * 0.16, 12, 10]} />
          <SurfaceMaterial color={secondaryColor ?? color} kind={matKind} finish={finish} />
        </mesh>
      </group>,
    );
  }

  if (shape === "tableware-mug") {
    const rad = Math.min(w, d) * 0.46;
    return wrap(
      <group>
        <mesh geometry={geos.cup} position={[0, h * 0.5, 0]} castShadow receiveShadow>
          <SurfaceMaterial color={color} kind={matKind} finish={finish} />
        </mesh>
        {/* D-shaped side handle */}
        <mesh position={[rad * 0.92, h * 0.52, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow>
          <torusGeometry args={[h * 0.26, rad * 0.14, 8, 16, Math.PI]} />
          <SurfaceMaterial color={color} kind={matKind} finish={finish} />
        </mesh>
        {/* Interior beverage surface */}
        <mesh position={[0, h * 0.82, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[rad * 0.84, 18]} />
          <SurfaceMaterial color={accent} kind="food-sauce" finish={finish} />
        </mesh>
      </group>,
    );
  }

  if (shape === "bottle-labeled") {
    const bodyH = h * 0.9;
    const rad = Math.min(w, d) * 0.5;
    const labelTex = labelText ? getBottleLabelTexture(labelText, accent, color) : null;
    return wrap(
      <group>
        {/* Outer translucent glass bottle */}
        <mesh geometry={geos.bottle} position={[0, bodyH * 0.5, 0]} castShadow receiveShadow>
          <SurfaceMaterial color={color} kind="glass" opacity={0.86} transparent finish={finish} />
        </mesh>
        {/* Interior liquid/sauce fill */}
        <mesh geometry={geos.liquid} position={[0, bodyH * 0.34, 0]}>
          <SurfaceMaterial color={color} kind={material === "glass" ? "food-sauce" : matKind} finish={finish} />
        </mesh>
        {/* Slim mid-body label band (with optional printed text texture) */}
        <mesh position={[0, bodyH * 0.38, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <cylinderGeometry args={[rad * 1.025, rad * 1.025, bodyH * (labelTex ? 0.28 : 0.22), 24, 1, true]} />
          <SurfaceMaterial
            color={labelTex ? "#FFFFFF" : accent}
            map={labelTex}
            proceduralMaps={!labelTex}
            kind="paper"
            finish={finish}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Flush metal/cork cap on bottle neck */}
        <mesh geometry={geos.cap} position={[0, bodyH + h * 0.045, 0]} castShadow>
          <SurfaceMaterial color="#E9B949" kind="brushed-metal" finish={finish} />
        </mesh>
      </group>,
    );
  }

  if (shape === "dropper-vial") {
    const vialH = h * 0.72;
    const rad = Math.min(w, d) * 0.5;
    return wrap(
      <group>
        <mesh geometry={geos.vial} position={[0, vialH * 0.5, 0]} castShadow receiveShadow>
          <SurfaceMaterial color={color} kind="glass" opacity={0.82} transparent finish={finish} />
        </mesh>
        <mesh geometry={geos.liquid} position={[0, vialH * 0.34, 0]}>
          <SurfaceMaterial color={color} kind="food-sauce" finish={finish} />
        </mesh>
        <mesh geometry={geos.collar} position={[0, vialH + h * 0.04, 0]} castShadow>
          <SurfaceMaterial color="#CBD5E1" kind="brushed-metal" finish={finish} />
        </mesh>
        {/* Rubber dropper bulb seated flush on collar */}
        <mesh position={[0, vialH + h * 0.16, 0]} scale={[1, 1.35, 1]} castShadow>
          <sphereGeometry args={[rad * 0.42, 14, 10]} />
          <SurfaceMaterial color={accent} kind="matte" finish={finish} />
        </mesh>
      </group>,
    );
  }

  if (shape === "mortar-pestle") {
    const mortarH = h * 0.68;
    return wrap(
      <group>
        <mesh geometry={geos.mortar} position={[0, mortarH * 0.5, 0]} castShadow receiveShadow>
          <SurfaceMaterial color={color} kind={matKind} finish={finish} />
        </mesh>
        {/* Mashed ingredients inside mortar */}
        <mesh geometry={geos.mash} position={[0, mortarH * 0.52, 0]} receiveShadow>
          <SurfaceMaterial color={accent} kind="food-sauce" finish={finish} />
        </mesh>
        {/* Angled pestle resting inside mortar */}
        <mesh geometry={geos.pestle} position={[w * 0.14, h * 0.54, 0]} rotation={[0, 0, -0.46]} castShadow>
          <SurfaceMaterial color={color} kind={matKind} finish={finish} />
        </mesh>
      </group>,
    );
  }

  // woven-tray
  const rad = Math.min(w, d) * 0.5;
  const rimH = Math.max(0.02, h);
  return wrap(
    <group>
      <mesh position={[0, rimH * 0.3, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[rad * 0.96, rad * 0.88, rimH * 0.55, 24]} />
        <SurfaceMaterial color={color} kind={matKind} finish={finish} />
      </mesh>
      <mesh position={[0, rimH * 0.68, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[rad * 0.94, rimH * 0.28, 10, 28]} />
        <SurfaceMaterial color={secondaryColor ?? color} kind={matKind} finish={finish} />
      </mesh>
    </group>,
  );
};
