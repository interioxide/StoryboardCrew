import React, { useMemo } from "react";
import { GLOWS } from "./finish/lights";
import { lampBeam } from "../lib/beams";
import { Beams } from "./finish/beams";
import { useRenderStyle } from "./RenderStyleContext";
import * as THREE from "three";
import type { PracticalLightSpec } from "../../src/script/scriptJson.js";

let glowTex: THREE.CanvasTexture | null = null;

/** Soft white radial glow (cached), tinted per light through the sprite colour. */
function getGlowTexture(): THREE.CanvasTexture {
  if (glowTex) return glowTex;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.35, "rgba(255,255,255,0.45)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

const DEFAULT_COLOR: Record<PracticalLightSpec["type"], string> = {
  lamp: "#FFD9A0",
  flashlight: "#FFF6D8",
  window: "#CFE3FF",
  "door-crack": "#FFC56B",
  screen: "#9FD8FF",
};

const Glow: React.FC<{ pos: [number, number, number]; color: string; size: number; opacity?: number }> = ({ pos, color, size, opacity = 0.85 }) => (
  <sprite position={pos} scale={[size, size, 1]}>
    <spriteMaterial map={getGlowTexture()} color={color} transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
  </sprite>
);

const Flashlight: React.FC<{ p: PracticalLightSpec; color: string; k: number; g: number }> = ({ p, color, k, g }) => {
  const { finish } = useRenderStyle();
  const target = p.target ?? [p.pos[0], 0, p.pos[2] - 2];
  const aim = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(...target);
    return o;
  }, [target[0], target[1], target[2]]);
  const beam = useMemo(() => {
    const from = new THREE.Vector3(...p.pos);
    const to = new THREE.Vector3(...target);
    const len = Math.max(0.1, from.distanceTo(to));
    const mid = from.clone().add(to).multiplyScalar(0.5);
    // Cone apex (+Y) at the torch, base at the target.
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), from.clone().sub(to).normalize());
    return { len, mid, q, radius: Math.tan(0.35) * len };
  }, [p.pos[0], p.pos[1], p.pos[2], target[0], target[1], target[2]]);
  return (
    <>
      <primitive object={aim} />
      <spotLight position={p.pos} target={aim} color={color} intensity={6 * k} distance={14} angle={0.35} penumbra={0.6} decay={1.4} castShadow />
      {finish ? <Beams beams={[lampBeam(p.pos, target, 0.35, color, 0.6 * Math.min(1.5, k))]} /> : <mesh position={beam.mid} quaternion={beam.q}>
        <coneGeometry args={[beam.radius, beam.len, 24, 1, true]} />
        <meshBasicMaterial color={color} transparent opacity={0.12 * g} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>}
      <Glow pos={p.pos} color={color} size={0.7} opacity={0.85 * g} />
      {/* Pool of light where the beam lands: only on the ground; aimed at a person it would float as a disc. */}
      {target[1] < 0.35 && <mesh position={[target[0], target[1] + 0.03, target[2]]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[Math.max(0.6, beam.radius * 1.1), 40]} />
        <meshBasicMaterial map={getGlowTexture()} color={color} transparent opacity={0.6 * Math.min(1.5, k) * g} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>}
    </>
  );
};

/** Visible practical lights: each is a real light plus an additive glow (and a beam for flashlights). */
export const Practicals: React.FC<{ practicals: PracticalLightSpec[]; glow?: number }> = ({ practicals, glow: g = 1 }) => {
  const { finish } = useRenderStyle();
  return <>
    {practicals.map((p, i) => {
      const color = p.color ?? DEFAULT_COLOR[p.type];
      const k = p.intensity ?? 1;
      switch (p.type) {
        case "lamp":
          return (
            <group key={i}>
              <pointLight position={p.pos} color={color} intensity={1.4 * k} distance={6} decay={1.6} />
              <Glow pos={p.pos} color={color} size={0.55} opacity={0.18 * g} />
            </group>
          );
        case "flashlight":
          return <Flashlight key={i} p={p} color={color} k={k} g={g} />;
        case "window": {
          const target = p.target ?? [p.pos[0], 0, p.pos[2] + 3.2];
          const from = new THREE.Vector3(...p.pos);
          const to = new THREE.Vector3(...target);
          const len = Math.max(0.5, from.distanceTo(to));
          const mid = from.clone().add(to).multiplyScalar(0.5);
          const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), from.clone().sub(to).normalize());
          return (
            <group key={i}>
              <directionalLight position={p.pos} color={color} intensity={0.9 * k} target-position={target} />
              {/* Diagonal volumetric sunbeam / god-ray shaft from window into room */}
              {finish ? <Beams beams={[lampBeam(p.pos, target, Math.atan(1.1 / len), color, 0.3 * Math.min(1.5, k))]} /> : <mesh position={[mid.x, mid.y, mid.z]} quaternion={q}>
                <cylinderGeometry args={[0.45, 1.35, len, 12, 1, true]} />
                <meshBasicMaterial
                  color={color}
                  transparent
                  opacity={Math.min(0.16, 0.09 * k) * g}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                  side={THREE.DoubleSide}
                />
              </mesh>}
              <Glow pos={p.pos} color={color} size={2.8} opacity={0.38 * g} />
            </group>
          );
        }
        case "door-crack":
          return (
            <group key={i}>
              <mesh position={[p.pos[0], 0.03, p.pos[2]]} userData={GLOWS}>
                <boxGeometry args={[0.9, 0.04, 0.02]} />
                <meshBasicMaterial color={color} />
              </mesh>
              <pointLight position={[p.pos[0], 0.15, p.pos[2] + 0.2]} color={color} intensity={2 * k} distance={3} decay={1.5} />
              <Glow pos={[p.pos[0], 0.12, p.pos[2] + 0.05]} color={color} size={1.2} opacity={0.6 * g} />
            </group>
          );
        case "screen":
          return (
            <group key={i}>
              <pointLight position={[p.pos[0], p.pos[1], p.pos[2] + 0.4]} color={color} intensity={0.8 * k} distance={2.5} decay={1.6} />
              <Glow pos={p.pos} color={color} size={0.85} opacity={0.22 * g} />
            </group>
          );
      }
    })}
  </>;
};
