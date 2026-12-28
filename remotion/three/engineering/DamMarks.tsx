/** The water's push, the dam's answer to it, realistic reservoir water, and frothy spillway/turbine streams. */
import React, { useMemo } from "react";
import * as THREE from "three";
import { add, length, scale as times, sub, type Vec } from "../../lib/model/registry";
import { getShoreFoamTexture, getWaterNormalTexture, waterWaveAt } from "../waterTex";

let cachedDepthGradTex: THREE.CanvasTexture | null = null;
/** Vertical water-depth colour gradient with subtle sunlit caustic bands near the top. */
export function getWaterDepthTexture(): THREE.CanvasTexture {
  if (cachedDepthGradTex) return cachedDepthGradTex;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, "#4CB5E5");
  grad.addColorStop(0.14, "#2B93CA");
  grad.addColorStop(0.45, "#1A6B9E");
  grad.addColorStop(0.8, "#114A75");
  grad.addColorStop(1.0, "#0A3052");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle sunlit refraction / caustic ribbons in the upper 40% of the water column
  ctx.save();
  for (let i = 0; i < 14; i++) {
    const x = ((i * 23 + 11) % 256);
    const len = 65 + (i % 4) * 24;
    const beam = ctx.createLinearGradient(x, 0, x + 18, len);
    beam.addColorStop(0, "rgba(180, 238, 255, 0.22)");
    beam.addColorStop(1, "rgba(180, 238, 255, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(x - 4, 0);
    ctx.lineTo(x + 8, 0);
    ctx.lineTo(x + 26, len);
    ctx.lineTo(x + 8, len);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  cachedDepthGradTex = tex;
  return tex;
}

/** Realistic animated cutaway reservoir volume: depth-graded translucent body, rippled wave surface, and dam-contact foam. */
export const ReservoirWater: React.FC<{
  geometry: THREE.BufferGeometry;
  pool: { min: Vec; max: Vec };
  level: number;
  tSec: number;
  fade?: number;
}> = ({ geometry, pool, level, tSec, fade = 0 }) => {
  const depthMap = useMemo(() => getWaterDepthTexture(), []);
  const bodyNormal = useMemo(() => {
    const t = getWaterNormalTexture("ocean").clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 2);
    t.needsUpdate = true;
    return t;
  }, []);
  const surfaceNormal = useMemo(() => {
    const t = getWaterNormalTexture("river").clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 3);
    t.needsUpdate = true;
    return t;
  }, []);
  const foamTex = useMemo(() => {
    const t = getShoreFoamTexture().clone();
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.repeat.set(4, 1);
    t.needsUpdate = true;
    return t;
  }, []);

  // Deterministic frame-driven normal & foam scrolling
  bodyNormal.offset.set((tSec * 0.04) % 1, (-tSec * 0.025) % 1);
  surfaceNormal.offset.set((-tSec * 0.11) % 1, (tSec * 0.04) % 1);
  foamTex.offset.set((tSec * 0.08) % 1, 0);

  const bed = pool.min[1];
  const widthX = Math.max(1, pool.max[0] - pool.min[0]);
  const depthZ = Math.max(1, pool.max[2] - pool.min[2]);
  const midX = (pool.min[0] + pool.max[0]) / 2;
  const midZ = (pool.min[2] + pool.max[2]) / 2;

  // Assign vertical-depth UVs to the reservoir geometry so the depth gradient always maps top->bottom accurately.
  const mappedBody = useMemo(() => {
    const g = geometry.clone();
    const pos = g.getAttribute("position") as THREE.BufferAttribute;
    const uvs = new Float32Array(pos.count * 2);
    const h = Math.max(1, level);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      uvs[i * 2] = (x - pool.min[0]) / widthX;
      uvs[i * 2 + 1] = Math.max(0, Math.min(1, (y - bed) / h));
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    return g;
  }, [geometry, level, bed, pool.min[0], widthX]);

  // Animated wave-displaced top surface mesh right at the live water level.
  const surfaceGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(widthX, depthZ, 24, 12);
    g.rotateX(-Math.PI / 2);
    const pos = g.getAttribute("position") as THREE.BufferAttribute;
    const waveAmp = Math.min(level * 0.018, widthX * 0.008);
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      // Scale to wave-space coordinates so swells read naturally across the reservoir surface.
      const wx = (lx / widthX) * 14;
      const wz = (lz / depthZ) * 9;
      const w = waterWaveAt(wx, wz, tSec * 1.1, waveAmp);
      pos.setY(i, w.y);
    }
    g.computeVertexNormals();
    return g;
  }, [widthX, depthZ, level, tSec]);

  const effectiveFade = Math.min(0.28, fade);
  const bodyTint = useMemo(
    () => `#${new THREE.Color("#FFFFFF").lerp(new THREE.Color("#C7D8E8"), effectiveFade).getHexString()}`,
    [effectiveFade],
  );
  const surfaceColor = useMemo(
    () => `#${new THREE.Color("#2D98CE").lerp(new THREE.Color("#7AB8D9"), effectiveFade).getHexString()}`,
    [effectiveFade],
  );
  const bodyNormalScale = useMemo(() => new THREE.Vector2(0.45, 0.45), []);
  const surfaceNormalScale = useMemo(() => new THREE.Vector2(0.85, 0.85), []);
  const foamWidth = Math.max(widthX * 0.06, depthZ * 0.08);

  if (level <= 0.1) return null;

  return (
    <group>
      {/* Translucent depth-graded water body */}
      <mesh geometry={mappedBody} receiveShadow renderOrder={1001}>
        <meshPhysicalMaterial
          color={bodyTint}
          map={depthMap}
          normalMap={bodyNormal}
          normalScale={bodyNormalScale}
          roughness={0.14}
          metalness={0.06}
          clearcoat={0.85}
          clearcoatRoughness={0.08}
          ior={1.33}
          envMapIntensity={1.25}
          transparent
          opacity={0.86}
          depthWrite={false}
        />
      </mesh>
      {/* Rippled sunlit water surface */}
      <mesh geometry={surfaceGeo} position={[midX, bed + level + level * 0.003, midZ]} receiveShadow renderOrder={1002}>
        <meshPhysicalMaterial
          color={surfaceColor}
          normalMap={surfaceNormal}
          normalScale={surfaceNormalScale}
          roughness={0.08}
          metalness={0.08}
          clearcoat={1.0}
          clearcoatRoughness={0.05}
          ior={1.33}
          envMapIntensity={1.55}
          transparent
          opacity={0.92}
        />
      </mesh>
      {/* Subtle animated foam line where reservoir water laps against the upstream dam wall */}
      <mesh
        position={[pool.max[0] - foamWidth * 0.45, bed + level + level * 0.012, midZ]}
        rotation={[-Math.PI / 2, 0, Math.PI / 2]}
        renderOrder={1003}
      >
        <planeGeometry args={[depthZ * 0.98, foamWidth]} />
        <meshBasicMaterial map={foamTex} transparent opacity={0.78} depthWrite={false} />
      </mesh>
    </group>
  );
};

/** One arrow from `from` to its head at `to`. It joins the see-through pass, or the water drawn there would tint it. */
export function Arrow({ from, to, radius, color }: { from: Vec; to: Vec; radius: number; color: string }) {
  const way = sub(to, from);
  const long = length(way);
  if (long < radius * 4) return null;
  const unit = times(way, 1 / long);
  const spin = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...unit));
  const head = radius * 6;
  return (
    <>
      <mesh position={add(from, times(unit, (long - head) / 2))} quaternion={spin} renderOrder={1004}>
        <cylinderGeometry args={[radius, radius, Math.max(0, long - head), 12]} />
        <meshBasicMaterial color={color} toneMapped={false} depthTest={false} transparent />
      </mesh>
      <mesh position={add(to, times(unit, -head / 2))} quaternion={spin} renderOrder={1004}>
        <coneGeometry args={[radius * 2.6, head, 16]} />
        <meshBasicMaterial color={color} toneMapped={false} depthTest={false} transparent />
      </mesh>
    </>
  );
}

/** Rushing water along a path, with glossy translucent core, animated whitewater foam streaks, and toe spray mist. */
export function Stream({ path, radius, color, tSec }: { path: Vec[]; radius: number; color: string; tSec: number }) {
  const parts = path.slice(1).map((to, i) => ({ from: path[i]!, way: sub(to, path[i]!) }));
  const end = path.at(-1);
  return (
    <>
      {parts.map(({ from, way }, i) => {
        const long = length(way);
        const unit = times(way, 1 / Math.max(1e-6, long));
        const spin = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...unit));
        return (
          <React.Fragment key={i}>
            <mesh position={add(from, times(way, 0.5))} quaternion={spin} renderOrder={1002}>
              <cylinderGeometry args={[radius * 0.9, radius * 1.15, long, 14]} />
              <meshPhysicalMaterial color={color} roughness={0.12} metalness={0.05} clearcoat={0.9} transparent opacity={0.84} />
            </mesh>
            {[0, 1, 2, 3, 4, 5].map(k => {
              const phase = (k / 6 + tSec * 1.15) % 1;
              return (
                <mesh key={k} position={add(from, times(way, phase))} quaternion={spin} renderOrder={1003}>
                  <capsuleGeometry args={[radius * 0.32, radius * 1.1, 6, 8]} />
                  <meshBasicMaterial color="#EEF8FF" transparent opacity={0.82} depthWrite={false} />
                </mesh>
              );
            })}
          </React.Fragment>
        );
      })}
      {end && (
        <group position={end} renderOrder={1003}>
          {[0, 1, 2].map(k => {
            const p = (tSec * 1.4 + k * 0.33) % 1;
            const r = radius * (1.2 + p * 1.6);
            return (
              <mesh key={k} position={[(k - 1) * radius * 0.9, p * radius * 1.4, (k % 2) * radius * 0.5]}>
                <sphereGeometry args={[r, 10, 8]} />
                <meshBasicMaterial color="#E6F4FC" transparent opacity={(1 - p) * 0.45} depthWrite={false} />
              </mesh>
            );
          })}
        </group>
      )}
    </>
  );
}
