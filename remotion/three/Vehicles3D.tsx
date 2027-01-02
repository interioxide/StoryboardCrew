import React from "react";
import * as THREE from "three";
import { VEHICLE_SPECS } from "../lib/dressing";
import { Inked } from "./Inked";
import { SurfaceMaterial } from "./materials";
import { RealisticVehicle } from "./realistic/Vehicles";
import { useRenderStyle } from "./RenderStyleContext";
import { Box, Cyl, Sph } from "./dressing/prims";

const DARK = "#2B2D34";

let sedanBodyGeoCache: THREE.ExtrudeGeometry | null = null;
function getSedanBodyGeo(): THREE.ExtrudeGeometry {
  if (sedanBodyGeoCache) return sedanBodyGeoCache;
  const s = new THREE.Shape();
  s.moveTo(-2.22, 0.42);
  s.lineTo(2.22, 0.42);
  s.quadraticCurveTo(2.34, 0.44, 2.34, 0.64);
  s.lineTo(2.3, 0.94);
  s.quadraticCurveTo(2.26, 1.08, 2.02, 1.12);
  s.lineTo(1.16, 1.18);
  s.quadraticCurveTo(0.96, 1.22, 0.56, 1.72);
  s.quadraticCurveTo(0.38, 1.88, 0.05, 1.88);
  s.lineTo(-0.68, 1.88);
  s.quadraticCurveTo(-0.98, 1.88, -1.42, 1.24);
  s.lineTo(-2.06, 1.18);
  s.quadraticCurveTo(-2.28, 1.14, -2.32, 0.96);
  s.lineTo(-2.34, 0.62);
  s.quadraticCurveTo(-2.34, 0.44, -2.22, 0.42);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 2.0, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 3 });
  geo.translate(0, 0, -1.0);
  sedanBodyGeoCache = geo;
  return geo;
}

let sedanGlassGeoCache: THREE.ExtrudeGeometry | null = null;
function getSedanGlassGeo(): THREE.ExtrudeGeometry {
  if (sedanGlassGeoCache) return sedanGlassGeoCache;
  const s = new THREE.Shape();
  s.moveTo(0.94, 1.24);
  s.lineTo(0.5, 1.74);
  s.lineTo(-0.68, 1.74);
  s.lineTo(-1.18, 1.26);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 2.22, bevelEnabled: false });
  geo.translate(0, 0, -1.11);
  sedanGlassGeoCache = geo;
  return geo;
}

let sedanFrameGeoCache: THREE.ExtrudeGeometry | null = null;
function getSedanFrameGeo(): THREE.ExtrudeGeometry {
  if (sedanFrameGeoCache) return sedanFrameGeoCache;
  const s = new THREE.Shape();
  s.moveTo(1.02, 1.2);
  s.lineTo(0.54, 1.79);
  s.lineTo(-0.72, 1.79);
  s.lineTo(-1.26, 1.22);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 2.18, bevelEnabled: false });
  geo.translate(0, 0, -1.09);
  sedanFrameGeoCache = geo;
  return geo;
}

/** Realistic sculpted sedan car with wheel arches, multi-spoke alloy rims, projector headlights, grille, mirrors, and exhaust. */
const DrawnCar: React.FC<{ color?: string }> = ({ color = "#E74C3C" }) => {
  const bodyGeo = getSedanBodyGeo();
  const glassGeo = getSedanGlassGeo();
  const frameGeo = getSedanFrameGeo();
  const r = VEHICLE_SPECS.sedan.wheelRadius;
  return (
    <group>
      {/* Sculpted curved & beveled sedan body */}
      <Inked thickness={0.03}>
        <mesh geometry={bodyGeo} castShadow receiveShadow>
          <SurfaceMaterial kind="metal" color={color} roughness={0.28} />
        </mesh>
      </Inked>
      {/* Window trim frame + tinted cabin glass */}
      <mesh geometry={frameGeo}>
        <meshBasicMaterial color="#1E293B" />
      </mesh>
      <mesh geometry={glassGeo}>
        <SurfaceMaterial kind="glass" color="#BAE6FD" />
      </mesh>
      {/* Sloped front & rear windshield panes + windshield wipers */}
      <Box s={[0.06, 0.72, 1.72]} p={[0.74, 1.44, 0]} c="#BAE6FD" r={[0, 0, 0.78]} />
      <Box s={[0.04, 0.03, 0.56]} p={[0.98, 1.23, 0.34]} c="#1E293B" r={[0.14, 0, 0.72]} />
      <Box s={[0.04, 0.03, 0.56]} p={[0.98, 1.23, -0.34]} c="#1E293B" r={[0.14, 0, 0.72]} />
      <Box s={[0.06, 0.7, 1.72]} p={[-1.2, 1.45, 0]} c="#BAE6FD" r={[0, 0, -0.78]} />
      {/* A / B / C cabin pillars */}
      <Box s={[0.12, 0.56, 2.25]} p={[-0.22, 1.44, 0]} c={color} />
      <Box s={[0.09, 0.62, 2.22]} p={[0.68, 1.46, 0]} c={color} r={[0, 0, 0.72]} />
      <Box s={[0.14, 0.62, 2.22]} p={[-1.08, 1.46, 0]} c={color} r={[0, 0, -0.68]} />
      {/* Sculpted bumpers + front lower air intake */}
      <Box s={[0.2, 0.24, 2.18]} p={[2.32, 0.52, 0]} c="#334155" />
      <Box s={[0.22, 0.08, 2.12]} p={[2.33, 0.44, 0]} c="#CBD5E1" />
      <Box s={[0.2, 0.24, 2.18]} p={[-2.32, 0.52, 0]} c="#334155" />
      <Box s={[0.22, 0.08, 2.12]} p={[-2.33, 0.44, 0]} c="#CBD5E1" />
      {/* Multi-slat front radiator grille + center emblem */}
      <Box s={[0.1, 0.32, 0.96]} p={[2.31, 0.82, 0]} c="#0F172A" />
      {([0.74, 0.82, 0.9] as const).map((gy, gi) => (
        <Box key={`gr-${gi}`} s={[0.12, 0.032, 0.88]} p={[2.32, gy, 0]} c="#CBD5E1" />
      ))}
      <Cyl rt={0.07} h={0.14} p={[2.33, 0.82, 0]} c="#E2E8F0" r={[0, 0, Math.PI / 2]} seg={12} />
      {/* Recessed headlights with housing bezel + amber turn signals */}
      {([0.74, -0.74] as const).map((hz, i) => (
        <group key={`hl-${i}`}>
          <Box s={[0.1, 0.26, 0.42]} p={[2.29, 0.86, hz]} c="#1E293B" />
          <Box s={[0.12, 0.2, 0.34]} p={[2.31, 0.86, hz]} c="#FFF6C8" emissive="#FFF6C8" />
          <Box s={[0.12, 0.14, 0.16]} p={[2.29, 0.86, hz > 0 ? 0.98 : -0.98]} c="#F59E0B" />
        </group>
      ))}
      {/* Rear taillights + red reflector strip + license plate + twin chrome exhaust tips */}
      {([0.74, -0.74] as const).map((tz, i) => (
        <group key={`tl-${i}`}>
          <Box s={[0.1, 0.26, 0.42]} p={[-2.29, 0.88, tz]} c="#1E293B" />
          <Box s={[0.12, 0.2, 0.36]} p={[-2.31, 0.88, tz]} c="#EF4444" emissive="#DC2626" />
        </group>
      ))}
      <Box s={[0.09, 0.06, 1.12]} p={[-2.31, 0.88, 0]} c="#B91C1C" />
      <Box s={[0.08, 0.2, 0.52]} p={[-2.32, 0.72, 0]} c="#F8FAFC" />
      <Cyl rt={0.055} h={0.22} p={[-2.35, 0.42, 0.56]} c="#CBD5E1" r={[0, 0, Math.PI / 2]} seg={10} />
      <Cyl rt={0.055} h={0.22} p={[-2.35, 0.42, -0.56]} c="#CBD5E1" r={[0, 0, Math.PI / 2]} seg={10} />
      {/* Side-view mirrors + beltline molding + chrome door handles */}
      {([1.14, -1.14] as const).map((mz, i) => (
        <group key={`sm-${i}`}>
          <Box s={[0.08, 0.08, 0.16]} p={[0.74, 1.2, mz > 0 ? 1.05 : -1.05]} c="#1E293B" />
          <Box s={[0.16, 0.14, 0.22]} p={[0.72, 1.25, mz]} c={color} />
          <Box s={[2.28, 0.04, 0.04]} p={[-0.1, 0.84, mz > 0 ? 1.07 : -1.07]} c="#334155" />
          <Box s={[0.24, 0.05, 0.06]} p={[0.0, 0.99, mz > 0 ? 1.07 : -1.07]} c="#CBD5E1" />
          <Box s={[0.24, 0.05, 0.06]} p={[-0.86, 0.99, mz > 0 ? 1.07 : -1.07]} c="#CBD5E1" />
        </group>
      ))}
      {/* Undercarriage rocker skirt */}
      <Box s={[3.7, 0.14, 1.98]} p={[0, 0.34, 0]} c="#1E293B" />
      {/* Sculpted wheel arches + grounded tires (bottom at y = 0) + multi-spoke alloy rims + brake hubs */}
      {[[-1.4, 1.02], [1.4, 1.02], [-1.4, -1.02], [1.4, -1.02]].map(([wx, wz]) => (
        <group key={`${wx}${wz}`} position={[wx!, r, wz!]}>
          {/* Dark wheel-well recess */}
          <Cyl rt={r + 0.06} h={0.26} p={[0, 0.05, wz! > 0 ? -0.05 : 0.05]} c="#0F172A" r={[Math.PI / 2, 0, 0]} seg={16} />
          {/* Rubber tire */}
          <Cyl rt={r} h={0.32} p={[0, 0, 0]} c={DARK} r={[Math.PI / 2, 0, 0]} seg={20} />
          {/* Alloy wheel rim + dark inner barrel + 5 spokes + center cap */}
          <Cyl rt={0.28} h={0.34} p={[0, 0, 0]} c="#CBD5E1" r={[Math.PI / 2, 0, 0]} seg={16} />
          <Cyl rt={0.22} h={0.35} p={[0, 0, 0]} c="#334155" r={[Math.PI / 2, 0, 0]} seg={14} />
          {[0, 1, 2, 3, 4].map(si => (
            <Box key={si} s={[0.42, 0.055, 0.36]} p={[0, 0, 0]} c="#E2E8F0" r={[0, 0, (si * Math.PI) / 5]} />
          ))}
          <Cyl rt={0.09} h={0.37} p={[0, 0, 0]} c="#64748B" r={[Math.PI / 2, 0, 0]} seg={10} />
        </group>
      ))}
    </group>
  );
};

/** A sedan, rebuilt in full in the realistic look. */
export const SedanCar3D: React.FC<{ color?: string; far?: boolean }> = ({ color, far }) =>
  useRenderStyle().look === "realistic" ? <RealisticVehicle kind="car" color={color} {...(far ? { far } : {})} /> : <DrawnCar {...(color ? { color } : {})} />;

/** Realistic sculpted two-wheel motorcycle grounded at y = 0 (oriented facing +X). */
const DrawnMotorcycle: React.FC<{ color?: string }> = ({ color = "#DC2626" }) => {
  const r = VEHICLE_SPECS.motorcycle.wheelRadius;
  return (
    <group>
      {/* Front & rear grounded rubber tires + spoked alloy rims + brake rotors (bottom at y = 0) */}
      {([-0.82, 0.84] as const).map((wx, wi) => (
        <group key={`mw-${wi}`} position={[wx, r, 0]}>
          <Cyl rt={r} h={0.18} p={[0, 0, 0]} c={DARK} r={[Math.PI / 2, 0, 0]} seg={20} />
          <Cyl rt={0.28} h={0.19} p={[0, 0, 0]} c="#CBD5E1" r={[Math.PI / 2, 0, 0]} seg={16} />
          <Cyl rt={0.23} h={0.2} p={[0, 0, 0]} c="#1E293B" r={[Math.PI / 2, 0, 0]} seg={14} />
          {[0, 1, 2, 3, 4].map(si => (
            <Box key={si} s={[0.48, 0.036, 0.21]} p={[0, 0, 0]} c="#E2E8F0" r={[0, 0, (si * Math.PI) / 5]} />
          ))}
          <Cyl rt={0.08} h={0.23} p={[0, 0, 0]} c="#64748B" r={[Math.PI / 2, 0, 0]} seg={10} />
        </group>
      ))}

      {/* Angled chrome telescopic front forks + triple-tree clamp */}
      {([-0.14, 0.14] as const).map((fz, fi) => (
        <Cyl key={`fk-${fi}`} rt={0.036} rb={0.04} h={0.86} p={[0.68, 0.78, fz]} c="#CBD5E1" r={[0, 0, 0.36]} seg={10} />
      ))}
      <Box s={[0.14, 0.08, 0.36]} p={[0.56, 1.08, 0]} c="#334155" r={[0, 0, 0.36]} />

      {/* Curved front mudguard fender */}
      <Box s={[0.42, 0.07, 0.22]} p={[0.8, 0.86, 0]} c={color} r={[0, 0, -0.22]} />

      {/* Swept handlebars + rubber grips + twin rear-view mirrors */}
      <Cyl rt={0.028} h={0.78} p={[0.48, 1.18, 0]} c="#94A3B8" r={[Math.PI / 2, 0, 0]} seg={10} />
      {([-0.34, 0.34] as const).map((gz, gi) => (
        <group key={`hb-${gi}`}>
          <Cyl rt={0.038} h={0.18} p={[0.48, 1.18, gz]} c="#1E293B" r={[Math.PI / 2, 0, 0]} seg={10} />
          <Cyl rt={0.014} h={0.18} p={[0.5, 1.28, gz * 0.78]} c="#94A3B8" r={[gz > 0 ? -0.25 : 0.25, 0, 0]} seg={8} />
          <Box s={[0.06, 0.09, 0.13]} p={[0.5, 1.36, gz * 0.88]} c="#1E293B" />
        </group>
      ))}

      {/* Round glowing headlight + chrome bezel + front amber turn signals */}
      <Cyl rt={0.13} h={0.14} p={[0.72, 1.08, 0]} c="#334155" r={[0, 0, Math.PI / 2]} seg={14} />
      <mesh position={[0.74, 1.08, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.1, 0.1, 0.15, 14]} />
        <meshStandardMaterial color="#FFF6C8" emissive="#FFF6C8" emissiveIntensity={0.6} />
      </mesh>
      {([-0.18, 0.18] as const).map((tz, ti) => (
        <Sph key={`ts-${ti}`} rad={0.045} p={[0.7, 1.04, tz]} c="#F59E0B" seg={10} />
      ))}

      {/* Sculpted teardrop fuel tank */}
      <Sph rad={0.26} p={[0.26, 1.02, 0]} c={color} seg={14} />
      <Box s={[0.58, 0.28, 0.38]} p={[0.22, 0.98, 0]} c={color} r={[0, 0, -0.14]} />
      <Box s={[0.52, 0.06, 0.4]} p={[0.22, 0.96, 0]} c="#F8FAFC" r={[0, 0, -0.14]} />

      {/* Tubular steel chassis + finned metallic engine block */}
      <Box s={[0.64, 0.4, 0.32]} p={[0.04, 0.62, 0]} c="#475569" />
      {[0.54, 0.62, 0.7].map((ey, ei) => (
        <Box key={`fin-${ei}`} s={[0.5, 0.035, 0.36]} p={[0.06, ey, 0]} c="#94A3B8" />
      ))}
      <Cyl rt={0.04} h={0.78} p={[0.38, 0.78, 0]} c="#1E293B" r={[0, 0, -0.42]} seg={8} />

      {/* Contoured step-seat + rear tail fairing */}
      <Box s={[0.72, 0.14, 0.34]} p={[-0.38, 0.9, 0]} c="#1E293B" r={[0, 0, 0.08]} />
      <Box s={[0.42, 0.14, 0.3]} p={[-0.74, 0.95, 0]} c={color} r={[0, 0, 0.16]} />
      <Box s={[0.08, 0.12, 0.2]} p={[-0.96, 0.98, 0]} c="#EF4444" emissive="#DC2626" />
      <Box s={[0.06, 0.14, 0.18]} p={[-0.98, 0.82, 0]} c="#F8FAFC" r={[0, 0, 0.28]} />

      {/* Rear swingarm + twin shock absorbers + angled chrome exhaust muffler */}
      <Box s={[0.76, 0.08, 0.26]} p={[-0.44, 0.44, 0]} c="#334155" />
      {([-0.15, 0.15] as const).map((sz, si) => (
        <Cyl key={`sh-${si}`} rt={0.032} h={0.46} p={[-0.64, 0.68, sz]} c="#94A3B8" r={[0, 0, -0.24]} seg={8} />
      ))}
      <Cyl rt={0.068} rb={0.052} h={0.86} p={[-0.54, 0.44, 0.2]} c="#CBD5E1" r={[0, 0, Math.PI / 2 - 0.14]} seg={12} />
    </group>
  );
};

/** A motorcycle, rebuilt in full in the realistic look. */
export const Motorcycle3D: React.FC<{ color?: string }> = ({ color }) =>
  useRenderStyle().look === "realistic" ? <RealisticVehicle kind="motorcycle" color={color} /> : <DrawnMotorcycle {...(color ? { color } : {})} />;
