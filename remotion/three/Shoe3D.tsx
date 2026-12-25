import React, { useMemo } from "react";
import * as THREE from "three";
import { collarGeometry, eyeletPoints, laceGeometries, seamGeometry, soleGeometries, upperGeometries, type ShoeKind } from "../lib/shoeGeometry";
import { SurfaceMaterial } from "./materials";

const built = new Map<ShoeKind, ReturnType<typeof build>>();
function build(kind: ShoeKind) {
  return {
    upper: upperGeometries(kind),
    sole: kind === "leather" ? soleGeometries(kind) : soleGeometries(kind).slice(2),
    collar: collarGeometry(kind),
    seams: kind === "leather" ? [seamGeometry(kind, 0.8, 0.006), seamGeometry(kind, 0.1, 0.006)] : [seamGeometry(kind, 0.62, 0.012), seamGeometry(kind, 0.68, 0.007)],
    laces: kind === "leather" ? laceGeometries() : [],
  };
}
const geometries = (kind: ShoeKind) => built.get(kind) ?? built.set(kind, build(kind)).get(kind)!;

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
 * One unworn shoe, `size` = [width, height, length] with the toe toward +Z and the sole on the bottom of the box.
 * "leather" is a laced shoe with a welted sole, seams, eyelets and a tied bow; "clog" is carved wood.
 */
export const Shoe3D: React.FC<{
  size?: [number, number, number];
  color?: string;
  kind?: ShoeKind;
}> = ({ size = [0.36, 0.3, 0.36], color = "#C8242B", kind = "leather" }) => {
  const geo = useMemo(() => geometries(kind), [kind]);
  const shades = useMemo(() => ({ dark: tintHex(color, -42), light: tintHex(color, 46), lining: tintHex(color, -66) }), [color]);
  const clog = kind === "clog";
  const skin = clog
    ? <SurfaceMaterial kind="wood" color={color} roughness={0.6} />
    : <SurfaceMaterial kind="plastic" color={color} roughness={0.34} />;
  return (
    // The box is centred on the origin, and width/height are relative to the length.
    <group position={[0, -size[1] / 2, 0]} scale={size}>
      {geo.upper.map((g, i) => (
        <group key={i}>
          <mesh geometry={g} castShadow receiveShadow>{skin}</mesh>
          <mesh geometry={g}><meshStandardMaterial color={shades.lining} roughness={0.95} side={THREE.BackSide} /></mesh>
        </group>
      ))}
      {geo.sole.map((g, i) => (
        <mesh key={i} geometry={g} castShadow receiveShadow>
          <meshStandardMaterial color={clog ? shades.dark : "#2A1D17"} roughness={0.85} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <mesh geometry={geo.collar} castShadow><meshStandardMaterial color={clog ? shades.light : shades.dark} roughness={0.6} /></mesh>
      {geo.seams.map((g, i) => (
        <mesh key={i} geometry={g}><meshStandardMaterial color={clog ? shades.dark : shades.light} roughness={0.7} /></mesh>
      ))}
      {geo.laces.map((g, i) => (
        <mesh key={i} geometry={g} castShadow><meshStandardMaterial color={shades.lining} roughness={0.75} /></mesh>
      ))}
      {!clog && eyeletPoints().map((p, i) => (
        <mesh key={i} position={p}>
          <sphereGeometry args={[0.016, 8, 6]} />
          <SurfaceMaterial kind="metal" color="#D9B25A" />
        </mesh>
      ))}
    </group>
  );
};

/** A pair of shoes standing as someone would leave them, one slightly turned. */
export const ShoesPair3D: React.FC<{ color?: string }> = ({ color = "#C8242B" }) => (
  <group position={[0, 0.11, 0]}>
    <group position={[-0.12, 0, 0.02]} rotation={[0, 0.5, 0]}>
      <Shoe3D size={[0.44, 0.44, 0.44]} color={color} />
    </group>
    <group position={[0.13, 0, -0.04]} rotation={[0, 0.28, 0]}>
      <Shoe3D size={[0.44, 0.44, 0.44]} color={color} />
    </group>
  </group>
);
