import { made } from "../realistic/made";
import React, { useMemo } from "react";
import * as THREE from "three";
import type { KindProps } from "./prims";

const ARM_COUNT = 6;
const ARM_RADIUS = 0.88;
const STEM_TOP_Y = 0.56;
const CHAIN_TOP_Y = 2.6;

/**
 * Reusable realistic antique brass chandelier (permanent dressing kind `"chandelier"`).
 * Uses shared memoized materials so CPU-only Three.js renders stay fast.
 */
export const Chandelier: React.FC<KindProps> = ({ color = "#C9963B", frame = 0, fps = 30 }) => {
  const t = frame / Math.max(1, fps);

  const mats = useMemo(() => ({
    brass: new THREE.MeshStandardMaterial({ ...made("brushed-metal"), color, roughness: 0.28, metalness: 0.82 }),
    brassTrim: new THREE.MeshStandardMaterial({ ...made("brushed-metal"), color: "#E2B957", roughness: 0.22, metalness: 0.88 }),
    chain: new THREE.MeshStandardMaterial({ ...made("brushed-metal"), color: "#8C6A2E", roughness: 0.36, metalness: 0.78 }),
    wax: new THREE.MeshStandardMaterial({ ...made("matte"), color: "#F4ECD8", roughness: 0.72, metalness: 0.0 }),
    wick: new THREE.MeshStandardMaterial({ ...made("fabric"), color: "#23201E", roughness: 0.9, metalness: 0.0 }),
    crystal: new THREE.MeshStandardMaterial({ color: "#F2EDE0", roughness: 0.14, metalness: 0.45, transparent: true, opacity: 0.86 }),
    flame: new THREE.MeshBasicMaterial({ color: "#FFF3C4" }),
    halo: new THREE.MeshBasicMaterial({ color: "#FFAE42", transparent: true, opacity: 0.26, depthWrite: false, blending: THREE.AdditiveBlending }),
  }), [color]);

  const geos = useMemo(() => {
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.11, 0.24, 0),
      new THREE.Vector3(0.36, 0.04, 0),
      new THREE.Vector3(0.62, 0.08, 0),
      new THREE.Vector3(ARM_RADIUS - 0.08, 0.30, 0),
      new THREE.Vector3(ARM_RADIUS, 0.42, 0),
    ]);
    const a2 = (Math.PI * 2) / ARM_COUNT;
    const p0 = new THREE.Vector3(ARM_RADIUS, 0.40, 0);
    const p2 = new THREE.Vector3(Math.cos(a2) * ARM_RADIUS, 0.40, Math.sin(a2) * ARM_RADIUS);
    const mid = p0.clone().add(p2).multiplyScalar(0.5);
    mid.y = 0.14;
    mid.multiplyScalar(0.92);
    const swagCurve = new THREE.CatmullRomCurve3([p0, mid, p2]);

    const stemPts = [
      new THREE.Vector2(0.0, -0.24),
      new THREE.Vector2(0.055, -0.14),
      new THREE.Vector2(0.032, -0.05),
      new THREE.Vector2(0.14, 0.05),
      new THREE.Vector2(0.18, 0.14),
      new THREE.Vector2(0.12, 0.24),
      new THREE.Vector2(0.16, 0.34),
      new THREE.Vector2(0.06, 0.44),
      new THREE.Vector2(0.11, 0.50),
      new THREE.Vector2(0.04, STEM_TOP_Y),
      new THREE.Vector2(0.0, STEM_TOP_Y),
    ];
    const bobechePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.06, 0.0),
      new THREE.Vector2(0.11, 0.032),
      new THREE.Vector2(0.095, 0.048),
      new THREE.Vector2(0.045, 0.03),
      new THREE.Vector2(0.0, 0.03),
    ];

    return {
      arm: new THREE.TubeGeometry(armCurve, 16, 0.024, 7, false),
      swag: new THREE.TubeGeometry(swagCurve, 12, 0.011, 5, false),
      stem: new THREE.LatheGeometry(stemPts, 16),
      bobeche: new THREE.LatheGeometry(bobechePts, 12),
      link: new THREE.TorusGeometry(0.042, 0.011, 5, 10),
      flame: new THREE.SphereGeometry(0.042, 8, 8),
      halo: new THREE.SphereGeometry(0.095, 8, 8),
    };
  }, []);

  const chainLinks = 10;
  const linkStep = (CHAIN_TOP_Y - STEM_TOP_Y) / chainLinks;

  return (
    <group>
      {/* Ornate ceiling canopy medallion */}
      <mesh position={[0, CHAIN_TOP_Y, 0]} material={mats.brass}>
        <cylinderGeometry args={[0.28, 0.18, 0.14, 14]} />
      </mesh>
      <mesh position={[0, CHAIN_TOP_Y - 0.1, 0]} material={mats.brassTrim}>
        <sphereGeometry args={[0.075, 10, 8]} />
      </mesh>

      {/* Alternating linked suspension chain */}
      {Array.from({ length: chainLinks }, (_, i) => (
        <mesh
          key={`link-${i}`}
          geometry={geos.link}
          material={mats.chain}
          position={[0, STEM_TOP_Y + (i + 0.5) * linkStep, 0]}
          rotation={[0, (i % 2) * (Math.PI / 2), 0]}
        />
      ))}

      {/* Central turned baluster stem and acorn drop finial */}
      <mesh geometry={geos.stem} material={mats.brass} />
      <mesh position={[0, 0.14, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.brassTrim}>
        <torusGeometry args={[0.19, 0.02, 7, 16]} />
      </mesh>

      {/* Six S-scroll brass arms, crystal swags, bobeches, taper candles, and flickering flames */}
      {Array.from({ length: ARM_COUNT }, (_, i) => {
        const angle = (i * Math.PI * 2) / ARM_COUNT;
        const candleH = 0.28 + (i % 2) * 0.04;
        const flick = 0.92 + Math.sin(t * 7.5 + i * 1.7) * 0.08 + Math.cos(t * 13.0 + i * 0.9) * 0.04;
        const sway = Math.sin(t * 5.2 + i * 2.1) * 0.08;
        return (
          <group key={`arm-${i}`} rotation={[0, angle, 0]}>
            <mesh geometry={geos.arm} material={mats.brass} />
            <mesh geometry={geos.swag} material={mats.crystal} />
            <group position={[ARM_RADIUS, 0.42, 0]}>
              <mesh geometry={geos.bobeche} material={mats.brassTrim} />
              <mesh position={[0, 0.03 + candleH / 2, 0]} material={mats.wax}>
                <cylinderGeometry args={[0.034, 0.038, candleH, 8]} />
              </mesh>
              <mesh position={[0, 0.03 + candleH + 0.015, 0]} material={mats.wick}>
                <cylinderGeometry args={[0.005, 0.006, 0.035, 5]} />
              </mesh>
              <mesh
                geometry={geos.flame}
                material={mats.flame}
                position={[0, 0.03 + candleH + 0.075, 0]}
                scale={[flick, flick * 1.35, flick]}
                rotation={[0, 0, sway]}
              />
              <mesh
                geometry={geos.halo}
                material={mats.halo}
                position={[0, 0.03 + candleH + 0.085, 0]}
                scale={[flick * 1.05, flick * 1.15, flick * 1.05]}
              />
            </group>
          </group>
        );
      })}

      {/* Central hanging crystal drop */}
      <mesh position={[0, -0.28, 0]} material={mats.crystal}>
        <sphereGeometry args={[0.048, 8, 8]} />
      </mesh>
    </group>
  );
};
