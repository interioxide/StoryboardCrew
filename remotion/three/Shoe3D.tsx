import React, { useMemo } from "react";
import * as THREE from "three";
import { toonGradient } from "./toon";

let cachedUpperGeo: THREE.ExtrudeGeometry | null = null;
let cachedSoleGeo: THREE.ExtrudeGeometry | null = null;

/** Sculpted side-profile shoe upper extruded along X (after -90° Y rotation, toe points +Z). */
function getShoeUpperGeo(): THREE.ExtrudeGeometry {
  if (cachedUpperGeo) return cachedUpperGeo;
  const s = new THREE.Shape();
  // Start at bottom rear heel (-0.45, -0.34), trace clockwise around the upper
  s.moveTo(-0.44, -0.34);
  // Flat forefoot & subtle arch bottom toward toe
  s.lineTo(0.34, -0.34);
  // Gently upturned rounded toe-box
  s.quadraticCurveTo(0.50, -0.32, 0.48, -0.12);
  s.quadraticCurveTo(0.45, 0.08, 0.24, 0.14);
  // Sweeping vamp rising to the tongue / instep
  s.quadraticCurveTo(0.08, 0.22, 0.02, 0.40);
  // Scooped ankle opening cutout dipping smoothly
  s.quadraticCurveTo(-0.14, 0.16, -0.30, 0.36);
  // Tall curved heel counter wrapping down the back
  s.quadraticCurveTo(-0.43, 0.42, -0.46, 0.24);
  s.quadraticCurveTo(-0.48, -0.05, -0.44, -0.34);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.72,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.055,
    bevelSegments: 4,
    curveSegments: 14,
  });
  geo.translate(0, 0, -0.36);
  geo.rotateY(-Math.PI / 2); // length now runs along +Z (toe at +Z, heel at -Z)
  geo.computeVertexNormals();
  cachedUpperGeo = geo;
  return geo;
}

/** Sculpted dark sole with arched waist and distinct raised block heel. */
function getShoeSoleGeo(): THREE.ExtrudeGeometry {
  if (cachedSoleGeo) return cachedSoleGeo;
  const s = new THREE.Shape();
  // Bottom of heel -> heel breast -> arched waist -> forefoot -> toe tip -> welt top
  s.moveTo(-0.46, -0.50);
  s.lineTo(-0.17, -0.50);
  s.lineTo(-0.15, -0.40); // heel breast step
  s.quadraticCurveTo(0.02, -0.37, 0.16, -0.45); // subtle arch curve
  s.lineTo(0.42, -0.45);
  s.quadraticCurveTo(0.52, -0.44, 0.51, -0.35);
  s.lineTo(-0.46, -0.35);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.84,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.025,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.translate(0, 0, -0.42);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  cachedSoleGeo = geo;
  return geo;
}

function tintHex(hex: string, delta: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1]!, 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, v + delta));
  const r = clamp((n >> 16) & 255);
  const g = clamp((n >> 8) & 255);
  const b = clamp(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/**
 * Single sculpted 3D leather shoe normalized to a 1×1×1 bounding box (scaled by `size`).
 * Features curved toe-box, scooped ankle collar with dark interior, distinct sole & heel,
 * instep strap + brass buckle, and subtle polished toe highlight.
 */
export const Shoe3D: React.FC<{
  size?: [number, number, number];
  color?: string;
  buckleSide?: -1 | 1;
}> = ({ size = [0.16, 0.16, 0.36], color = "#C8242B", buckleSide = 1 }) => {
  const upperGeo = useMemo(() => getShoeUpperGeo(), []);
  const soleGeo = useMemo(() => getShoeSoleGeo(), []);
  const strapColor = useMemo(() => tintHex(color, -26), [color]);
  const highlightColor = useMemo(() => tintHex(color, 34), [color]);

  return (
    <group scale={size}>
      {/* Sculpted curved leather upper */}
      <mesh geometry={upperGeo} castShadow receiveShadow>
        <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
      </mesh>
      {/* Dark leather sole + raised block heel + stitched welt overhang */}
      <mesh geometry={soleGeo} castShadow receiveShadow>
        <meshToonMaterial gradientMap={toonGradient(3)} color="#1E1918" />
      </mesh>
      {/* Recessed dark interior ankle opening so the shoe reads as hollow/wearable */}
      <mesh position={[0, 0.23, -0.15]} rotation={[0.12, 0, 0]} scale={[0.33, 0.11, 0.25]}>
        <sphereGeometry args={[1, 12, 8]} />
        <meshBasicMaterial color="#181214" />
      </mesh>
      {/* Instep strap curving across the vamp */}
      <mesh position={[0, 0.22, 0.04]} rotation={[0.35, 0, 0]}>
        <boxGeometry args={[0.92, 0.11, 0.12]} />
        <meshToonMaterial gradientMap={toonGradient(3)} color={strapColor} />
      </mesh>
      {/* Small brass side buckle */}
      <mesh position={[buckleSide * 0.48, 0.20, 0.04]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.068, 0.022, 6, 12]} />
        <meshToonMaterial gradientMap={toonGradient(3)} color="#E2B248" />
      </mesh>
      {/* Subtle polished leather sheen on rounded toe-cap */}
      <mesh position={[0, 0.01, 0.32]} rotation={[0.32, 0, 0]} scale={[0.26, 0.05, 0.14]}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshBasicMaterial color={highlightColor} transparent opacity={0.45} />
      </mesh>
    </group>
  );
};

/**
 * Standalone sculpted pair of 3D shoes (slightly angled naturally like a real pair).
 * Works in any color (red shoes, leather dress shoes, slippers) for all future videos.
 */
export const ShoesPair3D: React.FC<{ color?: string }> = ({ color = "#C8242B" }) => (
  <group position={[0, 0.12, 0]}>
    <group position={[-0.14, 0, 0.02]} rotation={[0, 0.14, 0]}>
      <Shoe3D size={[0.18, 0.22, 0.44]} color={color} buckleSide={-1} />
    </group>
    <group position={[0.14, 0, -0.02]} rotation={[0, -0.1, 0]}>
      <Shoe3D size={[0.18, 0.22, 0.44]} color={color} buckleSide={1} />
    </group>
  </group>
);
