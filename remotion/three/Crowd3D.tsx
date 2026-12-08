import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { CrowdSpec } from "../../src/script/scriptJson.js";

/** Per-member bob and cheer for a crowd at time `tSec` (cheer starts at `cheerS`): [lift, armsUp 0..1]. */
export function crowdMotion(i: number, tSec: number, cheerS: number | undefined): [number, number] {
  const phase = (i * 1.618) % (Math.PI * 2);
  const idle = Math.sin(tSec * 2.2 + phase) * 0.025;
  if (cheerS === undefined || tSec < cheerS) return [idle, 0];
  const k = Math.min(1, (tSec - cheerS) / 0.25);
  const jump = Math.abs(Math.sin((tSec - cheerS) * 7 + phase)) * 0.22 * k;
  return [idle + jump, k];
}

const BODY = new THREE.CapsuleGeometry(0.26, 0.55, 4, 10);
const HEAD = new THREE.SphereGeometry(0.22, 12, 10);
const ARM = new THREE.CapsuleGeometry(0.06, 0.4, 2, 6);

/** Instanced "bean" crowd: rows × cols simple figures that idle-bob and jump with arms up from the cheer word. */
const CrowdBlock: React.FC<{ spec: CrowdSpec; tSec: number; cheerS?: number }> = ({ spec, tSec, cheerS }) => {
  const rows = spec.rows ?? 3;
  const cols = spec.cols ?? 6;
  const n = rows * cols;
  const spacing = spec.spacing ?? 0.85;
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);
  const armRef = useRef<THREE.InstancedMesh>(null);
  const colors = useMemo(() => (spec.colors?.length ? spec.colors : ["#9A4A3C", "#3F6E8C", "#C9A13B", "#4E7A4A", "#6B4E7A", "#B06A3A"]), [spec.colors]);
  const skins = ["#F1C9A5", "#D9A577", "#B07A4F", "#8A5A3B"];

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3(1, 1, 1);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / cols);
      const k = i % cols;
      // Staggered rows with a little jitter so it never reads as a grid.
      const x = (k - (cols - 1) / 2) * spacing + (r % 2 ? spacing * 0.5 : 0) + Math.sin(i * 12.9) * 0.08;
      const z = -r * spacing * 0.9 + Math.cos(i * 7.3) * 0.06;
      const h = 0.92 + ((i * 0.37) % 0.18);
      const [lift, arms] = crowdMotion(i, tSec, cheerS);
      m.compose(new THREE.Vector3(x, 0.55 * h + lift, z), q.identity(), s.set(1, h, 1));
      bodyRef.current?.setMatrixAt(i, m);
      bodyRef.current?.setColorAt(i, c.set(colors[i % colors.length]!));
      m.compose(new THREE.Vector3(x, 1.18 * h + lift, z), q.identity(), s.set(1, 1, 1));
      headRef.current?.setMatrixAt(i, m);
      headRef.current?.setColorAt(i, c.set(skins[(i * 3) % skins.length]!));
      for (const side of [-1, 1]) {
        const a = side * (0.25 + arms * 2.4);
        q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), a);
        const ax = x + side * 0.3 + Math.sin(a) * -0.2 * side * side;
        const ay = 0.7 * h + lift + (arms > 0 ? arms * 0.35 : 0);
        m.compose(new THREE.Vector3(ax, ay, z), q, s.set(1, 1, 1));
        armRef.current?.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), m);
        armRef.current?.setColorAt(i * 2 + (side > 0 ? 1 : 0), c.set(colors[i % colors.length]!));
      }
    }
    for (const ref of [bodyRef, headRef, armRef]) {
      if (!ref.current) continue;
      ref.current.instanceMatrix.needsUpdate = true;
      if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group position={[spec.pos[0], 0, spec.pos[1]]} rotation={[0, spec.rotY ?? 0, 0]}>
      <instancedMesh ref={bodyRef} args={[BODY, undefined, n]} castShadow>
        <meshToonMaterial />
      </instancedMesh>
      <instancedMesh ref={headRef} args={[HEAD, undefined, n]} castShadow>
        <meshToonMaterial />
      </instancedMesh>
      <instancedMesh ref={armRef} args={[ARM, undefined, n * 2]}>
        <meshToonMaterial />
      </instancedMesh>
    </group>
  );
};

/** Background crowds (stadium, rally, market, audience) as cheap instanced figures. */
export const Crowd3D: React.FC<{ crowds: CrowdSpec[]; frame: number; durationFrames: number; fps: number }> = ({ crowds, frame, durationFrames, fps }) => (
  <>
    {crowds.map((c, i) => (
      <CrowdBlock
        key={i}
        spec={c}
        tSec={frame / Math.max(1, fps)}
        {...(c.cheerAtPct !== undefined ? { cheerS: (c.cheerAtPct * Math.max(1, durationFrames - 1)) / Math.max(1, fps) } : {})}
      />
    ))}
  </>
);
