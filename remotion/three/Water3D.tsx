import React, { useMemo } from "react";
import * as THREE from "three";
import { toonGradient } from "./toon";

/**
 * Deterministic wave surface height and slope at world (x, z) and time tSec.
 * Shared by Water3D mesh displacement and floating boat buoyancy (ship / fishing-boat).
 */
export function waterWaveAt(
  x: number,
  z: number,
  tSec: number,
  amp = 0.09,
): { y: number; pitch: number; roll: number } {
  const kx = 0.42;
  const kz = 0.52;
  const p1 = x * kx + tSec * 1.55;
  const p2 = z * kz - tSec * 1.15;
  const p3 = (x + z) * 0.28 + tSec * 0.85;
  const y = amp * (Math.sin(p1) * 0.52 + Math.cos(p2) * 0.34 + Math.sin(p3) * 0.14);
  const dydx = amp * (Math.cos(p1) * kx * 0.52 + Math.cos(p3) * 0.28 * 0.14);
  const dydz = amp * (-Math.sin(p2) * kz * 0.34 + Math.cos(p3) * 0.28 * 0.14);
  return {
    y,
    roll: -Math.atan(dydx) * 1.35,
    pitch: Math.atan(dydz) * 1.35,
  };
}

const waterTexCache = new Map<string, THREE.CanvasTexture>();

function getWaterSurfaceTexture(shallow: string, deep: string): THREE.CanvasTexture {
  const key = `${shallow}:${deep}`;
  const hit = waterTexCache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  if (ctx) {
    // Shore-to-deep color gradient
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, deep);
    grad.addColorStop(0.55, shallow);
    grad.addColorStop(1.0, deep);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Stylized curved wave crests and whitecap glints
    for (let row = 0; row < 16; row++) {
      const y = row * 32 + 10;
      ctx.strokeStyle = row % 2 === 0 ? "rgba(224,242,254,0.34)" : "rgba(15,23,42,0.16)";
      ctx.lineWidth = row % 2 === 0 ? 3.5 : 2.5;
      for (let col = 0; col < 4; col++) {
        const x = col * 128 + ((row * 47) % 64);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 28, y - 7, x + 56, y);
        ctx.quadraticCurveTo(x + 84, y + 6, x + 108, y - 1);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.needsUpdate = true;
  waterTexCache.set(key, tex);
  return tex;
}

export type Water3DProps = {
  baseY: number;
  shallowColor: string;
  deepColor: string;
  frame: number;
  fps?: number;
  amp?: number;
  /** Optional pier/shoreline Z where animated white foam laps against the edge. */
  foamZ?: number;
  foamWidth?: number;
};

/** Animated 3D wave surface with rolling vertex swells, shore-to-deep gradient, and pulsing shoreline foam. */
export const Water3D: React.FC<Water3DProps> = ({
  baseY,
  shallowColor,
  deepColor,
  frame,
  fps = 30,
  amp = 0.09,
  foamZ,
  foamWidth = 26,
}) => {
  const tSec = frame / Math.max(1, fps);
  const map = useMemo(() => {
    const tex = getWaterSurfaceTexture(shallowColor, deepColor);
    tex.offset.set((tSec * 0.04) % 1, (tSec * 0.025) % 1);
    return tex;
  }, [shallowColor, deepColor, tSec]);

  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(96, 96, 26, 26);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      pos.setY(i, waterWaveAt(vx, vz, tSec, amp).y);
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
    return g;
  }, [tSec, amp]);

  const foamPulse = 0.36 + 0.16 * Math.sin(tSec * 2.2);
  const foamDepth = 0.45 + 0.12 * Math.sin(tSec * 2.2);

  return (
    <group>
      <mesh geometry={geo} position={[0, baseY, 0]} receiveShadow>
        <meshToonMaterial gradientMap={toonGradient(3)} map={map} />
      </mesh>
      {foamZ !== undefined && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, baseY + 0.06 + Math.sin(tSec * 1.55) * amp * 0.5, foamZ]}>
          <planeGeometry args={[foamWidth, foamDepth]} />
          <meshBasicMaterial color="#E0F2FE" transparent opacity={foamPulse} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
};
