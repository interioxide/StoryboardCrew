/** The river a bridge pier is built in: its bed and rock cut open in front, wooded banks, hills, sky, and what moves there. Metres. */
import React, { useMemo } from "react";
import * as THREE from "three";
import type { PierSectionPlan } from "../../lib/model/pierSection";
import { tileRidged2D } from "../../lib/noise";
import { FAR, lumps, scatter } from "./cutaway";
import { groundMaterial, plantMaterial, PLANTS, riverFaceMaterial, riverTopMaterial, skyMaterial, weathered, type CutawayUniforms, type Plant } from "./cutawayMaterials";
import { clamp, groundTexture, smooth } from "./sectionTextures";

/** Half the river's width where the bridge crosses it. */
export const riverHalf = (s: PierSectionPlan) => s.span * 1.45;
const HAZE = new THREE.Color("#C3D0D6");
const hazy = (z: number) => 1 - Math.exp(-Math.max(0, -z - 60) / 620);

/** Metres past the water's edge, below 0 in the river, which bends away behind. */
const outOf = (s: PierSectionPlan, x: number, z: number) => {
  const back = Math.max(0, -z);
  return Math.abs(x - 90 * smooth((back - 260) / 640)) - riverHalf(s) * (1 - 0.3 * smooth(back / 800)) + (lumps(x * 0.2, z, 46, 3) - 0.5) * 9;
};

/** Height of the land above the river bed. */
export function landAt(s: PierSectionPlan, x: number, z: number): number {
  const out = outOf(s, x, z);
  if (out < -16) return -60;
  if (out < 0) return -2 + smooth(1 + out / 14) * (s.depth + 1);
  const hills = 1 - Math.exp(-Math.max(0, out - 34) / 240);
  return (s.depth + 2.5) * smooth(0.6 + out / 22) + 46 * hills * (0.35 + 1.2 * lumps(x, z, 260, 5)) + (lumps(x, z, 60, 8) - 0.5) * Math.min(9, out / 8);
}

const width: Record<Plant, number> = { broad: 0.95, round: 1.15, palm: 0.95, reed: 1.8 };
/** Trees and reeds where they are asked for, one drawing for each kind. */
export function planted(u: CutawayUniforms, spots: { i: number; x: number; y: number; z: number; h: number; kind: Plant }[]): THREE.InstancedMesh[] {
  return PLANTS.map(kind => {
    const own = spots.filter(t => t.kind === kind).sort((a, b) => b.z - a.z);
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), plantMaterial(u, kind), own.length);
    const m = new THREE.Matrix4();
    own.forEach((t, n) => {
      m.makeScale(t.h * width[kind] * (0.85 + scatter(t.i, 6) * 0.35) * (scatter(t.i, 7) > 0.5 || kind === "reed" ? 1 : -1), t.h, 1).setPosition(t.x, t.y - 0.4, t.z);
      mesh.setMatrixAt(n, m);
      const own2 = new THREE.Color("#F2E6CC").lerp(new THREE.Color("#A9C48E"), scatter(t.i, 8)).multiplyScalar(0.8 + 0.4 * lumps(t.x, t.z, 40, 9));
      mesh.setColorAt(n, own2.lerp(new THREE.Color("#DCE8F2").multiplyScalar(1.35), hazy(t.z) * 0.75));
    });
    mesh.frustumCulled = false;
    return mesh;
  });
}

const Plants: React.FC<{ s: PierSectionPlan; u: CutawayUniforms }> = ({ s, u }) => {
  const stands = useMemo(() => {
    const tall: Record<Plant, [number, number]> = { broad: [9, 9], round: [6, 8], palm: [10, 7], reed: [1.6, 1.8] };
    const spots = Array.from({ length: 26000 }, (_, i) => {
      const [x, z] = [(scatter(i, 1) - 0.5) * 1500, -10 - scatter(i, 2) ** 1.6 * 900];
      const out = outOf(s, x, z);
      const pick = scatter(i, 3);
      // Reeds stand along the water, palms just behind them, and the woods beyond.
      const kind: Plant = out < 5 ? "reed" : out < 34 && pick < 0.3 ? "palm" : pick < 0.62 ? "broad" : pick < 0.96 ? "round" : "palm";
      return { i, x, z, out, kind, y: landAt(s, x, z) };
    }).filter(t => t.out > -1 && t.y > s.depth - 0.6 && (t.out < 5 || lumps(t.x, t.z, 80, 6) > 0.25 + 0.2 * scatter(t.i, 4)));
    return planted(u, spots.map(t => ({ ...t, h: tall[t.kind][0] + scatter(t.i, 5) ** 1.4 * tall[t.kind][1] })));
  }, [s, u]);
  return <>{stands.map((mesh, k) => <primitive key={k} object={mesh} />)}</>;
};

/** Wooded mountains with lit and shaded spurs, paler the farther off they stand. */
export const Mountains: React.FC<{ rise?: number; dull?: number }> = ({ rise = 1, dull = 0 }) => {
  const woods = useMemo(groundTexture, []);
  const ranges = useMemo(() => [{ z: -960, tall: 150, seed: 5, air: 0.3 }, { z: -1240, tall: 270, seed: 23, air: 0.6 }].map(r => {
    const g = new THREE.PlaneGeometry(3400, 330, 420, 44).rotateX(-Math.PI / 2);
    const uv = g.getAttribute("uv") as THREE.BufferAttribute;
    const [at, colors] = [g.getAttribute("position") as THREE.BufferAttribute, new Float32Array(421 * 45 * 3)];
    for (let i = 0; i < at.count; i++) {
      const [x, z] = [at.getX(i), at.getZ(i)];
      const spur = 1 - tileRidged2D(x / 330 + 64, z / 260 + 64, 128, 128, 5, r.seed);
      const mass = 0.35 + 0.9 * lumps(x, 0, 560, r.seed + 2);
      at.setXYZ(i, x, r.tall * mass * smooth(1 - Math.abs(z) / 175) * (0.4 + 0.85 * spur) - 6, z + r.z);
      uv.setXY(i, x / 75, (z + at.getY(i) * 1.3) / 75);
      new THREE.Color("#2C4526").lerp(new THREE.Color("#7B8752"), clamp(lumps(x, z, 60, 9) * 2.2 - 0.6)).multiplyScalar(0.55 + 0.75 * spur).lerp(new THREE.Color("#8FA6B8"), r.air).toArray(colors, i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }), []);
  return <>{ranges.map((g, k) => <mesh key={k} geometry={g} scale={[1, rise, 1]}><meshStandardMaterial color={`#${new THREE.Color("#FFFFFF").lerp(new THREE.Color("#5C6770"), dull).getHexString()}`} vertexColors map={woods} roughness={1} envMapIntensity={0.35} /></mesh>)}</>;
};

/** Egrets crossing the valley, each beating at its own pace. */
export const Birds: React.FC<{ tSec: number; at?: [number, number, number]; size?: number }> = ({ tSec, at = [0, 0, 0], size = 1 }) => {
  const wing = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.35, 0, 0, -0.35, 1.1, 0.1, -0.15, 1.1, 0.1, -0.15, 0, 0, -0.35, 2, 0, -0.65], 3));
    return g;
  }, []);
  return (
    <group position={at} scale={size}>
      {Array.from({ length: 9 }, (_, k) => {
        const [x, y] = [-46 + tSec * 6.5 - Math.abs(k - 3) * 3.2, 42 + (k - 3) * 1.4 + Math.sin(tSec * 1.2 + k) * 0.6];
        // Beat for a while, then glide.
        const beat = Math.sin(tSec * 9 + k * 1.7) * (0.35 + 0.35 * Math.sin(tSec * 1.3 + k)) + 0.18;
        return (
          <group key={k} position={[x, y, -120 - Math.abs(k - 3) * 2]} rotation={[0.25, 0, 0]} scale={1.1}>
            <mesh rotation={[0, Math.PI / 2, 0]}><capsuleGeometry args={[0.16, 0.01, 3, 6]} /><meshBasicMaterial color="#F4F1E8" /></mesh>
            {[1, -1].map(side => (
              <group key={side} scale={[side, 1, 1]}>
                <mesh geometry={wing} rotation={[0, 0, beat]}><meshBasicMaterial color="#F7F4EC" side={THREE.DoubleSide} /></mesh>
              </group>
            ))}
          </group>
        );
      })}
    </group>
  );
};

/** An outrigger boat under way, with its wake. `heading` 0 is toward +x. */
export const Boat: React.FC<{ u: CutawayUniforms; tSec: number; at: [number, number, number]; heading: number; size?: number }> = ({ u, tSec, at: [x, y, z], heading, size = 1 }) => {
  const [hull, trim, foam] = useMemo(() => {
    const shape = new THREE.Shape([[-5, 1], [-3.6, 0], [3.4, 0], [5.6, 1.5], [3.2, 0.95], [-3.4, 0.9]].map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.9, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.15, bevelSegments: 2 }).translate(0, 0, -0.45);
    return [g, weathered(u, "paint", "#EDE6D6"), new THREE.MeshBasicMaterial({ color: "#EEF4F1", transparent: true, opacity: 0.4, depthWrite: false })];
  }, [u]);
  return (
    <group position={[x, y + Math.sin(tSec * 2.1) * 0.12, z]} rotation={[Math.sin(tSec * 1.7) * 0.03, heading, Math.sin(tSec * 2.3) * 0.02]} scale={size}>
      <mesh geometry={hull} material={trim} castShadow />
      <mesh position={[-0.4, 2.3, 0]}><boxGeometry args={[4.6, 0.08, 1.7]} /><meshStandardMaterial color="#2E6FA3" roughness={0.8} /></mesh>
      {[-2.4, 1.6].map(x => [-0.6, 0.6].map(w => <mesh key={`${x}${w}`} position={[x, 1.6, w]}><cylinderGeometry args={[0.04, 0.04, 1.5, 5]} /><meshStandardMaterial color="#C9B48A" /></mesh>))}
      {[-1, 1].map(k => (
        <React.Fragment key={k}>
          <mesh position={[0, 0.35, k * 3]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.09, 0.09, 8, 6]} /><meshStandardMaterial color="#D9C79C" /></mesh>
          {[-2, 2].map(x => <mesh key={x} position={[x, 0.75, k * 1.6]} rotation={[k * 1.32, 0, 0]}><cylinderGeometry args={[0.05, 0.05, 3, 5]} /><meshStandardMaterial color="#C9B48A" /></mesh>)}
          <mesh position={[-13, 0.25, k * 2.6]} rotation={[-Math.PI / 2, 0, k * 0.2]} material={foam}><planeGeometry args={[19, 0.55]} /></mesh>
        </React.Fragment>
      ))}
      <mesh position={[0.9, 1.5, 0]}><capsuleGeometry args={[0.24, 0.7, 4, 8]} /><meshStandardMaterial color="#C2452F" /></mesh>
      <mesh position={[0.9, 2.1, 0]}><sphereGeometry args={[0.17, 10, 8]} /><meshStandardMaterial color="#8A5B3E" /></mesh>
    </group>
  );
};

export const RiverLand: React.FC<{ s: PierSectionPlan; u: CutawayUniforms; tSec: number }> = ({ s, u, tSec }) => {
  const half = riverHalf(s);
  const own = useMemo(() => ({
    sky: skyMaterial(u), ground: groundMaterial(u),
    face: riverFaceMaterial(u, false), still: riverFaceMaterial(u, true), top: riverTopMaterial(u, false), stillTop: riverTopMaterial(u, true),
  }), [u]);
  const shapes = useMemo(() => {
    const deep = s.soil * 0.45;
    return {
      sky: new THREE.PlaneGeometry(6200, 3000).translate(0, 1200, -1420),
      ground: new THREE.PlaneGeometry(FAR, 320).translate(0, -160 + s.depth + 4, 0),
      // Reaches below the bed, to fill whatever the current digs out.
      face: new THREE.PlaneGeometry(half * 2.1, s.depth + 1 + deep).translate(0, (s.depth + 1 - deep) / 2, -0.12),
      top: new THREE.PlaneGeometry(half * 2.6, 60, 260, 40).rotateX(-Math.PI / 2).translate(0, s.depth, -30.12),
      far: new THREE.PlaneGeometry(900, 1000).rotateX(-Math.PI / 2).translate(0, s.depth, -560.12),
      box: new THREE.PlaneGeometry(s.dam.width, s.dam.width, 60, 10).rotateX(-Math.PI / 2).translate(0, 0, -s.wall - 0.12),
    };
  }, [s, half]);
  const grass = useMemo(groundTexture, []);
  const land = useMemo(() => {
    const g = new THREE.PlaneGeometry(1700, 1000, 300, 180).rotateX(-Math.PI / 2).translate(0, 0, -500);
    const [at, uv] = [g.getAttribute("position") as THREE.BufferAttribute, g.getAttribute("uv") as THREE.BufferAttribute];
    const colors = new Float32Array(at.count * 3);
    const [grassy, wooded, sand] = ["#8C9A58", "#465F33", "#A98F69"].map(c => new THREE.Color(c)) as [THREE.Color, THREE.Color, THREE.Color];
    for (let i = 0; i < at.count; i++) {
      const [x, z] = [at.getX(i), at.getZ(i)];
      const y = landAt(s, x, z);
      at.setY(i, y);
      uv.setXY(i, x / 40, z / 40);
      sand.clone().lerp(grassy.clone().lerp(wooded, smooth((lumps(x, z, 80, 6) - 0.25) * 3)), smooth((y - s.depth - 0.8) / 2)).lerp(HAZE, hazy(z) * 0.75).toArray(colors, i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, [s]);
  const boxed = u.uBox.value.x > 0 && u.uBox.value.y > s.seal + 0.12;
  return (
    <>
      <mesh geometry={shapes.sky} material={own.sky} renderOrder={-10} />
      <Mountains />
      <mesh geometry={land} receiveShadow><meshStandardMaterial vertexColors map={grass} roughness={0.95} envMapIntensity={0.6} /></mesh>
      <Plants s={s} u={u} />
      <mesh geometry={shapes.top} material={own.top} />
      <mesh geometry={shapes.far} material={own.top} />
      <mesh geometry={shapes.face} material={own.face} />
      {boxed && <mesh geometry={shapes.face} material={own.still} />}
      {boxed && <mesh geometry={shapes.box} material={own.stillTop} position={[0, u.uBox.value.y, 0]} />}
      <mesh geometry={shapes.ground} material={own.ground} />
      <Birds tSec={tSec} />
      <Boat u={u} tSec={tSec} at={[-half * 0.55, s.depth - 0.15, -150 + tSec * 7]} heading={-Math.PI / 2 + 0.16} />
    </>
  );
};
