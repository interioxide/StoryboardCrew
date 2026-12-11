import React, { useMemo } from "react";
import { toonGradient } from "./toon";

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

/**
 * Sculpted 3D rope-laced wooden drum normalized to a 1×1×1 bounding box (scaled by `size`).
 * Features wooden barrel shell, upper & lower wooden counter-hoops, stretched calfskin drumhead,
 * crisscross tension ropes around the circumference, brass tension lugs, and resting wooden drumsticks.
 */
export const Drum3D: React.FC<{
  size?: [number, number, number];
  color?: string;
}> = ({ size = [0.68, 0.56, 0.68], color = "#9E5C2A" }) => {
  const hoopColor = useMemo(() => shadeHex(color, -26), [color]);
  const ropeColor = "#E6D5B0";
  const headColor = "#F2E6CC";

  return (
    <group scale={size}>
      {/* Main wooden barrel shell */}
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[0.45, 0.45, 0.86, 20]} />
        <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
      </mesh>
      {/* Upper & lower protruding wooden counter-hoops */}
      <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.49, 0.49, 0.13, 20]} />
        <meshToonMaterial gradientMap={toonGradient(3)} color={hoopColor} />
      </mesh>
      <mesh position={[0, -0.42, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.49, 0.49, 0.13, 20]} />
        <meshToonMaterial gradientMap={toonGradient(3)} color={hoopColor} />
      </mesh>
      {/* Stretched pale calfskin drumhead */}
      <mesh position={[0, 0.485, 0]} receiveShadow>
        <cylinderGeometry args={[0.445, 0.445, 0.025, 20]} />
        <meshToonMaterial gradientMap={toonGradient(3)} color={headColor} />
      </mesh>
      {/* 10 crisscross V-laced tension ropes + leather ears around the drum barrel */}
      {Array.from({ length: 10 }, (_, i) => {
        const ang = (i / 10) * Math.PI * 2;
        const r = 0.472;
        return (
          <group key={i} rotation={[0, ang, 0]}>
            <mesh position={[r, 0, 0]} rotation={[0.32, 0, 0]}>
              <cylinderGeometry args={[0.016, 0.016, 0.78, 6]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={ropeColor} />
            </mesh>
            <mesh position={[r, 0, 0]} rotation={[-0.32, 0, 0]}>
              <cylinderGeometry args={[0.016, 0.016, 0.78, 6]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={ropeColor} />
            </mesh>
            {/* Brass lug / leather tension ear */}
            <mesh position={[r + 0.012, -0.02, 0]}>
              <boxGeometry args={[0.03, 0.09, 0.055]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color="#D9A438" />
            </mesh>
          </group>
        );
      })}
      {/* Resting pair of wooden drumsticks across the drumhead */}
      <group position={[0, 0.515, 0]}>
        {([-1, 1] as const).map(side => (
          <group key={side} position={[side * 0.06, 0, 0.04]} rotation={[0, side * 0.42, Math.PI / 2]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.016, 0.022, 0.78, 8]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color="#D8B884" />
            </mesh>
            <mesh position={[0, 0.39, 0]}>
              <sphereGeometry args={[0.03, 8, 8]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color="#F5E6C8" />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
};
