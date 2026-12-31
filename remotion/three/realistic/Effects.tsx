/** The realistic drawing of the timed effects a script can ask for. One unit is a metre; motion follows gravity and drag. */
import React, { useMemo } from "react";
import { GLOWS } from "../finish/lights";
import * as THREE from "three";
import type { Vfx3dSpec } from "../../../src/script/scriptJson.js";
import { burstLight, HABITS, starAt, starsOf, type Star } from "../../lib/model/fireworksBurst";
import { burstSmoke } from "../../lib/model/fireworksSmoke";
import { hash2i } from "../../lib/noise";
import { NOISE } from "./glsl";
import { Puffs, Streaks, type Puff, type Streak } from "./particles";
import { SurfaceMaterial } from "../materials";

type V3 = readonly [number, number, number];
type Shot = { spec: Vfx3dSpec; /** Seconds since it began, and how long it lasts. */ t: number; long: number; seed: number };
const FINISH = "#include <tonemapping_fragment>\n#include <colorspace_fragment>";
const TAU = Math.PI * 2;
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const list = <T,>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i));
const mix = (a: string, b: string, t: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, t))).getHexString()}`;

/** Thrown, slowed by the air and pulled down: where it is after t seconds. */
const thrown = (v: V3, t: number, drag: number, fall: number, from: V3 = [0, 0, 0]): [number, number, number] => {
  const reach = (1 - Math.exp(-drag * t)) / drag;
  return [from[0] + v[0] * reach, from[1] + v[1] * reach - (fall / drag) * (t - reach), from[2] + v[2] * reach];
};
const spray = (r: (k: number) => number, speed: number, up: number): V3 => {
  const [a, y] = [r(1) * TAU, up + (1 - up) * r(2)];
  const flat = Math.sqrt(Math.max(0, 1 - y * y));
  const v = speed * (0.35 + 0.65 * r(3));
  return [Math.cos(a) * flat * v, y * v, Math.sin(a) * flat * v];
};
const sparks = (n: number, seed: number, t: number, o: { speed: number; up: number; life: number; width: number; drag?: number; fall?: number; tail?: number; color?: string; cool?: string; from?: V3 }): Streak[] =>
  list(n, i => {
    const r = (k: number) => hash2i(i, k, seed);
    const life = o.life * (0.35 + 0.65 * r(4));
    const v = spray(r, o.speed, o.up);
    const at = (s: number) => { const p = thrown(v, Math.max(0, s), o.drag ?? 1.6, o.fall ?? 7, o.from); return [p[0], Math.max(0.015, p[1]), p[2]] as const; };
    const age = t / life;
    return { from: at(t - (o.tail ?? 0.045)), to: at(t), width: o.width * (0.6 + 0.8 * r(5)), alpha: t <= 0 || age >= 1 ? 0 : (1 - age ** 3) * (0.75 + 0.25 * Math.sin(t * 60 * (0.4 + r(6)) + i)), color: mix(o.color ?? "#FFD98A", o.cool ?? "#FF6A1C", age) };
  });

/** Puffs that keep coming from one place, already under way when the scene opens. */
const stream = (n: number, seed: number, t: number, life: number, make: (age: number, r: (k: number) => number) => Omit<Puff, "turn" | "art">): Puff[] =>
  list(n, i => {
    const cycle = t / life + i / n;
    const turn = Math.floor(cycle);
    const r = (k: number) => hash2i(i + turn * 131, k, seed);
    return { ...make(cycle - turn, r), turn: r(90) * TAU + (r(91) - 0.5) * (cycle - turn) * 1.6, art: Math.floor(r(92) * 4) };
  });

const Flames: React.FC<{ t: number; seed: number; tall: number; wide: number; color?: string | undefined; alpha: number }> = ({ t, seed, tall, wide, color, alpha }) => {
  const material = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uT: { value: 0 }, uA: { value: 1 }, uSize: { value: new THREE.Vector2(wide, tall) }, uTint: { value: new THREE.Color(color ?? "#FF7A1A") } },
    // Turns about the upright only, so flames stay standing in a high shot. Each copy is a sheet of flame a little behind the last.
    vertexShader: /* glsl */ `
      attribute float aId; varying vec2 vUv; varying float vId; uniform vec2 uSize;
      void main(){ vUv = uv; vId = aId; vec3 c = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, to = cameraPosition - c; to.y = 0.0; to = normalize(to); vec3 side = vec3(to.z, 0.0, -to.x); float k = length(modelMatrix[0].xyz);
        vec3 p = c + (side * (position.x * uSize.x * 1.5 + (h(aId) - 0.5) * uSize.x * 0.42) + vec3(0.0, uv.y * uSize.y * (0.72 + 0.5 * h(aId + 5.0)) - 0.03, 0.0) + to * (aId - 2.0) * 0.12 * uSize.x) * k; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`.replace("void main", "float h(float n){ return fract(sin(n * 91.7) * 4375.5); }\n      void main"),
    fragmentShader: /* glsl */ `${NOISE}
      varying vec2 vUv; varying float vId; uniform float uT, uA; uniform vec3 uTint; uniform vec2 uSize;
      void main(){
        vec2 p = vec2((vUv.x - 0.5) * 1.5, vUv.y); float seed = vId * 17.3, up = p.y, speed = uT * (1.5 + 0.2 * vId);
        float sway = (fbm3(vec2(p.y * 1.6 - speed * 0.8, seed)) - 0.5) * 0.75 * up; vec2 q = vec2(p.x + sway, p.y);
        float lick = fbm(vec2(q.x * 4.6 + seed, q.y * 1.9 - speed * 1.25)), fine = fbm(vec2(q.x * 11.0 - seed, q.y * 4.2 - speed * 2.1));
        float body = 0.40 * pow(1.0 - up, 0.55) * smoothstep(-0.05, 0.16, up) + 0.02, f = 1.0 - abs(q.x) / body; f = f * 0.9 + (lick - 0.52) * (1.0 + 2.4 * up) + (fine - 0.5) * 0.55 - up * 0.42;
        float a = smoothstep(0.02, 0.34, f) * smoothstep(1.0, 0.7, up), hot = smoothstep(0.15, 0.95, f + 0.25 * (1.0 - up));
        vec3 col = mix(uTint * vec3(0.75, 0.32, 0.22), uTint * vec3(1.5, 1.25, 1.1), smoothstep(0.0, 0.45, hot)); col = mix(col, vec3(1.9, 1.15, 0.42), smoothstep(0.4, 0.9, hot)); col += vec3(0.02, 0.05, 0.16) * smoothstep(0.10, 0.0, up);
        a *= uA * 0.62; if (a < 0.004) discard; gl_FragColor = vec4(col, 1.0);
        ${FINISH}
        gl_FragColor = vec4(gl_FragColor.rgb * a, a * 0.55);
      }`,
  }), [color, wide, tall]);
  const geometry = useMemo(() => {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute("aId", new THREE.InstancedBufferAttribute(new Float32Array([0, 1, 2, 3, 4]), 1));
    g.instanceCount = 5;
    return g;
  }, []);
  material.uniforms.uT!.value = t + seed * 3.1;
  material.uniforms.uA!.value = alpha;
  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={5} userData={GLOWS} />;
};

/** Marks lying on the ground: cracks that open, or rings that run out over water. */
const Mark: React.FC<{ kind: "cracks" | "ripples"; grow: number; alpha: number; size: number; color?: string | undefined }> = ({ kind, grow, alpha, size, color }) => {
  const material = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    uniforms: { uGrow: { value: 0 }, uA: { value: 1 }, uTint: { value: new THREE.Color(color ?? "#DDEAF0") } },
    vertexShader: "varying vec2 vQ; void main(){ vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `${NOISE}
      varying vec2 vQ; uniform float uGrow, uA; uniform vec3 uTint;
      void main(){
        float d = length(vQ), g = atan(vQ.y, vQ.x); vec3 col; float a;
        ${kind === "cracks" ? `
        float open = 0.0, lip = 0.0;
        for (int i = 0; i < 9; i++) { float id = float(i), at = (id + 0.7 * h1(vec2(id, 3.0))) * 0.698, reach = uGrow * (0.55 + 0.45 * h1(vec2(id, 5.0))); vec2 dir = vec2(cos(at), sin(at)); float s = dot(vQ, dir), wob = (fbm(vec2(s * 5.0, id * 7.0)) - 0.5) * 0.30 * s + (vn(vec2(s * 34.0, id)) - 0.5) * 0.022; float off = abs(dot(vQ, vec2(-dir.y, dir.x)) - wob), w = 0.020 * (1.0 - s / max(reach, 1e-3)) * step(0.0, s) * step(s, reach);
          float fork = abs(dot(vQ, vec2(-dir.y, dir.x)) - wob - (s - 0.35) * (h1(vec2(id, 8.0)) - 0.5) * 1.3), wf = 0.010 * (1.0 - s / max(reach, 1e-3)) * step(0.35, s) * step(s, reach); open = max(open, max(smoothstep(w, w * 0.45, off) * step(1e-4, w), smoothstep(wf, wf * 0.4, fork) * step(1e-4, wf))); lip = max(lip, smoothstep(w * 2.6 + 0.004, w, off) * step(1e-4, w)); }
        col = mix(vec3(0.09, 0.08, 0.07), vec3(0.006, 0.005, 0.005), open); a = max(open * 0.96, lip * 0.45);` : `
        a = 0.0; for (int i = 0; i < 4; i++) { float r = uGrow * (1.0 - 0.21 * float(i)); if (r <= 0.0) continue; float w = 0.018 + 0.02 * uGrow; a += exp(-pow((d - r - 0.012 * (vn(vec2(g * 3.0, float(i))) - 0.5)) / w, 2.0)) * (0.9 - 0.18 * float(i)); } a *= smoothstep(1.0, 0.5, d) * 0.6; col = uTint;`}
        a *= uA; if (a < 0.004) discard; gl_FragColor = vec4(col, a);
        ${FINISH}
      }`,
  }), [kind, color]);
  material.uniforms.uGrow!.value = grow;
  material.uniforms.uA!.value = alpha;
  return <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} scale={size} material={material} renderOrder={2}><planeGeometry args={[2, 2]} /></mesh>;
};

/** Broken lumps of rock or masonry, thrown out and left lying. */
const Rubble: React.FC<{ n: number; t: number; seed: number; speed: number; color: string; alpha: number }> = ({ n, t, seed, speed, color, alpha }) => {
  const shapes = useMemo(() => list(3, k => {
    const g = new THREE.IcosahedronGeometry(1, 1);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const f = 0.62 + 0.55 * hash2i(Math.round(x * 50) + Math.round(z * 50) * 7, Math.round(y * 50), 40 + k);
      p.setXYZ(i, x * f, y * f * 0.8, z * f * 0.9);
    }
    g.computeVertexNormals();
    return g;
  }), []);
  return <>{list(n, i => {
    const r = (k: number) => hash2i(i, k, seed + 50);
    const size = 0.035 + 0.13 * r(7) ** 3;
    const v = spray(r, speed * (1.2 - size * 2), 0.35);
    // Comes to rest where it lands.
    let land = t;
    for (let s = 0.05; s < t; s += 0.03) if (thrown(v, s, 0.5, 9.8)[1] < 0) { land = s; break; }
    const at = thrown(v, land, 0.5, 9.8);
    const spin = land * (4 + 9 * r(8));
    return (
      <mesh key={i} geometry={shapes[i % 3]!} position={[at[0], Math.max(size * 0.4, at[1]), at[2]]} rotation={[spin, spin * 0.7 + i, i]} scale={size * Math.min(1, alpha * 1.5)} castShadow receiveShadow>
        <SurfaceMaterial kind="stone" color={color} />
      </mesh>
    );
  })}</>;
};

const forkOf = (from: V3, to: V3, seed: number, rough: number, depth = 6): V3[] => {
  let path: V3[] = [from, to];
  for (let d = 0; d < depth; d++) {
    const next: V3[] = [path[0]!];
    for (let i = 1; i < path.length; i++) {
      const [a, b] = [path[i - 1]!, path[i]!];
      const j = (k: number) => (hash2i(i * 7 + k, d, seed) - 0.5) * rough * 0.56 ** d;
      next.push([(a[0] + b[0]) / 2 + j(1), (a[1] + b[1]) / 2 + j(2) * 0.4, (a[2] + b[2]) / 2 + j(3)], b);
    }
    path = next;
  }
  return path;
};
const boltOf = (seed: number, alpha: number, color: string): Streak[] => {
  const main = forkOf([1.6 * (hash2i(1, 1, seed) - 0.5), 16, -1], [0, 0, 0], seed, 3.4);
  const line = (p: V3[], w: number, a: number): Streak[] => p.slice(1).flatMap((to, i) => {
    const thin = 1 - 0.55 * (i / p.length);
    return [{ from: p[i]!, to, width: w * thin, alpha: a, color: "#F4F8FF" }, { from: p[i]!, to, width: w * thin * 5, alpha: a * 0.10, color }];
  });
  return [...line(main, 0.035, alpha), ...list(6, i => {
    const at = main[8 + i * 8]!;
    const r = (k: number) => hash2i(i, k, seed + 9) - 0.5;
    return line(forkOf(at, [at[0] + r(1) * 5, Math.max(0.5, at[1] - 1.5 - 3 * (r(2) + 0.5)), at[2] + r(3) * 2], seed + i + 20, 1.3, 4), 0.013, alpha * 0.7);
  }).flat()];
};

const SMOKE = "#6E6A66";
const DUST = "#B49C7C";

/** Kinds that stay as they are: paper, banknotes and drawn symbols already are what they look like. */
const DRAWN = new Set<string>(["confetti", "money-burst", "musical-notes"]);
export const isRealisticEffect = (spec: Vfx3dSpec): boolean => !DRAWN.has(spec.kind) && spec.kind in EFFECT;

/** A burst is worked out at this half width in metres, then drawn as large as the script asks. */
const FULL = 40;
const starLists = new Map<string, Star[]>();
const FireworkBurst: React.FC<Shot> = ({ spec, t, long, seed }) => {
  const pattern = spec.burstPattern ?? "chrysanthemum";
  const { burns, trail } = HABITS[pattern];
  const key = `${pattern}|${seed}`;
  let stars = starLists.get(key);
  if (!stars) starLists.set(key, (stars = starsOf(pattern, 2, 0, seed)));
  // A short effect plays the same burst faster, so its stars still burn out.
  const age = t * Math.max(1, (burns * 1.1) / long);
  const k = (spec.spread ?? 3.2) / FULL;
  const end = 1 - step(long * 0.9, long, t);
  const colors = [spec.color ?? "#FF2E55", spec.secondaryColor ?? "#FFE14D"];
  const place = (s: Star, a: number): V3 => { const p = starAt(s, pattern, FULL, Math.max(0, a)); return [p[0] * k, p[1] * k, p[2] * k]; };
  const pieces = trail > 1 ? 8 : 4;
  const streaks = stars.flatMap(s => {
    const color = colors[s.colour % 2]!;
    // The head goes out first; what it left behind fades after it.
    const life = Math.min(age, s.burns);
    const twinkle = 0.82 + 0.18 * Math.sin(age * 23 + s.id * 2.4);
    const head = 1 - step(s.burns * 0.72, s.burns, age);
    return list(pieces, (i): Streak => {
      const [a, b] = [life - (trail * i) / pieces, life - (trail * (i + 1)) / pieces];
      const old = age - Math.max(0, (a + b) / 2);
      const fade = Math.max(0, 1 - old / (trail * 1.15)) ** 1.5;
      return { from: place(s, b), to: place(s, a), width: FULL * k * (i ? 0.0032 : 0.0046), alpha: a <= 0 ? 0 : end * twinkle * (i ? 0.5 * fade : 0.95 * head), color: i ? mix(color, pattern === "willow" ? "#C46A1E" : "#E08A3A", (0.55 * i) / pieces) : mix("#FFF6E2", color, Math.min(1, 0.3 + age * 1.6)) };
    });
  });
  const smoke = burstSmoke([0, 0, 0], FULL, age, seed).map((p): Puff => ({ at: [p.at[0] * k, p.at[1] * k, p.at[2] * k], size: p.size * k, turn: p.turn, alpha: p.alpha * end * 0.6, color: "#8B8790", art: p.kind }));
  // The light comes up gently: hard flashes can harm viewers with photosensitive epilepsy.
  return <><Puffs soft={0.5} puffs={smoke} /><Streaks streaks={streaks} /><pointLight intensity={26 * burstLight(pattern, age, false) * end} distance={34} color={colors[0]!} /></>;
};

const EFFECT: Record<string, React.FC<Shot>> = {
  "firework-burst": FireworkBurst,
  explosion: ({ spec, t, long, seed }) => {
    const end = 1 - step(long * 0.6, long, t);
    const cool = Math.exp(-t * 2.6);
    const puffs = list(74, i => {
      const r = (k: number) => hash2i(i, k, seed);
      const at = thrown(spray(r, 9, 0.05), t, 4.6, -1.1, [0, 0.25, 0]);
      return { at: [at[0], Math.max(0.15, at[1]), at[2]] as V3, size: (0.3 + 0.55 * r(5)) * (0.35 + 1.5 * (1 - Math.exp(-3.4 * t)) + 0.16 * t), turn: r(6) * TAU + (r(7) - 0.5) * t, alpha: 0.92 * end * step(0, 0.03, t) * (1 - 0.35 * r(9)), color: mix("#2A2623", SMOKE, 0.5 * r(8) + 0.25 * t), heat: Math.max(0, cool * 1.35 - 0.5 * r(8)), art: i % 4 };
    });
    const skirt = list(26, i => {
      const r = (k: number) => hash2i(i, k, seed + 3);
      const a = (i / 26) * TAU;
      const out = 0.3 + 3.4 * (1 - Math.exp(-3 * t)) * (0.7 + 0.5 * r(1));
      return { at: [Math.cos(a) * out, 0.12 + 0.1 * r(2), Math.sin(a) * out] as V3, size: 0.25 + 0.7 * (1 - Math.exp(-2.5 * t)), turn: r(3) * TAU, alpha: 0.5 * end * step(0, 0.08, t), color: DUST, art: i % 4 };
    });
    return <>
      <Puffs puffs={[...skirt, ...puffs]} floor={0} />
      <Streaks streaks={sparks(120, seed, t, { speed: 17, up: 0.05, life: 1.3, width: 0.013, drag: 2.2, from: [0, 0.3, 0] })} />
      <Rubble n={14} t={t} seed={seed} speed={9} color="#5B544C" alpha={end} />
      <pointLight position={[0, 1.2, 0.6]} intensity={34 * cool * step(0, 0.04, t)} distance={16} color={spec.color ?? "#FF9A4A"} />
    </>;
  },
  splash: ({ spec, t, long, seed }) => {
    const end = 1 - step(long * 0.7, long, t);
    const water = spec.color ?? "#DCE9EE";
    const drops = list(170, i => {
      const r = (k: number) => hash2i(i, k, seed);
      const [a, ring] = [r(1) * TAU, r(6) < 0.7];
      const [out, up] = ring ? [1.2 + 1.3 * r(2), 2.4 + 2.4 * r(3)] : [0.5 * r(2), 3.5 + 2.6 * r(3)];
      const at = (s: number) => thrown([Math.cos(a) * out, up, Math.sin(a) * out], Math.max(0, s), 0.5, 9.8, [Math.cos(a) * 0.18, 0, Math.sin(a) * 0.18]);
      const now = at(t);
      return { from: at(t - 0.028), to: now, width: 0.006 + 0.022 * r(5) ** 3, alpha: now[1] < 0 ? 0 : 0.85, color: water };
    });
    const mist = list(18, i => {
      const r = (k: number) => hash2i(i, k, seed + 2);
      const at = thrown([(r(1) - 0.5) * 2.4, 1.5 + 2.6 * r(2), (r(3) - 0.5) * 2.4], t, 1.8, 5);
      return { at, size: 0.16 + 0.5 * t, turn: r(4) * TAU, alpha: 0.5 * Math.exp(-2.3 * t) * step(0, 0.05, t), color: "#E9F1F4", art: i % 4 };
    });
    return <><Mark kind="ripples" grow={Math.min(1, 0.1 + 0.55 * t)} alpha={end * Math.exp(-0.7 * t)} size={2.6} /><Puffs puffs={mist} floor={0} soft={0.5} /><Streaks streaks={drops} glow={false} /></>;
  },
  lightning: ({ spec, t, seed }) => {
    // One stroke and its weaker return, each dying away: no strobing.
    const power = step(0, 0.03, t) * Math.exp(-t * 7) + 0.4 * step(0.2, 0.23, t) * Math.exp(-(t - 0.2) * 6) * (t > 0.2 ? 1 : 0);
    return <><Streaks streaks={boltOf(seed, Math.min(1, power * 1.3), spec.color ?? "#8FB4FF")} /><pointLight position={[0, 3, 1]} intensity={26 * power} distance={26} color="#C9DAFF" /></>;
  },
  sparks: ({ spec, t, long, seed }) => <>
    <Streaks streaks={sparks(110, seed, t, { speed: 7.5, up: 0.05, life: Math.min(long, 1.3), width: 0.008, tail: 0.035, ...(spec.color ? { color: spec.color } : {}) })} />
    <pointLight intensity={5 * Math.exp(-t * 3)} distance={6} color={spec.color ?? "#FFC46B"} />
  </>,
  fire: ({ spec, t, long, seed }) => {
    const on = 1 - step(long - 0.25, long, t);
    const flicker = 0.86 + 0.09 * Math.sin(t * 9 + seed) + 0.05 * Math.sin(t * 23 + 1);
    return <>
      <Flames t={t} seed={seed} tall={1.75} wide={1.05} color={spec.color} alpha={on} />
      <Puffs floor={0} soft={0.35} puffs={stream(22, seed, t, 3.4, (age, r) => ({ at: [(r(1) - 0.5) * 0.4 + Math.sin(age * 5 + r(2) * 6) * 0.18 * age + 0.5 * age * age, 1.15 + 3.3 * age, (r(3) - 0.5) * 0.4], size: 0.16 + 0.75 * age, alpha: 0.30 * step(0, 0.2, age) * (1 - age) * on, color: "#3A3532" }))} />
      <Streaks streaks={list(26, i => {
        const cycle = t / 1.8 + i / 26, turn = Math.floor(cycle), age = cycle - turn, r = (k: number) => hash2i(i + turn * 97, k, seed);
        const at = (a: number): V3 => [(r(1) - 0.5) * 0.7 + Math.sin(a * 7 + r(2) * 6) * 0.16, 0.3 + a * (1.9 + 1.4 * r(3)), (r(4) - 0.5) * 0.5 + Math.cos(a * 6 + r(5) * 6) * 0.12];
        return { from: at(Math.max(0, age - 0.016)), to: at(age), width: 0.007, alpha: on * step(0, 0.08, age) * (1 - age) ** 1.4, color: mix("#FFC060", "#FF5312", age) };
      })} />
      <pointLight position={[0, 0.8, 0.3]} intensity={9 * flicker * on} distance={9} color={spec.color ?? "#FF9445"} />
    </>;
  },
  smoke: ({ spec, t, long, seed }) => {
    const on = 1 - step(long - 0.4, long, t);
    return <Puffs floor={0} soft={0.15} puffs={stream(46, seed, t, 4.6, (age, r) => ({ at: [(r(1) - 0.5) * 0.3 + Math.sin(age * 4 + r(2) * 6) * 0.22 * age + 0.75 * age * age, 0.15 + 3.7 * age ** 0.86, (r(3) - 0.5) * 0.3 + (r(4) - 0.5) * age], size: 0.15 + 0.85 * age, alpha: 0.62 * step(0, 0.12, age) * (1 - age) ** 0.9 * on, color: spec.color ?? "#A5A29E" }))} />;
  },
  "muzzle-flash": ({ t, seed }) => {
    const flash = step(0, 0.015, t) * Math.exp(-t * 24);
    return <>
      <Puffs soft={0.3} puffs={[...list(7, i => ({ at: [0, 0, 0.03 * i] as V3, size: 0.09 + 0.03 * i, turn: i * 1.7, alpha: flash, color: "#FFFFFF", heat: 1 })), ...list(12, i => { const r = (k: number) => hash2i(i, k, seed); return { at: thrown([(r(1) - 0.5) * 1.6, 0.4 * r(2), (r(3) - 0.5) * 1.6], t, 4, -0.8), size: 0.05 + 0.5 * (1 - Math.exp(-2.5 * t)) * (0.5 + r(4)), turn: r(5) * TAU, alpha: 0.3 * Math.exp(-2.2 * t) * step(0, 0.05, t), color: "#C9C6C1" }; })]} />
      <Streaks streaks={sparks(26, seed, t, { speed: 9, up: -0.4, life: 0.22, width: 0.006 })} />
      <pointLight intensity={14 * flash} distance={7} color="#FFC98A" />
    </>;
  },
  shockwave: ({ spec, t, long, seed }) => {
    const end = 1 - step(long * 0.4, long, t);
    return <Puffs floor={0} soft={0.35} puffs={list(64, i => { const r = (k: number) => hash2i(i, k, seed); const a = ((i + r(1)) / 64) * TAU; const out = 0.4 + 7 * (1 - Math.exp(-2.4 * t)) * (0.9 + 0.14 * r(2)); return { at: [Math.cos(a) * out, 0.1 + 0.25 * r(3), Math.sin(a) * out] as V3, size: 0.18 + 0.65 * (1 - Math.exp(-3 * t)) * (0.6 + 0.6 * r(4)), turn: r(5) * TAU, alpha: 0.55 * end * step(0, 0.05, t), color: spec.color ? mix(DUST, spec.color, 0.3) : DUST }; })} />;
  },
  "mushroom-cloud": ({ spec, t, long, seed }) => {
    const [end, rise] = [1 - step(long * 0.75, long, t), 1 - Math.exp(-t * 0.95)];
    const [top, wide] = [0.4 + 4.6 * rise, 0.35 + 1.35 * rise];
    const heat = Math.exp(-t * 0.95);
    const tone = spec.color ?? "#7D746C";
    return <>
      <Puffs floor={0} puffs={[
        ...list(120, i => { const r = (k: number) => hash2i(i, k, seed); const a = r(1) * TAU, roll = r(2) * TAU - t * 1.3, tube = 0.62 * wide * Math.sqrt(r(3)); return { at: [Math.cos(a) * (wide * 0.72 + Math.cos(roll) * tube), top + Math.sin(roll) * tube * 0.85 + 0.25 * wide, Math.sin(a) * (wide * 0.72 + Math.cos(roll) * tube)] as V3, size: 0.42 * wide * (0.7 + 0.6 * r(4)), turn: r(5) * TAU + t * 0.3, alpha: 0.95 * end, color: mix(tone, "#4A433E", r(6) * 0.5), heat: Math.max(0, heat * 1.5 - 0.55 * r(7)) }; }),
        ...list(54, i => { const r = (k: number) => hash2i(i, k, seed + 1); const u = i / 54, a = r(1) * TAU, w = 0.26 + 0.22 * (1 - u) ** 3 * rise * 3 + 0.1 * u; return { at: [Math.cos(a) * w * 0.6, u * top, Math.sin(a) * w * 0.6] as V3, size: 0.3 + 0.2 * r(2) + 0.25 * rise * (1 - u) ** 2, turn: r(3) * TAU, alpha: 0.9 * end, color: mix(tone, "#4A433E", 0.4), heat: Math.max(0, heat - 0.4 * r(4)) }; }),
        ...list(48, i => { const r = (k: number) => hash2i(i, k, seed + 2); const a = ((i + r(1)) / 48) * TAU, out = 0.5 + 3.1 * rise * (0.75 + 0.35 * r(2)); return { at: [Math.cos(a) * out, 0.15 + 0.2 * r(3), Math.sin(a) * out] as V3, size: 0.3 + 0.6 * rise, turn: r(4) * TAU, alpha: 0.6 * end, color: DUST }; }),
      ]} />
      <pointLight position={[0, top, 1.5]} intensity={30 * heat} distance={20} color="#FF9A50" />
    </>;
  },
  "ground-cracks": ({ t, long, seed }) => <>
    <Mark kind="cracks" grow={1 - Math.exp(-t * 3.2)} alpha={1 - step(long * 0.9, long, t)} size={2.4} />
    <Puffs floor={0} soft={0.4} puffs={list(20, i => { const r = (k: number) => hash2i(i, k, seed); const a = r(1) * TAU, out = 1.9 * r(2); return { at: [Math.cos(a) * out, 0.08 + 0.5 * t * r(3), Math.sin(a) * out] as V3, size: 0.12 + 0.4 * (1 - Math.exp(-2 * t)), turn: r(4) * TAU, alpha: 0.4 * Math.exp(-1.6 * t) * step(0, 0.08, t), color: DUST }; })} />
  </>,
  "debris-burst": ({ spec, t, long, seed }) => <>
    <Rubble n={34} t={t} seed={seed} speed={7.5} color={spec.color ?? "#7A7067"} alpha={1 - step(long * 0.9, long, t)} />
    <Puffs floor={0} soft={0.25} puffs={list(34, i => { const r = (k: number) => hash2i(i, k, seed); const at = thrown(spray(r, 4.5, 0.1), t, 3.4, -0.2); return { at: [at[0], at[1] + 0.15, at[2]] as V3, size: 0.18 + 0.7 * (1 - Math.exp(-2.4 * t)) * (0.5 + 0.7 * r(5)), turn: r(6) * TAU, alpha: 0.6 * (1 - step(long * 0.3, long, t)) * step(0, 0.05, t), color: DUST }; })} />
  </>,
  "smoke-trails": ({ spec, t, long, seed }) => {
    const end = 1 - step(long * 0.6, long, t);
    const throws = list(7, k => { const r = (n: number) => hash2i(k, n, seed); const a = ((k + 0.6 * r(1)) / 7) * TAU; return [Math.cos(a) * (1.8 + 1.8 * r(2)), 6 + 3 * r(3), Math.sin(a) * (1.6 + 1.4 * r(2))] as V3; });
    return <>
      <Puffs floor={0} soft={0.2} puffs={throws.flatMap((v, k) => list(26, i => { const born = (i / 26) * 1.5, age = t - born; const at = thrown(v, born, 0.7, 7); return { at: [at[0], at[1] + 0.12 * Math.max(0, age), at[2]] as V3, size: 0.07 + 0.3 * (1 - Math.exp(-1.6 * Math.max(0, age))), turn: hash2i(i, k, seed) * TAU, alpha: age < 0 || at[1] < 0 ? 0 : 0.6 * end * Math.exp(-0.45 * age), color: spec.color ?? "#B9B5AF", heat: Math.max(0, 0.8 - age * 9) }; }))} />
      <Streaks streaks={throws.map(v => { const [a, b] = [thrown(v, Math.max(0, t - 0.03), 0.7, 7), thrown(v, t, 0.7, 7)]; return { from: a, to: b, width: 0.035, alpha: b[1] < 0 || t > 1.5 ? 0 : 1, color: "#FFB65C" }; })} />
    </>;
  },
  "dust-cloud": ({ spec, t, long, seed }) => {
    const on = 1 - step(long - 0.4, long, t);
    const wide = spec.spread ?? 1.8;
    return <Puffs floor={0} soft={0.4} puffs={stream(44, seed, t, 3.2, (age, r) => ({ at: [(r(1) - 0.5) * wide * 2 + (r(4) - 0.35) * 1.3 * age, 0.1 + 0.85 * age * (0.4 + r(2)), (r(3) - 0.5) * wide], size: 0.22 + 0.75 * age, alpha: 0.46 * step(0, 0.15, age) * (1 - age) * on, color: spec.color ?? DUST }))} />;
  },
  "ember-haze": ({ spec, t, long, seed }) => {
    const on = 1 - step(long - 0.4, long, t);
    const wide = spec.spread ?? 3;
    return <>
      <Puffs floor={0} soft={0.7} puffs={stream(18, seed, t, 7, (age, r) => ({ at: [(r(1) - 0.5) * wide * 2 + age, 0.4 + 2.2 * age, (r(3) - 0.5) * wide], size: 0.8 + 1.1 * age, alpha: 0.17 * step(0, 0.25, age) * (1 - age) * on, color: "#7A6A5E" }))} />
      <Streaks streaks={list(70, i => {
        const cycle = t / 4 + i / 70, turn = Math.floor(cycle), age = cycle - turn, r = (k: number) => hash2i(i + turn * 97, k, seed);
        const at = (a: number): V3 => [(r(1) - 0.5) * wide * 2 + Math.sin(a * 6 + r(2) * 6) * 0.3 + a * 0.9, 0.05 + a * (2.4 + 1.6 * r(3)), (r(4) - 0.5) * wide + Math.cos(a * 5 + r(5) * 6) * 0.2];
        return { from: at(Math.max(0, age - 0.006)), to: at(age), width: 0.006 + 0.005 * r(6), alpha: on * step(0, 0.1, age) * (1 - age) * (0.6 + 0.4 * Math.sin(t * 8 * r(7) + i)), color: mix(spec.color ?? "#FFB057", spec.secondaryColor ?? "#FF4E12", age) };
      })} />
    </>;
  },
  particles: ({ spec, t, long, seed }) => {
    // Motes in the script's own colours, small and soft instead of drawn shapes.
    const [n, wide, how] = [Math.min(240, (spec.count ?? 12) * 5), spec.spread ?? 1.6, spec.motion ?? "burst"];
    const on = step(0, 0.15, t) * (1 - step(long * 0.75, long, t));
    const colors = [spec.color ?? "#FFD58A", spec.secondaryColor ?? spec.color ?? "#FFF1CF"];
    return <Streaks streaks={list(n, i => {
      const r = (k: number) => hash2i(i, k, seed);
      const at = (s: number): V3 => {
        const a = (s / 3 + r(1)) % 1;
        if (how === "burst") return thrown(spray(r, wide * 2.4, -0.2), s, 2.2, 1.6);
        if (how === "swirl" || how === "pulse") { const g = r(2) * TAU + s * (how === "swirl" ? 1.4 : 0.2), q = wide * (0.25 + 0.75 * r(3)) * (how === "pulse" ? 0.8 + 0.2 * Math.sin(s * 3) : 1); return [Math.cos(g) * q, 0.1 + 2.2 * r(1) + 0.15 * Math.sin(s + i), Math.sin(g) * q * 0.7]; }
        if (how === "stream") return [(a - 0.5) * wide * 3, 0.6 + 0.5 * (r(2) - 0.5) + 0.12 * Math.sin(a * 9 + i), (r(3) - 0.5) * 0.5];
        return [(r(2) - 0.5) * wide * 2 + 0.2 * Math.sin(s * 1.3 + i), (how === "fall" ? 1 - a : a) * 2.6, (r(3) - 0.5) * wide];
      };
      const a = how === "burst" ? t / long : (t / 3 + r(1)) % 1;
      const flat = how === "swirl" || how === "pulse" ? 1 : Math.sin(Math.min(1, a) * Math.PI) ** 0.6;
      const now = at(t);
      return { from: how === "burst" ? at(Math.max(0, t - 0.03)) : now, to: now, width: 0.008 + 0.016 * r(6) ** 2, alpha: on * flat * (0.55 + 0.45 * Math.sin(t * 5 * r(7) + i)), color: colors[i % 2]! };
    })} />;
  },
};

export const RealisticEffect: React.FC<Shot> = shot => {
  const Draw = EFFECT[shot.spec.kind]!;
  return <Draw {...shot} />;
};
