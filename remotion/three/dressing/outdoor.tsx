import React from "react";
import * as THREE from "three";
import { Inked } from "../Inked";
import { toonGradient } from "../toon";
import { Box, Cone, Cyl, Sph, type KindProps } from "./prims";

const DARK = "#2B2D34";

/** Sculpted real-world sedan side-profile geometry (sloped hood, raked windshield, curved roof, sloped trunk). */
let sedanBodyGeoCache: THREE.ExtrudeGeometry | null = null;
function getSedanBodyGeo(): THREE.ExtrudeGeometry {
  if (sedanBodyGeoCache) return sedanBodyGeoCache;
  const sh = new THREE.Shape();
  sh.moveTo(-2.22, 0.36);
  sh.lineTo(2.22, 0.36);
  sh.lineTo(2.3, 0.62);
  sh.quadraticCurveTo(2.28, 0.96, 1.98, 1.02); // sculpted front nose
  sh.lineTo(1.06, 1.12); // slightly sloped hood
  sh.lineTo(0.42, 1.72); // raked front windshield A-pillar
  sh.quadraticCurveTo(-0.22, 1.82, -0.88, 1.72); // curved roofline
  sh.lineTo(-1.5, 1.14); // raked rear window C-pillar
  sh.lineTo(-2.14, 1.06); // trunk deck
  sh.quadraticCurveTo(-2.28, 0.98, -2.26, 0.62); // rear bumper curve
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: 1.96,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.98);
  sedanBodyGeoCache = geo;
  return geo;
}

/** Sculpted greenhouse cabin window profile protruding cleanly outside the beveled sedan body (depth 2.22 > body 2.16). */
let sedanGlassGeoCache: THREE.ExtrudeGeometry | null = null;
function getSedanGlassGeo(): THREE.ExtrudeGeometry {
  if (sedanGlassGeoCache) return sedanGlassGeoCache;
  const sh = new THREE.Shape();
  sh.moveTo(-1.32, 1.18);
  sh.lineTo(0.86, 1.16);
  sh.lineTo(0.36, 1.62);
  sh.quadraticCurveTo(-0.22, 1.7, -0.82, 1.62);
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 2.22, bevelEnabled: false });
  geo.translate(0, 0, -1.11);
  sedanGlassGeoCache = geo;
  return geo;
}

/** Dark window-frame surround slightly wider than the glass silhouette, sitting cleanly outside the body bevel. */
let sedanFrameGeoCache: THREE.ExtrudeGeometry | null = null;
function getSedanFrameGeo(): THREE.ExtrudeGeometry {
  if (sedanFrameGeoCache) return sedanFrameGeoCache;
  const sh = new THREE.Shape();
  sh.moveTo(-1.38, 1.15);
  sh.lineTo(0.92, 1.13);
  sh.lineTo(0.39, 1.66);
  sh.quadraticCurveTo(-0.22, 1.74, -0.86, 1.66);
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 2.19, bevelEnabled: false });
  geo.translate(0, 0, -1.095);
  sedanFrameGeoCache = geo;
  return geo;
}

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

export const Car: React.FC<KindProps> = ({ color = "#E74C3C" }) => {
  const bodyGeo = getSedanBodyGeo();
  const glassGeo = getSedanGlassGeo();
  const frameGeo = getSedanFrameGeo();
  return (
    <group>
      {/* Sculpted curved & beveled real-world sedan body */}
      <Inked thickness={0.032}>
        <mesh geometry={bodyGeo} castShadow receiveShadow>
          <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
        </mesh>
      </Inked>
      {/* Crisp dark window frame + bright tinted side/front/rear greenhouse glass clearly visible outside body */}
      <mesh geometry={frameGeo}>
        <meshBasicMaterial color="#1E293B" />
      </mesh>
      <mesh geometry={glassGeo}>
        <meshToonMaterial gradientMap={toonGradient(3)} color="#BAE6FD" />
      </mesh>
      {/* Sloped front & rear windshield glass panes */}
      <Box s={[0.06, 0.72, 1.72]} p={[0.74, 1.44, 0]} c="#BAE6FD" r={[0, 0, 0.78]} />
      <Box s={[0.06, 0.7, 1.72]} p={[-1.2, 1.45, 0]} c="#BAE6FD" r={[0, 0, -0.78]} />
      {/* Center B-pillar window divider */}
      <Box s={[0.12, 0.56, 2.25]} p={[-0.22, 1.42, 0]} c={color} />
      {/* Chrome front & rear bumpers */}
      <Box s={[0.18, 0.22, 2.18]} p={[2.32, 0.52, 0]} c="#CBD5E1" />
      <Box s={[0.18, 0.22, 2.18]} p={[-2.32, 0.52, 0]} c="#CBD5E1" />
      {/* Front radiator grille + chrome emblem bar */}
      <Box s={[0.1, 0.3, 0.92]} p={[2.31, 0.82, 0]} c="#1E293B" />
      <Box s={[0.12, 0.05, 0.84]} p={[2.32, 0.84, 0]} c="#E2E8F0" />
      {/* Twin glowing headlights + amber turn signals */}
      {([0.74, -0.74] as const).map((hz, i) => (
        <group key={`hl-${i}`}>
          <Box s={[0.12, 0.22, 0.36]} p={[2.3, 0.86, hz]} c="#FFF6C8" emissive="#FFF6C8" />
          <Box s={[0.12, 0.14, 0.16]} p={[2.28, 0.86, hz > 0 ? 0.96 : -0.96]} c="#F59E0B" />
        </group>
      ))}
      {/* Rear red taillights + license plate */}
      {([0.74, -0.74] as const).map((tz, i) => (
        <Box key={`tl-${i}`} s={[0.12, 0.22, 0.36]} p={[-2.3, 0.88, tz]} c="#EF4444" emissive="#DC2626" />
      ))}
      <Box s={[0.08, 0.18, 0.48]} p={[-2.31, 0.72, 0]} c="#F8FAFC" />
      {/* Twin side-view mirrors + chrome door handles */}
      {([1.14, -1.14] as const).map((mz, i) => (
        <group key={`sm-${i}`}>
          <Box s={[0.16, 0.14, 0.22]} p={[0.72, 1.24, mz]} c={color} />
          <Box s={[0.24, 0.05, 0.06]} p={[-0.02, 0.98, mz > 0 ? 1.07 : -1.07]} c="#CBD5E1" />
          <Box s={[0.24, 0.05, 0.06]} p={[-0.86, 0.98, mz > 0 ? 1.07 : -1.07]} c="#CBD5E1" />
        </group>
      ))}
      {/* Undercarriage dark rocker skirt */}
      <Box s={[3.6, 0.14, 1.98]} p={[0, 0.34, 0]} c="#1E293B" />
      {/* Detailed wheels: rubber tires + alloy chrome rims + center hub */}
      {[[-1.4, 1.02], [1.4, 1.02], [-1.4, -1.02], [1.4, -1.02]].map(([x, z]) => (
        <group key={`${x}${z}`} position={[x!, 0.44, z!]}>
          <Cyl rt={0.44} h={0.32} p={[0, 0, 0]} c={DARK} r={[Math.PI / 2, 0, 0]} seg={18} />
          <Cyl rt={0.26} h={0.35} p={[0, 0, 0]} c="#CBD5E1" r={[Math.PI / 2, 0, 0]} seg={14} />
          <Cyl rt={0.1} h={0.37} p={[0, 0, 0]} c="#475569" r={[Math.PI / 2, 0, 0]} seg={10} />
        </group>
      ))}
    </group>
  );
};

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
