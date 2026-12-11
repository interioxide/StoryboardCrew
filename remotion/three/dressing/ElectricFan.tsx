import React from "react";
import * as THREE from "three";
import { toonGradient } from "../toon";
import { Box, Cyl, Sph, type KindProps } from "./prims";

const BODY = "#EAE8E1";
const PANEL = "#D5D2CA";
const DARK = "#2B2D34";
const SLATE = "#475569";
const CHROME = "#C4CDD6";
const WIRE_FRONT = "#6B7684";
const WIRE_REAR = "#828E9C";

let cachedBladeGeo: THREE.ExtrudeGeometry | null = null;

/**
 * Classic broad rounded-paddle household fan blade extending along +Y from the hub (r = 0.04)
 * out to r = 0.315 (cleanly inside the 0.37 wire cage). Cached once for fast Remotion frames.
 */
function getFanBladeGeo(): THREE.ExtrudeGeometry {
  if (cachedBladeGeo) return cachedBladeGeo;
  const s = new THREE.Shape();
  s.moveTo(-0.022, 0.038);
  // Leading edge sweeps smoothly outward
  s.bezierCurveTo(-0.055, 0.11, -0.105, 0.21, -0.072, 0.282);
  // Broad rounded outer paddle tip
  s.bezierCurveTo(-0.036, 0.322, 0.058, 0.322, 0.095, 0.272);
  // Trailing edge curves fuller then tapers back to hub root
  s.bezierCurveTo(0.125, 0.215, 0.092, 0.115, 0.028, 0.038);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.01,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.005);
  cachedBladeGeo = geo;
  return geo;
}

const FRONT_RINGS: ReadonlyArray<{ r: number; z: number }> = [
  { r: 0.315, z: 0.024 },
  { r: 0.25, z: 0.042 },
  { r: 0.185, z: 0.056 },
  { r: 0.12, z: 0.067 },
];

const REAR_RINGS: ReadonlyArray<{ r: number; z: number }> = [
  { r: 0.295, z: -0.022 },
  { r: 0.21, z: -0.042 },
  { r: 0.125, z: -0.056 },
];

const FRONT_SPOKE_COUNT = 16;
const REAR_SPOKE_COUNT = 12;

/**
 * Realistic stylized 3D standing pedestal electric fan:
 * - Weighted round base with sloped 4-button speed control panel
 * - Telescoping stand column with height-lock collar & tilt yoke
 * - Gently oscillating head (worldFrame-driven) with rear motor nacelle & oscillation clutch knob
 * - Domed front + rear wire safety cage with outer rim & center brand badge
 * - 3 sculpted pitched paddle blades spinning smoothly inside the cage
 */
export const ElectricFan: React.FC<KindProps> = ({ color = "#2A9D8F", frame = 0, fps = 30 }) => {
  const t = frame / Math.max(1, fps);
  const headYaw = Math.sin(t * 0.85) * 0.36;
  const bladeSpin = -t * 14.0;
  const bladeGeo = getFanBladeGeo();
  const grad = toonGradient(3);

  // Front spoke geometry: from r0=0.078, z0=0.072 to r1=0.368, z1=0.004
  const fDr = 0.368 - 0.078;
  const fDz = 0.004 - 0.072;
  const fLen = Math.hypot(fDr, fDz);
  const fTilt = Math.atan2(fDz, fDr); // tilts spoke backward as it goes radially outward
  const fMidR = (0.078 + 0.368) / 2;
  const fMidZ = (0.072 + 0.004) / 2;

  // Rear spoke geometry: from r0=0.08, z0=-0.062 to r1=0.368, z1=-0.004
  const rDr = 0.368 - 0.08;
  const rDz = -0.004 - -0.062;
  const rLen = Math.hypot(rDr, rDz);
  const rTilt = Math.atan2(rDz, rDr);
  const rMidR = (0.08 + 0.368) / 2;
  const rMidZ = (-0.062 + -0.004) / 2;

  return (
    <group>
      {/* Weighted round pedestal base + dark rubber trim */}
      <Cyl rt={0.295} rb={0.3} h={0.016} p={[0, 0.008, 0]} c={DARK} seg={24} />
      <Cyl rt={0.255} rb={0.29} h={0.056} p={[0, 0.044, 0]} c={BODY} seg={24} />
      <Cyl rt={0.145} rb={0.205} h={0.044} p={[0, 0.09, 0]} c={BODY} seg={24} />

      {/* Sloped front 4-button speed control panel */}
      <group position={[0, 0.084, 0.162]} rotation={[0.26, 0, 0]}>
        <Box s={[0.165, 0.032, 0.096]} p={[0, 0, 0]} c={PANEL} />
        {(["#E05A47", "#F4F3EE", "#B8DDD8", color] as const).map((btnColor, bi) => (
          <mesh key={bi} position={[-0.051 + bi * 0.034, 0.02, 0.005]} userData={{ ink: false }} castShadow>
            <boxGeometry args={[0.022, 0.016, 0.036]} />
            <meshToonMaterial color={btnColor} gradientMap={grad} />
          </mesh>
        ))}
      </group>

      {/* Telescoping stand column: lower plastic sheath + lock collar + chrome inner tube */}
      <Cyl rt={0.04} rb={0.052} h={0.62} p={[0, 0.42, 0]} c={BODY} seg={16} />
      <Cyl rt={0.055} rb={0.055} h={0.068} p={[0, 0.74, 0]} c={SLATE} seg={16} />
      <Cyl rt={0.025} rb={0.025} h={0.58} p={[0, 1.05, 0]} c={CHROME} seg={14} />

      {/* Neck joint + tilt pivot yoke & thumb screw */}
      <Cyl rt={0.042} rb={0.036} h={0.095} p={[0, 1.34, 0]} c={BODY} seg={14} />
      <Box s={[0.058, 0.09, 0.058]} p={[0, 1.41, 0]} c={SLATE} />
      <Cyl rt={0.022} rb={0.022} h={0.1} p={[0, 1.41, 0]} r={[0, 0, Math.PI / 2]} c={DARK} seg={12} />

      {/* Oscillating fan head (slight upward tilt + smooth horizontal sweep) */}
      <group position={[0, 1.48, 0]} rotation={[-0.06, headYaw, 0]}>
        {/* Rear motor housing nacelle + rounded rear dome */}
        <Cyl rt={0.102} rb={0.114} h={0.175} p={[0, 0, -0.075]} r={[Math.PI / 2, 0, 0]} c={BODY} seg={18} />
        <Sph rad={0.102} p={[0, 0, -0.162]} sc={[1, 1, 0.82]} c={BODY} seg={16} />

        {/* Subtle rear motor cooling vent rings */}
        <mesh position={[0, 0, -0.21]} userData={{ ink: false }}>
          <torusGeometry args={[0.068, 0.006, 6, 18]} />
          <meshToonMaterial color={SLATE} gradientMap={grad} />
        </mesh>
        <mesh position={[0, 0, -0.228]} userData={{ ink: false }}>
          <torusGeometry args={[0.04, 0.005, 6, 16]} />
          <meshToonMaterial color={SLATE} gradientMap={grad} />
        </mesh>

        {/* Top oscillation clutch pull-knob */}
        <Cyl rt={0.011} rb={0.011} h={0.068} p={[0, 0.125, -0.105]} c={SLATE} seg={10} />
        <Cyl rt={0.022} rb={0.02} h={0.02} p={[0, 0.162, -0.105]} c={DARK} seg={12} />

        {/* Spinning 3-blade propeller inside the cage */}
        <group position={[0, 0, 0.072]} rotation={[0, 0, bladeSpin]}>
          {/* Center hub & spinner nose cone */}
          <Cyl rt={0.062} rb={0.068} h={0.044} p={[0, 0, 0.004]} r={[Math.PI / 2, 0, 0]} c={color} seg={18} />
          <Sph rad={0.062} p={[0, 0, 0.026]} sc={[1, 1, 0.44]} c={color} seg={14} />
          {[0, 1, 2].map(bi => (
            <group key={bi} rotation={[0, 0, (bi * Math.PI * 2) / 3]}>
              <mesh geometry={bladeGeo} rotation={[0, 0.34, 0]} castShadow receiveShadow>
                <meshToonMaterial color={color} gradientMap={grad} />
              </mesh>
            </group>
          ))}
        </group>

        {/* Wire safety cage (centered at z = 0.075, outer radius = 0.37) */}
        <group position={[0, 0, 0.075]}>
          {/* Solid outer guard rim band (inked for clean circular silhouette) */}
          <mesh castShadow receiveShadow>
            <torusGeometry args={[0.37, 0.016, 10, 36]} />
            <meshToonMaterial color={CHROME} gradientMap={grad} />
          </mesh>

          {/* 4 outer guard rim locking clips */}
          {[0, 1, 2, 3].map(ci => {
            const a = (ci * Math.PI) / 2 + Math.PI / 4;
            return (
              <mesh
                key={ci}
                position={[Math.cos(a) * 0.37, Math.sin(a) * 0.37, 0]}
                rotation={[0, 0, a]}
                userData={{ ink: false }}
              >
                <boxGeometry args={[0.036, 0.028, 0.042]} />
                <meshToonMaterial color={SLATE} gradientMap={grad} />
              </mesh>
            );
          })}

          {/* Front domed wire rings (no heavy ink hull so blades remain clearly visible) */}
          {FRONT_RINGS.map((ring, ri) => (
            <mesh key={`fr-${ri}`} position={[0, 0, ring.z]} userData={{ ink: false }}>
              <torusGeometry args={[ring.r, 0.0055, 6, 28]} />
              <meshToonMaterial color={WIRE_FRONT} gradientMap={grad} />
            </mesh>
          ))}

          {/* Front radial wire spokes */}
          {Array.from({ length: FRONT_SPOKE_COUNT }, (_, si) => {
            const a = (si * Math.PI * 2) / FRONT_SPOKE_COUNT;
            return (
              <group key={`fs-${si}`} rotation={[0, 0, a]}>
                <mesh position={[fMidR, 0, fMidZ]} rotation={[0, -fTilt, Math.PI / 2]} userData={{ ink: false }}>
                  <cylinderGeometry args={[0.0045, 0.0045, fLen, 6]} />
                  <meshToonMaterial color={WIRE_FRONT} gradientMap={grad} />
                </mesh>
              </group>
            );
          })}

          {/* Rear dished wire rings */}
          {REAR_RINGS.map((ring, ri) => (
            <mesh key={`rr-${ri}`} position={[0, 0, ring.z]} userData={{ ink: false }}>
              <torusGeometry args={[ring.r, 0.005, 6, 24]} />
              <meshToonMaterial color={WIRE_REAR} gradientMap={grad} />
            </mesh>
          ))}

          {/* Rear radial wire spokes */}
          {Array.from({ length: REAR_SPOKE_COUNT }, (_, si) => {
            const a = (si * Math.PI * 2) / REAR_SPOKE_COUNT;
            return (
              <group key={`rs-${si}`} rotation={[0, 0, a]}>
                <mesh position={[rMidR, 0, rMidZ]} rotation={[0, -rTilt, Math.PI / 2]} userData={{ ink: false }}>
                  <cylinderGeometry args={[0.0042, 0.0042, rLen, 6]} />
                  <meshToonMaterial color={WIRE_REAR} gradientMap={grad} />
                </mesh>
              </group>
            );
          })}

          {/* Front center brand badge / hub medallion */}
          <Cyl rt={0.084} rb={0.084} h={0.014} p={[0, 0, 0.074]} r={[Math.PI / 2, 0, 0]} c={CHROME} seg={20} />
          <mesh position={[0, 0, 0.076]} rotation={[Math.PI / 2, 0, 0]} userData={{ ink: false }}>
            <cylinderGeometry args={[0.068, 0.068, 0.016, 20]} />
            <meshToonMaterial color={color} gradientMap={grad} />
          </mesh>
          <mesh position={[0, 0, 0.078]} rotation={[Math.PI / 2, 0, 0]} userData={{ ink: false }}>
            <cylinderGeometry args={[0.026, 0.026, 0.018, 16]} />
            <meshToonMaterial color="#F8FAFC" gradientMap={grad} />
          </mesh>
        </group>
      </group>
    </group>
  );
};
