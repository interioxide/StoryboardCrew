/** Trees, shrubs, stones and grass of a finished world. Each stands where it stands for the whole video; grass thins out with distance instead of ending. */
import React from "react";
import * as THREE from "three";
import { hash2i } from "../../../lib/noise";
import { pick } from "../../../lib/world/state";
import { surfaceAtSpot } from "../../../lib/world/land";
import { groundAt, riverMiddle, wildGround } from "../../../lib/world/terrain";
import type { P3, Pit, Place as AnyPlace, RiverPlace as Place, WorldStyle } from "../../../lib/world/types";
import { bushSpots, treeSpots } from "../Ground";
import { Surface } from "../finish";
import { boulder } from "./shapes";

const at = (n: number, seed: number) => hash2i(n, seed, 4021);

/** A spray of leaves on clear ground, in greys: the plant's colour comes from the style bible. */
let sprayMade: THREE.DataTexture | undefined;
function spray(): THREE.DataTexture {
  if (sprayMade) return sprayMade;
  const n = 256, c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d")!;
  for (let i = 0; i < 150; i++) {
    const [turn, r, tone] = [at(i, 1) * Math.PI * 2, 104 * Math.sqrt(at(i, 2)), Math.round(135 + 100 * at(i, 3) + 20 * (i / 150))];
    g.fillStyle = `rgb(${tone},${tone},${Math.round(tone * 0.86)})`;
    g.beginPath();
    g.ellipse(n / 2 + Math.cos(turn) * r, n / 2 + Math.sin(turn) * r, 13 + 7 * at(i, 4), 5 + 3 * at(i, 5), at(i, 6) * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  const { data } = g.getImageData(0, 0, n, n);
  // Clear parts keep a leaf's colour, or small copies of the picture would get dark rims.
  for (let i = 0; i < data.length; i += 4) if (data[i + 3]! < 8) { data[i] = 175; data[i + 1] = 175; data[i + 2] = 150; }
  const t = new THREE.DataTexture(new Uint8Array(data.buffer), n, n);
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return (sprayMade = t);
}

/** Leafy cards over a few rounded masses, lit as if the masses were solid. One unit tall. */
export function crown(seed: number, masses: readonly (readonly [number, number, number, number])[], cards: number, card: number): THREE.BufferGeometry {
  const pos: number[] = [], normal: number[] = [], uv: number[] = [], colour: number[] = [], index: number[] = [];
  const [q, v, n, mid] = [new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const total = masses.reduce((s, m) => s + m[3] ** 2, 0);
  let made = 0;
  masses.forEach(([mx, my, mz, r], k) => {
    const own = Math.round((cards * r * r) / total);
    for (let i = 0; i < own; i++) {
      const id = seed * 7919 + k * 503 + i;
      const [a, up] = [at(id, 11) * Math.PI * 2, 1 - 1.75 * at(id, 12)];
      const flat = Math.sqrt(Math.max(0, 1 - up * up));
      n.set(Math.cos(a) * flat, up, Math.sin(a) * flat);
      mid.set(mx, my, mz).addScaledVector(n, r * (0.72 + 0.3 * at(id, 13)));
      q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(n.x + 0.9 * (at(id, 14) - 0.5), n.y + 0.9 * (at(id, 15) - 0.5), n.z + 0.9 * (at(id, 16) - 0.5)).normalize());
      q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), at(id, 17) * 6.28));
      const size = card * (0.8 + 0.5 * at(id, 18)), tone = (0.5 + 0.5 * (0.5 + 0.5 * n.y)) * (0.82 + 0.36 * at(id, 19));
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        v.set(x * size, y * size, 0).applyQuaternion(q).add(mid);
        pos.push(v.x, v.y, v.z); normal.push(n.x, n.y * 0.8 + 0.25, n.z); uv.push((x + 1) / 2, (y + 1) / 2); colour.push(tone * (0.94 + 0.12 * at(id, 20)), tone, tone * 0.92);
      }
      index.push(made, made + 1, made + 2, made, made + 2, made + 3);
      made += 4;
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  g.setIndex(index);
  return g;
}
export const CROWNS = [
  [[0, 0.68, 0, 0.24], [0.17, 0.58, 0.06, 0.18], [-0.17, 0.6, -0.04, 0.18], [0.02, 0.56, 0.18, 0.17], [-0.02, 0.57, -0.18, 0.17], [0.05, 0.84, 0, 0.14]],
  [[0, 0.62, 0, 0.21], [0.12, 0.74, 0.08, 0.16], [-0.13, 0.72, 0.02, 0.17], [0, 0.86, -0.03, 0.13], [0.05, 0.48, -0.1, 0.16], [-0.08, 0.48, 0.1, 0.15]],
  [[0, 0.72, 0, 0.18], [0.24, 0.7, 0, 0.17], [-0.22, 0.74, 0.08, 0.18], [0.04, 0.72, 0.23, 0.16], [0, 0.7, -0.24, 0.17], [0.1, 0.8, 0.08, 0.15]],
] as const;
const SHRUB = [[0, 0.35, 0, 0.42], [0.4, 0.26, 0.1, 0.32], [-0.36, 0.28, -0.12, 0.34], [0.05, 0.25, 0.38, 0.3]] as const;

export function useLeaves(colour: string, sway: React.RefObject<{ value: number }>): THREE.MeshStandardMaterial {
  return React.useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ map: spray(), color: colour, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.78, envMapIntensity: 0.55 });
    m.onBeforeCompile = p => {
      p.uniforms.uT = sway.current;
      p.vertexShader = p.vertexShader.replace("#include <common>", "#include <common>\nuniform float uT;")
        .replace("#include <begin_vertex>", "vec3 transformed = position; transformed.xz += position.y * position.y * 0.012 * vec2(sin(uT * 1.1 + instanceMatrix[3].x), cos(uT * 0.9 + instanceMatrix[3].z)) + 0.004 * sin(uT * 3.0 + position.zx * 40.0);");
      // Both sides of a leaf are lit as the outside of the tree.
      p.fragmentShader = p.fragmentShader.replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;");
    };
    m.customProgramCacheKey = () => "world-leaves";
    return m;
  }, [colour, sway]);
}

export type Spot = { x: number; y: number; z: number; tall: number; wide: number; turn: number; tone: number };
/** Copies of one shape, set out once. */
export const Copies: React.FC<{ geometry: THREE.BufferGeometry; spots: readonly Spot[]; shadow?: boolean; material?: THREE.Material; tint?: boolean; children?: React.ReactNode }> = ({ geometry, spots, shadow = true, material, tint = false, children }) => {
  const ref = React.useCallback((mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return;
    const [m, q, up, c] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0), new THREE.Color()];
    spots.forEach((s, i) => {
      mesh.setMatrixAt(i, m.compose(new THREE.Vector3(s.x, s.y, s.z), q.setFromAxisAngle(up, s.turn * Math.PI * 2), new THREE.Vector3(s.wide, s.tall, s.wide)));
      if (tint) mesh.setColorAt(i, c.setRGB(0.8 + 0.42 * s.tone, 0.86 + 0.24 * s.tone, 0.75 + 0.3 * ((s.tone * 7) % 1)));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [spots, tint]);
  return spots.length === 0 ? null : <instancedMesh key={spots.length} ref={ref} args={[geometry, material, spots.length]} frustumCulled={false} castShadow={shadow} receiveShadow>{children}</instancedMesh>;
};

export const trunk = (): THREE.BufferGeometry => { const g = new THREE.CylinderGeometry(0.018, 0.035, 0.66, 9, 4); g.translate(0, 0.31, 0); return g; };

export const Woods: React.FC<{ place: Place; finish: WorldStyle["finish"]; t: number; edge: number }> = ({ place, finish, t, edge }) => {
  const sway = React.useRef({ value: 0 });
  sway.current.value = t;
  const leaves = useLeaves(finish.leaf, sway);
  const shapes = React.useMemo(() => ({ crowns: CROWNS.map((c, i) => crown(i + 1, c, 210, 0.082)), shrub: crown(9, SHRUB, 64, 0.2), trunk: trunk(), rocks: [0, 1, 2].map(i => boulder(`bank${i}`)) }), []);
  const trees = React.useMemo(() => treeSpots(place, 420).map((s, i): Spot => ({ x: s.x, y: s.y - 0.1, z: s.z, tall: s.h * 1.35, wide: s.h * 1.35, turn: pick("turn", i), tone: pick("tone", i) })), [place]);
  const low = React.useMemo(() => bushSpots(place).filter(s => s.z < edge).map((s, i) => ({ stone: s.stone, x: s.x, y: s.y - s.r * 0.12, z: s.z, tall: s.r * (s.stone ? 0.8 : 1.7), wide: s.r * (s.stone ? 1.1 : 1.6), turn: pick("shrub", i), tone: pick("shrub", i + 900) })), [place, edge]);
  return <>
    {CROWNS.map((_, k) => { const own = trees.filter((_, i) => i % 3 === k); return <React.Fragment key={k}>
      <Copies geometry={shapes.crowns[k]!} spots={own} material={leaves} tint />
      <Copies geometry={shapes.trunk} spots={own}><Surface colour={finish.bark} stuff="bark" clip={[]} seed={0.3} /></Copies>
    </React.Fragment>; })}
    <Copies geometry={shapes.shrub} spots={low.filter(s => !s.stone)} material={leaves} tint />
    {shapes.rocks.map((g, k) => <Copies key={k} geometry={g} spots={low.filter((s, i) => s.stone && i % 3 === k)}><Surface colour={finish.rock} stuff="stone" clip={[]} seed={0.2 + 0.2 * k} /></Copies>)}
  </>;
};

const TILE = 4, REACH = 26, TUFTS = 520;
/** Three crossed blades that lean apart. */
const tuft = (): THREE.BufferGeometry => {
  const pos: number[] = [], index: number[] = [];
  for (let b = 0; b < 5; b++) {
    const a = b * 1.256 + 0.3, [c, s] = [Math.cos(a), Math.sin(a)], lean = 0.25 + 0.3 * at(b, 41), h = 0.65 + 0.35 * at(b, 42), n = pos.length / 3;
    for (const [w, y, out] of [[-0.045, 0, 0.1], [0.045, 0, 0.1], [-0.03, 0.55, 0.1 + lean * 0.4], [0.03, 0.55, 0.1 + lean * 0.4], [0, 1, 0.1 + lean]] as const) pos.push(c * out - s * w * 2, y * h, s * out + c * w * 2);
    index.push(n, n + 1, n + 2, n + 2, n + 1, n + 3, n + 2, n + 3, n + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(index);
  return g;
};

/** Grass near the eye, tile by tile. A tile is the same whenever it is seen, and its blades shrink to nothing before it is left out. */
export const Grass: React.FC<{ place: AnyPlace; pits: readonly Pit[]; finish: WorldStyle["finish"]; eye: P3; edge: number; t: number }> = ({ place, pits, finish, eye, edge, t }) => {
  const own = React.useRef({ uT: { value: 0 }, uEdge: { value: 0 }, uPits: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) } });
  own.current.uT.value = t;
  own.current.uEdge.value = edge;
  const rises = pits.filter(p => p.rise), raised = JSON.stringify(rises);
  const bare = pits.filter(p => !p.rise).flatMap(p => [new THREE.Vector3(p.x, p.z, p.amount > 0.02 ? p.radius : 0), ...(p.pile ? [new THREE.Vector3(p.pile.x, p.pile.z, p.amount > 0.02 ? p.radius * 0.95 : 0)] : [])]).slice(-8);
  own.current.uPits.value.forEach((v, i) => { if (bare[i]) v.copy(bare[i]!); else v.set(0, 0, 0); });
  const geometry = React.useMemo(tuft, []);
  // One colour of blades for a place: that of whichever grass it has.
  const dry = place.kind === "land" && !place.surfaces.some(p => p.material === "grass");
  const material = React.useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: dry ? finish.dry_grass : finish.grass, roughness: 0.82, side: THREE.DoubleSide, envMapIntensity: 0.45 });
    m.onBeforeCompile = p => {
      Object.assign(p.uniforms, own.current);
      p.vertexShader = p.vertexShader.replace("#include <common>", "#include <common>\nuniform float uT, uEdge; uniform vec3 uPits[8]; varying float vHigh;")
        .replace("#include <begin_vertex>", `vec3 root = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float keep = smoothstep(${REACH - TILE}.0, ${REACH * 0.45}, distance(root, cameraPosition)) * step(root.z, uEdge - 0.05);
          for (int i = 0; i < 8; i++) if (uPits[i].z > 0.0 && distance(root.xz, uPits[i].xy) < uPits[i].z) keep = 0.0;
          vec3 transformed = position * keep; vHigh = position.y; transformed.x += keep * position.y * position.y * 0.22 * sin(uT * 1.7 + root.x * 0.8 + root.z * 0.5);`);
      p.fragmentShader = p.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vHigh;").replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= mix(0.6, 1.3, vHigh);")
        .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;");
    };
    m.customProgramCacheKey = () => "world-grass";
    return m;
  }, [finish.grass, finish.dry_grass, dry]);
  const tiles = React.useRef(new Map<string, THREE.InstancedMesh | null>());
  const grow = (i: number, j: number): THREE.InstancedMesh | null => {
    const key = `${i},${j}${rises.length ? raised : ""}`;
    if (tiles.current.has(key)) return tiles.current.get(key)!;
    const [m, q, up, c] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0), new THREE.Color()];
    const mesh = new THREE.InstancedMesh(geometry, material, TUFTS);
    let n = 0;
    for (let k = 0; k < TUFTS; k++) {
      const seed = hash2i(i, j, 5) * 1e6 + k;
      const [x, z] = [(i + at(seed, 21)) * TILE, (j + at(seed, 22)) * TILE];
      const y = groundAt(place, rises, x, z);
      if (place.kind === "land") {
        const on = surfaceAtSpot(place, x, wildGround(place, x, z), z);
        if (on.grass + 0.8 * on["dry-grass"] < 0.35 + 0.5 * at(seed, 23) || place.water.some(b => y < b.level + 0.4)) continue;
      } else {
        const track = Math.abs(z - 0.2) < 2.1 + 0.8 * at(seed, 23) && Math.abs(x - riverMiddle(z)) < 50;
        if (y < -0.35 - 0.3 * at(seed, 24) || (track && at(seed, 25) > 0.07)) continue;
      }
      // Taller in patches.
      const tall = (0.07 + 0.11 * at(seed, 26)) * (0.75 + 0.9 * hash2i(Math.floor(x * 0.8), Math.floor(z * 0.8), 7));
      m.compose(new THREE.Vector3(x, y - 0.01, z), q.setFromAxisAngle(up, at(seed, 27) * 6.28), new THREE.Vector3(tall * 0.9, tall, tall * 0.9));
      mesh.setMatrixAt(n, m);
      mesh.setColorAt(n++, c.setRGB(0.72 + 0.5 * at(seed, 28), 0.76 + 0.34 * at(seed, 29), 0.62 + 0.3 * at(seed, 30)));
    }
    mesh.count = n;
    // Tiles behind the camera are skipped; the margin is for blades that sway.
    if (n) { mesh.computeBoundingSphere(); mesh.boundingSphere!.radius += 0.3; }
    mesh.receiveShadow = true;
    const out = n ? mesh : null;
    tiles.current.set(key, out);
    return out;
  };
  const near: [string, THREE.InstancedMesh][] = [];
  const reach = Math.ceil(REACH / TILE);
  const [ci, cj] = [Math.floor(eye[0] / TILE), Math.floor(eye[2] / TILE)];
  for (let i = ci - reach; i <= ci + reach; i++) for (let j = cj - reach; j <= cj + reach; j++) {
    if (Math.hypot((i + 0.5) * TILE - eye[0], (j + 0.5) * TILE - eye[2], eye[1]) > REACH || j * TILE > edge) continue;
    const mesh = grow(i, j);
    if (mesh) near.push([`${i},${j}`, mesh]);
  }
  return <>{near.map(([key, mesh]) => <primitive key={key} object={mesh} />)}</>;
};
