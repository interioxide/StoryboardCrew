import React, { useMemo } from "react";
import * as THREE from "three";
import type { Vfx3dSpec } from "../../src/script/scriptJson.js";
import { easeOut } from "../lib/easing";
import { FLAME_TONGUE_PROFILE, smokePuffOpacity, SPARK_STREAK_PROFILE, TEARDROP_PROFILE, type LathePt } from "../lib/vfxShapes";
import { musicalNoteTexture } from "./FaceFx3D";
import { computeFireLightFlicker, getFireHaloTexture, getFlameTexture, getSmokeWispTexture } from "./fireTextures";
import { useVideoConfig } from "remotion";
import { isRealisticEffect, RealisticEffect } from "./realistic/Effects";
import { useRenderStyle } from "./RenderStyleContext";
import { toonGradient } from "./toon";

const SUSTAINED_KINDS = new Set<Vfx3dSpec["kind"]>(["fire", "smoke", "confetti", "musical-notes", "dust-cloud", "ember-haze"]);
const SUSTAINED_MOTIONS = new Set<NonNullable<Vfx3dSpec["motion"]>>(["rise", "fall", "swirl", "stream"]);

function defaultDurationPct(spec: Vfx3dSpec): number {
  if (spec.kind === "particles") {
    return SUSTAINED_MOTIONS.has(spec.motion ?? "burst") ? 1.0 : 0.3;
  }
  if (spec.kind === "shockwave") return 0.1;
  if (spec.kind === "firework-burst") return 0.72;
  if (spec.kind === "mushroom-cloud") return 0.65;
  if (spec.kind === "ground-cracks") return 0.85;
  if (spec.kind === "debris-burst") return 0.38;
  if (spec.kind === "smoke-trails") return 0.55;
  if (spec.kind === "money-burst") return 0.5;
  return SUSTAINED_KINDS.has(spec.kind) ? 1.0 : 0.24;
}

/** Builds a jagged 3D lightning bolt segment tube descending from top to [0,0,0]. */
function makeBoltGeometry(points: Array<[number, number, number]>, radius: number): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, "catmullrom", 0.05);
  return new THREE.TubeGeometry(curve, 18, radius, 6, false);
}

/** Builds a crisp 2D cartoon sparkle star geometry (never a square/octahedron). */
function makeSparkleStarGeometry(points = 4, outerR = 0.11, innerR = 0.036): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / points - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

const SPARKLE_STAR_GEO = makeSparkleStarGeometry(4, 0.11, 0.036);
const SPARKLE_STAR_OUTLINE_GEO = makeSparkleStarGeometry(4, 0.132, 0.048);
const SPARKLE_STAR_CORE_GEO = makeSparkleStarGeometry(4, 0.055, 0.018);

function makeLathe(pts: LathePt[], segs = 14): THREE.LatheGeometry {
  return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segs);
}

let teardropGeoCache: THREE.LatheGeometry | null = null;
const getTeardropGeo = () => (teardropGeoCache ??= makeLathe(TEARDROP_PROFILE, 14));

let flameGeoCache: THREE.LatheGeometry | null = null;
const getFlameTongueGeo = () => (flameGeoCache ??= makeLathe(FLAME_TONGUE_PROFILE, 14));

let streakGeoCache: THREE.LatheGeometry | null = null;
const getStreakGeo = () => (streakGeoCache ??= makeLathe(SPARK_STREAK_PROFILE, 10));

const SingleVfx3D: React.FC<{
  spec: Vfx3dSpec;
  frame: number;
  durationFrames: number;
  index: number;
}> = ({ spec, frame, durationFrames, index }) => {
  const pct = frame / Math.max(1, durationFrames - 1);
  const startPct = spec.atPct ?? 0;
  const durPct = spec.durationPct ?? defaultDurationPct(spec);
  if (pct < startPct || pct > startPct + durPct) return null;

  const localP = Math.max(0, Math.min(1, (pct - startPct) / Math.max(0.01, durPct)));
  const e = easeOut(localP);
  const fade = localP < 0.65 ? 1 : Math.max(0, 1 - (localP - 0.65) / 0.35);
  const sc = spec.scale ?? 1;
  const col = spec.color;

  const mainBoltGeo = useMemo(
    () =>
      spec.kind === "lightning"
        ? makeBoltGeometry(
            [
              [0.35, 7.2, 0],
              [-0.25, 5.6, 0.1],
              [0.42, 4.1, -0.08],
              [-0.38, 2.5, 0.08],
              [0.24, 1.15, -0.05],
              [0, 0, 0],
            ],
            0.09,
          )
        : null,
    [spec.kind],
  );

  const branchBoltGeo = useMemo(
    () =>
      spec.kind === "lightning"
        ? makeBoltGeometry(
            [
              [0.42, 4.1, -0.08],
              [1.05, 3.1, 0.12],
              [1.48, 1.9, 0.05],
            ],
            0.05,
          )
        : null,
    [spec.kind],
  );

  return (
    <group position={spec.pos} scale={[sc, sc, sc]}>
      {spec.kind === "explosion" && (
        <group>
          {/* Stage 1: Blinding white-yellow flash core */}
          <mesh scale={0.3 + e * 1.15}>
            <sphereGeometry args={[0.48, 14, 12]} />
            <meshBasicMaterial color="#FEF9C3" transparent opacity={Math.max(0, 1 - localP * 1.55)} />
          </mesh>
          {/* Stage 2: Expanding radial shockwave ring */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]} scale={0.35 + e * 2.4}>
            <ringGeometry args={[0.58, 0.82, 24]} />
            <meshBasicMaterial color="#FDE68A" transparent opacity={Math.max(0, (1 - localP * 1.2) * 0.72)} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
          {/* Stage 3: 7 toon-shaded fiery cauliflower lobes */}
          {Array.from({ length: 7 }, (_, i) => {
            const ang = (i / 7) * Math.PI * 2 + index * 0.45;
            const r = (0.2 + e * 0.92) * (0.85 + (i % 3) * 0.14);
            const py = 0.16 + e * (0.55 + (i % 3) * 0.22);
            const lobeCol = i % 3 === 0 ? (col ?? "#EA580C") : i % 3 === 1 ? "#F97316" : "#FACC15";
            return (
              <mesh key={`fl-${i}`} position={[Math.cos(ang) * r, py, Math.sin(ang) * r * 0.65]} scale={0.45 + e * 0.88}>
                <sphereGeometry args={[0.42, 12, 10]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color={lobeCol} emissive={lobeCol} emissiveIntensity={0.45} transparent opacity={Math.max(0, (1 - localP * 1.05) * 0.94)} />
              </mesh>
            );
          })}
          {/* Stage 4: 8 billowing multi-lobe charcoal & ash smoke puffs */}
          {Array.from({ length: 8 }, (_, i) => {
            const ang = (i / 8) * Math.PI * 2 + index * 0.5 + 0.25;
            const r = 0.4 + e * 1.5;
            const py = 0.22 + e * (0.85 + (i % 3) * 0.26);
            const sc = 0.38 + e * 0.85;
            const puffCol = i % 2 === 0 ? "#475569" : "#94A3B8";
            return (
              <group key={`sm-${i}`} position={[Math.cos(ang) * r, py, Math.sin(ang) * r * 0.7]} scale={sc}>
                <mesh>
                  <sphereGeometry args={[0.38, 12, 10]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color={puffCol} transparent opacity={fade * 0.78} depthWrite={false} />
                </mesh>
                <mesh position={[0.18, 0.12, 0.06]}>
                  <sphereGeometry args={[0.26, 10, 8]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color="#CBD5E1" transparent opacity={fade * 0.68} depthWrite={false} />
                </mesh>
              </group>
            );
          })}
          {/* Stage 5: 12 velocity-aligned elongated golden spark streaks */}
          {Array.from({ length: 12 }, (_, i) => {
            const ang = (i / 12) * Math.PI * 2 + 0.2;
            const dist = 0.42 + e * (1.85 + (i % 3) * 0.35);
            const py = 0.3 + e * (1.1 + (i % 2) * 0.3) - localP * localP * 1.25;
            return (
              <mesh
                key={`sp-${i}`}
                geometry={getStreakGeo()}
                position={[Math.cos(ang) * dist, Math.max(0.05, py), Math.sin(ang) * dist * 0.6]}
                rotation={[0, -ang, -Math.PI / 2 + 0.35 - localP * 0.8]}
                scale={0.85 + (i % 2) * 0.35}
              >
                <meshBasicMaterial color={i % 2 === 0 ? "#FEF08A" : "#F59E0B"} transparent opacity={fade} />
              </mesh>
            );
          })}
          <pointLight intensity={Math.max(0, (1 - localP) * 5.5)} distance={12} color={col ?? "#FF8C42"} />
        </group>
      )}

      {spec.kind === "splash" && (
        <group>
          {/* Twin concentric expanding water surface ripples */}
          {[0, 0.16].map((delay, ri) => {
            const rp = Math.max(0, Math.min(1, (localP - delay) / (1 - delay)));
            const re = easeOut(rp);
            if (rp <= 0.01) return null;
            return (
              <mesh key={`rp-${ri}`} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03 + ri * 0.01, 0]} scale={0.35 + re * (1.95 - ri * 0.35)}>
                <ringGeometry args={[0.52, 0.72, 24]} />
                <meshBasicMaterial color={ri === 0 ? "#E0F2FE" : "#7DD3FC"} transparent opacity={(1 - rp) * 0.82} side={THREE.DoubleSide} depthWrite={false} />
              </mesh>
            );
          })}
          {/* Translucent splash crown ring rising from the impact base */}
          <mesh position={[0, 0.14 + e * 0.22, 0]} scale={[0.55 + e * 0.65, Math.max(0.15, (1 - localP) * 1.15), 0.55 + e * 0.65]}>
            <cylinderGeometry args={[0.42, 0.24, 0.34, 16, 1, true]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={col ?? "#7DD3FC"} transparent opacity={fade * 0.58} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
          {/* 10 sculpted glossy teardrop water droplets oriented along their parabolic flight arcs */}
          {Array.from({ length: 10 }, (_, i) => {
            const ang = (i / 10) * Math.PI * 2 + index * 0.4;
            const reach = 1.05 + (i % 3) * 0.32;
            const r = 0.18 + e * reach;
            const peak = 1.15 + (i % 3) * 0.38;
            const py = Math.max(0.05, 4 * peak * localP * (1 - localP));
            // Derivative of parabolic height to tilt teardrop along its trajectory
            const vy = 4 * peak * (1 - 2 * localP);
            const tilt = Math.atan2(reach * 0.85, vy);
            const dropCol = col ?? (i % 2 === 0 ? "#38BDF8" : "#7DD3FC");
            return (
              <group
                key={i}
                position={[Math.cos(ang) * r, py, Math.sin(ang) * r * 0.7]}
                rotation={[0, -ang, -tilt]}
                scale={0.78 + (i % 3) * 0.16}
              >
                <mesh geometry={getTeardropGeo()}>
                  <meshToonMaterial gradientMap={toonGradient(3)} color={dropCol} transparent opacity={fade * 0.92} />
                </mesh>
                {/* Crisp white glossy specular glint on droplet cheek */}
                <mesh position={[0.045, 0.085, 0.05]}>
                  <sphereGeometry args={[0.032, 8, 6]} />
                  <meshBasicMaterial color="#FFFFFF" transparent opacity={fade * 0.85} />
                </mesh>
              </group>
            );
          })}
        </group>
      )}

      {spec.kind === "lightning" && mainBoltGeo && branchBoltGeo && (
        <group>
          {/* Flickering high-contrast cartoon thunderbolt */}
          {(() => {
            const flicker = frame % 3 === 0 ? 1.0 : frame % 3 === 1 ? 0.65 : 0.92;
            const op = fade * flicker;
            return (
              <>
                <mesh geometry={mainBoltGeo}>
                  <meshBasicMaterial color={col ?? "#E0F2FE"} transparent opacity={op} />
                </mesh>
                <mesh geometry={mainBoltGeo} scale={[1.8, 1, 1.8]}>
                  <meshBasicMaterial color="#38BDF8" transparent opacity={op * 0.35} depthWrite={false} />
                </mesh>
                <mesh geometry={branchBoltGeo}>
                  <meshBasicMaterial color={col ?? "#BAE6FD"} transparent opacity={op * 0.85} />
                </mesh>
                {/* Ground strike flash */}
                <mesh position={[0, 0.15, 0]} scale={0.5 + e * 0.9}>
                  <sphereGeometry args={[0.45, 10, 8]} />
                  <meshBasicMaterial color="#F8FAFC" transparent opacity={op * 0.9} />
                </mesh>
                <pointLight position={[0, 1.8, 0.5]} intensity={op * 6} distance={16} color="#BAE6FD" />
              </>
            );
          })()}
        </group>
      )}

      {spec.kind === "sparks" && (
        <group>
          {Array.from({ length: 12 }, (_, i) => {
            const ang = (i / 12) * Math.PI * 2 + index * 0.7;
            const spd = 0.9 + (i % 4) * 0.35;
            const dist = e * spd * 1.5;
            const py = e * (0.72 + (i % 3) * 0.35) - localP * localP * 1.15;
            return (
              <mesh
                key={i}
                geometry={getStreakGeo()}
                position={[Math.cos(ang) * dist, py, Math.sin(ang) * dist * 0.5]}
                rotation={[0, -ang, -Math.PI / 2 + 0.35 - localP * 0.9]}
                scale={[0.85, 1.15 * (1 - localP * 0.35), 0.85]}
              >
                <meshBasicMaterial color={col ?? (i % 2 === 0 ? "#FEF08A" : "#F59E0B")} transparent opacity={fade} />
              </mesh>
            );
          })}
          <pointLight intensity={fade * 2.5} distance={6} color={col ?? "#FDE047"} />
        </group>
      )}

      {spec.kind === "fire" && (() => {
        const flicker = computeFireLightFlicker(frame, index, sc);
        const haloTex = getFireHaloTexture(col);
        const darkSmokeTex = getSmokeWispTexture(true);
        const outerPlumes: Array<[number, number, number, number, number, number, 0 | 1 | 2, number]> = [
          // [x, y, z, rotY, width, height, variant, phase]
          [0, 0.72, 0, 0.0, 1.55, 1.85, 0, 0.0],
          [0, 0.70, 0, Math.PI / 3, 1.48, 1.78, 1, 1.1],
          [0, 0.70, 0, (Math.PI * 2) / 3, 1.45, 1.75, 2, 2.2],
          [-0.28, 0.56, 0.14, 0.25, 1.05, 1.32, 1, 0.7],
          [0.30, 0.54, -0.10, -0.35, 1.02, 1.28, 2, 1.8],
        ];
        const innerCores: Array<[number, number, number, number, number, 0 | 1 | 2, number]> = [
          [0, 0.54, 0.04, 0.12, 0.96, 0, 0.4],
          [0, 0.52, -0.02, Math.PI / 2 + 0.12, 0.92, 1, 1.6],
        ];
        return (
          <group>
            {/* Soft warm atmospheric heat-bloom halo behind the flames */}
            {[0, Math.PI / 2].map((ry, hi) => (
              <mesh key={`halo-${hi}`} position={[0, 0.62, 0]} rotation={[0, ry, 0]}>
                <planeGeometry args={[2.3, 2.3]} />
                <meshBasicMaterial
                  map={haloTex}
                  transparent
                  opacity={0.55 + Math.sin(frame * 0.42 + index + hi) * 0.12}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                  side={THREE.DoubleSide}
                />
              </mesh>
            ))}

            {/* Volumetric crossed organic textured flame plumes */}
            {outerPlumes.map(([fx, fy, fz, ry, pw, ph, variant, phase], i) => {
              const pulseY = 1 + Math.sin(frame * 0.42 + phase + index * 1.3) * 0.14 + Math.sin(frame * 0.89 + phase) * 0.05;
              const pulseX = 1 + Math.cos(frame * 0.31 + phase) * 0.08;
              const sway = Math.sin(frame * 0.27 + phase + index) * 0.11;
              return (
                <mesh
                  key={`fl-${i}`}
                  position={[fx + sway * 0.18, fy * (0.94 + pulseY * 0.06), fz]}
                  rotation={[0, ry, sway]}
                  scale={[pulseX, pulseY, 1]}
                >
                  <planeGeometry args={[pw, ph]} />
                  <meshBasicMaterial
                    map={getFlameTexture(variant, col)}
                    transparent
                    opacity={0.95}
                    depthWrite={false}
                    side={THREE.DoubleSide}
                  />
                </mesh>
              );
            })}

            {/* Additive incandescent white-gold core tongues */}
            {innerCores.map(([fx, fy, fz, ry, sz, variant, phase], i) => {
              const pulse = 1 + Math.sin(frame * 0.58 + phase + index) * 0.16;
              return (
                <mesh
                  key={`core-${i}`}
                  position={[fx, fy, fz]}
                  rotation={[0, ry, Math.sin(frame * 0.35 + phase) * 0.08]}
                  scale={[sz, sz * 1.18 * pulse, 1]}
                >
                  <planeGeometry args={[1.0, 1.25]} />
                  <meshBasicMaterial
                    map={getFlameTexture(variant)}
                    transparent
                    opacity={0.78}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                    side={THREE.DoubleSide}
                  />
                </mesh>
              );
            })}

            {/* Rising dark charcoal combustion smoke wisps above the flame tips */}
            {[0, 1, 2, 3].map(i => {
              const sp = (frame * 0.024 + i * 0.25 + index * 0.19) % 1;
              const wx = Math.sin(sp * Math.PI * 2 + i * 1.7 + index) * 0.32 + sp * 0.28;
              const wy = 1.25 + sp * 1.65;
              const wScale = 0.72 + sp * 1.25;
              const wOp = Math.sin(sp * Math.PI) * 0.52;
              return (
                <mesh key={`fsmoke-${i}`} position={[wx, wy, (i % 2 === 0 ? 0.1 : -0.1) * sp]} rotation={[0, (i * Math.PI) / 4, sp * 0.5]} scale={wScale}>
                  <planeGeometry args={[1.1, 1.1]} />
                  <meshBasicMaterial map={darkSmokeTex} transparent opacity={wOp} depthWrite={false} side={THREE.DoubleSide} />
                </mesh>
              );
            })}

            {/* Rising glowing ember sparks */}
            {[0, 1, 2, 3, 4, 5, 6, 7].map(i => {
              const ep = (frame * 0.045 + i * 0.125 + index * 0.17) % 1;
              const ang = i * 1.1 + index;
              const rad = 0.18 + Math.sin(frame * 0.18 + i * 2.1) * 0.34;
              return (
                <mesh
                  key={`em-${i}`}
                  geometry={getStreakGeo()}
                  position={[Math.cos(ang) * rad, 0.55 + ep * 1.85, Math.sin(ang) * rad * 0.55]}
                  scale={0.28 * (1 - ep * 0.45)}
                >
                  <meshBasicMaterial
                    color={i % 2 === 0 ? "#FEF08A" : "#FB923C"}
                    transparent
                    opacity={(1 - ep) * 0.95}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                  />
                </mesh>
              );
            })}

            {/* Dual flickering firelights casting warm orange & hot gold illumination onto nearby ships/decks/water */}
            <pointLight position={[0, 0.95, 0.45]} intensity={flicker.primaryIntensity} distance={flicker.distance} decay={1.6} color="#FF7A1A" />
            <pointLight position={[0, 0.55, 0.25]} intensity={flicker.coreIntensity} distance={flicker.distance * 0.55} decay={1.8} color="#FDE047" />
          </group>
        );
      })()}

      {spec.kind === "smoke" && (
        <group>
          {/* Multi-lobe toon-shaded billowing cumulus smoke puffs with darker underside depth */}
          {Array.from({ length: 7 }, (_, i) => {
            const sp = ((frame * 0.022 + i / 7 + index * 0.13) % 1);
            const driftX = Math.sin(sp * Math.PI * 2 + i) * 0.32 + sp * 0.46;
            const scPuff = 0.42 + sp * 1.18;
            const op = smokePuffOpacity(sp, 0.74);
            const mainCol = col ?? "#CBD5E1";
            const shadeCol = col ? mainCol : "#94A3B8";
            return (
              <group key={i} position={[driftX, sp * 2.75, (i % 2 === 0 ? 0.12 : -0.12) * sp]} scale={scPuff}>
                <mesh>
                  <sphereGeometry args={[0.32, 12, 10]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color={mainCol} transparent opacity={op} depthWrite={false} />
                </mesh>
                <mesh position={[0.18, 0.08, 0.05]}>
                  <sphereGeometry args={[0.24, 10, 8]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color="#E2E8F0" transparent opacity={op * 0.9} depthWrite={false} />
                </mesh>
                <mesh position={[-0.16, -0.06, -0.04]}>
                  <sphereGeometry args={[0.25, 10, 8]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color={shadeCol} transparent opacity={op * 0.85} depthWrite={false} />
                </mesh>
              </group>
            );
          })}
        </group>
      )}

      {spec.kind === "muzzle-flash" && (
        <group>
          {/* Sharp starburst flash + gunpowder puff */}
          <mesh rotation={[0, 0, -Math.PI / 2]} position={[0.25, 0, 0]} scale={[1, 0.6 + e * 0.8, 1]}>
            <coneGeometry args={[0.34, 0.85, 6]} />
            <meshBasicMaterial color={col ?? "#FDE047"} transparent opacity={Math.max(0, 1 - localP * 1.5)} />
          </mesh>
          <mesh position={[0.45 + e * 0.65, 0.15 + e * 0.35, 0]} scale={0.4 + e * 0.9}>
            <sphereGeometry args={[0.32, 8, 8]} />
            <meshBasicMaterial color="#E2E8F0" transparent opacity={fade * 0.72} depthWrite={false} />
          </mesh>
          <pointLight intensity={Math.max(0, (1 - localP * 1.6) * 4.5)} distance={9} color="#FDE047" />
        </group>
      )}

      {spec.kind === "shockwave" && (() => {
        // Snappy high-velocity shockwave burst: rapid quartic expansion and crisp dissipation.
        const swP = Math.min(1, localP * 1.6);
        const swE = 1 - Math.pow(1 - swP, 4);
        const swFade = Math.max(0, 1 - Math.pow(swP, 1.5));
        if (swFade <= 0.01) return null;
        return (
          <group>
            <mesh rotation={[Math.PI / 2, 0, 0]} scale={0.3 + swE * 2.6}>
              <torusGeometry args={[0.8, 0.08 * (1 - swP * 0.65), 8, 28]} />
              <meshBasicMaterial color={col ?? "#38BDF8"} transparent opacity={swFade * 0.9} depthWrite={false} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]} scale={0.2 + swE * 1.9}>
              <ringGeometry args={[0.55, 0.82, 24]} />
              <meshBasicMaterial color="#F8FAFC" transparent opacity={swFade * 0.35} side={THREE.DoubleSide} depthWrite={false} />
            </mesh>
          </group>
        );
      })()}

      {spec.kind === "money-burst" && (
        <group>
          {Array.from({ length: 22 }, (_, i) => {
            // Each bill launches up and out on its own arc, then flutters down tumbling (gravity + drag sway).
            const ang = (i * 2.399) % (Math.PI * 2);
            const speed = 1.1 + ((i * 0.37) % 0.9);
            const t = localP * 1.6;
            const rise = Math.min(t, 0.35);
            const fall = Math.max(0, t - 0.35);
            const x = Math.cos(ang) * speed * (rise * 2 + fall * 0.6) + Math.sin(frame * 0.18 + i) * 0.12 * fall * 3;
            const z = Math.sin(ang) * speed * 0.6 * (rise * 2 + fall * 0.6);
            const y = 0.2 + rise * 7 - rise * rise * 6 - fall * 1.7;
            const green = i % 3 === 0 ? "#3E8E4E" : i % 3 === 1 ? "#5FB36A" : "#2F7A41";
            return (
              <group key={i} position={[x, Math.max(-0.2, y), z]} rotation={[frame * 0.21 + i, frame * 0.13 + i * 0.5, Math.sin(frame * 0.17 + i) * 0.9]}>
                <mesh>
                  <planeGeometry args={[0.32, 0.15]} />
                  <meshBasicMaterial color={col ?? green} side={THREE.DoubleSide} transparent opacity={fade} />
                </mesh>
                <mesh position={[0, 0, 0.002]}>
                  <ringGeometry args={[0.03, 0.045, 12]} />
                  <meshBasicMaterial color="#E8F5E0" side={THREE.DoubleSide} transparent opacity={fade} />
                </mesh>
              </group>
            );
          })}
        </group>
      )}

      {spec.kind === "confetti" && (
        <group>
          {Array.from({ length: 16 }, (_, i) => {
            const palette = ["#F43F5E", "#F59E0B", "#10B981", "#38BDF8", "#A855F7"];
            const cp = ((frame * 0.022 + i * 0.17 + index * 0.11) % 1);
            const cx = ((i * 1.37) % 3.6) - 1.8 + Math.sin(frame * 0.1 + i) * 0.25;
            const cy = 2.8 - cp * 3.0;
            const cz = ((i * 0.91) % 1.4) - 0.7;
            return (
              <mesh key={i} position={[cx, cy, cz]} rotation={[frame * 0.12 + i, frame * 0.16, i * 0.7]}>
                <planeGeometry args={[0.14, 0.09]} />
                <meshBasicMaterial color={col ?? palette[i % palette.length]!} side={THREE.DoubleSide} />
              </mesh>
            );
          })}
        </group>
      )}

      {spec.kind === "particles" && (() => {
        const count = spec.count ?? 12;
        const spread = spec.spread ?? 1.6;
        const shape = spec.particleShape ?? "sphere";
        const motion = spec.motion ?? "burst";
        const c1 = col ?? "#F59E0B";
        const c2 = spec.secondaryColor ?? "#FDE047";

        const renderGeo = () => {
          switch (shape) {
            case "box": return <boxGeometry args={[0.09, 0.09, 0.09]} />;
            case "cone": return <coneGeometry args={[0.06, 0.18, 8]} />;
            case "plane": return <planeGeometry args={[0.12, 0.07]} />;
            case "ring": return <ringGeometry args={[0.055, 0.1, 18]} />;
            case "star": return null;
            default: return <sphereGeometry args={[0.075, 12, 10]} />;
          }
        };

        return (
          <group>
            {Array.from({ length: count }, (_, i) => {
              const frac = i / count;
              const ang = frac * Math.PI * 2 + index * 0.7;
              const cycle = ((frame * 0.026 + frac + index * 0.13) % 1);
              let px = 0;
              let py = 0;
              let pz = 0;
              let op = fade;
              let pScale = 1;
              let rx = frame * 0.08 + i;
              let ry = frame * 0.1 + i * 0.5;
              let rz = ang;

              if (motion === "burst") {
                const dist = e * spread * (0.65 + (i % 3) * 0.25);
                px = Math.cos(ang) * dist;
                pz = Math.sin(ang) * dist * 0.65;
                py = e * spread * 0.65 - localP * localP * spread * 0.55;
                pScale = 1.1 - localP * 0.45;
              } else if (motion === "rise") {
                px = Math.cos(ang) * spread * 0.45 + Math.sin(frame * 0.12 + i) * 0.18;
                pz = Math.sin(ang) * spread * 0.35;
                py = cycle * spread * 1.4;
                op = (1 - cycle) * fade;
                pScale = 0.7 + Math.sin(cycle * Math.PI) * 0.5;
              } else if (motion === "fall") {
                px = Math.cos(ang) * spread * 0.75 + Math.sin(frame * 0.1 + i) * 0.22;
                pz = Math.sin(ang) * spread * 0.5;
                py = spread * 1.4 - cycle * spread * 1.5;
                op = (cycle > 0.85 ? (1 - cycle) / 0.15 : 1) * fade;
              } else if (motion === "swirl") {
                const swirlAng = ang + frame * 0.12;
                const r = spread * (0.35 + cycle * 0.55);
                px = Math.cos(swirlAng) * r;
                pz = Math.sin(swirlAng) * r;
                py = cycle * spread * 1.25;
                op = Math.sin(cycle * Math.PI) * fade;
              } else if (motion === "stream") {
                px = cycle * spread * 1.8;
                py = Math.sin(ang) * spread * 0.28 * cycle;
                pz = Math.cos(ang) * spread * 0.22 * cycle;
                op = (1 - cycle) * fade;
                rx = 0;
                ry = 0;
                rz = 0;
              } else {
                // pulse
                const wave = easeOut((localP * 1.5) % 1);
                const r = wave * spread;
                px = Math.cos(ang) * r;
                pz = Math.sin(ang) * r;
                py = Math.sin(ang * 2) * 0.2;
                op = (1 - wave) * fade;
                pScale = 0.8 + wave * 0.6;
              }

              const clampedOp = Math.max(0, Math.min(1, op));
              if (shape === "star") {
                const twinkle = pScale * (0.85 + Math.sin(frame * 0.35 + i * 1.4) * 0.25);
                return (
                  <group key={i} position={[px, py, pz]} rotation={[0, 0, frame * 0.08 + i * 0.6]} scale={twinkle}>
                    {/* Crisp ink outline */}
                    <mesh geometry={SPARKLE_STAR_OUTLINE_GEO} position={[0, 0, -0.002]}>
                      <meshBasicMaterial color="#1D1D1F" transparent opacity={clampedOp * 0.85} side={THREE.DoubleSide} depthWrite={false} />
                    </mesh>
                    {/* Main colored 4-point sparkle star */}
                    <mesh geometry={SPARKLE_STAR_GEO}>
                      <meshBasicMaterial color={i % 2 === 0 ? c1 : c2} transparent opacity={clampedOp} side={THREE.DoubleSide} depthWrite={false} />
                    </mesh>
                    {/* Bright white-gold twinkle core */}
                    <mesh geometry={SPARKLE_STAR_CORE_GEO} position={[0, 0, 0.002]}>
                      <meshBasicMaterial color="#FFFFFF" transparent opacity={clampedOp * 0.9} side={THREE.DoubleSide} depthWrite={false} />
                    </mesh>
                  </group>
                );
              }

              if (shape === "cone") {
                return (
                  <group
                    key={i}
                    position={[px, py, pz]}
                    rotation={motion === "fall" ? [0, 0, 0] : [rx, ry, rz]}
                    scale={pScale * 0.72}
                  >
                    <mesh geometry={getTeardropGeo()}>
                      <meshToonMaterial gradientMap={toonGradient(3)} color={i % 2 === 0 ? c1 : c2} transparent opacity={clampedOp} depthWrite={false} />
                    </mesh>
                    <mesh position={[0.04, 0.08, 0.045]}>
                      <sphereGeometry args={[0.028, 8, 6]} />
                      <meshBasicMaterial color="#FFFFFF" transparent opacity={clampedOp * 0.8} depthWrite={false} />
                    </mesh>
                  </group>
                );
              }

              return (
                <mesh
                  key={i}
                  position={[px, py, pz]}
                  rotation={[rx, ry, rz]}
                  scale={pScale}
                >
                  {renderGeo()}
                  {shape === "plane" || shape === "ring" ? (
                    <meshBasicMaterial
                      color={i % 2 === 0 ? c1 : c2}
                      transparent
                      opacity={clampedOp}
                      side={THREE.DoubleSide}
                      depthWrite={false}
                    />
                  ) : (
                    <meshToonMaterial
                      gradientMap={toonGradient(3)}
                      color={i % 2 === 0 ? c1 : c2}
                      transparent
                      opacity={clampedOp}
                      depthWrite={false}
                    />
                  )}
                </mesh>
              );
            })}
            {spec.glow && <pointLight intensity={fade * 3.0} distance={spread * 5} color={c1} />}
          </group>
        );
      })()}

      {spec.kind === "musical-notes" && (() => {
        const count = spec.count ?? 6;
        const spread = spec.spread ?? 1.4;
        const c1 = col ?? "#FFE14D";
        const c2 = spec.secondaryColor ?? "#F7F4EC";
        return (
          <group>
            {Array.from({ length: count }, (_, i) => {
              const frac = i / count;
              const cycle = ((frame * 0.02 + frac + index * 0.17) % 1);
              const ang = frac * Math.PI * 2 + index * 0.9;
              const px = Math.cos(ang) * spread * 0.35 + Math.sin(cycle * Math.PI * 2 + i) * 0.24;
              const pz = Math.sin(ang) * spread * 0.25;
              const py = cycle * spread * 1.15;
              const op = (cycle < 0.15 ? cycle / 0.15 : cycle > 0.78 ? (1 - cycle) / 0.22 : 1) * fade;
              const noteSize = (0.34 + (i % 2) * 0.08) * (0.75 + Math.sin(cycle * Math.PI) * 0.35);
              const tex = musicalNoteTexture(i % 2 === 0 ? "beamed" : "eighth", i % 2 === 0 ? c1 : c2);
              return (
                <sprite key={i} position={[px, py, pz]} scale={[noteSize, noteSize, 1]}>
                  <spriteMaterial
                    map={tex}
                    transparent
                    opacity={Math.max(0, Math.min(1, op))}
                    depthWrite={false}
                  />
                </sprite>
              );
            })}
            {spec.glow && <pointLight intensity={fade * 2.0} distance={spread * 4} color={c1} />}
          </group>
        );
      })()}

      {spec.kind === "mushroom-cloud" && (() => {
        const rise = easeOut(Math.min(1, localP * 1.45));
        const stemH = 0.4 + rise * 2.7;
        const capY = 0.45 + rise * 2.55;
        const cCore = col ?? "#F97316";
        const cHot = spec.secondaryColor ?? "#FDE047";
        return (
          <group>
            {/* Expanding ground dust shockwave skirt */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.12, 0]} scale={[0.45 + e * 2.1, 0.45 + e * 2.1, 0.5 + rise * 0.4]}>
              <torusGeometry args={[0.95, 0.24, 10, 24]} />
              <meshBasicMaterial color="#D6CCC2" transparent opacity={fade * 0.85} />
            </mesh>
            {/* Rising column stem */}
            <mesh position={[0, stemH / 2, 0]}>
              <cylinderGeometry args={[0.32 + rise * 0.18, 0.56 + rise * 0.25, stemH, 12]} />
              <meshBasicMaterial color="#9CA3AF" transparent opacity={fade * 0.88} />
            </mesh>
            {/* Inner glowing fire column */}
            <mesh position={[0, stemH * 0.55, 0]}>
              <cylinderGeometry args={[0.22 + rise * 0.12, 0.32, stemH * 0.82, 10]} />
              <meshBasicMaterial color={cCore} transparent opacity={fade * 0.82} />
            </mesh>
            {/* Billowing mushroom cap lobes */}
            <group position={[0, capY, 0]}>
              <mesh position={[0, 0.35, 0]} scale={[1.15 + rise * 0.55, 0.85 + rise * 0.35, 1.15 + rise * 0.55]}>
                <dodecahedronGeometry args={[0.88, 1]} />
                <meshBasicMaterial color={cCore} transparent opacity={fade * 0.94} />
              </mesh>
              <mesh position={[0, 0.12, 0.15]} scale={[0.9 + rise * 0.42, 0.72 + rise * 0.3, 0.9 + rise * 0.42]}>
                <dodecahedronGeometry args={[0.68, 1]} />
                <meshBasicMaterial color={cHot} transparent opacity={Math.max(0, (1 - localP * 0.85) * fade)} />
              </mesh>
              {Array.from({ length: 7 }, (_, i) => {
                const ang = (i / 7) * Math.PI * 2 + index * 0.4;
                const r = 0.65 + rise * 0.65;
                const py = Math.sin(i * 1.9) * 0.26;
                return (
                  <mesh key={i} position={[Math.cos(ang) * r, py, Math.sin(ang) * r * 0.75]} scale={0.62 + rise * 0.45}>
                    <sphereGeometry args={[0.54, 10, 8]} />
                    <meshBasicMaterial color={i % 2 === 0 ? "#EA580C" : "#64748B"} transparent opacity={fade * 0.9} />
                  </mesh>
                );
              })}
            </group>
            <pointLight position={[0, capY, 0.8]} intensity={Math.max(0, (1 - localP * 0.7) * 6)} distance={18} color={cCore} />
          </group>
        );
      })()}

      {spec.kind === "ground-cracks" && (() => {
        const grow = easeOut(Math.min(1, localP * 4));
        const crackColor = col ?? "#1D1D1F";
        const glowColor = spec.secondaryColor ?? "#EF4444";
        const rays = 6;
        return (
          <group position={[0, 0.03, 0]}>
            {/* Center impact pit */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} scale={[grow, grow, 1]}>
              <circleGeometry args={[0.24, 10]} />
              <meshBasicMaterial color={crackColor} transparent opacity={fade * 0.92} side={THREE.DoubleSide} depthWrite={false} />
            </mesh>
            {Array.from({ length: rays }, (_, i) => {
              const ang = (i / rays) * Math.PI * 2 + index * 0.37;
              const len1 = (0.75 + (i % 3) * 0.22) * grow;
              const len2 = (0.6 + ((i + 1) % 3) * 0.18) * grow;
              const bend = (i % 2 === 0 ? 1 : -1) * 0.34;
              const midX = Math.cos(ang) * len1;
              const midZ = Math.sin(ang) * len1;
              const endX = midX + Math.cos(ang + bend) * len2;
              const endZ = midZ + Math.sin(ang + bend) * len2;
              return (
                <group key={i}>
                  <mesh position={[midX / 2, 0, midZ / 2]} rotation={[-Math.PI / 2, 0, -ang]}>
                    <planeGeometry args={[len1, 0.075]} />
                    <meshBasicMaterial color={crackColor} transparent opacity={fade * 0.92} side={THREE.DoubleSide} depthWrite={false} />
                  </mesh>
                  <mesh position={[(midX + endX) / 2, 0, (midZ + endZ) / 2]} rotation={[-Math.PI / 2, 0, -(ang + bend)]}>
                    <planeGeometry args={[len2, 0.045]} />
                    <meshBasicMaterial color={crackColor} transparent opacity={fade * 0.85} side={THREE.DoubleSide} depthWrite={false} />
                  </mesh>
                  {spec.glow && (
                    <mesh position={[midX / 2, 0.005, midZ / 2]} rotation={[-Math.PI / 2, 0, -ang]}>
                      <planeGeometry args={[len1 * 0.92, 0.03]} />
                      <meshBasicMaterial color={glowColor} transparent opacity={fade * (0.7 + Math.sin(frame * 0.5 + i) * 0.25)} side={THREE.DoubleSide} depthWrite={false} />
                    </mesh>
                  )}
                </group>
              );
            })}
          </group>
        );
      })()}

      {spec.kind === "debris-burst" && (() => {
        const count = spec.count ?? 14;
        const spread = spec.spread ?? 1.8;
        const c1 = col ?? "#926B46";
        const c2 = spec.secondaryColor ?? "#CBD5E1";
        const shape = spec.particleShape ?? "box";
        return (
          <group>
            {Array.from({ length: count }, (_, i) => {
              const ang = (i / count) * Math.PI * 2 + index * 0.53 + (i % 3) * 0.14;
              const speed = 0.65 + ((i * 7) % 5) * 0.24;
              const vY = 1.45 + ((i * 11) % 4) * 0.42;
              const t = localP;
              const rawY = vY * t - 2.6 * t * t;
              // Single ground bounce so debris chunks visibly clatter onto the floor
              const py = rawY >= 0.05 ? rawY : Math.max(0.05, Math.abs(rawY) * 0.35);
              const px = Math.cos(ang) * spread * speed * e;
              const pz = Math.sin(ang) * spread * speed * 0.65 * e;
              const rx = frame * (0.18 + (i % 4) * 0.07) + i;
              const ry = frame * (0.14 + (i % 3) * 0.09) + i * 0.5;
              const sz = 0.09 + (i % 3) * 0.035;
              return (
                <mesh key={i} position={[px, py, pz]} rotation={[rx, ry, rx * 0.5]}>
                  {shape === "plane" ? (
                    <planeGeometry args={[sz * 2.1, sz * 1.1]} />
                  ) : shape === "sphere" ? (
                    <dodecahedronGeometry args={[sz * 0.75, 0]} />
                  ) : (
                    <boxGeometry args={[sz * 1.3, sz * 0.75, sz * 0.9]} />
                  )}
                  <meshBasicMaterial
                    color={i % 2 === 0 ? c1 : c2}
                    transparent
                    opacity={fade}
                    side={shape === "plane" ? THREE.DoubleSide : THREE.FrontSide}
                  />
                </mesh>
              );
            })}
          </group>
        );
      })()}

      {spec.kind === "smoke-trails" && (() => {
        const count = Math.min(12, spec.count ?? 8);
        const spread = spec.spread ?? 2.8;
        const trailCol = col ?? "#F1F5F9";
        const tipCol = spec.secondaryColor ?? "#FDE047";
        const segs = 7;
        return (
          <group>
            {Array.from({ length: count }, (_, i) => {
              const frac = count === 1 ? 0 : (i / (count - 1)) - 0.5;
              const yaw = frac * 1.15 + Math.sin(i * 2.3 + index) * 0.14;
              const reach = (1.6 + (i % 3) * 0.55) * spread;
              const peakH = 1.4 + ((i * 5) % 4) * 0.45;
              const headP = Math.min(1, localP * 1.25);
              return (
                <group key={i}>
                  {Array.from({ length: segs }, (_, s) => {
                    const segT = (s / segs) * headP;
                    if (segT <= 0.01) return null;
                    const dist = segT * reach;
                    const wave = Math.sin(segT * 10 + i * 1.7) * 0.16;
                    const px = Math.sin(yaw) * dist + wave;
                    const pz = -Math.cos(yaw) * dist;
                    const py = 4 * peakH * segT * (1 - segT * 0.65);
                    const puffR = 0.08 + (1 - s / segs) * 0.14;
                    return (
                      <group key={s} position={[px, py, pz]}>
                        <mesh>
                          <sphereGeometry args={[puffR, 10, 8]} />
                          <meshToonMaterial
                            gradientMap={toonGradient(3)}
                            color={s === segs - 1 ? tipCol : trailCol}
                            emissive={s === segs - 1 ? tipCol : "#000000"}
                            emissiveIntensity={s === segs - 1 ? 0.6 : 0}
                            transparent
                            opacity={fade * (s === segs - 1 ? 0.95 : 0.72)}
                            depthWrite={false}
                          />
                        </mesh>
                        {s < segs - 1 && (
                          <mesh position={[puffR * 0.45, puffR * 0.25, 0.02]}>
                            <sphereGeometry args={[puffR * 0.68, 8, 6]} />
                            <meshToonMaterial gradientMap={toonGradient(3)} color="#E2E8F0" transparent opacity={fade * 0.56} depthWrite={false} />
                          </mesh>
                        )}
                      </group>
                    );
                  })}
                </group>
              );
            })}
          </group>
        );
      })()}

      {spec.kind === "dust-cloud" && (() => {
        const dustCol = col ?? "#B89B72";
        const shadowCol = spec.secondaryColor ?? "#8C7250";
        const spread = spec.spread ?? 2.2;
        const lobes = 10;
        return (
          <group>
            {Array.from({ length: lobes }, (_, i) => {
              const phase = (localP * 1.45 + i / lobes) % 1;
              const angle = (i / lobes) * Math.PI * 2 + index * 0.7;
              const dist = (0.25 + phase * 0.95) * spread * (0.65 + (i % 3) * 0.18);
              const px = Math.cos(angle) * dist + phase * 0.6;
              const pz = Math.sin(angle) * dist * 0.55;
              const py = 0.16 + phase * 1.15;
              const rad = (0.34 + phase * 0.62) * (0.85 + (i % 2) * 0.25);
              const op = Math.sin(phase * Math.PI) * 0.44 * fade;
              return (
                <mesh key={`dust-${i}`} position={[px, py, pz]}>
                  <sphereGeometry args={[rad, 10, 8]} />
                  <meshToonMaterial
                    gradientMap={toonGradient(3)}
                    color={i % 3 === 0 ? shadowCol : dustCol}
                    transparent
                    opacity={op}
                    depthWrite={false}
                  />
                </mesh>
              );
            })}
          </group>
        );
      })()}

      {spec.kind === "ember-haze" && (() => {
        const emberCol = col ?? "#F97316";
        const brightCol = spec.secondaryColor ?? "#FDE68A";
        const spread = spec.spread ?? 3.6;
        const streakGeo = getStreakGeo();
        const embers = 14;
        const hazes = 5;
        return (
          <group>
            {Array.from({ length: hazes }, (_, i) => {
              const phase = (localP * 0.65 + i / hazes) % 1;
              const hx = (i - (hazes - 1) / 2) * (spread * 0.42) + Math.sin(phase * Math.PI * 2 + i) * 0.55;
              const hy = 0.75 + phase * 1.5;
              const hz = ((i % 2) - 0.5) * 1.4;
              const op = Math.sin(phase * Math.PI) * 0.18 * fade;
              return (
                <mesh key={`haze-${i}`} position={[hx, hy, hz]} scale={[1.8, 0.7, 1.1]}>
                  <sphereGeometry args={[0.95, 10, 8]} />
                  <meshBasicMaterial color="#7C5E44" transparent opacity={op} depthWrite={false} />
                </mesh>
              );
            })}
            {Array.from({ length: embers }, (_, i) => {
              const phase = (localP * 1.35 + (i * 0.37) % 1) % 1;
              const seed = i * 2.13 + index * 1.1;
              const ex = Math.sin(seed) * spread * 0.75 + phase * 1.2;
              const ey = 0.25 + phase * 3.4;
              const ez = Math.cos(seed * 1.3) * spread * 0.45;
              const op = Math.sin(phase * Math.PI) * 0.92 * fade;
              return (
                <mesh
                  key={`emb-${i}`}
                  geometry={streakGeo}
                  position={[ex, ey, ez]}
                  rotation={[0, 0, -0.35 + Math.sin(seed) * 0.2]}
                  scale={[0.38, 0.65, 0.38]}
                >
                  <meshBasicMaterial color={i % 3 === 0 ? brightCol : emberCol} transparent opacity={op} depthWrite={false} />
                </mesh>
              );
            })}
          </group>
        );
      })()}

      {spec.kind === "firework-burst" && (() => {
        const pattern = spec.burstPattern ?? "chrysanthemum";
        const primaryCol = col ?? "#FF2E55";
        const secondaryCol = spec.secondaryColor ?? "#FFE14D";
        const maxRadius = spec.spread ?? (pattern === "willow" ? 3.8 : pattern === "ring" ? 3.4 : 3.2);
        const gravity = pattern === "willow" ? 2.65 : pattern === "peony" ? 0.95 : 1.38;
        const trailSteps = pattern === "willow" ? 10 : pattern === "peony" ? 6 : 8;
        const stepLag = pattern === "willow" ? 0.048 : 0.036;
        // Compensate for outer group scale so large sky bursts keep sleek comet ribbons and crisp star heads
        const invScale = 1 / Math.max(1, Math.pow(sc, 0.62));
        const streakGeo = getStreakGeo();
        const haloTex = getFireHaloTexture(primaryCol);
        const dragDist = (t: number) => (1 - Math.exp(-4.3 * Math.max(0, t)));
        const upAxis = new THREE.Vector3(0, 1, 0);
        const tmpVec = new THREE.Vector3();
        const tmpQuat = new THREE.Quaternion();

        type RaySpec = { dx: number; dy: number; dz: number; col: string; speed: number };
        const rays: RaySpec[] = [];
        const goldenAngle = Math.PI * (3 - Math.sqrt(5));

        if (pattern === "ring") {
          const outerN = 22;
          const innerN = 14;
          const tilt = 0.32;
          const cosT = Math.cos(tilt);
          const sinT = Math.sin(tilt);
          for (let i = 0; i < outerN; i++) {
            const a = (i / outerN) * Math.PI * 2;
            const rx = Math.cos(a);
            const ry = Math.sin(a) * cosT;
            const rz = Math.sin(a) * sinT;
            rays.push({ dx: rx, dy: ry, dz: rz, col: primaryCol, speed: 1.0 });
          }
          for (let i = 0; i < innerN; i++) {
            const a = (i / innerN) * Math.PI * 2 + 0.14;
            const rx = Math.cos(a);
            const ry = Math.sin(a) * cosT;
            const rz = Math.sin(a) * sinT;
            rays.push({ dx: rx, dy: ry, dz: rz, col: secondaryCol, speed: 0.56 });
          }
        } else if (pattern === "heart") {
          const heartN = 28;
          for (let i = 0; i < heartN; i++) {
            const th = (i / heartN) * Math.PI * 2;
            const hx = Math.pow(Math.sin(th), 3);
            const hy = (13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th)) / 16;
            const hz = Math.sin(th * 3 + index) * 0.14;
            rays.push({
              dx: hx,
              dy: hy + 0.12,
              dz: hz,
              col: i % 4 === 0 ? secondaryCol : primaryCol,
              speed: 1.05,
            });
          }
        } else {
          const n = spec.count ?? (pattern === "peony" ? 32 : pattern === "willow" ? 26 : 30);
          for (let i = 0; i < n; i++) {
            const y = 1 - (i / Math.max(1, n - 1)) * 1.82;
            const r = Math.sqrt(Math.max(0, 1 - y * y));
            const th = goldenAngle * i + index * 0.9;
            const speedVar = 0.88 + ((i * 7) % 5) * 0.055;
            const rayCol =
              pattern === "willow"
                ? (i % 3 === 0 ? "#FFF4B8" : primaryCol)
                : (i % 3 === 0 ? secondaryCol : primaryCol);
            rays.push({
              dx: Math.cos(th) * r,
              dy: pattern === "willow" ? Math.max(-0.25, y * 0.85 + 0.28) : y,
              dz: Math.sin(th) * r,
              col: rayCol,
              speed: speedVar,
            });
          }
        }

        const flashOp = Math.max(0, 1 - localP * 3.8);
        const shockP = Math.min(1, localP * 2.8);
        const starFade = localP < 0.58 ? 1 : Math.max(0, 1 - (localP - 0.58) / 0.42);

        return (
          <group>
            {/* Central incandescent break flash + additive sky-bloom halo */}
            {flashOp > 0.01 && (
              <>
                <mesh scale={0.35 + (1 - flashOp) * 1.45}>
                  <sphereGeometry args={[0.52, 14, 12]} />
                  <meshBasicMaterial color="#FFFBEB" transparent opacity={flashOp} depthWrite={false} />
                </mesh>
                <mesh>
                  <planeGeometry args={[maxRadius * 2.4, maxRadius * 2.4]} />
                  <meshBasicMaterial
                    map={haloTex}
                    transparent
                    opacity={flashOp * 0.85}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                    side={THREE.DoubleSide}
                  />
                </mesh>
              </>
            )}

            {/* Soft residual atmospheric burst glow */}
            <mesh>
              <planeGeometry args={[maxRadius * 1.9, maxRadius * 1.9]} />
              <meshBasicMaterial
                map={haloTex}
                transparent
                opacity={starFade * 0.42}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                side={THREE.DoubleSide}
              />
            </mesh>

            {/* Supersonic break shockwave ring */}
            {shockP < 1 && (
              <mesh scale={0.3 + easeOut(shockP) * maxRadius * 1.15}>
                <ringGeometry args={[0.78, 0.94, 32]} />
                <meshBasicMaterial
                  color="#FEF3C7"
                  transparent
                  opacity={(1 - shockP) * 0.78}
                  blending={THREE.AdditiveBlending}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
            )}

            {/* 3D parabolic comet trails + incandescent metal-salt star heads */}
            {rays.map((ray, ri) => {
              const reach = maxRadius * ray.speed;
              const headD = dragDist(localP) * reach;
              const headX = ray.dx * headD;
              const headY = ray.dy * headD - gravity * localP * localP;
              const headZ = ray.dz * headD;
              const crackle = localP > 0.52 && ((frame + ri * 5) % 4 < 2);

              return (
                <group key={`fw-${ri}`}>
                  {Array.from({ length: trailSteps }, (_, si) => {
                    const t0 = Math.max(0, localP - si * stepLag);
                    const t1 = Math.max(0, localP - (si + 1) * stepLag);
                    if (t0 <= 0.004) return null;
                    const d0 = dragDist(t0) * reach;
                    const d1 = dragDist(t1) * reach;
                    const x0 = ray.dx * d0, y0 = ray.dy * d0 - gravity * t0 * t0, z0 = ray.dz * d0;
                    const x1 = ray.dx * d1, y1 = ray.dy * d1 - gravity * t1 * t1, z1 = ray.dz * d1;
                    const vx = x0 - x1, vy = y0 - y1, vz = z0 - z1;
                    const segLen = Math.hypot(vx, vy, vz);
                    if (segLen < 0.015) return null;
                    tmpVec.set(vx / segLen, vy / segLen, vz / segLen);
                    tmpQuat.setFromUnitVectors(upAxis, tmpVec);
                    const taper = 1 - si / trailSteps;
                    const segCol = si === 0 && localP < 0.28 ? "#FFFBEB" : si > trailSteps - 3 ? secondaryCol : ray.col;
                    return (
                      <mesh
                        key={si}
                        geometry={streakGeo}
                        position={[(x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5]}
                        quaternion={tmpQuat.clone()}
                        scale={[(0.18 + taper * 0.28) * invScale, Math.max(0.32, segLen * 2.25), (0.18 + taper * 0.28) * invScale]}
                      >
                        <meshBasicMaterial
                          color={segCol}
                          transparent
                          opacity={starFade * (0.24 + taper * 0.72)}
                          blending={THREE.AdditiveBlending}
                          depthWrite={false}
                        />
                      </mesh>
                    );
                  })}

                  {/* Glowing burning metal-salt star pellet head + 4-point flare */}
                  {localP > 0.02 && starFade > 0.03 && (
                    <group position={[headX, headY, headZ]}>
                      <mesh scale={(0.55 + starFade * 0.45) * invScale}>
                        <sphereGeometry args={[0.058, 8, 6]} />
                        <meshBasicMaterial color="#FFFBEB" transparent opacity={starFade} depthWrite={false} />
                      </mesh>
                      <mesh scale={(0.85 + starFade * 0.55) * invScale}>
                        <sphereGeometry args={[0.095, 8, 6]} />
                        <meshBasicMaterial
                          color={ray.col}
                          transparent
                          opacity={starFade * 0.65}
                          blending={THREE.AdditiveBlending}
                          depthWrite={false}
                        />
                      </mesh>
                      <mesh
                        geometry={SPARKLE_STAR_GEO}
                        rotation={[0, 0, frame * 0.12 + ri]}
                        scale={(0.75 + (crackle ? 0.55 : 0.2)) * invScale}
                      >
                        <meshBasicMaterial
                          color={crackle ? "#FFFBEB" : ray.col}
                          transparent
                          opacity={starFade * (crackle ? 0.98 : 0.78)}
                          blending={THREE.AdditiveBlending}
                          side={THREE.DoubleSide}
                          depthWrite={false}
                        />
                      </mesh>
                    </group>
                  )}
                </group>
              );
            })}

            <pointLight
              intensity={localP < 0.16 ? 8.5 : starFade * 5.2}
              distance={32}
              color={primaryCol}
            />
          </group>
        );
      })()}
    </group>
  );
};

export const Vfx3D: React.FC<{
  vfx: Vfx3dSpec[];
  frame: number;
  durationFrames: number;
}> = ({ vfx, frame, durationFrames }) => {
  const { look } = useRenderStyle();
  const { fps } = useVideoConfig();
  return (
    <group>
      {vfx.map((spec, i) => {
        if (look !== "realistic" || !isRealisticEffect(spec)) return <SingleVfx3D key={`${spec.kind}-${i}`} spec={spec} frame={frame} durationFrames={durationFrames} index={i} />;
        const seconds = Math.max(1, durationFrames - 1) / fps;
        const [t, long] = [frame / fps - (spec.atPct ?? 0) * seconds, (spec.durationPct ?? defaultDurationPct(spec)) * seconds];
        if (t < 0 || t > long) return null;
        return <group key={`${spec.kind}-${i}`} position={spec.pos} scale={spec.scale ?? 1}><RealisticEffect spec={spec} t={t} long={long} seed={i * 13 + 7} /></group>;
      })}
    </group>
  );
};
