import React, { useMemo } from "react";
import * as THREE from "three";
import type { Vfx3dSpec } from "../../src/script/scriptJson.js";
import { easeOut } from "../lib/easing";
import { musicalNoteTexture } from "./FaceFx3D";

const SUSTAINED_KINDS = new Set<Vfx3dSpec["kind"]>(["fire", "smoke", "confetti", "musical-notes"]);
const SUSTAINED_MOTIONS = new Set<NonNullable<Vfx3dSpec["motion"]>>(["rise", "fall", "swirl", "stream"]);

function defaultDurationPct(spec: Vfx3dSpec): number {
  if (spec.kind === "particles") {
    return SUSTAINED_MOTIONS.has(spec.motion ?? "burst") ? 1.0 : 0.3;
  }
  if (spec.kind === "shockwave") return 0.1;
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
          {/* Bright fiery core expanding then fading */}
          <mesh scale={0.35 + e * 1.45}>
            <dodecahedronGeometry args={[0.72, 1]} />
            <meshBasicMaterial color={col ?? "#FF6B35"} transparent opacity={fade * 0.95} />
          </mesh>
          <mesh scale={0.25 + e * 1.0}>
            <dodecahedronGeometry args={[0.52, 1]} />
            <meshBasicMaterial color="#FFE14D" transparent opacity={Math.max(0, (1 - localP * 1.35))} />
          </mesh>
          {/* 6 billowing outer smoke puffs */}
          {Array.from({ length: 6 }, (_, i) => {
            const ang = (i / 6) * Math.PI * 2 + index * 0.5;
            const r = 0.35 + e * 1.35;
            const py = 0.15 + e * (0.65 + (i % 3) * 0.25);
            return (
              <mesh key={i} position={[Math.cos(ang) * r, py, Math.sin(ang) * r * 0.7]} scale={0.4 + e * 0.75}>
                <sphereGeometry args={[0.42, 10, 8]} />
                <meshBasicMaterial color={i % 2 === 0 ? "#475569" : "#CBD5E1"} transparent opacity={fade * 0.78} />
              </mesh>
            );
          })}
          {/* Radial flying hot sparks */}
          {Array.from({ length: 8 }, (_, i) => {
            const ang = (i / 8) * Math.PI * 2 + 0.3;
            const dist = 0.4 + e * 2.1;
            const py = 0.3 + e * 1.1 - localP * localP * 1.2;
            return (
              <mesh key={`sp-${i}`} position={[Math.cos(ang) * dist, Math.max(0.05, py), Math.sin(ang) * dist * 0.6]}>
                <sphereGeometry args={[0.08, 6, 6]} />
                <meshBasicMaterial color="#FDE047" transparent opacity={fade} />
              </mesh>
            );
          })}
          <pointLight intensity={Math.max(0, (1 - localP) * 5)} distance={12} color={col ?? "#FF8C42"} />
        </group>
      )}

      {spec.kind === "splash" && (
        <group>
          {/* Expanding concentric water surface ring */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]} scale={0.4 + e * 1.9}>
            <ringGeometry args={[0.48, 0.72, 20]} />
            <meshBasicMaterial color="#E0F2FE" transparent opacity={fade * 0.85} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
          {/* 8 parabolic water droplets arcing upward */}
          {Array.from({ length: 8 }, (_, i) => {
            const ang = (i / 8) * Math.PI * 2 + index * 0.4;
            const r = 0.18 + e * (1.1 + (i % 3) * 0.28);
            const peak = 1.15 + (i % 3) * 0.35;
            const py = Math.max(0.04, 4 * peak * localP * (1 - localP));
            return (
              <mesh key={i} position={[Math.cos(ang) * r, py, Math.sin(ang) * r * 0.7]} scale={[0.8, 1.35, 0.8]}>
                <sphereGeometry args={[0.14, 8, 6]} />
                <meshBasicMaterial color={col ?? (i % 2 === 0 ? "#38BDF8" : "#BAE6FD")} transparent opacity={fade * 0.9} />
              </mesh>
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
          {Array.from({ length: 10 }, (_, i) => {
            const ang = (i / 10) * Math.PI * 2 + index * 0.7;
            const spd = 0.9 + (i % 4) * 0.35;
            const dist = e * spd * 1.45;
            const py = e * (0.7 + (i % 3) * 0.35) - localP * localP * 1.1;
            return (
              <mesh
                key={i}
                position={[Math.cos(ang) * dist, py, Math.sin(ang) * dist * 0.5]}
                rotation={[0, 0, ang]}
              >
                <boxGeometry args={[0.24 * (1 - localP * 0.5), 0.045, 0.045]} />
                <meshBasicMaterial color={col ?? (i % 2 === 0 ? "#FDE047" : "#F59E0B")} transparent opacity={fade} />
              </mesh>
            );
          })}
          <pointLight intensity={fade * 2.5} distance={6} color={col ?? "#FDE047"} />
        </group>
      )}

      {spec.kind === "fire" && (
        <group>
          {/* Sustained flickering 3-tongue cartoon fire + rising embers */}
          {[
            [0, 0.45, 0, 0.42, 0.95, col ?? "#EA580C", 0],
            [-0.22, 0.34, 0.08, 0.28, 0.68, "#F97316", 1.3],
            [0.2, 0.36, -0.06, 0.26, 0.72, "#F59E0B", 2.6],
            [0, 0.32, 0.08, 0.2, 0.52, "#FDE047", 0.7],
          ].map(([fx, fy, fz, r, h, c, ph], i) => {
            const pulse = 1 + Math.sin(frame * 0.35 + (ph as number) + index) * 0.14;
            const sway = Math.sin(frame * 0.22 + (ph as number)) * 0.08;
            return (
              <mesh
                key={i}
                position={[(fx as number) + sway * 0.4, (fy as number) * pulse, fz as number]}
                rotation={[0, 0, sway]}
                scale={[1, pulse, 1]}
              >
                <coneGeometry args={[r as number, h as number, 7]} />
                <meshBasicMaterial color={c as string} />
              </mesh>
            );
          })}
          {[0, 1, 2, 3].map(i => {
            const ep = ((frame * 0.04 + i * 0.25 + index * 0.17) % 1);
            return (
              <mesh key={`em-${i}`} position={[Math.sin(frame * 0.15 + i * 2) * 0.32, 0.5 + ep * 1.4, 0.05]}>
                <sphereGeometry args={[0.045 * (1 - ep * 0.5), 6, 6]} />
                <meshBasicMaterial color="#FDE047" transparent opacity={1 - ep} />
              </mesh>
            );
          })}
          <pointLight position={[0, 0.8, 0.4]} intensity={2.2 + Math.sin(frame * 0.4) * 0.4} distance={10} color="#FB923C" />
        </group>
      )}

      {spec.kind === "smoke" && (
        <group>
          {Array.from({ length: 6 }, (_, i) => {
            const sp = ((frame * 0.024 + i / 6 + index * 0.13) % 1);
            const driftX = Math.sin(sp * Math.PI * 2 + i) * 0.28 + sp * 0.4;
            const scPuff = 0.45 + sp * 1.1;
            return (
              <mesh key={i} position={[driftX, sp * 2.6, (i % 2 === 0 ? 0.1 : -0.1) * sp]} scale={scPuff}>
                <sphereGeometry args={[0.36, 10, 8]} />
                <meshBasicMaterial color={col ?? "#CBD5E1"} transparent opacity={(1 - sp) * 0.65} depthWrite={false} />
              </mesh>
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

              return (
                <mesh
                  key={i}
                  position={[px, py, pz]}
                  rotation={[rx, ry, rz]}
                  scale={pScale}
                >
                  {renderGeo()}
                  <meshBasicMaterial
                    color={i % 2 === 0 ? c1 : c2}
                    transparent
                    opacity={clampedOp}
                    side={shape === "plane" || shape === "ring" ? THREE.DoubleSide : THREE.FrontSide}
                    depthWrite={false}
                  />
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
                      <mesh key={s} position={[px, py, pz]}>
                        <sphereGeometry args={[puffR, 7, 6]} />
                        <meshBasicMaterial
                          color={s === segs - 1 ? tipCol : trailCol}
                          transparent
                          opacity={fade * (s === segs - 1 ? 0.95 : 0.68)}
                        />
                      </mesh>
                    );
                  })}
                </group>
              );
            })}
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
}> = ({ vfx, frame, durationFrames }) => (
  <group>
    {vfx.map((spec, i) => (
      <SingleVfx3D key={`${spec.kind}-${i}`} spec={spec} frame={frame} durationFrames={durationFrames} index={i} />
    ))}
  </group>
);
