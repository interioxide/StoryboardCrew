/**
 * A gravity dam cut open and filling the frame: bedrock below, lake and valley behind, and whatever the narration
 * names inside it. Drawn in metres; the geometry comes from `lib/model/damSection.ts`.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { hillAt, straight, type DamSectionPlan, type P2, type SectionItem } from "../../lib/model/damSection";
import type { Vec } from "../../lib/model/registry";
import { hash2i } from "../../lib/noise";
import { getWaterNormalTexture } from "../waterTex";
import { Bedrock, FAR, Rain, Sky } from "./DamLandscape";
import { Arrow } from "./DamMarks";
import { clamp, cutConcreteTexture, foamTexture, lakeTexture, pipeWaterTexture, shaftTexture, smooth, sprayTexture, steelTexture, surfaceTexture, wallTexture } from "./sectionTextures";
import type { Look } from "./subject";

/** A fixed scatter: the same numbers in every browser tab that renders a frame. */
const noise = (n: number) => hash2i(n, 0, 29);

const curveOf = (points: P2[]) => new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, "centripetal");

/** A flat band `half` to either side of a path, up to `share` of its length. */
function band(points: P2[], half: number, share = 1): THREE.BufferGeometry {
  const curve = curveOf(points);
  const n = 96;
  const at: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const long = curve.getLength() / (half * 16);
  for (let i = 0; i <= n; i++) {
    const u = Math.max(1e-4, share) * (i / n);
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u);
    at.push(p.x - t.y * half, p.y + t.x * half, 0, p.x + t.y * half, p.y - t.x * half, 0);
    uv.push(u * long, 1, u * long, 0);
    if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
  }
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(at.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

export const Band: React.FC<{ path: P2[]; half: number; share?: number; z: number; color?: string; map?: THREE.Texture; opacity?: number; order?: number }> = ({ path, half, share = 1, z, color = "#FFFFFF", map, opacity = 1, order = 1010 }) => {
  const geometry = useMemo(() => band(path, half, share), [path, half, share]);
  return share <= 0.002 || opacity <= 0 ? null : (
    <mesh geometry={geometry} position={[0, 0, z]} renderOrder={order}>
      <meshBasicMaterial color={color} map={map ?? null} side={THREE.DoubleSide} transparent opacity={opacity} depthWrite={false} toneMapped={false} />
    </mesh>
  );
};

/** A steel pipe cut along its length, with the water racing down it. */
const Pipe: React.FC<{ path: P2[]; half: number; share: number; tSec: number }> = ({ path, half, share, tSec }) => {
  const steel = useMemo(steelTexture, []);
  const water = useMemo(() => { const t = pipeWaterTexture().clone(); t.needsUpdate = true; return t; }, []);
  water.offset.x = -((tSec * 1.15) % 1);
  return (
    <>
      <Band path={path} half={half * 1.36} share={share} z={0.5} map={steel} order={1007} />
      <Band path={path} half={half} share={share} z={0.7} map={water} order={1008} />
      {share > 0.98 && <Bubbles path={path} half={half} tSec={tSec} />}
    </>
  );
};

/** Air carried along in fast water. */
const Bubbles: React.FC<{ path: P2[]; half: number; tSec: number }> = ({ path, half, tSec }) => {
  const curve = useMemo(() => curveOf(path), [path]);
  const count = Math.round(curve.getLength() / 3.2);
  return (
    <>
      {Array.from({ length: count }, (_, k) => {
        const u = (noise(k + 200) + tSec * (0.42 + noise(k + 260) * 0.14)) % 1;
        const p = curve.getPointAt(u);
        const t = curve.getTangentAt(u);
        const off = (noise(k + 320) - 0.5) * half * 1.5;
        return (
          <mesh key={k} position={[p.x - t.y * off, p.y + t.x * off, 1.2]} rotation={[0, 0, Math.atan2(t.y, t.x)]} scale={[2.6, 1, 1]} renderOrder={1009}>
            <circleGeometry args={[0.28 + noise(k + 380) * 0.4, 10]} />
            <meshBasicMaterial color="#FFFFFF" transparent opacity={0.75 * Math.min(1, u * 10, (1 - u) * 10)} depthWrite={false} toneMapped={false} />
          </mesh>
        );
      })}
    </>
  );
};

/** Bright dashes moving along a path: the way a slow or hidden flow is marked. */
export const Flow: React.FC<{ path: P2[]; tSec: number; size: number; count: number; speed: number; z: number; share?: number; color?: string; opacity?: number }> = ({ path, tSec, size, count, speed, z, share = 1, color = "#FFFFFF", opacity = 0.95 }) => {
  const curve = useMemo(() => curveOf(path), [path]);
  return (
    <>
      {Array.from({ length: count }, (_, k) => {
        const u = (k / count + tSec * speed) % 1;
        if (u > share) return null;
        const p = curve.getPointAt(u);
        const t = curve.getTangentAt(u);
        return (
          <mesh key={k} position={[p.x, p.y, z]} rotation={[0, 0, Math.atan2(t.y, t.x) - Math.PI / 2]} renderOrder={1014}>
            <capsuleGeometry args={[size, size * 4.5, 4, 8]} />
            <meshBasicMaterial color={color} transparent opacity={opacity * Math.min(1, u * 10, (1 - u) * 10)} depthWrite={false} toneMapped={false} />
          </mesh>
        );
      })}
    </>
  );
};

export const extruded = (outline: P2[], depth: number) =>
  new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: false });

export const Box: React.FC<{ at: Vec; size: Vec; color: string; emissive?: string; metal?: number; map?: THREE.Texture }> = ({ at, size, color, emissive, metal = 0, map }) => (
  <mesh position={at} castShadow receiveShadow>
    <boxGeometry args={size} />
    <meshStandardMaterial color={color} map={map ?? null} roughness={metal ? 0.4 : 0.85} metalness={metal} emissive={emissive ?? "#000000"} />
  </mesh>
);

/** Still or running water with its cut face at the front and its surface reaching back to the shore. */
/** `swell` scales the ripples: 1 for a lake seen from far off. `silt` tints muddy water. */
export const Water: React.FC<{ from: number; to: number; level: number; back: number; tSec: number; run: number; dull: number; swell?: number; silt?: string }> = ({ from, to, level, back, tSec, run, dull, swell = 1, silt = "#FFFFFF" }) => {
  const maps = useMemo(() => {
    const own = (t: THREE.Texture, x: number, y: number) => { const c = t.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(x, y); c.needsUpdate = true; return c; };
    const wide = to - from;
    return {
      face: own(lakeTexture(), wide / 230, 1), shafts: own(shaftTexture(), wide / 230, 1),
      top: own(surfaceTexture(), wide / 210, back / 210), ripple: own(getWaterNormalTexture("river"), wide / 60, back / 60),
    };
  }, [from, to, back]);
  const drift = tSec * (0.004 + run * 0.1);
  maps.face.offset.x = -drift % 1;
  maps.shafts.offset.x = Math.sin(tSec * 0.35) * 0.02;
  maps.top.offset.set((-drift * 1.2 - tSec * 0.004) % 1, (tSec * 0.006) % 1);
  maps.ripple.offset.set((-tSec * (0.03 + run * 0.3)) % 1, (tSec * 0.02) % 1);
  const mid = (from + to) / 2;
  const tint = `#${new THREE.Color(silt).lerp(new THREE.Color("#74838C"), dull).getHexString()}`;
  /** The surface where the cut meets it, heaving a little. */
  const edge: P2[] = [];
  for (let x = Math.max(from, -420); x <= Math.min(to, 620); x += 5 * swell) {
    edge.push([x, level + (-0.35 + (Math.sin((x / swell) * 0.21 - tSec * (1.4 + run * 4)) * 0.3 + Math.sin((x / swell) * 0.083 + tSec * 0.9) * 0.35) * (1 + dull)) * swell]);
  }
  edge.push([Math.min(to, 620), edge.at(-1)?.[1] ?? level]);
  return level <= 0.2 ? null : (
    <>
      <mesh position={[mid, level / 2, 0.15]}>
        <planeGeometry args={[to - from, level]} />
        <meshBasicMaterial map={maps.face} color={tint} toneMapped={false} />
      </mesh>
      {level > 20 && dull < 0.5 && (
        <mesh position={[mid, level / 2, 0.2]} renderOrder={1001}>
          <planeGeometry args={[to - from, level]} />
          <meshBasicMaterial map={maps.shafts} transparent opacity={1 - dull * 2} depthWrite={false} toneMapped={false} />
        </mesh>
      )}
      <mesh position={[mid, level, -back / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[to - from, back]} />
        <meshStandardMaterial map={maps.top} color={tint} normalMap={maps.ripple} normalScale={new THREE.Vector2(0.5, 0.5)} roughness={0.32} envMapIntensity={0.8} />
      </mesh>
      {edge.length > 2 && <Band path={edge} half={0.55 * swell} z={0.35} color="#CDEBF2" opacity={0.9 - dull * 0.4} order={1002} />}
    </>
  );
};

/** The lake drawn as what it is, a store of energy: its bars fill as the water rises. */
const Battery: React.FC<{ s: DamSectionPlan; level: number; shown: number }> = ({ s, level, shown }) => {
  const [left, right, low, high] = [-s.base * 0.64, -9, 9, s.depth - 9];
  const cells = 5;
  const full = clamp((level - low) / (high - low)) * cells;
  const each = (high - low) / cells;
  const rim = 3;
  return shown <= 0 ? null : (
    <group position={[0, 0, 1]}>
      {([[left, low, rim, high - low], [right - rim, low, rim, high - low], [left, low, right - left, rim], [left, high - rim, right - left, rim], [(left + right) / 2 - 13, high, 26, 7]] as const).map(([x, y, w, h], i) => (
        <mesh key={i} position={[x + w / 2, y + h / 2, 0]} renderOrder={1012}>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial color="#FFFFFF" transparent opacity={shown} depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
      {Array.from({ length: cells }, (_, i) => (
        <mesh key={`c${i}`} position={[(left + right) / 2, low + (i + 0.5) * each, 0]} renderOrder={1011}>
          <planeGeometry args={[right - left - 14, each - 5]} />
          <meshBasicMaterial color="#7CF26B" transparent opacity={0.6 * shown * clamp(full - i)} depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
};

const Machines: React.FC<{ s: DamSectionPlan; tSec: number; run: number }> = ({ s, tSec, run }) => {
  const { house, turbine, generator } = s;
  const wide = house.right - house.left;
  const mid = (house.left + house.right) / 2;
  const deep = 46;
  const turn = tSec * 3.4 * run;
  const wall = 2.6;
  const plaster = useMemo(() => { const t = cutConcreteTexture().clone(); t.repeat.set(0.7, 0.7); t.needsUpdate = true; return t; }, []);
  return (
    <>
      {/* The hall: floor, back, sides and roof, open toward the viewer. */}
      <Box at={[mid, house.floor / 2, -deep / 2 - 1]} size={[wide, house.floor, deep]} color="#C9C7BF" map={plaster} />
      <Box at={[mid, (house.floor + house.height) / 2, -deep]} size={[wide, house.height - house.floor, 2]} color="#FFF3DC" map={plaster} />
      {[house.left + wall / 2, house.right - wall / 2].map(x => (
        <Box key={x} at={[x, (house.floor + house.height) / 2, -deep / 2]} size={[wall, house.height - house.floor, deep]} color="#FFFDF6" map={plaster} />
      ))}
      <Box at={[mid, house.height + 1.4, -deep / 2]} size={[wide + 5, 2.8, deep + 4]} color="#55656F" />
      {[-0.3, 0, 0.3].map(u => (
        <React.Fragment key={u}>
          <Box at={[mid + u * wide, house.height * 0.8, -deep + 1.4]} size={[9.4, 8.4, 0.6]} color="#4A535A" />
          {[-1, 1].map(k => <Box key={k} at={[mid + u * wide + k * 2.1, house.height * 0.8, -deep + 1.7]} size={[3.7, 7.2, 0.6]} color="#A9CFE0" emissive="#33505E" metal={0.2} />)}
        </React.Fragment>
      ))}
      {/* The travelling crane that lifts the machines out for repair. */}
      <Box at={[mid, house.height * 0.93, -deep * 0.55]} size={[wide - 6, 1.8, 2.4]} color="#D9A227" metal={0.3} />
      <Box at={[mid + wide * 0.24, house.height * 0.9, -deep * 0.55]} size={[4, 2.6, 3.4]} color="#8C6A1F" metal={0.3} />
      {/* The turbine sits in a chamber of water. */}
      <mesh position={[turbine.x, turbine.y, -0.4]} renderOrder={1009}>
        <circleGeometry args={[turbine.radius * 1.25, 40]} />
        <meshBasicMaterial color="#15597F" />
      </mesh>
      <mesh position={[turbine.x, turbine.y, 0]}>
        <torusGeometry args={[turbine.radius * 1.3, turbine.radius * 0.11, 12, 48]} />
        <meshStandardMaterial color="#7C8890" metalness={0.75} roughness={0.38} />
      </mesh>
      <group position={[turbine.x, turbine.y, 2]} rotation={[0, turn, 0]}>
        <mesh castShadow><cylinderGeometry args={[turbine.radius * 0.34, turbine.radius * 0.24, turbine.radius * 1.05, 20]} /><meshStandardMaterial color="#8C949B" metalness={0.6} roughness={0.35} /></mesh>
        {Array.from({ length: 9 }, (_, k) => (
          <group key={k} rotation={[0, (k / 9) * Math.PI * 2, 0]}>
            <mesh position={[turbine.radius * 0.66, 0, 0]} rotation={[0.62, 0, 0]} castShadow>
              <boxGeometry args={[turbine.radius * 0.72, turbine.radius * 0.95, 0.9]} />
              <meshStandardMaterial color={k % 3 ? "#E0B04C" : "#C07A2C"} metalness={0.6} roughness={0.32} />
            </mesh>
          </group>
        ))}
      </group>
      <group position={[turbine.x, 0, 0]}>
        <Box at={[0, (turbine.y + generator.y) / 2 + 2, 0]} size={[2.6, generator.y - turbine.y, 2.6]} color="#C9CED3" metal={0.6} />
      </group>
      {/* The generator: magnets turning inside a ring of copper coils. */}
      <group position={[generator.x, generator.y, -generator.radius * 0.35]}>
        <group rotation={[0, turn, 0]}>
          <mesh castShadow><cylinderGeometry args={[generator.radius * 0.72, generator.radius * 0.72, generator.height, 32]} /><meshStandardMaterial color="#59636C" metalness={0.4} roughness={0.5} /></mesh>
          {Array.from({ length: 12 }, (_, k) => (
            <group key={k} rotation={[0, (k / 12) * Math.PI * 2, 0]}>
              <Box at={[generator.radius * 0.75, 0, 0]} size={[2, generator.height * 0.92, generator.radius * 0.28]} color={k % 2 ? "#C22F3A" : "#2A56A8"} metal={0.2} />
            </group>
          ))}
        </group>
        {Array.from({ length: 13 }, (_, k) => {
          const a = Math.PI + (k / 12) * Math.PI;
          return (
            <group key={k} rotation={[0, Math.PI - a, 0]}>
              <Box at={[-generator.radius * 1.03, 0, 0]} size={[3.4, generator.height * 1.25, 3.2]} color="#C77A3E" metal={0.75} />
            </group>
          );
        })}
      </group>
    </>
  );
};

/** Power leaving the hall for a home on the bank. */
const Grid: React.FC<{ s: DamSectionPlan; tSec: number; on: number }> = ({ s, tSec, on }) => {
  const x = s.house.right + 36;
  const z = -112;
  const y = Math.max(hillAt(s, x, z), s.river.level + 5) + 1;
  const pylon = { x: s.house.right + 6, z: -80 };
  const ground = Math.max(hillAt(s, pylon.x, pylon.z), 0);
  const [wires, path] = useMemo(() => {
    const [from, over, to] = [new THREE.Vector3(s.house.right - 9, s.house.height + 3, -30), new THREE.Vector3(pylon.x, ground + 80, pylon.z), new THREE.Vector3(x - 8, y + 27, z + 12)];
    // Each span hangs in its own curve from its insulators.
    const hang = (a: THREE.Vector3, b: THREE.Vector3, sag: number) => Array.from({ length: 12 }, (_, i) => {
      const u = i / 12;
      return a.clone().lerp(b, u).add(new THREE.Vector3(0, -4 * sag * u * (1 - u), 0));
    });
    const run = (dz: number) => {
      const off = new THREE.Vector3(0, 0, dz);
      const [a, b, c] = [from.clone().add(off), over.clone().add(new THREE.Vector3(dz * 1.6, 0, 0)), to.clone().addScaledVector(off, 0.4)];
      return new THREE.CatmullRomCurve3([...hang(a, b, 5), ...hang(b, c, 5), c]);
    };
    return [[-6, 0, 6].map(dz => new THREE.TubeGeometry(run(dz), 70, 0.36, 5)), run(0)];
  }, [s]);
  const roof = useMemo(() => extruded([[-19, 0], [19, 0], [0, 13]], 30).translate(0, 0, -15), []);
  const tower = useMemo(() => {
    // Four legs drawing together, laced with braces.
    const bars: THREE.BufferGeometry[] = [];
    const bar = (a: THREE.Vector3, b: THREE.Vector3, r: number) => {
      const g = new THREE.CylinderGeometry(r, r, a.distanceTo(b), 5);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
      const m = a.clone().add(b).multiplyScalar(0.5);
      bars.push(g.translate(m.x, m.y, m.z));
    };
    const leg = (k: number, h: number) => { const w = 8.5 * (1 - h / 98); return new THREE.Vector3([-w, w, w, -w][k % 4], h, [-w, -w, w, w][k % 4]); };
    const levels = [0, 18, 34, 48, 60, 71, 86];
    levels.slice(1).forEach((h, n) => [0, 1, 2, 3].forEach(k => {
      bar(leg(k, levels[n]!), leg(k, h), 0.62);
      bar(leg(k, levels[n]!), leg(k + 1, h), 0.32);
      bar(leg(k + 1, levels[n]!), leg(k, h), 0.32);
    }));
    [82, 70].forEach(h => bar(new THREE.Vector3(-13, h, 0), new THREE.Vector3(13, h, 0), 0.7));
    return mergeGeometries(bars)!;
  }, []);
  const glow = `#${new THREE.Color("#3A4048").lerp(new THREE.Color("#FFD98A"), on).getHexString()}`;
  return (
    <>
      <Box at={[x, y - 8, z]} size={[42, 18.4, 30]} color="#7D7462" />
      <Box at={[x, y + 11, z]} size={[31, 20, 23]} color="#EFE3CB" />
      <mesh geometry={roof} position={[x, y + 20.5, z]} castShadow>
        <meshStandardMaterial color="#9C4A35" roughness={0.85} />
      </mesh>
      {[-9, 9].map(dx => (
        <React.Fragment key={dx}>
          <Box at={[x + dx, y + 12, z + 11.6]} size={[9.4, 9.8, 0.5]} color="#F8F4EA" />
          {[-1, 1].map(k => (
            <mesh key={k} position={[x + dx + k * 2, y + 12, z + 12]}>
              <planeGeometry args={[3.4, 8]} />
              <meshBasicMaterial color={glow} toneMapped={false} />
            </mesh>
          ))}
        </React.Fragment>
      ))}
      <Box at={[x, y + 6.6, z + 11.7]} size={[5.4, 12, 0.7]} color="#5F3D26" />
      <mesh geometry={tower} position={[pylon.x, ground, pylon.z]} castShadow><meshStandardMaterial color="#6E7980" metalness={0.5} roughness={0.5} /></mesh>
      {wires.map((g, k) => <mesh key={k} geometry={g}><meshBasicMaterial color="#23292E" /></mesh>)}
      {on > 0 && [0, 1, 2, 3, 4].map(k => {
        const p = path.getPointAt((k / 5 + tSec * 0.45) % 1);
        return (
          <mesh key={k} position={p} renderOrder={1015}>
            <sphereGeometry args={[1.9, 12, 10]} />
            <meshBasicMaterial color="#FFE14A" transparent opacity={on} toneMapped={false} />
          </mesh>
        );
      })}
    </>
  );
};

/** Water going over the spillway as a wide sheet, white where it lands. */
const Spill: React.FC<{ s: DamSectionPlan; tSec: number; open: number; ghost?: string }> = ({ s, tSec, open, ghost }) => {
  const [map, puff] = useMemo(() => [foamTexture(), sprayTexture()], []);
  const bay = s.bays.find(b => b.spill)!;
  const deep = ghost ? s.width : bay.from - bay.to - 3;
  const top = ghost ? s.crown : s.sill;
  const thick = ghost ? 5 : 5.5;
  const path = useMemo(() => straight([[-4, top + thick * 0.8], [s.crest, top + thick * 0.8], [s.crest + (s.base - s.crest) * 0.06, s.sill * 0.94 + thick], [s.base, thick * 0.7], [s.base + 26, s.river.level]]), [s, top, thick]);
  const sheet = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(path.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, "centripetal");
    const n = 60;
    const at: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt(i / n);
      at.push(p.x, p.y, 0, p.x, p.y, -deep);
      uv.push(0, -i / 14, deep / 40, -i / 14);
      if (i) index.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
    }
    const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }, [s, deep]);
  const rush = useMemo(() => { const t = pipeWaterTexture().clone(); t.needsUpdate = true; return t; }, []);
  rush.offset.x = -((tSec * 1.6) % 1);
  map.offset.set(0, (tSec * 1.5) % 1);
  if (open <= 0) return null;
  const reach = smooth(open * 1.0);
  return (
    <group position={[0, 0, bay.from]}>
      <mesh geometry={sheet} renderOrder={1006}>
        <meshBasicMaterial {...(ghost ? { color: ghost } : { map })} side={THREE.DoubleSide} transparent opacity={(ghost ? 0.42 : 0.96) * open} depthWrite={false} />
      </mesh>
      <Band path={path} half={thick * 0.55} share={reach} z={0.9} {...(ghost ? { color: ghost } : { map: rush })} opacity={ghost ? 0.85 : 1} />
      {ghost && <Flow path={path} tSec={tSec} size={1.1} count={16} speed={0.75} z={1.6} share={reach} />}
      {!ghost && Array.from({ length: 60 }, (_, k) => {
        const p = (tSec * (0.7 + noise(k + 120) * 0.5) + noise(k)) % 1;
        const wide = 12 + p * 26 + noise(k + 150) * 8;
        return (
          <mesh key={k} position={[s.base - 6 + noise(k + 30) * 40 + p * 12, s.river.level + Math.sin(p * Math.PI * 0.7) * (7 + noise(k + 60) * 22), 3 - noise(k + 90) * deep]} rotation={[0, 0, noise(k + 180) * 6.28]} renderOrder={1013}>
            <planeGeometry args={[wide, wide]} />
            <meshBasicMaterial map={puff} transparent opacity={Math.min(1, p * 6) * (1 - p) * 0.75 * reach} depthWrite={false} toneMapped={false} />
          </mesh>
        );
      })}
    </group>
  );
};

/** Water under the dam, and what engineers do about it. */
const Underneath: React.FC<{ s: DamSectionPlan; tSec: number; look: Look; shown: (item: SectionItem, seconds: number) => number }> = ({ s, tSec, look, shown }) => {
  const seep = shown("seepage", 1.4);
  const lift = shown("uplift", 0.8);
  const grout = smooth(shown("grout", 1.1));
  const drain = smooth(shown("drain", 0.8));
  // A sealed curtain slows the seepage and a drain takes its pressure away; the arrows shrink with each.
  const left = 1 - 0.42 * grout - 0.33 * drain;
  const { gallery, curtain } = s;
  const outfall = useMemo((): P2[] => [[gallery.x, gallery.y - gallery.radius * 0.6], [s.base * 0.6, gallery.y * 0.55], [s.base * 1.0, gallery.y * 0.4]], [s]);
  return (
    <>
      {s.seep.map((path, k) => (
        <React.Fragment key={k}>
          <Band path={path} half={1.5} share={smooth(seep)} z={0.6} color="#45B9F2" opacity={0.95 - 0.55 * grout} />
          <Flow path={path} tSec={tSec} size={0.95} count={9} speed={0.24} z={1.2} share={smooth(seep)} opacity={1 - 0.7 * grout} />
        </React.Fragment>
      ))}
      {grout > 0 && (
        <mesh position={[curtain.x, -(curtain.deep * grout) / 2, 1.6]} renderOrder={1012}>
          <planeGeometry args={[curtain.half * 2, curtain.deep * grout]} />
          <meshBasicMaterial color="#F1EEE4" transparent depthWrite={false} />
        </mesh>
      )}
      {drain > 0 && (
        <group>
          <mesh position={[gallery.x, gallery.y, 1.3]} renderOrder={1012}>
            <circleGeometry args={[gallery.radius * (0.4 + 0.6 * drain), 28]} />
            <meshBasicMaterial color="#26313A" transparent depthWrite={false} />
          </mesh>
          <Band path={s.drain} half={1.7} share={drain} z={1.4} color="#26313A" order={1012} />
          <Band path={outfall} half={2.2} share={drain} z={1.4} color="#26313A" order={1012} />
          <Flow path={s.drain} tSec={tSec} size={0.9} count={6} speed={0.6} z={2} share={drain} color="#6FD0FF" />
          <Flow path={outfall} tSec={tSec} size={1.1} count={9} speed={0.45} z={2} share={drain} color="#6FD0FF" />
        </group>
      )}
      {lift > 0 && [0.3, 0.46, 0.62, 0.78].map((u, k) => {
        const tall = s.sill * 0.34 * (1 - k * 0.17) * left * smooth(lift) * (0.95 + 0.05 * Math.sin(tSec * 5 + k));
        return <Arrow key={u} from={[s.base * u, -s.sill * 0.09, 3]} to={[s.base * u, -s.sill * 0.09 + tall, 3]} radius={1.9} color={look.uplift} />;
      })}
    </>
  );
};

export const DamSection: React.FC<{
  plan: DamSectionPlan;
  look: Look;
  tSec: number;
  level: number;
  /** How much of the wall stands, 0 to 1. */
  built: number;
  /** How far the gate has lifted, 0 to 1. */
  gate: number;
  /** How far the water's push arrows have come in, 0 to 1. */
  push: number;
  /** How far an item has come in since its word, over so many seconds. */
  shown: (item: SectionItem, seconds: number) => number;
}> = ({ plan: s, look, tSec, level: filled, built, gate, push, shown }) => {
  const [sawn, skin] = useMemo(() => [cutConcreteTexture(), wallTexture()], []);
  const walls = useMemo(() => s.bays.map(b => ({ ...b, geometry: extruded(b.outline, b.from - b.to) })), [s]);
  const rim = useMemo(() => straight([[0, 0], [0, s.crown], [s.crest, s.crown], [s.crest, s.sill], [s.base, 0], [0.5, 0]], 2), [s]);
  const storm = smooth(shown("storm", 0.9));
  const risen = smooth(built);
  // Until the wall stands the river runs straight through.
  const level = Math.max(s.river.level, s.river.level + (filled - s.river.level) * (built < 1 ? 0 : 1));
  const power = s.through === "powerhouse";
  const pipe = smooth(shown("penstock", 1.4));
  const run = shown("turbine", 1);
  const lights = shown("lights", 0.6);
  const weight = smooth(shown("weight", 0.8));
  const bay = s.bays.find(b => b.spill)!;
  const line = shown("flood-line", 0.5);
  return (
    <>
      <Sky tSec={tSec} storm={storm} />
      <Bedrock s={s} />
      <Water from={-FAR} to={0} level={level} back={620} tSec={tSec} run={built < 1 ? 1 : 0.15} dull={storm * 0.6} />
      {risen < 1 && <Water from={0} to={power ? s.house.left : s.river.from} level={s.river.level} back={s.width * 0.7} tSec={tSec} run={1} dull={0} />}
      <Water from={risen < 1 ? 0 : s.river.from} to={FAR} level={s.river.level} back={s.width * 0.7} tSec={tSec} run={1} dull={storm * 0.6} />

      {risen > 0.01 && (
        <group scale={[1, risen, 1]}>
          {walls.map(w => (
            <mesh key={w.from} geometry={w.geometry} position={[0, 0, w.to]} castShadow receiveShadow>
              <meshStandardMaterial attach="material-0" map={sawn} roughness={0.92} envMapIntensity={0.8} />
              <meshStandardMaterial attach="material-1" map={skin} roughness={0.9} envMapIntensity={0.8} />
            </mesh>
          ))}
          {/* Parapets and lamps along the road on the crest. */}
          {s.bays.filter(b => !b.spill).map(b => (
            <React.Fragment key={`p${b.from}`}>
              {[0.35, s.crest - 0.35].map(x => <Box key={x} at={[x, s.crown + 0.8, (b.from + b.to) / 2]} size={[0.7, 1.6, b.from - b.to]} color="#B9B7AF" />)}
              <Box at={[s.crest - 1, s.crown + 5, (b.from + b.to) / 2]} size={[0.45, 10, 0.45]} color="#4F585E" metal={0.4} />
              <Box at={[s.crest - 2.4, s.crown + 10, (b.from + b.to) / 2]} size={[3.2, 0.5, 0.6]} color="#4F585E" metal={0.4} />
            </React.Fragment>
          ))}
          {/* The gate in its bay, under the bridge that lifts it. */}
          <Box at={[3, s.sill + s.gate.height / 2 + gate * s.gate.height * 1.15, (bay.from + bay.to) / 2]} size={[2.6, s.gate.height, s.gateLength - 1]} color="#A8482F" metal={0.45} />
          <Box at={[s.crest / 2, s.crown + (power ? 0 : s.gate.height * 1.05), (bay.from + bay.to) / 2]} size={[s.crest, 2.4, s.gateLength + 2]} color="#A9ABA8" />
          {!power && [bay.from - 1.5, bay.to + 1.5].map(z => <Box key={z} at={[s.crest / 2 + 1, (s.sill + s.crown + s.gate.height * 1.05) / 2, z]} size={[2.4, s.crown - s.sill + s.gate.height * 1.05, 2.4]} color="#7E8486" metal={0.3} />)}
        </group>
      )}

      {power && risen >= 1 && <Machines s={s} tSec={tSec} run={run > 0 ? 1 : 0} />}
      {power && lights > 0 && <Grid s={s} tSec={tSec} on={lights} />}
      {power && pipe > 0 && (
        <>
          <Pipe path={s.penstock} half={4.7} share={pipe} tSec={tSec} />
          <Pipe path={s.tailrace} half={4} share={smooth(run)} tSec={tSec} />
        </>
      )}
      {shown("river", 0.4) > 0 && [0, 1, 2, 3, 4, 5].map(k => {
        const x = -150 + ((k * 62 + tSec * 58) % 372);
        // With the wall up, only the river still coming in is moving.
        if (risen > 0.05 && x > -28) return null;
        return <Arrow key={k} from={[x, level * 0.5, 2]} to={[x + 26, level * 0.5, 2]} radius={1.5} color="#FFFFFF" />;
      })}

      <Battery s={s} level={level} shown={shown("battery", 0.5)} />
      <Underneath s={s} tSec={tSec} look={look} shown={shown} />

      {push > 0 && [0, 1, 2, 3, 4, 5].map(n => {
        // Each arrow is as long as the pressure at its depth, coming in from the surface down.
        const depth = (level * (n + 0.5)) / 6;
        const here = smooth(push * 6 - n);
        const long = s.sill * 0.62 * (depth / s.depth) * here * (0.97 + 0.03 * Math.sin(tSec * 5 + n));
        return <Arrow key={n} from={[-1 - long, level - depth, 3]} to={[-1, level - depth, 3]} radius={1.7} color={look.water_push} />;
      })}
      {shown("triangle", 0.9) > 0 && (
        <Band path={rim} half={1.5} share={smooth(shown("triangle", 0.9))} z={1.1} color={look.water_push} order={1013} />
      )}
      {weight > 0 && <Arrow from={[s.base * 0.3, s.sill * 0.62, 3]} to={[s.base * 0.3, s.sill * (0.62 - 0.58 * weight), 3]} radius={4} color={look.force_push} />}

      {!power && <Spill s={s} tSec={tSec} open={gate} />}
      {!power && <Spill s={s} tSec={tSec} open={shown("overtop", 0.5)} ghost={look.uplift} />}
      {line > 0 && Array.from({ length: 16 }, (_, k) => (
        <mesh key={k} position={[-4 - k * 11, s.top, 2]} renderOrder={1015}>
          <planeGeometry args={[7, 1.9]} />
          <meshBasicMaterial color={look.uplift} transparent opacity={line} depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
      <Rain tSec={tSec} storm={storm} />
    </>
  );
};
