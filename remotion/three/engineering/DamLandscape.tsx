/** The country round a cut-open dam: bedrock, wooded valley sides, far ridges, sky and weather. Drawn in metres. */
import React, { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { hash2i, tileFbm2D } from "../../lib/noise";
import { hillAt, type DamSectionPlan } from "../../lib/model/damSection";
import { clamp, cloudTexture, groundTexture, ridgeTexture, rockTexture, smooth } from "./sectionTextures";

export const FAR = 1500;
/** A fixed scatter: the same numbers in every browser tab that renders a frame. */
export const scatter = (n: number, seed: number) => hash2i(n, seed, 71);
export const lumps = (x: number, z: number, size: number, seed: number) => tileFbm2D(x / size + 64, z / size + 64, 128, 128, 4, seed);
const tinted = (a: string, b: string, k: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;
/** Air between the viewer and something `z` back, 0 to 1. */
export const haze = (z: number) => clamp((-z - 140) / 1100);
export const AIR = new THREE.Color("#B7CFDD");

/** Bakes a shade from dark underneath to light on top into a shape, as leaves hold their own shadow. */
export function shaded(g: THREE.BufferGeometry, dark: THREE.Color, light: THREE.Color): THREE.BufferGeometry {
  const flat = g.index ? g.toNonIndexed() : g;
  flat.computeBoundingBox();
  const { min, max } = flat.boundingBox!;
  const at = flat.getAttribute("position");
  const colors = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) dark.clone().lerp(light, clamp((at.getY(i) - min.y) / (max.y - min.y))).toArray(colors, i * 3);
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  flat.deleteAttribute("uv");
  return flat;
}

/** A tree one unit tall: a trunk under a lumpy crown. */
export function treeShape(kind: number): THREE.BufferGeometry {
  const trunk = shaded(new THREE.CylinderGeometry(0.025, 0.045, 0.45, 5).translate(0, 0.2, 0), new THREE.Color("#4A3B2C"), new THREE.Color("#6A5540"));
  const crowns = Array.from({ length: 4 }, (_, k) => {
    const g = new THREE.IcosahedronGeometry(0.2 + scatter(k, kind) * 0.1, 1);
    const at = g.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < at.count; i++) {
      // Corners shared by faces move together, so the crown stays closed.
      const n = 0.66 + 0.68 * hash2i(Math.round(at.getX(i) * 900), Math.round(at.getY(i) * 900) + Math.round(at.getZ(i) * 900) * 7, kind);
      at.setXYZ(i, at.getX(i) * n, at.getY(i) * n * 0.9, at.getZ(i) * n);
    }
    const turn = (k / 3) * Math.PI * 2 + kind;
    g.translate(k === 3 ? 0 : Math.cos(turn) * 0.19, k === 3 ? 0.76 : 0.42 + scatter(k, kind + 9) * 0.2, k === 3 ? 0 : Math.sin(turn) * 0.19);
    g.computeVertexNormals();
    return g;
  });
  return mergeGeometries([trunk, shaded(mergeGeometries(crowns)!, new THREE.Color("#3E4A38"), new THREE.Color("#FFFFFF"))])!;
}

const Forest: React.FC<{ s: DamSectionPlan }> = ({ s }) => {
  const stands = useMemo(() => {
    const spots = Array.from({ length: 11000 }, (_, i) => {
      const [x, z] = [-640 + scatter(i, 1) * 1440, -s.width * 0.9 - scatter(i, 2) ** 1.35 * 700];
      return { i, x, z, y: hillAt(s, x, z) };
    }).filter(t => {
      // Woods come in stands, with clearings; none grow where the lake rises and falls or on the works.
      const dry = t.x > s.base * 0.15 ? t.y > 16 : t.y > s.top * 1.06;
      return dry && !(t.x < s.base * 1.1 && t.z > -s.width - 8) && lumps(t.x, t.z, 85, 6) > 0.34 + 0.2 * scatter(t.i, 3) - clamp(t.y / 500);
    });
    return [0, 1, 2].map(kind => {
      const own = spots.filter(t => t.i % 3 === kind);
      const mesh = new THREE.InstancedMesh(treeShape(kind), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.6 }), own.length);
      const m = new THREE.Matrix4();
      own.forEach((t, n) => {
        const tall = 8 + scatter(t.i, 4) ** 1.6 * 13;
        m.compose(
          new THREE.Vector3(t.x, t.y - 0.8, t.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), scatter(t.i, 5) * 6.28),
          new THREE.Vector3(tall * (0.85 + scatter(t.i, 6) * 0.4), tall, tall * (0.85 + scatter(t.i, 7) * 0.4)),
        );
        mesh.setMatrixAt(n, m);
        const leaf = new THREE.Color(["#5C8A3E", "#47763A", "#76984A"][kind]).lerp(new THREE.Color("#2F5A32"), scatter(t.i, 8) * 0.8).multiplyScalar(0.8 + lumps(t.x, t.z, 30, 9) * 0.5);
        mesh.setColorAt(n, leaf.lerp(AIR, haze(t.z) * 0.7));
      });
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      return mesh;
    });
  }, [s]);
  return <>{stands.map((mesh, k) => <primitive key={k} object={mesh} />)}</>;
};

export const Bedrock: React.FC<{ s: DamSectionPlan }> = ({ s }) => {
  const shade = useMemo(() => {
    const c = document.createElement("canvas");
    [c.width, c.height] = [4, 256];
    const g = c.getContext("2d")!;
    const f = g.createLinearGradient(0, 0, 0, 256);
    ([[0, 0], [0.08, 0.08], [0.3, 0.6], [1, 0.86]] as const).forEach(([at, a]) => f.addColorStop(at, `rgba(17,14,13,${a})`));
    g.fillStyle = f;
    g.fillRect(0, 0, 4, 256);
    return new THREE.CanvasTexture(c);
  }, []);
  const front = useMemo(() => new THREE.PlaneGeometry(FAR * 2, 700).translate(0, -350, 0), []);
  const rock = useMemo(() => {
    const uv = front.getAttribute("uv") as THREE.BufferAttribute;
    const at = front.getAttribute("position");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, at.getX(i), at.getY(i));
    return rockTexture();
  }, [front]);
  /** Loose ground over the rock, deeper here and shallower there; stripped away under the dam. */
  const soil = useMemo(() => [[-FAR, 0], [s.base + 1, FAR]].map(([from, to]) => {
    const shape = new THREE.Shape([new THREE.Vector2(from, 0), new THREE.Vector2(to, 0)]);
    for (let x = to!; x >= from!; x -= 3) shape.lineTo(x, -1.6 - lumps(x, 0, 16, 4) * 6.5 * smooth(Math.min(Math.abs(x), Math.abs(x - s.base)) / 14));
    return new THREE.ShapeGeometry(shape);
  }), [s]);
  const grass = useMemo(groundTexture, []);
  const hill = useMemo(() => {
    const g = new THREE.PlaneGeometry(2000, 900, 260, 130);
    g.rotateX(-Math.PI / 2);
    g.translate(100, 0, -450);
    const at = g.getAttribute("position") as THREE.BufferAttribute;
    const uv = g.getAttribute("uv") as THREE.BufferAttribute;
    const colors = new Float32Array(at.count * 3);
    const [grassy, wooded, bare, pale, stone] = ["#8FA858", "#4E7038", "#A48A66", "#C4AF8B", "#8E8878"].map(c => new THREE.Color(c)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color];
    for (let i = 0; i < at.count; i++) {
      const [x, z] = [at.getX(i), at.getZ(i)];
      const y = hillAt(s, x, z);
      at.setY(i, y);
      // Counting the climb keeps the ground from smearing down steep faces.
      uv.setXY(i, x / 90, (z - y * 1.2) / 90);
      const c = grassy.clone().lerp(wooded, smooth((lumps(x, z, 85, 6) - 0.32) * 3.4));
      // The lake's rise and fall leaves a bare shore in faint level rings.
      const shore = x < s.base * 0.12 ? 1 - smooth((y - s.top * 0.99) / 9) : 0;
      if (shore > 0) c.lerp(bare.clone().lerp(pale, 0.5 + 0.5 * Math.sin(y * 1.1 + lumps(x, z, 40, 2) * 5)), shore);
      // Rock shows where the wall is keyed into the valley side.
      const keyed = smooth(1 - Math.abs(x - s.base * 0.3) / (s.base * 0.62)) * (1 - smooth((-z - s.width - 14) / 26));
      c.lerp(stone, keyed * 0.85).lerp(AIR, haze(z) * 0.75);
      c.toArray(colors, i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, [s]);
  return (
    <>
      <mesh geometry={front} receiveShadow><meshStandardMaterial map={rock} roughness={0.95} envMapIntensity={0.7} /></mesh>
      {soil.map((g, k) => <mesh key={k} geometry={g} position={[0, 0, 0.04]}><meshStandardMaterial color="#5A4431" roughness={1} transparent opacity={0.86} /></mesh>)}
      <mesh position={[0, -350, 0.08]}>
        <planeGeometry args={[FAR * 2, 700]} />
        <meshBasicMaterial map={shade} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh geometry={hill} receiveShadow><meshStandardMaterial vertexColors map={grass} roughness={0.95} envMapIntensity={0.6} /></mesh>
      <Forest s={s} />
    </>
  );
};

/** `low` squashes the far ridges, for flatter country. */
export const Sky: React.FC<{ tSec: number; storm: number; low?: number }> = ({ tSec, storm, low = 1 }) => {
  const clear = useMemo(() => {
    const c = document.createElement("canvas");
    [c.width, c.height] = [4, 256];
    const g = c.getContext("2d")!;
    const f = g.createLinearGradient(0, 0, 0, 256);
    ([[0, "#2C6DB4"], [0.45, "#6FA9DC"], [0.75, "#BFDCEE"], [1, "#E2EDF2"]] as const).forEach(([at, color]) => f.addColorStop(at, color));
    g.fillStyle = f;
    g.fillRect(0, 0, 4, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  const [fair, shut] = useMemo(() => [cloudTexture(0), cloudTexture(1)], []);
  const ridges = useMemo(() => [{ z: -960, tall: 330, map: ridgeTexture(23, 0.62) }, { z: -880, tall: 235, map: ridgeTexture(5, 0.34) }], []);
  fair.offset.x = -tSec * 0.0035;
  shut.offset.x = -tSec * 0.009;
  return (
    <>
      <color attach="background" args={["#D5EAF8"]} />
      <mesh position={[0, 560, -1100]} renderOrder={-10}>
        <planeGeometry args={[4200, 1100]} />
        <meshBasicMaterial map={clear} depthWrite={false} toneMapped={false} />
      </mesh>
      {([[fair, 1 - storm, 520, 1700, 620], [shut, storm, 560, 2600, 1100]] as const).map(([map, opacity, y, w, h], k) => (opacity > 0 ? (
        <mesh key={k} position={[0, y, -1090 + k]} renderOrder={-9 + k}>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial map={map} transparent opacity={opacity} depthWrite={false} toneMapped={false} />
        </mesh>
      ) : null))}
      {ridges.map(r => (
        <mesh key={r.z} position={[0, (r.tall * low) / 2, r.z]} renderOrder={-6}>
          <planeGeometry args={[2400, r.tall * low]} />
          <meshBasicMaterial map={r.map} color={tinted("#FFFFFF", "#66737C", storm)} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
};

export const Rain: React.FC<{ tSec: number; storm: number }> = ({ tSec, storm }) => {
  const at: number[] = [];
  for (let i = 0; i < 900; i++) {
    const near = scatter(i, 13);
    const x = -260 + scatter(i, 10) * 620;
    const y = 330 - ((scatter(i, 11) + tSec * (1.7 + near * 0.7)) % 1) * 330;
    const z = -20 - (1 - near) * 220;
    at.push(x, y, z, x - 2 - near * 1.6, y - 9 - near * 9, z);
  }
  return storm <= 0 ? null : (
    <lineSegments key={Math.round(tSec * 1000)} renderOrder={1016}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[new Float32Array(at), 3]} /></bufferGeometry>
      <lineBasicMaterial color="#DDEBF5" transparent opacity={0.36 * storm} depthWrite={false} />
    </lineSegments>
  );
};
