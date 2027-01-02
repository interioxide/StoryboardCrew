/** A stratovolcano in its landscape, whole or cut open to its magma, filling the frame. Metres. */
import React, { useMemo } from "react";
import { GLOWS } from "../finish/lights";
import * as THREE from "three";
import { bombs, ashPlume, puffs, steamPlume, type Puff } from "../../lib/model/volcanoAsh";
import { volcanoCamera, type Lens, type VolcanoShot } from "../../lib/model/volcanoCamera";
import { bubbleSize, LAKE, landAt, pipeBend, placeAt, plainAt, REACH, wornAt, type VolcanoEvent, type VolcanoPlan } from "../../lib/model/volcanoSection";
import { lumps, scatter, useCutaway } from "./cutaway";
import { plantMaterial, type Plant } from "./cutawayMaterials";
import { bubbleMaterial, domeMaterial, faceMaterial, landMaterial, puffMaterial, volcanoUniforms, type Light, type Tones, type VolcanoUniforms } from "./volcanoMaterials";
import { clamp, smooth } from "./sectionTextures";

/** Rings and spokes of the land. */
const [RINGS, SPOKES] = [320, 480];
/** Farther than the eye sees. */
const FAR = 90000;
/** Most puffs of one plume in the air at once. */
const MOST = 700;

/** Rings crowd together near the summit, where shots come closest. */
const ringAt = (p: VolcanoPlan, i: number) => { const u = i / RINGS; return p.radius * (0.42 * u + (REACH - 0.42) * u ** 4.2); };

/** Height of the land as it is drawn, flat between its rings and spokes, so that what stands on it neither sinks nor floats. */
function drawnAt(p: VolcanoPlan, x: number, z: number): number {
  const r = Math.hypot(x, z);
  let [i, high] = [0, RINGS];
  while (high - i > 1) { const mid = (i + high) >> 1; if (ringAt(p, mid) <= r) i = mid; else high = mid; }
  const turn = (((Math.atan2(z, x) / (Math.PI * 2)) % 1) + 1) % 1 * SPOKES;
  const k = Math.floor(turn);
  const at = (ring: number, spoke: number) => { const [q, a] = [ringAt(p, ring), (spoke / SPOKES) * Math.PI * 2]; return landAt(p, Math.cos(a) * q, Math.sin(a) * q); };
  const [s, t] = [Math.min(1, (r - ringAt(p, i)) / (ringAt(p, i + 1) - ringAt(p, i))), turn - k];
  // The same two triangles as the mesh.
  return s + t <= 1
    ? at(i, k) * (1 - s - t) + at(i + 1, k) * s + at(i, k + 1) * t
    : at(i + 1, k + 1) * (s + t - 1) + at(i, k + 1) * (1 - s) + at(i + 1, k) * (1 - t);
}

function useLand(p: VolcanoPlan) {
  return useMemo(() => {
    const n = (RINGS + 1) * SPOKES;
    const [at, worn, plain] = [new Float32Array(n * 3), new Float32Array(n), new Float32Array(n)];
    const high = new Float32Array(n);
    for (let i = 0; i <= RINGS; i++) {
      for (let k = 0; k < SPOKES; k++) {
        const [r, turn, m] = [ringAt(p, i), (k / SPOKES) * Math.PI * 2, i * SPOKES + k];
        const [x, z] = [Math.cos(turn) * r, Math.sin(turn) * r];
        worn[m] = wornAt(p, x, z);
        plain[m] = plainAt(p, x, z);
        high[m] = landAt(p, x, z);
        at.set([x, high[m]!, z], m * 3);
      }
    }
    const index: number[] = [];
    for (let i = 0; i < RINGS; i++) {
      for (let k = 0; k < SPOKES; k++) {
        const [a, b] = [i * SPOKES + k, i * SPOKES + ((k + 1) % SPOKES)];
        index.push(a, b, a + SPOKES, b, b + SPOKES, a + SPOKES);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(at, 3));
    g.setAttribute("aWorn", new THREE.BufferAttribute(worn, 1));
    g.setAttribute("aPlain", new THREE.BufferAttribute(plain, 1));
    g.setIndex(index);
    g.computeVertexNormals();
    const up = g.getAttribute("normal") as THREE.BufferAttribute;
    if (up.getY(SPOKES * 20) < 0) for (let m = 0; m < n; m++) up.setXYZ(m, -up.getX(m), -up.getY(m), -up.getZ(m));
    return g;
  }, [p]);
}

/** The sawn face at a distance in front of the middle, wide and deep enough to fill any frame. */
function useFace(p: VolcanoPlan, cut: number) {
  return useMemo(() => {
    const columns = 900;
    const [wide, deep] = [p.radius * 5, p.zone.depth * 5];
    const g = new THREE.PlaneGeometry(1, 1, columns, 1);
    const at = g.getAttribute("position") as THREE.BufferAttribute;
    const [worn, plain] = [new Float32Array(at.count), new Float32Array(at.count)];
    for (let m = 0; m <= columns; m++) {
      const s = (m / columns) * 2 - 1;
      const x = Math.sign(s) * wide * (0.2 * Math.abs(s) + 0.8 * Math.abs(s) ** 4);
      const [w, b] = [wornAt(p, x, cut), plainAt(p, x, cut)];
      [m, m + columns + 1].forEach((i, low) => { at.setXYZ(i, x, low ? -deep : p.height * 1.25, 0); worn[i] = w; plain[i] = b; });
    }
    g.setAttribute("aWorn", new THREE.BufferAttribute(worn, 1));
    g.setAttribute("aPlain", new THREE.BufferAttribute(plain, 1));
    return g;
  }, [p, cut]);
}

/** Trees along the camera's way, for shots that come low over the plain. */
const Trees: React.FC<{ p: VolcanoPlan; u: VolcanoUniforms; shots: VolcanoShot[]; lens: Lens; open: boolean; growing: boolean }> = ({ p, u, shots, lens, open, growing }) => {
  const low = shots.some(s => s.look === "mountain" || s.look === "column");
  const stands = useMemo(() => {
    if (!low) return [];
    // Where the camera goes, shot by shot, while it is near the ground.
    const eyes = Array.from({ length: 49 }, (_, i) => volcanoCamera(p, shots, lens, i / 48).pos).filter(([x, y, z]) => y - landAt(p, x, z) < 500);
    if (!eyes.length) return [];
    const kinds: Plant[] = ["broad", "round", "palm"];
    const spots = Array.from({ length: 46000 }, (_, i) => {
      const [ex, , ez] = eyes[Math.floor(scatter(i, 10) * eyes.length)]!;
      const l = Math.hypot(ex, ez);
      // More of them near where the camera comes to rest.
      const off = -250 + scatter(i, 1) ** 1.8 * 3600;
      const side = (scatter(i, 2) - 0.5) * (500 + Math.max(0, off) * 0.62);
      const [x, z] = [ex - (ex / l) * off + (ez / l) * side, ez - (ez / l) * off - (ex / l) * side];
      const pick = scatter(i, 3);
      return { i, x, z, y: drawnAt(p, x, z), kind: pick < 0.52 ? kinds[0]! : pick < 0.86 ? kinds[1]! : kinds[2]!, tall: (13 + scatter(i, 4) ** 1.6 * 15) };
    }).filter(t => lumps(t.x, t.z, 420, 6) > 0.27 + 0.14 * scatter(t.i, 5) && t.y < p.height * 0.3 && !(open && t.z > -20) && (!growing || Math.hypot(t.x, t.z) > p.radius));
    return kinds.map(kind => {
      const own = spots.filter(t => t.kind === kind).sort((a, b) => a.z - b.z);
      const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), plantMaterial(u, kind), Math.max(1, own.length));
      mesh.count = own.length;
      const m = new THREE.Matrix4();
      own.forEach((t, n) => {
        m.makeScale(t.tall * (0.9 + 0.35 * scatter(t.i, 6)) * (scatter(t.i, 7) > 0.5 ? 1 : -1), t.tall, 1).setPosition(t.x, t.y - 1.5, t.z);
        mesh.setMatrixAt(n, m);
        mesh.setColorAt(n, new THREE.Color("#E4DDBE").lerp(new THREE.Color("#8FAE76"), scatter(t.i, 8)).multiplyScalar(0.5 + 0.42 * scatter(t.i, 9)));
      });
      mesh.frustumCulled = false;
      return mesh;
    });
  }, [p, u, low, JSON.stringify([shots, lens]), open, growing]);
  return <>{stands.map((mesh, k) => <primitive key={k} object={mesh} />)}</>;
};

const Cloud: React.FC<{ u: VolcanoUniforms; list: Puff[]; eye: readonly number[]; tones: Tones }> = ({ u, list, eye, tones }) => {
  const [g, skin] = useMemo(() => {
    const g = new THREE.InstancedBufferGeometry();
    const flat = new THREE.PlaneGeometry(1, 1);
    g.index = flat.index;
    g.setAttribute("position", flat.getAttribute("position"));
    g.setAttribute("uv", flat.getAttribute("uv"));
    g.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4));
    g.setAttribute("aLook", new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4));
    return [g, puffMaterial(u, tones)] as const;
  }, [u]);
  // Farthest first, so nearer billows cover the ones behind.
  const off = (q: Puff) => (q.at[0] - eye[0]!) ** 2 + (q.at[1] - eye[1]!) ** 2 + (q.at[2] - eye[2]!) ** 2;
  const [at, looks] = [g.getAttribute("aAt"), g.getAttribute("aLook")] as [THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute];
  const drawn = [...list].sort((a, b) => off(b) - off(a)).slice(-MOST);
  drawn.forEach((q, n) => { at.setXYZW(n, ...q.at, q.size); looks.setXYZW(n, q.turn, q.alpha, q.lit, q.kind); });
  at.needsUpdate = looks.needsUpdate = true;
  g.instanceCount = drawn.length;
  return <mesh geometry={g} material={skin} frustumCulled={false} renderOrder={20} />;
};

/** Gas coming out of the magma: small deep down, swelling as it climbs, or crowding under a plug. */
const Bubbles: React.FC<{ p: VolcanoPlan; u: VolcanoUniforms; tSec: number; trapped: boolean; plug: number }> = ({ p, u, tSec, trapped, plug }) => {
  const [g, skin] = useMemo(() => {
    const g = new THREE.InstancedBufferGeometry();
    const flat = new THREE.PlaneGeometry(1, 1);
    g.index = flat.index;
    g.setAttribute("position", flat.getAttribute("position"));
    g.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(130 * 4), 4));
    return [g, bubbleMaterial(u)] as const;
  }, [u]);
  const { at: [, mid], half: [, tall] } = placeAt(p, "gas");
  const [foot, span] = [mid - tall * 1.7, tall * 3.4];
  const at = g.getAttribute("aAt") as THREE.InstancedBufferAttribute;
  const count = trapped ? 74 : 130;
  const list = Array.from({ length: count }, (_, i) => {
    const pace = 0.1 + 0.08 * scatter(i, 21);
    const u2 = trapped ? ((i + scatter(i, 22) * 0.8) / count) ** 0.62 : (scatter(i, 22) + tSec * pace) % 1;
    const size = p.pipe * (trapped ? 0.018 + 0.105 * scatter(i, 23) ** 2.2 : bubbleSize(u2) * (0.35 + 0.65 * scatter(i, 23)) * 0.62);
    const room = p.pipe * 0.42 - size;
    // Held bubbles shiver and creep up against the plug.
    const y = trapped ? plug - size * 1.1 - (1 - u2) * tall * 2.4 + Math.sin(tSec * 1.6 + i) * 3 + 14 * smooth(tSec / 4) : foot + span * u2;
    return { x: pipeBend(p, y) + (((i * 0.618034 + 0.12 * scatter(i, 24)) % 1) * 2 - 1) * room * 0.92 + Math.sin(tSec * 1.1 + i * 2.1) * 4, y, size, id: scatter(i, 25) };
  }).sort((a, b) => a.size - b.size);
  list.forEach((b, n) => at.setXYZW(n, b.x, b.y, b.size, b.id));
  at.needsUpdate = true;
  g.instanceCount = list.length;
  return <mesh geometry={g} material={skin} frustumCulled={false} renderOrder={12} />;
};

const Bombs: React.FC<{ p: VolcanoPlan; since: number }> = ({ p, since }) => {
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshBasicMaterial(), 90);
    m.frustumCulled = false;
    m.userData = GLOWS;
    return m;
  }, []);
  const list = bombs(p, since);
  const [m, turn] = [new THREE.Matrix4(), new THREE.Euler()];
  list.forEach((b, n) => {
    m.makeRotationFromEuler(turn.set(b.turn, b.turn * 0.7, 0)).scale(new THREE.Vector3(b.size, b.size * 0.8, b.size * 1.1)).setPosition(...b.at);
    mesh.setMatrixAt(n, m);
    mesh.setColorAt(n, new THREE.Color("#221C1A").lerp(new THREE.Color("#E8601C"), b.heat * 0.85));
  });
  mesh.count = list.length;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return <primitive object={mesh} />;
};

export const VolcanoView: React.FC<{
  plan: VolcanoPlan; tSec: number; lens: Lens; light: Light; shots: VolcanoShot[]; grown: number;
  /** How far an event has come in, 0 to 1, taking so many seconds; and seconds since it began, below 0 before it. */
  shown: (item: VolcanoEvent, seconds: number) => number; since: (item: VolcanoEvent) => number;
}> = ({ plan: p, tSec, lens, light, shots, grown, shown, since }) => {
  const u = useMemo(() => volcanoUniforms(p, light), [p, light]);
  const root = useCutaway(u);
  const skins = useMemo(() => ({ land: landMaterial(u), face: faceMaterial(u), sky: domeMaterial(u) }), [u]);
  const dome = useMemo(() => new THREE.SphereGeometry(FAR, 48, 32), []);
  const open = shown("open", 1.3);
  // The front half slides off toward the viewer until the cut stands at the middle.
  const cut = open >= 1 ? 0 : p.radius * 0.96 * (1 - smooth(open)) ** 1.4;
  const land = useLand(p);
  const face = useFace(p, open > 0 ? Math.round(cut) : 0);
  const { at: [, gasMid], half: [, gasTall] } = placeAt(p, "gas");
  const plug = gasMid + gasTall * 0.45;
  const erupting = since("erupt");
  const risen = smooth(shown("magma", 4));
  const waiting = since("magma") !== -1;
  u.uT.value = tSec;
  u.uGrown.value = grown;
  u.uCut.value = open > 0 ? cut : 1e7;
  u.uLava.value = clamp(shown("lava", 7));
  // Where lava runs, the crater is full to the break in its rim, from before the lava spills. Opening the mountain empties it.
  const full = since("lava") !== -1 && open < 1;
  const lake = (p.floor + (p.height * LAKE - p.floor) * (1 - smooth(open))) * grown;
  u.uLake.value = full ? lake : -1e6;
  u.uVent.value = Math.max(shown("lava", 0.6), shown("steam", 1) * 0.8, erupting > 0 ? 1 : 0);
  u.uMagma.value = waiting ? -p.zone.depth + p.zone.height * 0.3 + (p.floor + p.zone.depth) * risen : 1e6;
  u.uPlug.value = shown("trap", 0.1) > 0 ? plug : 1e6;
  const steam = since("steam");
  const eye = u.uEye.value.toArray();
  return (
    <group ref={root}>
      <mesh geometry={dome} material={skins.sky} renderOrder={-10} frustumCulled={false} />
      <mesh geometry={land} material={skins.land} frustumCulled={false} />
      {open > 0 && <mesh geometry={face} material={skins.face} frustumCulled={false} />}
      <Trees p={p} u={u} shots={shots} lens={lens} open={open > 0} growing={since("grow") !== -1} />
      {(shown("gas", 0.1) > 0 || shown("trap", 0.1) > 0) && <Bubbles p={p} u={u} tSec={tSec} trapped={shown("trap", 0.1) > 0} plug={plug} />}
      {steam > 0 && <Cloud u={u} list={puffs({ ...p, floor: full ? lake : p.floor * grown }, steamPlume(p), steam)} eye={eye} tones={{ light: "#EDEBE6", dark: "#AEB4BA", fire: 0, soft: 0.6 }} />}
      {erupting > 0 && <Cloud u={u} list={puffs(p, ashPlume(p), erupting)} eye={eye} tones={{ light: "#B4A99C", dark: "#2E2A28", fire: 0.8, soft: 0 }} />}
      {erupting > 0 && <Bombs p={p} since={erupting} />}
    </group>
  );
};
