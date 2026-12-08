import React, { useMemo } from "react";
import * as THREE from "three";
import type { Prop3dSpec, SpacePropType } from "../../src/script/scriptJson.js";
import {
  getAccretionDiskTexture,
  getCometTailTexture,
  getEarthCloudsTexture,
  getMoonSurfaceTexture,
  getNebulaPuffTexture,
  getPlanetaryRingTexture,
  getPlanetTexture,
  getSolarPanelTexture,
  getSunSurfaceTexture,
  type PlanetStyle,
} from "./spaceMaterials";

const SPACE_PROP_SET = new Set<string>([
  "planet",
  "sun",
  "moon",
  "black-hole",
  "asteroid",
  "comet",
  "nebula-cloud",
  "spaceship",
  "space-station",
] satisfies readonly SpacePropType[]);

export function isSpaceProp(type: Prop3dSpec["type"]): boolean {
  return SPACE_PROP_SET.has(type);
}

/** Cached deterministically displaced craggy asteroid geometry (realistic faceted rock). */
let cachedAsteroidGeo: THREE.BufferGeometry | null = null;
function getCraggyAsteroidGeo(): THREE.BufferGeometry {
  if (cachedAsteroidGeo) return cachedAsteroidGeo;
  const g = new THREE.IcosahedronGeometry(0.56, 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const d1 = Math.sin(x * 6.3 + y * 4.1) * Math.cos(z * 5.7);
    const d2 = Math.sin(y * 11.2 - z * 8.4) * 0.4;
    const scale = 1 + d1 * 0.16 + d2 * 0.08;
    pos.setXYZ(i, x * scale * 1.18, y * scale * 0.86, z * scale);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  cachedAsteroidGeo = g;
  return g;
}

/**
 * Realistic cinematic outer-space & cosmic 3D props:
 * planets (fBm continents/clouds/atmospheres/rings), boiling suns, cratered moons,
 * Gargantua-style black holes, craggy asteroids, feathered comets, nebulae,
 * metallic spaceships, and solar-array space stations.
 */
export const SpaceProp3D: React.FC<{ prop: Prop3dSpec; tSec: number }> = ({ prop, tSec }) => {
  const c = prop.color;
  const seed = prop.x * 1.9 + prop.z * 2.1 + (prop.y ?? 0) * 1.3;
  const driftY = Math.sin(tSec * 1.1 + seed) * 0.1;

  const planetStyle: PlanetStyle = prop.planetStyle ?? (prop.hasRing ? "ringed" : "earth");
  const planetTex = useMemo(
    () => (prop.type === "planet" ? getPlanetTexture(planetStyle, c) : null),
    [prop.type, planetStyle, c],
  );
  const earthCloudsTex = useMemo(
    () => (prop.type === "planet" && planetStyle === "earth" ? getEarthCloudsTexture() : null),
    [prop.type, planetStyle],
  );
  const ringTex = useMemo(
    () => (prop.type === "planet" && (prop.hasRing ?? planetStyle === "ringed") ? getPlanetaryRingTexture() : null),
    [prop.type, prop.hasRing, planetStyle],
  );
  const moonTex = useMemo(
    () => (prop.type === "moon" ? getMoonSurfaceTexture(c ?? "#CBD5E1") : null),
    [prop.type, c],
  );
  const sunTex = useMemo(
    () => (prop.type === "sun" ? getSunSurfaceTexture(c ?? "#F59E0B") : null),
    [prop.type, c],
  );
  const accretionTex = useMemo(
    () => (prop.type === "black-hole" ? getAccretionDiskTexture(c ?? "#F97316") : null),
    [prop.type, c],
  );
  const cometTailTex = useMemo(
    () => (prop.type === "comet" ? getCometTailTexture(c ?? "#38BDF8") : null),
    [prop.type, c],
  );
  const solarPanelTex = useMemo(
    () => (prop.type === "space-station" ? getSolarPanelTexture() : null),
    [prop.type],
  );
  const nebulaTexA = useMemo(
    () =>
      prop.type === "nebula-cloud" || prop.type === "sun" || prop.type === "black-hole" || prop.type === "comet" || prop.type === "spaceship"
        ? getNebulaPuffTexture(
            c ?? (prop.type === "sun" ? "#F59E0B" : prop.type === "black-hole" ? "#F97316" : prop.type === "comet" || prop.type === "spaceship" ? "#38BDF8" : "#A855F7"),
          )
        : null,
    [prop.type, c],
  );
  const nebulaTexB = useMemo(
    () => (prop.type === "nebula-cloud" ? getNebulaPuffTexture("#38BDF8") : null),
    [prop.type],
  );

  if (prop.type === "planet") {
    const showRing = prop.hasRing ?? planetStyle === "ringed";
    const atmoCol =
      planetStyle === "mars"
        ? "#FB923C"
        : planetStyle === "gas-giant" || planetStyle === "ringed"
          ? "#FDE68A"
          : planetStyle === "exoplanet"
            ? (c ?? "#C084FC")
            : "#38BDF8";
    return (
      <group position={[0, 1.45 + driftY * 0.6, 0]} rotation={[0.16, 0, -0.18]}>
        {/* Realistic shaded planetary sphere (no cartoon black outline) */}
        <mesh rotation={[0, tSec * 0.22 + seed, 0]} castShadow receiveShadow>
          <sphereGeometry args={[0.92, 36, 26]} />
          <meshStandardMaterial
            color={planetTex ? "#FFFFFF" : (c ?? "#1D4ED8")}
            map={planetTex ?? undefined}
            roughness={planetStyle === "earth" ? 0.62 : planetStyle === "ice" ? 0.35 : 0.78}
            metalness={0.04}
          />
        </mesh>
        {/* Separate slightly faster rotating cloud sphere on Earth */}
        {earthCloudsTex && (
          <mesh rotation={[0, tSec * 0.29 + seed + 0.4, 0]}>
            <sphereGeometry args={[0.938, 32, 22]} />
            <meshStandardMaterial
              map={earthCloudsTex}
              transparent
              opacity={0.78}
              roughness={0.85}
              depthWrite={false}
            />
          </mesh>
        )}
        {/* Soft Rayleigh atmospheric rim halo (two subtle additive shells) */}
        <mesh>
          <sphereGeometry args={[0.975, 28, 20]} />
          <meshBasicMaterial color={atmoCol} transparent opacity={0.18} side={THREE.BackSide} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh>
          <sphereGeometry args={[1.03, 28, 20]} />
          <meshBasicMaterial color={atmoCol} transparent opacity={0.08} side={THREE.BackSide} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        {/* Detailed Saturn-style multi-ringlet planetary ring with Cassini division */}
        {showRing && (
          <mesh rotation={[Math.PI * 0.42, 0.1, 0]}>
            <planeGeometry args={[3.9, 3.9]} />
            <meshBasicMaterial
              map={ringTex ?? undefined}
              color={ringTex ? "#FFFFFF" : "#E9D5A1"}
              transparent
              opacity={0.92}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        )}
      </group>
    );
  }

  if (prop.type === "sun") {
    const pulse = 1 + Math.sin(tSec * 2.4 + seed) * 0.03;
    const sunCol = c ?? "#F59E0B";
    return (
      <group position={[0, 1.6 + driftY * 0.4, 0]}>
        <mesh rotation={[0, tSec * 0.14 + seed, 0]} scale={[pulse, pulse, pulse]}>
          <sphereGeometry args={[1.05, 36, 26]} />
          <meshBasicMaterial color={sunTex ? "#FFFFFF" : sunCol} map={sunTex ?? undefined} />
        </mesh>
        {/* Layered volumetric solar corona sprites (hot inner glow + warm atmospheric corona) */}
        {nebulaTexA && (
          <>
            <sprite scale={[3.0 * pulse, 3.0 * pulse, 1]}>
              <spriteMaterial map={nebulaTexA} color="#FEF9C3" transparent opacity={0.72} blending={THREE.AdditiveBlending} depthWrite={false} />
            </sprite>
            <sprite scale={[4.8 * pulse, 4.8 * pulse, 1]}>
              <spriteMaterial map={nebulaTexA} color="#F59E0B" transparent opacity={0.42} blending={THREE.AdditiveBlending} depthWrite={false} />
            </sprite>
          </>
        )}
        <pointLight position={[0, 0, 0.8]} intensity={2.2} distance={30} color="#FEF3C7" />
      </group>
    );
  }

  if (prop.type === "moon") {
    return (
      <group position={[0, 1.45 + driftY * 0.7, 0]} rotation={[0.1, tSec * 0.16 + seed, 0.08]}>
        <mesh castShadow receiveShadow>
          <sphereGeometry args={[0.72, 32, 24]} />
          <meshStandardMaterial
            color={moonTex ? "#FFFFFF" : (c ?? "#CBD5E1")}
            map={moonTex ?? undefined}
            bumpMap={moonTex ?? undefined}
            bumpScale={0.035}
            roughness={0.92}
            metalness={0.02}
          />
        </mesh>
      </group>
    );
  }

  if (prop.type === "black-hole") {
    const diskCol = c ?? "#F97316";
    const spin = tSec * 0.65 + seed;
    return (
      <group position={[0, 1.55 + driftY * 0.4, 0]} rotation={[0.24, 0, -0.18]}>
        {/* Pitch-black event horizon shadow */}
        <mesh>
          <sphereGeometry args={[0.62, 32, 24]} />
          <meshBasicMaterial color="#000000" />
        </mesh>
        {/* Razor-thin glowing gravitational photon ring */}
        <mesh>
          <torusGeometry args={[0.64, 0.018, 12, 48]} />
          <meshBasicMaterial color="#FFFBEB" transparent opacity={0.92} />
        </mesh>
        {/* Gravitationally lensed upper/lower plasma halo behind the shadow */}
        <mesh position={[0, 0, -0.06]} rotation={[0, 0, -spin * 0.4]}>
          <planeGeometry args={[2.55, 2.55]} />
          <meshBasicMaterial
            map={accretionTex ?? undefined}
            color="#FFFFFF"
            transparent
            opacity={0.78}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        {/* Spinning equatorial filamentary plasma accretion disk */}
        <mesh rotation={[Math.PI * 0.46, 0, spin]}>
          <planeGeometry args={[4.6, 4.6]} />
          <meshBasicMaterial
            map={accretionTex ?? undefined}
            color="#FFFFFF"
            transparent
            opacity={0.95}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        {/* Soft additive ambient glow */}
        {nebulaTexA && (
          <sprite scale={[3.8, 3.8, 1]}>
            <spriteMaterial map={nebulaTexA} color={diskCol} transparent opacity={0.32} blending={THREE.AdditiveBlending} depthWrite={false} />
          </sprite>
        )}
      </group>
    );
  }

  if (prop.type === "asteroid") {
    const rockCol = c ?? "#78716C";
    const geo = getCraggyAsteroidGeo();
    return (
      <group
        position={[0, 1.4 + driftY, 0]}
        rotation={[tSec * 0.32 + seed, tSec * 0.48 + seed, tSec * 0.2]}
      >
        <mesh geometry={geo} castShadow receiveShadow>
          <meshStandardMaterial
            color={rockCol}
            map={moonTex ?? undefined}
            roughness={0.94}
            metalness={0.08}
            flatShading
          />
        </mesh>
        {/* Orbiting craggy debris fragments */}
        {[
          [0.95, 0.32, 0.24, 0.28],
          [-0.88, -0.28, 0.36, 0.22],
          [0.35, -0.7, -0.45, 0.18],
        ].map(([ax, ay, az, sc], i) => (
          <mesh key={i} geometry={geo} position={[ax!, ay!, az!]} scale={sc!} rotation={[tSec + i, i * 1.4, 0]}>
            <meshStandardMaterial color="#8C857B" roughness={0.92} metalness={0.08} flatShading />
          </mesh>
        ))}
      </group>
    );
  }

  if (prop.type === "comet") {
    const pulse = 1 + Math.sin(tSec * 4.5 + seed) * 0.06;
    const geo = getCraggyAsteroidGeo();
    return (
      <group position={[0, 1.5 + driftY, 0]} rotation={[0, 0, -0.32]}>
        {/* Icy craggy nucleus */}
        <mesh geometry={geo} scale={0.44} rotation={[tSec * 0.6, tSec * 0.4, 0]}>
          <meshStandardMaterial color="#E0F2FE" emissive="#7DD3FC" emissiveIntensity={0.45} roughness={0.6} />
        </mesh>
        {/* Glowing gaseous coma */}
        {nebulaTexA && (
          <sprite scale={[1.45 * pulse, 1.45 * pulse, 1]}>
            <spriteMaterial map={nebulaTexA} color="#E0F2FE" transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} />
          </sprite>
        )}
        {/* Feathered translucent ion + dust tail planes (crossed for 3D volume) */}
        <mesh position={[1.45, 0, 0]}>
          <planeGeometry args={[3.0, 0.95]} />
          <meshBasicMaterial
            map={cometTailTex ?? undefined}
            transparent
            opacity={0.88}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[1.45, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[3.0, 0.95]} />
          <meshBasicMaterial
            map={cometTailTex ?? undefined}
            transparent
            opacity={0.65}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      </group>
    );
  }

  if (prop.type === "nebula-cloud") {
    const colA = c ?? "#A855F7";
    const breathe = 1 + Math.sin(tSec * 0.7 + seed) * 0.04;
    return (
      <group position={[0, 1.6 + driftY * 0.4, 0]} scale={[breathe, breathe, 1]}>
        {nebulaTexA && (
          <>
            <sprite position={[-0.8, 0.28, 0]} scale={[3.8, 2.8, 1]}>
              <spriteMaterial map={nebulaTexA} color={colA} transparent opacity={0.46} blending={THREE.AdditiveBlending} depthWrite={false} />
            </sprite>
            <sprite position={[0.75, -0.22, -0.3]} scale={[3.4, 2.6, 1]}>
              <spriteMaterial map={nebulaTexA} color="#EC4899" transparent opacity={0.38} blending={THREE.AdditiveBlending} depthWrite={false} />
            </sprite>
          </>
        )}
        {nebulaTexB && (
          <sprite position={[0.1, 0.4, 0.2]} scale={[3.2, 2.4, 1]}>
            <spriteMaterial map={nebulaTexB} color="#38BDF8" transparent opacity={0.36} blending={THREE.AdditiveBlending} depthWrite={false} />
          </sprite>
        )}
        {/* Pinpoint newborn stars sparkling inside the nebula */}
        {[[-0.45, 0.18, 0.3], [0.35, -0.1, 0.25], [0.05, 0.45, 0.15], [-0.15, -0.35, 0.2]].map(([sx, sy, sz], i) => {
          const tw = 0.55 + 0.45 * Math.sin(tSec * 4 + i * 2.1 + seed);
          return (
            <mesh key={i} position={[sx!, sy!, sz!]}>
              <sphereGeometry args={[0.032 * tw, 8, 8]} />
              <meshBasicMaterial color="#FEF9C3" transparent opacity={tw} />
            </mesh>
          );
        })}
      </group>
    );
  }

  if (prop.type === "spaceship") {
    const hullCol = c ?? "#E2E8F0";
    const bank = Math.sin(tSec * 1.4 + seed) * 0.1;
    const plume = 0.85 + Math.sin(tSec * 18) * 0.16;
    return (
      <group position={[0, 1.45 + driftY, 0]} rotation={[0.08, 0, bank]}>
        {/* Metallic-ceramic aerodynamic fuselage */}
        <mesh rotation={[0, 0, -Math.PI / 2]} scale={[0.72, 1, 1.05]} castShadow receiveShadow>
          <cylinderGeometry args={[0.13, 0.36, 1.9, 24]} />
          <meshStandardMaterial color={hullCol} roughness={0.32} metalness={0.52} />
        </mesh>
        {/* Thermal-shield dark underbelly spine */}
        <mesh position={[-0.04, -0.16, 0]} rotation={[0, 0, -Math.PI / 2]} scale={[0.45, 1, 0.85]}>
          <cylinderGeometry args={[0.12, 0.34, 1.82, 16]} />
          <meshStandardMaterial color="#1E293B" roughness={0.55} metalness={0.35} />
        </mesh>
        {/* Nose cone */}
        <mesh position={[1.2, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <coneGeometry args={[0.14, 0.54, 20]} />
          <meshStandardMaterial color="#334155" roughness={0.28} metalness={0.62} />
        </mesh>
        {/* Specular tinted glass cockpit canopy */}
        <mesh position={[0.44, 0.21, 0]} scale={[1.55, 0.68, 0.82]}>
          <sphereGeometry args={[0.19, 18, 12]} />
          <meshStandardMaterial color="#0C4A6E" emissive="#0284C7" emissiveIntensity={0.35} roughness={0.1} metalness={0.85} />
        </mesh>
        {/* Swept delta wings + twin engine nacelles */}
        {[-1, 1].map(side => (
          <group key={side}>
            <mesh position={[-0.28, -0.04, side * 0.72]} rotation={[0, side * 0.38, 0]} castShadow>
              <boxGeometry args={[0.88, 0.06, 1.08]} />
              <meshStandardMaterial color="#94A3B8" roughness={0.36} metalness={0.55} />
            </mesh>
            <mesh position={[-0.58, -0.02, side * 0.88]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.11, 0.14, 0.64, 16]} />
              <meshStandardMaterial color="#475569" roughness={0.3} metalness={0.72} />
            </mesh>
            {/* Glowing engine nozzle ring */}
            <mesh position={[-0.91, -0.02, side * 0.88]} rotation={[0, Math.PI / 2, 0]}>
              <ringGeometry args={[0.04, 0.1, 16]} />
              <meshBasicMaterial color="#7DD3FC" side={THREE.DoubleSide} />
            </mesh>
          </group>
        ))}
        {/* Sleek dorsal fin */}
        <mesh position={[-0.64, 0.34, 0]} rotation={[0, 0, 0.36]}>
          <boxGeometry args={[0.52, 0.4, 0.05]} />
          <meshStandardMaterial color="#DC2626" roughness={0.35} metalness={0.35} />
        </mesh>
        {/* Volumetric additive ion engine glows */}
        {[-0.88, 0, 0.88].map((tz, i) => (
          <group key={i} position={[-1.08 - (i === 1 ? 0.12 : 0), -0.02, tz]}>
            <mesh rotation={[0, 0, Math.PI / 2]} scale={[1, plume, 1]}>
              <coneGeometry args={[i === 1 ? 0.18 : 0.1, i === 1 ? 0.85 : 0.6, 14]} />
              <meshBasicMaterial color="#38BDF8" transparent opacity={0.62} blending={THREE.AdditiveBlending} depthWrite={false} />
            </mesh>
            {nebulaTexA && (
              <sprite position={[0.14, 0, 0]} scale={[i === 1 ? 0.85 : 0.55, i === 1 ? 0.85 : 0.55, 1]}>
                <spriteMaterial map={nebulaTexA} color="#BAE6FD" transparent opacity={0.78} blending={THREE.AdditiveBlending} depthWrite={false} />
              </sprite>
            )}
          </group>
        ))}
      </group>
    );
  }

  if (prop.type === "space-station") {
    const modCol = c ?? "#E2E8F0";
    return (
      <group position={[0, 1.55 + driftY * 0.6, 0]} rotation={[0.24, tSec * 0.18 + seed, 0.14]}>
        {/* Metallic pressurized habitat modules */}
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
          <cylinderGeometry args={[0.21, 0.21, 1.7, 20]} />
          <meshStandardMaterial color={modCol} roughness={0.36} metalness={0.55} />
        </mesh>
        {/* Foil insulation accent bands */}
        {[-0.45, 0.45].map((mx, i) => (
          <mesh key={i} position={[mx, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.225, 0.225, 0.16, 20]} />
            <meshStandardMaterial color="#D97706" roughness={0.32} metalness={0.78} />
          </mesh>
        ))}
        {/* Central docking hub + cupola glass */}
        <mesh>
          <sphereGeometry args={[0.29, 20, 16]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.34} metalness={0.58} />
        </mesh>
        <mesh position={[0, 0, 0.27]}>
          <sphereGeometry args={[0.13, 14, 10]} />
          <meshStandardMaterial color="#0EA5E9" emissive="#38BDF8" emissiveIntensity={0.45} roughness={0.1} metalness={0.85} />
        </mesh>
        {/* Main truss backbone */}
        <mesh>
          <boxGeometry args={[0.1, 2.75, 0.1]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.42} metalness={0.65} />
        </mesh>
        {/* 4 Photovoltaic solar-array wings with detailed cell grid texture */}
        {[
          [-0.6, 0.96],
          [0.6, 0.96],
          [-0.6, -0.96],
          [0.6, -0.96],
        ].map(([sx, sy], i) => (
          <mesh key={i} position={[sx!, sy!, 0]}>
            <boxGeometry args={[0.96, 0.44, 0.025]} />
            <meshStandardMaterial
              color={solarPanelTex ? "#FFFFFF" : "#1D4ED8"}
              map={solarPanelTex ?? undefined}
              roughness={0.22}
              metalness={0.68}
            />
          </mesh>
        ))}
      </group>
    );
  }

  return null;
};
