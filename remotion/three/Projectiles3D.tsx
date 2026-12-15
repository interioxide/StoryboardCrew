import React, { useMemo } from "react";
import * as THREE from "three";
import type { ProjectileSpec } from "../../src/script/scriptJson.js";
import { evaluateProjectile } from "../lib/projectiles";
import { SurfaceMaterial } from "./materials";

const ProjectileMesh: React.FC<{
  kind: ProjectileSpec["kind"];
  color?: string;
}> = ({ kind, color }) => {
  if (kind === "cannonball") {
    return (
      <mesh castShadow>
        <sphereGeometry args={[0.14, 12, 10]} />
        <SurfaceMaterial kind="metal" color={color ?? "#2B2D33"} />
      </mesh>
    );
  }
  if (kind === "bullet") {
    return (
      <group>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.024, 0.08, 4, 8]} />
          <SurfaceMaterial kind="metal" color={color ?? "#D4A843"} />
        </mesh>
        <mesh position={[0, 0, -0.16]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.008, 0.02, 0.28, 6]} />
          <meshBasicMaterial color="#FDE68A" transparent opacity={0.85} depthWrite={false} />
        </mesh>
      </group>
    );
  }
  const len = kind === "spear" ? 1.55 : kind === "bolt" ? 0.52 : 0.86;
  const shaftR = kind === "spear" ? 0.022 : 0.014;
  return (
    <group>
      {/* Wooden shaft oriented along +Z */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[shaftR, shaftR, len, 6]} />
        <SurfaceMaterial kind="wood" color={color ?? "#6E4F3A"} />
      </mesh>
      {/* Steel arrowhead / spearhead at +Z tip */}
      <mesh position={[0, 0, len / 2 + 0.06]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <coneGeometry args={[kind === "spear" ? 0.055 : 0.036, kind === "spear" ? 0.24 : 0.14, 4]} />
        <SurfaceMaterial kind="metal" color="#D8DCE0" />
      </mesh>
      {/* Feather fletching at -Z tail (arrows & bolts) */}
      {kind !== "spear" && (
        <group position={[0, 0, -len / 2 + 0.08]}>
          <mesh rotation={[0, 0, Math.PI / 4]}>
            <boxGeometry args={[0.09, 0.008, 0.16]} />
            <meshBasicMaterial color="#F7F4EC" side={THREE.DoubleSide} />
          </mesh>
          <mesh rotation={[0, 0, -Math.PI / 4]}>
            <boxGeometry args={[0.09, 0.008, 0.16]} />
            <meshBasicMaterial color="#B82925" side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}
    </group>
  );
};

const TrailStrip: React.FC<{ points: Array<[number, number, number]>; color: string; radius: number }> = ({
  points,
  color,
  radius,
}) => {
  const geo = useMemo(() => {
    if (points.length < 2) return null;
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    return new THREE.TubeGeometry(curve, Math.max(4, points.length * 2), radius, 5, false);
  }, [points, radius]);
  if (!geo) return null;
  return (
    <mesh geometry={geo}>
      <meshBasicMaterial color={color} transparent opacity={0.48} depthWrite={false} />
    </mesh>
  );
};

/** Deterministic 3D ballistic projectiles, volleys, motion trails, and impact bursts. */
export const Projectiles3D: React.FC<{
  projectiles: ProjectileSpec[];
  scenePct: number;
}> = ({ projectiles, scenePct }) => {
  return (
    <>
      {projectiles.map((spec, si) => {
        const count = Math.max(1, spec.count ?? 1);
        const trailCol = spec.trailColor ?? (spec.kind === "bullet" ? "#FDE68A" : spec.kind === "cannonball" ? "#57534E" : "#E7DFD0");
        const trailR = spec.kind === "cannonball" ? 0.085 : spec.kind === "bullet" ? 0.016 : 0.018;
        const impactMode = spec.impactVfx ?? (spec.kind === "arrow" || spec.kind === "bolt" || spec.kind === "spear" ? "stick" : "dust");

        return Array.from({ length: count }, (_, idx) => {
          const st = evaluateProjectile(spec, scenePct, idx);
          if (!st.visible) return null;
          const burstAlpha = st.impacted && impactMode !== "none" && st.impactAgePct < 0.14
            ? Math.max(0, 1 - st.impactAgePct / 0.14)
            : 0;
          const burstScale = 0.2 + st.impactAgePct * 7;

          return (
            <React.Fragment key={`${spec.id ?? spec.kind}-${si}-${idx}`}>
              {/* Yaw first, then pitch about the projectile's own side axis ("YXZ"), so a shot flying along x still noses down */}
              {(!st.impacted || impactMode === "stick") && (
                <group position={st.pos} rotation={[st.pitch, st.yaw, 0, "YXZ"]}>
                  <ProjectileMesh kind={spec.kind} color={spec.color} />
                </group>
              )}
              {st.inFlight && st.trail.length >= 2 && (() => {
                // Anchor the smoke/motion trail behind the nock (fletching tail) of arrows, bolts, and spears.
                const tailOffset = spec.kind === "spear" ? 0.78 : spec.kind === "bolt" ? 0.26 : spec.kind === "arrow" ? 0.43 : 0;
                let trailPts = st.trail;
                if (tailOffset > 0) {
                  const last = st.trail[st.trail.length - 1]!;
                  const prev = st.trail[st.trail.length - 2]!;
                  const dx = last[0] - prev[0];
                  const dy = last[1] - prev[1];
                  const dz = last[2] - prev[2];
                  const d = Math.hypot(dx, dy, dz) || 1;
                  const ox = -(dx / d) * tailOffset;
                  const oy = -(dy / d) * tailOffset;
                  const oz = -(dz / d) * tailOffset;
                  trailPts = st.trail.map(([x, y, z]) => [x + ox, y + oy, z + oz] as [number, number, number]);
                }
                return <TrailStrip points={trailPts} color={trailCol} radius={trailR} />;
              })()}
              {burstAlpha > 0.02 && (
                <group position={st.impactPos}>
                  <mesh scale={[burstScale, burstScale * 0.7, burstScale]}>
                    <sphereGeometry args={[spec.kind === "cannonball" ? 0.45 : 0.16, 8, 6]} />
                    <meshBasicMaterial
                      color={impactMode === "explosion" ? "#F97316" : impactMode === "sparks" ? "#FDE047" : "#C8B8A2"}
                      transparent
                      opacity={burstAlpha * 0.75}
                      depthWrite={false}
                    />
                  </mesh>
                </group>
              )}
            </React.Fragment>
          );
        });
      })}
    </>
  );
};
