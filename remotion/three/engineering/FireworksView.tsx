/** An aerial shell at a night launch site: waiting in its mortar, cut open, climbing and bursting, filling the frame. Metres. */
import React, { useMemo } from "react";
import { GLOWS } from "../finish/lights";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { burstLight, GLOW, GRAVITY, HABITS, mayFlash, starsOf } from "../../lib/model/fireworksBurst";
import { burstSmoke, fuseSparks, launchSmoke, muzzleFlame, muzzleLight, muzzleSparks, starFlame, starLight, wake, type Billow, type Ember } from "../../lib/model/fireworksSmoke";
import { CORE, FLAT, laidOut, MORTARS, outline, packed, type BurstPattern, type FireworkPlan, type StarColour } from "../../lib/model/fireworksSite";
import type { P3 } from "../../lib/model/damSection";
import { scatter, useCutaway } from "./cutaway";
import {
  bagMaterial, bladeMaterial, cardMaterial, cityMaterial, cordMaterial, emberMaterial, FLASHES, fireworkUniforms, fuseMaterial, glowMaterial, groundMaterial, nightMaterial,
  paperFaceMaterial, paperMaterial, powderMaterial, smokeMaterial, starMaterial, TRAIL_STEPS, trailMaterial, tubeFaceMaterial, tubeMaterial, waveMaterial, woodMaterial, type FireworkUniforms,
} from "./fireworksMaterials";
import { smooth } from "./sectionTextures";

/** Farther than the eye sees. */
const FAR = 9000;

/** One burst in the sky: where, what, and seconds since it opened (below 0 before). */
export type SkyBurst = { at: P3; pattern: BurstPattern; colours: StarColour[]; half: number; tilt: number; age: number };
export type FlashLight = { at: P3; reach: number; colour: P3 };

const instanced = (g: THREE.BufferGeometry, skin: THREE.Material, list: { at: P3; size: number; turn: number }[]) => {
  const mesh = new THREE.InstancedMesh(g, skin, Math.max(1, list.length));
  const [m, e] = [new THREE.Matrix4(), new THREE.Euler()];
  list.forEach((s, n) => mesh.setMatrixAt(n, m.makeRotationFromEuler(e.set(s.turn, s.turn * 1.7, s.turn * 0.6)).scale(new THREE.Vector3(s.size, s.size, s.size)).setPosition(...s.at)));
  mesh.count = list.length;
  mesh.frustumCulled = false;
  return mesh;
};

const lathe = (points: [number, number][], segments = 96) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments);

/** The wooden frame, its mortars and the grass round them. */
const Site: React.FC<{ p: FireworkPlan; u: FireworkUniforms }> = ({ p, u }) => {
  const skins = useMemo(() => ({ ground: groundMaterial(u), blade: bladeMaterial(u), tube: tubeMaterial(u), wood: woodMaterial(u), night: nightMaterial(u), city: [2, 1, 0].map(k => cityMaterial(u, k)) }), [u]);
  const tube = useMemo(() => {
    const [i, o, L] = [p.bore / 2, p.bore / 2 + p.wall, p.tube];
    const lip = p.wall * 0.3;
    return lathe([[0, p.plug], [i, p.plug], [i, L - lip], [i + lip, L], [o - lip, L], [o, L - lip], [o, 0], [0, 0]], 128);
  }, [p]);
  const blades = useMemo(() => {
    const g = new THREE.InstancedBufferGeometry();
    const n = 30000;
    g.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 0.5, 0, 1, 0.5, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
    const [at, looks] = [new Float32Array(n * 4), new Float32Array(n * 4)];
    let k = 0;
    for (let i = 0; i < n; i++) {
      const [r, a] = [0.12 + 9 * scatter(i, 1) ** 1.6, scatter(i, 2) * Math.PI * 2];
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      // Trodden flat under the frame and the crate.
      if (Math.abs(x) < p.gap * 2.7 && Math.abs(z) < p.bore * 0.95) continue;
      if (scatter(Math.floor(x * 3.1 + 500), Math.floor(z * 3.1 + 500)) < 0.3) continue;
      at.set([x, 0, z, 0.035 + 0.085 * scatter(i, 3) ** 1.5], k * 4);
      looks.set([scatter(i, 4) * Math.PI * 2, 0.02 + 0.06 * scatter(i, 5), 0.0016 + 0.0016 * scatter(i, 6), scatter(i, 7)], k * 4);
      k++;
    }
    g.setAttribute("aAt", new THREE.InstancedBufferAttribute(at, 4));
    g.setAttribute("aLook", new THREE.InstancedBufferAttribute(looks, 4));
    g.instanceCount = k;
    return g;
  }, [p]);
  const b = p.bore / 2 + p.wall;
  const long = p.gap * (MORTARS - 1) + b * 5;
  const boards: { at: P3; size: P3 }[] = [
    ...[0.2, 0.68].flatMap(h => [-1, 1].map(s => ({ at: [0, p.tube * h, s * (b + 0.011)] as P3, size: [long, 0.085, 0.021] as P3 }))),
    ...[-1, 1].flatMap(s => [-1, 1].map(z => ({ at: [s * (long / 2 - 0.03), p.tube * 0.39, z * (b + 0.034)] as P3, size: [0.07, p.tube * 0.78, 0.024] as P3 }))),
    ...[-1, 1].map(s => ({ at: [s * (long / 2 - 0.03), 0.022, 0] as P3, size: [0.09, 0.044, b * 8] as P3 })),
    // Blocks between neighbouring mortars keep them upright.
    ...Array.from({ length: MORTARS - 1 }, (_, i) => ({ at: [(i - (MORTARS - 2) / 2) * p.gap, p.tube * 0.68, 0] as P3, size: [p.gap - b * 2 - 0.004, 0.08, b * 1.7] as P3 })),
    // The crate beside the rack.
    ...[0, 1, 2, 3].map(i => ({ at: [p.crate[0], p.crate[1] - 0.009, p.crate[2] + (i - 1.5) * 0.094] as P3, size: [0.46, 0.018, 0.088] as P3 })),
    ...[0, 1, 2].flatMap(i => [-1, 1].map(s => ({ at: [p.crate[0], 0.05 + i * 0.107, p.crate[2] + s * 0.178] as P3, size: [0.45, 0.088, 0.016] as P3 }))),
    ...[-1, 1].flatMap(s => [0, 1, 2].map(i => ({ at: [p.crate[0] + s * 0.222, 0.05 + i * 0.107, p.crate[2]] as P3, size: [0.016, 0.088, 0.34] as P3 }))),
  ];
  return (
    <>
      <mesh material={skins.night} renderOrder={-10} frustumCulled={false}><sphereGeometry args={[FAR, 48, 32]} /></mesh>
      {skins.city.map((skin, k) => (
        <mesh key={k} material={skin} geometry={wall(-(1500 - k * 330))} renderOrder={-9 + k} frustumCulled={false} />
      ))}
      <mesh material={skins.ground} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-5} frustumCulled={false}><circleGeometry args={[6000, 96]} /></mesh>
      <mesh geometry={blades} material={skins.blade} frustumCulled={false} />
      {Array.from({ length: MORTARS }, (_, i) => <mesh key={i} geometry={tube} material={skins.tube} position={[(i - (MORTARS - 1) / 2) * p.gap, 0, 0]} rotation={[0, i * 1.3, 0]} />)}
      {boards.map((w, i) => <mesh key={i} position={w.at} material={skins.wood}><boxGeometry args={w.size} /></mesh>)}
    </>
  );
};

/** A tall plane a long way off, its corners in metres so that the shader can count buildings along it. */
const walls = new Map<number, THREE.BufferGeometry>();
function wall(z: number): THREE.BufferGeometry {
  if (!walls.has(z)) walls.set(z, new THREE.PlaneGeometry(7000, 150).translate(0, 74, z));
  return walls.get(z)!;
}

/** The shell and all that is packed in it. Its middle is the group's own. */
const Shell: React.FC<{ p: FireworkPlan; u: FireworkUniforms; pattern: BurstPattern; open: boolean; cut: number; waiting: boolean; at: P3 }> = ({ p, u, pattern, open, cut, waiting, at }) => {
  const { R } = p;
  const flat = FLAT.includes(pattern);
  const skins = useMemo(() => ({
    paper: paperMaterial(u), face: paperFaceMaterial(u), fuse: fuseMaterial(u), bag: bagMaterial(u), powder: powderMaterial(u), star: starMaterial(u), card: cardMaterial(u),
    twine: cordMaterial(u, "#B79A6A", 420, true), quick: cordMaterial(u, "#A8906C", 260, false),
  }), [u]);
  const g = useMemo(() => ({
    out: new THREE.SphereGeometry(R, 160, 120), in: new THREE.SphereGeometry(R - p.paper, 96, 72),
    grain: new THREE.IcosahedronGeometry(1, 1), star: new THREE.IcosahedronGeometry(1, 3),
    bag: lathe([[0, -R - p.bag], [R * 0.5, -R - p.bag], [R * 0.63, -R - p.bag * 0.82], [R * 0.67, -R - p.bag * 0.45], [R * 0.56, -R - p.bag * 0.1], [R * 0.3, -R * 1.0], [R * 0.33, -R * 0.93]]),
  }), [p]);
  const stars = useMemo(() => instanced(g.star, skins.star, packed(p, pattern).map(s => ({ at: flat ? [s.at[0], s.at[1], -R * 0.004] : s.at, size: s.size, turn: s.id * 2.4 }))), [p, pattern, skins, g]);
  // Loose powder just behind the cut: the middle charge, and the bag under the shell.
  const powder = useMemo(() => {
    if (!open) return null;
    const heap = (n: number, seed: number, size: number, place: (i: number) => [number, number] | null, z: number) => Array.from({ length: n }, (_, i) => {
      const spot = place(i);
      return spot && { at: [spot[0], spot[1], z - size * (0.2 + 1.7 * scatter(i, seed + 4))] as P3, size: size * (0.7 + 0.6 * scatter(i, seed + 5)), turn: i * 1.9 };
    }).filter(s => s !== null);
    const disc = (i: number, seed: number, r: number): [number, number] => { const [a, q] = [scatter(i, seed) * Math.PI * 2, Math.sqrt(scatter(i, seed + 1)) * r]; return [Math.cos(a) * q, Math.sin(a) * q]; };
    const back = Math.sqrt(Math.max(0, 1 - (cut / (R * CORE)) ** 2));
    return {
      core: instanced(g.grain, skins.powder, flat ? [] : heap(2600, 31, R * 0.03, i => disc(i, 41, R * CORE * back), cut)),
      bag: instanced(g.grain, skins.powder, heap(1500, 51, R * 0.024, i => {
        const y = scatter(i, 61);
        const half = R * (0.5 + 0.13 * Math.sin(y * Math.PI)) * (y > 0.75 ? 1 - (y - 0.75) * 1.5 : 1);
        return [(scatter(i, 62) * 2 - 1) * half, -R - p.bag * 0.97 + y * p.bag * 0.92];
      }, cut)),
    };
  }, [open, cut, flat, p, skins, g]);
  const cord = useMemo(() => {
    const loop = (n: number) => new THREE.TorusGeometry(R * 1.008, R * 0.015, 10, 200).rotateY(n);
    // Quick fuse: tied at the bag, up the side of the shell and out of the mortar's mouth.
    const top = p.tube - p.rest;
    const curve = new THREE.CatmullRomCurve3([
      [R * 0.35, -R * 1.18, -R * 0.2], [R * 0.86, -R * 0.62, -R * 0.35], [R * 0.99, 0, -R * 0.3], [R * 0.8, R * 0.95, -R * 0.35], [R * 0.72, top * 0.55, -R * 0.45],
      [R * 0.86, top * 0.94, -R * 0.2], [p.bore * 0.56, top + R * 0.22, R * 0.1], [p.bore * 0.72, top - R * 0.5, R * 0.45], [p.bore * 0.76, top - R * 1.9, R * 0.55],
    ].map(v => new THREE.Vector3(...v)));
    return { loops: [0, 1, 2, 3].map(k => loop(0.5 + (k * Math.PI) / 4)), quick: new THREE.TubeGeometry(curve, 220, R * 0.036, 12) };
  }, [p]);
  return (
    <group position={at}>
      <mesh geometry={g.out} material={skins.paper} />
      {open && <>
        <mesh geometry={g.in} material={skins.paper} />
        <mesh position={[0, 0, cut]} material={skins.face}><planeGeometry args={[R * 2.1, R * 2.1]} /></mesh>
        <primitive object={stars} />
        {powder && <><primitive object={powder.core} />{waiting && <primitive object={powder.bag} />}</>}
        {flat && <mesh position={[0, 0, -R * 0.055]} material={skins.card}><planeGeometry args={[R * 2, R * 2]} /></mesh>}
        {!flat && <mesh position={[0, -R * 0.55, cut + R * 0.012]} material={skins.fuse}><cylinderGeometry args={[R * 0.074, R * 0.074, R * 1.06, 40]} /></mesh>}
      </>}
      {cord.loops.map((loop, i) => <mesh key={i} geometry={loop} material={skins.twine} />)}
      {waiting && <mesh geometry={g.bag} material={skins.bag} />}
      {waiting && <mesh geometry={cord.quick} material={skins.quick} />}
    </group>
  );
};

/** Metres a second, and how long the wave can be made out. */
const SOUND = 343;
const WAVE_S = 0.42;

/** A plane copied once for each thing in a list that changes every frame. */
const copies = (most: number, second: number) => {
  const [g, flat] = [new THREE.InstancedBufferGeometry(), new THREE.PlaneGeometry(1, 1)];
  g.index = flat.index;
  g.setAttribute("position", flat.getAttribute("position"));
  g.setAttribute("uv", flat.getAttribute("uv"));
  g.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4));
  g.setAttribute(second === 4 ? "aLook" : "aTone", new THREE.InstancedBufferAttribute(new Float32Array(most * second), second));
  return g;
};
const MOST_BILLOWS = 420;
const MOST_EMBERS = 260;

/** Drifting smoke. `aloft` smoke is out of the work lamp's reach. */
const Smoke: React.FC<{ u: FireworkUniforms; list: Billow[]; eye: P3; aloft?: boolean }> = ({ u, list, eye, aloft = false }) => {
  const [g, skin] = useMemo(() => [copies(MOST_BILLOWS, 4), smokeMaterial(aloft ? { ...u, uFocus: { value: new THREE.Vector3(1e5, 0, 0) } } : u)] as const, [u, aloft]);
  const off = (q: Billow) => (q.at[0] - eye[0]) ** 2 + (q.at[1] - eye[1]) ** 2 + (q.at[2] - eye[2]) ** 2;
  const [at, looks] = [g.getAttribute("aAt"), g.getAttribute("aLook")] as [THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute];
  // Farthest first, so nearer billows cover the ones behind.
  const drawn = [...list].sort((a, b) => off(b) - off(a)).slice(-MOST_BILLOWS);
  drawn.forEach((q, n) => { at.setXYZW(n, ...q.at, q.size); looks.setXYZW(n, q.turn, q.alpha, 0, q.kind); });
  at.needsUpdate = looks.needsUpdate = true;
  g.instanceCount = drawn.length;
  return drawn.length ? <mesh geometry={g} material={skin} frustumCulled={false} renderOrder={20} /> : null;
};

const Embers: React.FC<{ list: Ember[] }> = ({ list }) => {
  const { size } = useThree();
  const [g, skin] = useMemo(() => [copies(MOST_EMBERS, 3), emberMaterial()] as const, []);
  const [at, tone] = [g.getAttribute("aAt"), g.getAttribute("aTone")] as [THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute];
  const drawn = list.slice(0, MOST_EMBERS);
  drawn.forEach((q, n) => { at.setXYZW(n, ...q.at, q.size); tone.setXYZ(n, ...q.colour); });
  at.needsUpdate = tone.needsUpdate = true;
  skin.uniforms.uPixel!.value = 2 / size.height;
  g.instanceCount = drawn.length;
  return drawn.length ? <mesh geometry={g} material={skin} frustumCulled={false} renderOrder={25} userData={GLOWS} /> : null;
};

/** All the trails of one burst. */
export const Burst: React.FC<{ burst: SkyBurst; seed: number; flashes: boolean; loud: boolean }> = ({ burst, seed, flashes, loud }) => {
  const { size } = useThree();
  const { pattern, colours, tilt, half } = burst;
  const habit = HABITS[pattern];
  const [g, skin] = useMemo(() => {
    const g = new THREE.InstancedBufferGeometry();
    const at: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= TRAIL_STEPS; i++) {
      // Steps crowd together at the head, where a trail bends and shines.
      const s = (i / TRAIL_STEPS) ** 1.4;
      at.push(s, -1, 0, s, 1, 0);
      if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
    }
    g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    g.setIndex(index);
    const stars = starsOf(pattern, colours.length, tilt, seed);
    g.setAttribute("aWay", new THREE.InstancedBufferAttribute(new Float32Array(stars.flatMap(s => s.way)), 3));
    g.setAttribute("aStar", new THREE.InstancedBufferAttribute(new Float32Array(stars.flatMap(s => [s.burns, Math.min(3, s.colour), s.id % 997])), 3));
    g.instanceCount = stars.length;
    const tones = Array.from({ length: 4 }, (_, i) => new THREE.Vector3(...GLOW[colours[Math.min(i, colours.length - 1)]!]));
    return [g, trailMaterial(tones, new THREE.Vector4(habit.drag, habit.sag * GRAVITY, half, habit.trail), pattern === "chrysanthemum" || pattern === "willow" ? 1 : 0.35)] as const;
  }, [pattern, colours.join(), tilt, half, seed]);
  const [glow, wave] = useMemo(() => [glowMaterial(), waveMaterial()], []);
  if (burst.age < 0 || burst.age > habit.burns * 1.15 + habit.trail) return null;
  skin.uniforms.uAge!.value = Math.max(0.012, burst.age);
  // A trail grows from its star: a ring opens as a ring, never as a filled disc.
  (skin.uniforms.uBurst!.value as THREE.Vector4).w = Math.min(habit.trail, burst.age * (FLAT.includes(pattern) ? 0.3 : 0.8));
  skin.uniforms.uPixel!.value = 2 / size.height;
  const [r, gr, b] = GLOW[colours[0]!];
  const flash = !flashes ? 0 : 0.55 * Math.min(1, burst.age / 0.04) * Math.exp(-burst.age * 9);
  const lasting = 0.05 * Math.max(0, 1 - burst.age / habit.burns);
  glow.uniforms.uGlow!.value.set((1 + r) * flash + r * lasting, (0.85 + gr) * flash + gr * lasting, (0.65 + b) * flash + b * lasting);
  wave.uniforms.uStrong!.value = 0.035 * Math.max(0, 1 - burst.age / WAVE_S) ** 1.5;
  return (
    <group position={burst.at}>
      <mesh geometry={g} material={skin} frustumCulled={false} renderOrder={30} userData={GLOWS} />
      <mesh material={glow} scale={half * 1.5} frustumCulled={false} renderOrder={29}><planeGeometry args={[1, 1]} /></mesh>
      {loud && burst.age < WAVE_S && <mesh material={wave} scale={SOUND * Math.max(0.01, burst.age)} frustumCulled={false} renderOrder={28}><sphereGeometry args={[1, 96, 64]} /></mesh>}
    </group>
  );
};

export const FireworksView: React.FC<{
  plan: FireworkPlan; tSec: number; pattern: BurstPattern; colours: StarColour[]; bursts: SkyBurst[]; shell: P3;
  /** The shell has left its mortar, and has burst. */
  left: boolean; gone: boolean;
  /** Where the camera is, and how far from what it looks at. */
  eye: P3; off: number;
  /** Seconds of the launch gone by (slowed in a close shot), below 0 before it. */
  launch: number;
  /** Where the shell was some seconds ago, while it climbs. */
  was: ((secondsAgo: number) => P3) | null;
  fuse: { burnt: number; alight: boolean };
  /** Seconds since the crate's stars were lit, and since blue began to wash out; below 0 before. */
  glow: number; bleach: number;
  /** Seconds since the front began to open, below 0 before; undefined when it never does. */
  opened: number | undefined;
}> = ({ plan: p, tSec, pattern, colours, bursts, shell, left, gone, eye, off, launch, was, fuse, glow, bleach, opened }) => {
  const u = useMemo(() => fireworkUniforms(p), [p]);
  const root = useCutaway(u);
  const laid = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(1, 5);
    return laidOut(p, Math.max(1, colours.length)).map((at, i) => {
      const tone = new THREE.Vector3();
      const skin = starMaterial({ ...u, uCut: { value: 1e3 }, uTone: { value: tone } } as FireworkUniforms);
      return { at, tone, mesh: instanced(g, skin, [{ at, size: p.pellet, turn: 3 + i * 1.7 }]) };
    });
  }, [u, p, colours.length]);
  const face = useMemo(() => tubeFaceMaterial(u), [u]);
  const open = opened !== undefined && opened > 0;
  // The cut travels in from the front and stops at the middle.
  const edge = p.bore / 2 + p.wall + 0.05;
  const cut = !open ? 1e3 : edge * (1 - smooth(Math.min(1, opened / 1.1)));
  u.uT.value = tSec;
  u.uCut.value = cut;
  u.uBlur.value = 1 - smooth(Math.min(1, Math.max(0, (off - 1.5) / 4)));
  u.uShell.value.set(...shell);
  u.uFocus.value.set(...shell);
  if (gone || !left) u.uFocus.value.set(0, 0, 0);
  // The launch counts as a flash too.
  const flashes = mayFlash([...bursts.map(b => tSec - b.age), ...(launch >= 0 ? [tSec - launch] : [])]);
  const sky = bursts.map((b, i): FlashLight => {
    const k = 2.6 * burstLight(b.pattern, b.age, flashes[i]);
    return { at: b.at, reach: b.half * 2.4, colour: GLOW[b.colours[0]!].map(v => v * k) as P3 };
  });
  const foot = shell[1] - p.R;
  const mouth = muzzleLight(launch);
  const tip: P3 = [shell[0], shell[1] + p.R * (-1.08 + 1.06 * fuse.burnt), shell[2] + p.R * 0.1];
  u.uBurnt.value = fuse.burnt * 1.06;
  u.uAlight.value = fuse.alight && fuse.burnt > 0 ? 1 : 0;
  // A ring or heart shell is drawn without its fuse.
  const alight = open && !gone && !FLAT.includes(pattern) && u.uAlight.value > 0;
  const lit = glow <= 0 ? [] : laid.map((_, i) => starLight(colours[i]!, bleach / 1.4));
  const kindled = Math.min(1, Math.max(0, glow) / 0.35);
  laid.forEach((s, i) => s.tone.set(...(lit[i] ?? [0, 0, 0])).multiplyScalar(kindled * 2));
  // What burns close by comes first; the sky's bursts share what is left.
  const near: FlashLight[] = [
    ...(mouth > 0.01 ? [{ at: [0, Math.min(p.tube + 0.12, Math.max(p.plug + 0.05, foot)), 0.02] as P3, reach: 0.9, colour: [4.2 * mouth, 2 * mouth, 0.7 * mouth] as P3 }] : []),
    ...(alight ? [{ at: [tip[0], tip[1], tip[2] + p.R * 0.12] as P3, reach: p.R * 0.45, colour: [1.5, 0.62, 0.16] as P3 }] : []),
    ...lit.map((c, i): FlashLight => ({ at: [laid[i]!.at[0], laid[i]!.at[1] + p.pellet * 1.6, laid[i]!.at[2] + p.pellet], reach: p.pellet * 2.6, colour: c.map(v => v * 1.6 * kindled) as P3 })),
  ];
  const strongest = [...near, ...sky.sort((a, b) => Math.max(...b.colour) - Math.max(...a.colour))].slice(0, FLASHES);
  for (let i = 0; i < FLASHES; i++) {
    const l = strongest[i];
    u.uFlashAt.value[i]!.set(...(l?.at ?? [0, 0, 0]), l?.reach ?? 1);
    u.uFlash.value[i]!.set(...(l?.colour ?? [0, 0, 0]));
  }
  const embers: Ember[] = [
    ...(launch >= 0 ? [...muzzleFlame(p, launch, foot), ...muzzleSparks(p, launch)] : []),
    ...(was && !gone ? wake(was, p.R, Math.round(tSec * 30)) : []),
    ...(alight ? [{ at: tip, size: p.R * 0.55, colour: [0.9, 0.42, 0.12] as P3 }, { at: tip, size: p.R * 0.16, colour: [2, 1.5, 0.9] as P3 }, ...fuseSparks(tip, p.R, tSec + 30)] : []),
    ...lit.flatMap((c, i) => starFlame(laid[i]!.at, p.pellet, c, glow, i)),
  ];
  return (
    <group ref={root}>
      <Site p={p} u={u} />
      {laid.map((s, i) => <primitive key={i} object={s.mesh} />)}
      {open && <mesh position={[0, p.tube / 2, cut]} material={face}><planeGeometry args={[p.bore + p.wall * 2, p.tube]} /></mesh>}
      {!gone && <Shell p={p} u={u} pattern={pattern} open={open} cut={open ? cut : 1e3} waiting={!left} at={shell} />}
      {bursts.map((b, i) => <Burst key={i} burst={b} seed={i} flashes={flashes[i]!} loud={i === 0} />)}
      <Smoke u={u} list={launchSmoke(p, launch)} eye={eye} />
      <Smoke u={u} list={bursts.flatMap((b, i) => burstSmoke(b.at, b.half, b.age, i))} eye={eye} aloft />
      <Embers list={embers} />
    </group>
  );
};
