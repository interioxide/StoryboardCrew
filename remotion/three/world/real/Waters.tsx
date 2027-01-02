/** Finished seas, lakes and rivers of a described place, with their waves: clear when shallow, white where a wave breaks, brown where it runs over land. */
import React from "react";
import * as THREE from "three";
import { pick } from "../../../lib/world/state";
import { MOST, wading, type Daylight } from "../../../lib/world/look";
import type { LandPlace } from "../../../lib/world/land";
import { frontEdge, frontOf, groundAt } from "../../../lib/world/terrain";
import type { P3, WaveNow, WorldPlan, WorldState, WorldStyle } from "../../../lib/world/types";
import { breaking, surfaceAt } from "../../../lib/world/waves";
import { Puffs, Streaks, type Puff, type Streak } from "../../realistic/particles";
import { NOISE } from "../../realistic/glsl";
import { sheet, useGeometry } from "../Ground";
import { gridOf, linesAt, steepAt } from "./Terrain";
import { MIRROR_GLSL, mirrorUniforms, type MirrorMark } from "../../finish/mirror";

const SHARED = /* glsl */ `${NOISE}
  uniform float uT, uGone, uGlow, uRough; uniform vec3 uSun, uSeaClear, uSeaDeep, uClear, uDeep, uMud, uFoam, uZenith, uHorizon, uHaze, uKey; uniform vec4 uIn[${MOST}]; uniform int uCount; uniform vec4 uCrest;
  varying vec3 vAt, vUp; varying float vDeep, vRise, vBreak, vOver, vSea; varying vec2 vFlow;`;
const VERTEX = /* glsl */ `
  attribute float aDeep, aRise, aBreak, aOver, aSea; attribute vec2 aFlow; uniform float uT, uRough; varying vec3 vAt, vUp; varying float vDeep, vRise, vBreak, vOver, vSea; varying vec2 vFlow;
  void main(){
    vec3 p = position; float open = smoothstep(0.3, 3.0, aDeep) * uRough * aSea;
    p.y += open * (0.16 * sin(p.x * 0.42 + p.z * 0.20 - uT * 1.5) + 0.12 * sin(p.z * 0.55 - p.x * 0.31 + uT * 1.3) + 0.07 * sin(p.x * 0.95 + p.z * 0.8 - uT * 2.2));
    vAt = p; vUp = normal; vDeep = aDeep; vRise = aRise; vBreak = aBreak; vOver = aOver; vSea = aSea; vFlow = aFlow; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`;
const FINISH = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>";

const TOP = (mirrored: boolean) => /* glsl */ `${SHARED}${mirrored ? MIRROR_GLSL : ""}
  // Small waves running the way the wind blows; in a river they are carried along by the current instead.
  vec2 slope(vec2 g, float px){
    vec2 s = vec2(0.0), q = g + 1.6 * (vec2(fbm3(g * 0.23), fbm3(g * 0.23 + 9.0)) - 0.5) - vFlow * uGone; float a = 1.0;
    for (int i = 0; i < 8; i++) { float n = float(i), k = 0.55 * pow(1.72, n), turn = 1.25 * sin(n * 2.4) + 0.4; vec2 d = vec2(cos(turn), sin(turn)); float w = dot(q, d) * k - uT * sqrt(9.8 * k) * mix(0.35, 0.8, vSea); s += d * cos(w + 0.8 * sin(w * 0.5 + n)) * a * smoothstep(2.6, 0.7, px * k); a *= 0.84; }
    return s;
  }
  void main(){
    if (vDeep < -0.35) discard;
    float px = length(fwidth(vAt.xz)), away = length(cameraPosition - vAt); bool under = cameraPosition.y < vAt.y; vec3 V = normalize(cameraPosition - vAt); V.y = max(abs(V.y), 0.05); V = normalize(V);
    // Whatever rides on a wave moves with it, most of all near its crest.
    float ride = smoothstep(0.1, 2.0, vRise), shoal = smoothstep(9.0, 3.0, vDeep - vRise); vec2 g = vAt.xz - uCrest.xy * uCrest.z * 0.75 * ride, side = vec2(-uCrest.y, uCrest.x);
    float over = smoothstep(0.0, 1.6, vOver), storm = clamp(uRough + 0.5 * ride * shoal + over, 0.0, 1.6); vec2 s = slope(vAt.xz, px) * mix(0.022, 0.085, clamp(storm, 0.0, 1.0)); vec3 up = normalize(vUp), n = normalize(vec3(up.x / max(up.y, 0.15) - s.x, 1.0, up.z / max(up.y, 0.15) - s.y));
    float ripple = fbm(g * vec2(0.9, 0.9)), fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, V), 0.0), 5.0); vec3 r = reflect(-V, n); r.y = abs(r.y);
    vec3 sky = mix(uHorizon, uZenith, 1.0 - exp(-r.y * 2.6)) * 0.85;
    // Only still water is flat enough for the mirror: a wave, a flood, foam and other levels keep the plain sky.
    ${mirrored ? `{ float still = (1.0 - smoothstep(0.08, 0.5, abs(vRise))) * (1.0 - smoothstep(0.0, 0.3, vOver)) * (1.0 - smoothstep(0.25, 0.95, storm)) * smoothstep(0.9, 0.99, up.y) * (1.0 - smoothstep(0.0, 0.3, vBreak)) * (1.0 - smoothstep(0.02, 0.08, abs(vAt.y - vRise - uMirrorY) - 0.35 * uRough * vSea));
      if (still > 0.0 && !under) { vec4 seen = mirrorAt((viewMatrix * vec4(n - vec3(0.0, 1.0, 0.0), 0.0)).xy * 0.42, 0.10 + 0.4 * smoothstep(0.05, 0.8, px)); float k = uMirror * still; sky = sky * (1.0 - seen.a * k) + seen.rgb * k; } }` : ""}
    sky += uKey * uGlow * (pow(max(dot(r, uSun), 0.0), 420.0) * 4.0 + pow(max(dot(r, uSun), 0.0), 34.0) * 0.10);
    float deep = max(vDeep, 0.0), way = deep / max(V.y, 0.22), light = 0.5 + 0.5 * uKey.r; vec3 clear = mix(uClear, uSeaClear, vSea), dark = mix(uDeep, uSeaDeep, vSea);
    vec3 body = mix(clear, dark, 1.0 - exp(-way * mix(0.3, 0.13, vSea))); float thin = smoothstep(1.0, 0.45, up.y) * smoothstep(0.6, 3.0, vRise); body = mix(body, clear * 1.15, thin * 0.75);
    float dirt = clamp(over * 0.95 + 0.55 * ride * smoothstep(3.5, 0.5, deep - vRise), 0.0, 1.0); vec3 silt = mix(uMud, vec3(dot(uMud, vec3(0.33))) * vec3(1.12, 1.0, 0.82), 0.6) * (0.95 + 0.7 * ripple); body = mix(body, silt, dirt); body *= light;
    float thick = (1.0 - exp(-way * mix(mix(0.24, 0.34, vSea), 2.6, dirt))) * mix(0.90, 0.985, max(dirt, ride));
    // Foam: a lace of bubbles that is torn open behind a wave, solid where it breaks, and a line that washes along the beach.
    float warp = 1.6 * (fbm3(g * 0.4) - 0.5), lace = fbm(g * 1.5 + warp), fineLace = fbm(g * 5.5 + warp * 2.0), web = smoothstep(0.20, 0.02, abs(lace - 0.5)) * smoothstep(0.28, 0.62, fineLace), solid = smoothstep(0.32, 0.62, fineLace * 0.6 + lace * 0.55);
    float lap = 0.10 * sin(uT * 0.9 + fbm3(vAt.xz * 0.12) * 9.0), shore = smoothstep(0.34, 0.0, deep + lap + 0.22 * (ripple - 0.5)) * (0.25 + 0.75 * max(web, 0.7 * solid)) * mix(0.5, 1.0, vSea);
    float fall = fbm(vec2(dot(vAt.xz, side) * 2.6, vAt.y * 0.8 + uT * 2.4)), broke = clamp(vBreak * 1.25 - 0.45 * (1.0 - mix(solid, fall, smoothstep(0.9, 0.6, up.y))), 0.0, 1.0);
    float trail = web * smoothstep(0.25, 1.2, vRise + 1.5 * over) * shoal * mix(0.85, 0.5, over), caps = smoothstep(0.62, 0.74, fbm(g * vec2(0.35, 0.8) - uT * vec2(0.25, 0.1))) * web * uRough * vSea * smoothstep(1.0, 4.0, deep) * smoothstep(140.0, 50.0, away);
    float foam = clamp(max(max(broke, shore), max(trail, caps)), 0.0, 1.0);
    for (int i = 0; i < ${MOST}; i++) { if (i >= uCount) break; vec4 b = uIn[i]; vec2 e = abs(vAt.xz - b.xy) - b.zw; float d = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0); foam = max(foam, smoothstep(-0.4, -0.05, d) * smoothstep(0.4 + 0.6 * storm, 0.0, d + 0.7 * (ripple - 0.45)) * (0.2 + 0.8 * web)); }
    if (under) { fres = 0.0; foam *= 0.25; thick = 0.9; }
    float a = thick + (1.0 - thick) * fres; vec3 col = (body * thick * (1.0 - fres) + sky * fres) / max(a, 1e-3), froth = mix(uFoam, mix(uFoam, silt, 0.5), dirt) * light * (0.72 + 0.34 * fineLace + 0.10 * up.y) * mix(1.0, 0.60 + 0.62 * fall, smoothstep(0.92, 0.6, up.y) * ride); col = mix(col, froth, foam); a = max(a, foam * 0.94);
    col = mix(col, uHaze, mix(smoothstep(55.0, 340.0, away), 0.62 * smoothstep(70.0, 620.0, away), vSea)); a = max(a, smoothstep(55.0, 160.0, away)); gl_FragColor = vec4(col, a * smoothstep(-0.01, 0.13, vDeep + 0.05 * (ripple - 0.5))); ${FINISH}
  }`;
const CUT = /* glsl */ `${SHARED}
  void main(){
    if (vDeep < -0.004) discard; // the face reaches up to the dry ground beside it
    float d = max(vDeep, 0.0), light = 0.5 + 0.5 * uKey.r, beam = fbm(vec2(vAt.x * 0.5 + vAt.y * 0.28 + uT * 0.12, 3.0)), silt = fbm(vec2(vAt.x * 0.9 - uT * 0.2, vAt.y * 1.4)), over = smoothstep(0.0, 1.6, vOver);
    vec3 clear = mix(uClear, uSeaClear, vSea), dark = mix(uDeep, uSeaDeep, vSea), col = mix(clear, dark, smoothstep(0.0, mix(3.4, 17.0, vSea), d)); float dirt = clamp(over + 0.4 * vBreak, 0.0, 1.0); col = mix(col, mix(uMud, vec3(dot(uMud, vec3(0.33))) * vec3(1.12, 1.0, 0.82), 0.6) * (0.85 + 0.6 * silt), dirt * 0.9) * light;
    col += uKey * clear * 0.32 * smoothstep(0.42, 0.8, beam) * exp(-d * 0.16) * (1.0 - dirt); float churn = vBreak * smoothstep(3.0, 0.0, d) * smoothstep(0.35, 0.65, fbm(vec2(vAt.x * 1.8 - uT, vAt.y * 2.2)));
    col = mix(col, uFoam * light, 0.7 * churn); float rim = smoothstep(0.10, 0.02, d);
    // Water that stands above the sea is not looked through: there is only its own far side behind it.
    float high = smoothstep(-0.8, 0.8, vRise - d); col = mix(col, mix(clear, dark, 0.35 + 0.3 * silt) * light, high * 0.6 * (1.0 - dirt) * (1.0 - churn)); col = mix(col, uFoam * light, rim * 0.75);
    gl_FragColor = vec4(col, mix(mix(0.34, 0.62, smoothstep(0.0, mix(3.0, 20.0, vSea), d)), 0.86, max(max(dirt, churn), 1.1 * high)) + 0.35 * rim); ${FINISH}
  }`;

/** Extra lines across a passing wave. They sit on whole steps of the ground, so the sheet's points do not slide with it. */
function linesFor(waves: readonly WaveNow[], axis: 0 | 1): number[] {
  return waves.flatMap(w => {
    if (Math.abs(w.way[axis]) < 0.35) return [];
    const mid = w.from[axis] + w.way[axis] * w.crest, step = 0.4, first = Math.round((mid - 16) / step);
    return Array.from({ length: 81 }, (_, i) => (first + i) * step);
  });
}

export const RealWaters: React.FC<{ plan: WorldPlan; place: LandPlace; state: WorldState; finish: WorldStyle["finish"]; day: Daylight; flow: number; t: number; /** Mirrors what stands over it, for the cinematic finish. */ mirrored?: boolean }> = ({ plan, place, state, finish, day, flow, t, mirrored = false }) => {
  const edge = frontEdge(state.slice, frontOf(place));
  const moving = JSON.stringify([linesFor(state.waves, 0)[0], linesFor(state.waves, 1)[0]]);
  const { xs, zs } = React.useMemo(() => gridOf(place, edge, { x: linesFor(state.waves, 0), z: linesFor(state.waves, 1) }, 240, 130), [place, edge, moving]); // eslint-disable-line react-hooks/exhaustive-deps
  const [uniforms, top, cut] = React.useMemo(() => {
    const c = () => ({ value: new THREE.Color() }), n = () => ({ value: 0 });
    const u = {
      uT: n(), uGone: n(), uGlow: n(), uRough: n(), uSun: { value: new THREE.Vector3() }, uSeaClear: c(), uSeaDeep: c(), uClear: c(), uDeep: c(), uMud: c(), uFoam: c(), uZenith: c(), uHorizon: c(), uHaze: c(), uKey: c(),
      uIn: { value: Array.from({ length: MOST }, () => new THREE.Vector4()) }, uCount: n(), uCrest: { value: new THREE.Vector4() },
    };
    const mirror = mirrored ? mirrorUniforms() : null;
    if (mirror) Object.assign(u, mirror);
    const make = (fragmentShader: string) => new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: VERTEX, fragmentShader });
    const top = make(TOP(mirrored));
    if (mirror) top.userData.mirror = mirror;
    return [u, top, make(CUT)] as const;
  }, [mirrored]);
  uniforms.uT.value = t; uniforms.uGone.value = flow; uniforms.uGlow.value = day.sky.sun * (1 - day.wet); uniforms.uSun.value.set(...day.sun);
  uniforms.uRough.value = Math.min(1, Math.max(0, ...place.water.map(w => w.rough ?? (w.kind === "sea" ? 0.3 : 0.1))) + 0.3 * state.rain);
  uniforms.uSeaClear.value.set(finish.sea_clear); uniforms.uSeaDeep.value.set(finish.sea_deep); uniforms.uClear.value.set(finish.water_clear); uniforms.uDeep.value.set(finish.water_deep); uniforms.uMud.value.set(finish.water_flood); uniforms.uFoam.value.set(finish.foam);
  uniforms.uZenith.value.set(day.sky.zenith); uniforms.uHorizon.value.set(day.sky.horizon); uniforms.uHaze.value.set(day.sky.haze);
  uniforms.uKey.value.set("#FFF1DC").lerp(new THREE.Color("#FFB36B"), day.low).multiplyScalar(1 - 0.5 * day.wet);
  const wave = state.waves.at(-1);
  if (wave) uniforms.uCrest.value.set(...wave.way, wave.crest, wave.show); else uniforms.uCrest.value.set(1, 0, 0, 0);
  const still = state.waters.reduce((h, w) => Math.max(h, w.y), -Infinity);
  // A boat makes no ring of foam: it moves with the water. Loose stones have no one outline to ring.
  const wet = wading(state.things.filter(x => x.kind !== "boat" && x.kind !== "stones"), still);
  uniforms.uCount.value = wet.length; wet.forEach((b, i) => uniforms.uIn.value[i]!.set(...b));

  const key = JSON.stringify([state.waters, state.waves, state.pits, edge, moving]);
  const numbers = (g: THREE.BufferGeometry, deepAt: (x: number, y: number, z: number, ground: number) => number, shown: (x: number, z: number) => number) => {
    const p = g.getAttribute("position"), n = p.count, at = { aDeep: new Float32Array(n), aRise: new Float32Array(n), aBreak: new Float32Array(n), aOver: new Float32Array(n), aSea: new Float32Array(n), aFlow: new Float32Array(2 * n) };
    for (let i = 0; i < n; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], ground = groundAt(place, state.pits, x, z), k = place.water.findLastIndex(b => !b.area || (Math.abs(x - b.area.at[0]) <= b.area.size[0] / 2 && Math.abs(z - b.area.at[1]) <= b.area.size[1] / 2)), body = place.water[Math.max(0, k)]!, level = state.waters.find(w => w.id === body.id)!.y;
      at.aDeep[i] = deepAt(x, y, z, ground);
      at.aRise[i] = shown(x, z) - level;
      at.aOver[i] = Math.max(0, ground - level);
      at.aBreak[i] = state.waves.reduce((m, w) => Math.max(m, breaking(w, x, z, level - ground)), 0);
      at.aSea[i] = body.kind === "sea" ? 1 : 0;
      if (body.flow) { const l = Math.hypot(...body.flow.toward) || 1; at.aFlow[2 * i] = body.flow.toward[0] / l; at.aFlow[2 * i + 1] = body.flow.toward[1] / l; }
    }
    for (const [name, array] of Object.entries(at)) g.setAttribute(name, new THREE.BufferAttribute(array, name === "aFlow" ? 2 : 1));
    return g;
  };
  const height = (x: number, z: number) => surfaceAt(plan, state, x, z);
  const surface = useGeometry(() => numbers(sheet(xs.length - 1, zs.length - 1, (c, r) => { const y = height(xs[c]!, zs[r]!); return [xs[c]!, y === -Infinity ? groundAt(place, state.pits, xs[c]!, zs[r]!) - 2 : y, zs[r]!]; }, undefined,
    (x, z) => height(x, z) > groundAt(place, state.pits, x, z) - 1.5), (_x, y, _z, ground) => y - ground, height), key);
  const marks: MirrorMark[] = !mirrored ? [] : place.water.map(b => {
    const { y } = state.waters.find(w => w.id === b.id)!, [x0, x1, z0, z1] = b.area ? [b.area.at[0] - b.area.size[0] / 2, b.area.at[0] + b.area.size[0] / 2, b.area.at[1] - b.area.size[1] / 2, b.area.at[1] + b.area.size[1] / 2] : [xs[0]!, xs.at(-1)!, -Infinity, edge];
    return { y, box: [x0, x1, z0, Math.min(edge, z1)], strength: 1, open: (x, z) => groundAt(place, state.pits, x, z) < y };
  });
  // On the ground's own lines, so that the water meets the cut bank without a gap, however steep it is.
  const faceXs = React.useMemo(() => gridOf(place, edge, { x: [...linesAt(state.pits, "x"), ...steepAt(place, 0), ...linesFor(state.waves, 0)] }).xs, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const face = useGeometry(() => numbers(sheet(faceXs.length - 1, 14, (c, r) => { const x = faceXs[c]!, ground = groundAt(place, state.pits, x, edge), y = Math.max(ground, height(x, edge)); return [x, y + (ground - y) * (r / 14), edge + 0.012]; }),
    (x, y, _z, ground) => Math.max(height(x, edge), ground - 1) - y, height), `f${key}`);
  return <>
    <mesh geometry={surface} material={top} renderOrder={2} {...(mirrored ? { userData: { mirror: marks } } : {})} />
    {state.slice > 0.01 && <mesh geometry={face} material={cut} renderOrder={3} />}
    {state.waves.map((w, i) => <Spray key={i} plan={plan} place={place} state={state} wave={w} t={t} edge={edge} />)}
  </>;
};

/** Drops and mist thrown up along a breaking crest, thickest where people look: the middle of the place. */
const Spray: React.FC<{ plan: WorldPlan; place: LandPlace; state: WorldState; wave: WaveNow; t: number; edge: number }> = ({ plan, place, state, wave, t, edge }) => {
  const mid: P3 = [wave.from[0] + wave.way[0] * wave.crest, 0, wave.from[1] + wave.way[1] * wave.crest], puffs: Puff[] = [], streaks: Streak[] = [];
  const at = (n: number, k: number) => pick(`spray${k}`, n);
  for (let i = 0; i < 260; i++) {
    // Each one lives a moment, then another takes its place somewhere else.
    const life = 0.5 + 0.5 * at(i, 1), turn = t / life + at(i, 2), p = turn % 1, id = i + 260 * (Math.floor(turn) % 40);
    const side = (at(id, 3) - 0.5) * 90, ahead = -0.6 + 2.6 * at(id, 4), x = mid[0] - wave.way[1] * side + wave.way[0] * ahead, z = mid[2] + wave.way[0] * side + wave.way[1] * ahead;
    if (z > edge) continue;
    const ground = groundAt(place, state.pits, x, z), white = breaking(wave, x, z, (state.waters.find(w => w.id === wave.water)?.y ?? 0) - ground);
    if (white < 0.3) continue;
    const y = surfaceAt(plan, state, x, z), tall = Math.max(0.6, Math.min(3, wave.height * 0.35)), s = p * life;
    const [vx, vy] = [2.4 + 2.5 * at(id, 5), tall * (0.9 + 1.4 * at(id, 6))], up = (q: number) => y + vy * q - 4.9 * q * q;
    if (i % 2 === 0) puffs.push({ at: [x + wave.way[0] * vx * s * 0.5, y + 0.2 + tall * 0.35 * p, z + wave.way[1] * vx * s * 0.5], size: (0.7 + 1.8 * p) * (0.6 + 0.8 * at(id, 7)), turn: at(id, 8) * 6 + p, alpha: 0.11 * white * Math.sin(Math.PI * p), color: "#EDF3F3" });
    else for (let k = 0; k < 9; k++) {
      const [ox, oz, q] = [(at(id, 9 + k) - 0.5) * 1.1, (at(id, 14 + k) - 0.5) * 1.6, s * (0.6 + 0.6 * at(id, 19 + k))], b = Math.max(0, q - 0.02), go = (r: number): P3 => [x + ox + wave.way[0] * vx * r, up(r), z + oz + wave.way[1] * vx * r];
      streaks.push({ from: go(b), to: go(q), width: 0.015 + 0.03 * at(id, 24 + k) ** 2, alpha: 0.8 * white * (1 - p), color: "#F2F7F7" });
    }
  }
  return <>{puffs.length > 0 && <Puffs puffs={puffs} soft={0.6} />}{streaks.length > 0 && <Streaks streaks={streaks} glow={false} />}</>;
};
