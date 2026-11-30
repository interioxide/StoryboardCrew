import React from "react";
import * as THREE from "three";
import { Box, Cone, Cyl, Sph, type KindProps } from "./prims";

const DARK = "#2B2D34";

let streetGlowTex: THREE.CanvasTexture | null = null;
function getStreetGlowTexture(): THREE.CanvasTexture {
  if (streetGlowTex) return streetGlowTex;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.32, "rgba(255,244,210,0.48)");
    g.addColorStop(1, "rgba(255,220,140,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  streetGlowTex = new THREE.CanvasTexture(c);
  streetGlowTex.colorSpace = THREE.SRGBColorSpace;
  return streetGlowTex;
}

export const Door: React.FC<KindProps> = ({ color = "#2E86C1" }) => (
  <group>
    <Box s={[1.35, 3.1, 0.1]} p={[0, 1.55, 0]} c="#F7F4EC" />
    <Box s={[1.15, 2.95, 0.06]} p={[0, 1.48, 0.04]} c={color} />
    <Box s={[0.8, 0.9, 0.02]} p={[0, 2.2, 0.08]} c={color} />
    <Box s={[0.8, 0.9, 0.02]} p={[0, 0.9, 0.08]} c={color} />
    <Sph rad={0.06} p={[0.42, 1.45, 0.1]} c="#F4B942" seg={10} />
  </group>
);

export const Fence: React.FC<KindProps> = ({ color = "#F7F4EC" }) => (
  <group>
    {Array.from({ length: 8 }, (_, i) => (
      <Box key={i} s={[0.22, 1.3, 0.08]} p={[-1.4 + i * 0.4, 0.65, 0]} c={color} />
    ))}
    <Box s={[3.0, 0.12, 0.06]} p={[0, 0.4, -0.06]} c={color} />
    <Box s={[3.0, 0.12, 0.06]} p={[0, 1.0, -0.06]} c={color} />
  </group>
);

export const Bush: React.FC<KindProps> = ({ color = "#3E9B4F" }) => (
  <group>
    {/* Organic asymmetrical multi-lobe garden shrub */}
    <Sph rad={0.52} p={[-0.44, 0.36, 0.06]} c="#2E7D3B" sc={[1.15, 0.78, 0.95]} seg={10} />
    <Sph rad={0.56} p={[0.38, 0.38, -0.04]} c="#2E7D3B" sc={[1.18, 0.8, 0.95]} seg={10} />
    <Sph rad={0.58} p={[0.0, 0.46, 0.12]} c={color} sc={[1.25, 0.86, 1.0]} seg={10} />
    <Sph rad={0.42} p={[-0.18, 0.66, -0.06]} c="#4BB55D" sc={[1.1, 0.82, 0.92]} seg={10} />
    <Sph rad={0.38} p={[0.24, 0.62, 0.04]} c={color} sc={[1.05, 0.8, 0.9]} seg={10} />
  </group>
);

export const Car: React.FC<KindProps> = ({ color = "#E74C3C" }) => (
  <group>
    <Box s={[4.5, 0.9, 2.2]} p={[0, 0.85, 0]} c={color} />
    <Box s={[2.4, 0.8, 2.0]} p={[-0.2, 1.65, 0]} c={color} />
    <Box s={[2.2, 0.6, 2.02]} p={[-0.2, 1.68, 0]} c="#9FD4F5" />
    {[[-1.45, 1.05], [1.45, 1.05], [-1.45, -1.05], [1.45, -1.05]].map(([x, z]) => (
      <Cyl key={`${x}${z}`} rt={0.42} h={0.3} p={[x!, 0.42, z!]} c={DARK} r={[Math.PI / 2, 0, 0]} seg={16} />
    ))}
    <Box s={[0.1, 0.25, 0.4]} p={[2.26, 0.95, 0.65]} c="#FFF6C8" emissive="#FFF6C8" />
    <Box s={[0.1, 0.25, 0.4]} p={[2.26, 0.95, -0.65]} c="#FFF6C8" emissive="#FFF6C8" />
  </group>
);

export const Streetlight: React.FC<KindProps> = ({ color = DARK }) => (
  <group>
    {/* Cast-iron pedestal base + tapered pole + finial */}
    <Cyl rt={0.18} rb={0.24} h={0.55} p={[0, 0.275, 0]} c={color} seg={12} />
    <Cyl rt={0.15} rb={0.18} h={0.16} p={[0, 0.62, 0]} c={color} seg={12} />
    <Cyl rt={0.075} rb={0.13} h={5.0} p={[0, 3.15, 0]} c={color} seg={12} />
    <Sph rad={0.11} p={[0, 5.7, 0]} c={color} seg={12} />
    {/* Bracket arm + diagonal brace */}
    <Cyl rt={0.05} rb={0.055} h={0.96} p={[0.46, 5.56, 0]} c={color} r={[0, 0, Math.PI / 2 - 0.12]} seg={10} />
    <Cyl rt={0.032} rb={0.032} h={0.72} p={[0.32, 5.26, 0]} c={color} r={[0, 0, -Math.PI / 4]} seg={8} />
    {/* Sculpted metal reflector hood */}
    <Cone rad={0.34} h={0.22} p={[0.92, 5.54, 0]} c={color} seg={16} />
    <Cyl rt={0.34} rb={0.36} h={0.05} p={[0.92, 5.42, 0]} c={color} seg={16} />
  </group>
);

/** Un-inked 3D glowing bulb, halo sprite, volumetric light cone, ground pool, and pointLight for Streetlight. */
export const StreetlightLightEffect: React.FC = () => {
  const glow = getStreetGlowTexture();
  return (
    <group>
      {/* Glowing 3D spherical glass bulb tucked under the reflector hood */}
      <mesh position={[0.92, 5.33, 0]}>
        <sphereGeometry args={[0.14, 16, 12]} />
        <meshBasicMaterial color="#FFFBE6" />
      </mesh>
      {/* Soft additive radial glow halo around the bulb */}
      <sprite position={[0.92, 5.32, 0]} scale={[1.85, 1.85, 1]}>
        <spriteMaterial
          map={glow}
          color="#FFD98A"
          transparent
          opacity={0.78}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          fog={false}
        />
      </sprite>
      {/* Soft 3D volumetric downward light cone */}
      <mesh position={[0.92, 2.74, 0]}>
        <coneGeometry args={[1.75, 5.18, 24, 1, true]} />
        <meshBasicMaterial
          color="#FFE29A"
          transparent
          opacity={0.085}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Warm pool of light on the pavement below */}
      <mesh position={[0.92, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.85, 32]} />
        <meshBasicMaterial
          map={glow}
          color="#FFD98A"
          transparent
          opacity={0.36}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      {/* Real 3D point light illuminating nearby characters & street */}
      <pointLight position={[0.92, 5.2, 0]} color="#FFD98A" intensity={3.2} distance={10} decay={1.6} />
    </group>
  );
};
