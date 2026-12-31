/** Finished water: clear over a shallow bed, dark where deep, brown in flood, mirroring the sky and foaming round what stands in it. */
import React from "react";
import * as THREE from "three";
import { frontEdge, groundAt, riverMiddle } from "../../../lib/world/terrain";
import { MOST, wading, type Daylight } from "../../../lib/world/look";
import type { RiverPlace as Place, WorldState, WorldStyle } from "../../../lib/world/types";
import { NOISE } from "../../realistic/glsl";
import { BACK, sheet, useGeometry } from "../Ground";
import { MIRROR_GLSL, mirrorUniforms } from "../../finish/mirror";

const SHARED = /* glsl */ `${NOISE}
  uniform float uFlow, uFast, uMurk, uGlow; uniform vec3 uSun, uClear, uDeep, uMud, uZenith, uHorizon, uHaze, uKey; uniform vec4 uIn[${MOST}]; uniform int uCount; uniform vec4 uDry[4]; uniform float uDryAt[4];
  bool dry(vec2 g, float y){ for (int i = 0; i < 4; i++) if (uDry[i].z > 0.0 && abs(g.x - uDry[i].x) < uDry[i].z && abs(g.y - uDry[i].y) < uDry[i].w && y > uDryAt[i]) return true; return false; }`;
const FINISH = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>";

const TOP = (mirrored: boolean) => /* glsl */ `${SHARED}${mirrored ? MIRROR_GLSL : ""}
  varying vec3 vAt; varying float vDeep;
  vec2 slope(vec2 g, float px){
    vec2 s = vec2(0.0), q = g + 1.6 * (vec2(fbm3(g * 0.23), fbm3(g * 0.23 + 9.0)) - 0.5); q.y -= uFlow; float a = 1.0;
    for (int i = 0; i < 7; i++) { float n = float(i), k = 0.75 * pow(1.75, n), turn = 1.2 * sin(n * 2.4) + 1.57; vec2 d = vec2(cos(turn), sin(turn)); float w = dot(q, d) * k + uFlow * k * 0.25 * sin(n * 3.1); s += d * cos(w + 0.8 * sin(w * 0.5 + n)) * a * smoothstep(2.6, 0.7, px * k); a *= 0.84; }
    return s;
  }
  void main(){
    if (dry(vAt.xz, vAt.y) || vDeep < -0.4) discard;
    float px = length(fwidth(vAt.xz)), fast = clamp((uFast - 1.0) / 2.5, 0.0, 1.0); bool under = cameraPosition.y < vAt.y; vec3 V = normalize(cameraPosition - vAt); V.y = max(abs(V.y), 0.05); V = normalize(V);
    vec2 s = slope(vAt.xz, px) * mix(0.022, 0.075, fast); vec3 n = normalize(vec3(-s.x, 1.0, -s.y));
    float ripple = fbm(vec2(vAt.x * 1.3, (vAt.z - uFlow) * 0.5)), fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, V), 0.0), 5.0); vec3 r = reflect(-V, n); r.y = abs(r.y);
    vec3 sky = mix(uHorizon, uZenith, 1.0 - exp(-r.y * 2.6)) * 0.85; ${mirrored ? `{ vec4 seen = mirrorAt((viewMatrix * vec4(n - vec3(0.0, 1.0, 0.0), 0.0)).xy * 0.42, 0.10 + 0.4 * smoothstep(0.05, 0.8, px)); float k = under ? 0.0 : uMirror * (1.0 - fast); sky = sky * (1.0 - seen.a * k) + seen.rgb * k; }` : ""} sky += uKey * uGlow * (pow(max(dot(r, uSun), 0.0), 380.0) * 5.0 + pow(max(dot(r, uSun), 0.0), 30.0) * 0.10);
    float deep = max(vDeep, 0.0), way = deep / max(V.y, 0.22), light = 0.5 + 0.5 * uKey.r;
    vec3 body = mix(mix(uClear, uDeep, 1.0 - exp(-way * 0.3)), uMud * (0.8 + 0.45 * ripple), fast * 0.92) * light; float thick = (1.0 - exp(-way * mix(0.24, 1.9, fast))) * mix(0.86, 0.97, fast);
    // Lines of foam along the bank and round posts and stones, with a trail downstream.
    float warp = 1.4 * (fbm3(vec2(vAt.x * 0.5, (vAt.z - uFlow) * 0.35)) - 0.5), lace = fbm(vec2(vAt.x * 2.6 + warp * 2.0, (vAt.z - uFlow) * mix(1.5, 0.55, fast) + warp)), web = smoothstep(0.30, 0.02, abs(lace - 0.52)) * smoothstep(0.25, 0.7, fbm(vec2(vAt.x * 7.0, (vAt.z - uFlow) * 2.4))), foam = smoothstep(0.20 + 0.25 * fast, 0.0, deep + 0.16 * (ripple - 0.5)) * (0.35 + 0.65 * web) * 0.75;
    for (int i = 0; i < ${MOST}; i++) { if (i >= uCount) break; vec4 b = uIn[i]; vec2 o = vAt.xz - b.xy, e = abs(o) - b.zw; float d = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0);
      float ring = smoothstep(-0.4, -0.05, d) * smoothstep(0.42 + 0.3 * fast, 0.0, d + 0.7 * (ripple - 0.45)), down = o.y - b.w, trail = step(0.0, down) * smoothstep(b.z + 0.25 + 0.1 * down, b.z * 0.5, abs(o.x)) * exp(-down / (1.5 + 3.5 * fast)); foam = max(foam, max(ring * (0.18 + 0.82 * web), trail * web * (0.45 + 0.4 * fast))); }
    foam = max(foam, fast * web * smoothstep(0.42, 0.75, fbm(vec2(vAt.x * 0.55 + warp, (vAt.z - uFlow) * 0.11))) * 0.8); foam = clamp(foam, 0.0, 1.0);
    if (under) { fres = 0.0; foam *= 0.25; thick = 0.96; body = mix(mix(uClear, uDeep, 0.45 + 0.2 * ripple), uMud, fast) * light; } // Seen from below it mirrors no sky.
    float a = thick + (1.0 - thick) * fres; vec3 col = (body * thick * (1.0 - fres) + sky * fres) / max(a, 1e-3); col = mix(col, vec3(0.93, 0.95, 0.94) * light, foam); a = max(a, foam * 0.92);
    float away = length(cameraPosition - vAt); col = mix(col, uHaze, smoothstep(55.0, 340.0, away)); gl_FragColor = vec4(col, a * smoothstep(-0.02, 0.03, deep + foam)); ${FINISH}
  }`;
const CUT = /* glsl */ `${SHARED}
  varying vec3 vAt; varying float vDeep;
  void main(){
    if (dry(vec2(vAt.x, vAt.z - 0.05), vAt.y)) discard;
    float fast = clamp((uFast - 1.0) / 2.5, 0.0, 1.0), d = max(vDeep, 0.0), light = 0.5 + 0.5 * uKey.r, beam = fbm(vec2(vAt.x * 0.8 + vAt.y * 0.35 + uFlow * 0.05, 3.0)), silt = fbm(vec2(vAt.x * 1.4 - uFlow * 0.12, vAt.y * 2.2));
    vec3 col = mix(mix(uClear, uDeep, smoothstep(0.0, 3.4, d)), uMud * (0.75 + 0.5 * silt), fast * 0.85) * light; col += uKey * uClear * 0.35 * smoothstep(0.45, 0.8, beam) * exp(-d * 0.7) * (1.0 - fast);
    float rim = smoothstep(0.07, 0.015, d); col = mix(col, vec3(0.92, 0.97, 0.97) * light, rim * 0.8); gl_FragColor = vec4(col, mix(mix(0.30, 0.46, smoothstep(0.0, 3.0, d)), 0.76, fast) + 0.4 * rim); ${FINISH}
  }`;

export const RealRiver: React.FC<{ place: Place; state: WorldState; finish: WorldStyle["finish"]; day: Daylight; flow: number; /** Mirrors what stands over it, for the cinematic finish. */ mirrored?: boolean }> = ({ place, state, finish, day, flow, mirrored = false }) => {
  const edge = frontEdge(state.slice), { speed } = state.water;
  // In steps of 2 mm, so that a sheet kept from an earlier frame is the one this frame would make.
  const y = Math.round(state.water.y * 500) / 500;
  const half = place.width / 2 + 14;
  const boxes = state.things.filter(t => t.kind === "wall-box" && (state.pumped[t.id] ?? 0) > 0.001).slice(0, 4);
  const [uniforms, top, cut] = React.useMemo(() => {
    const c = () => ({ value: new THREE.Color() });
    const u = {
      uFlow: { value: 0 }, uFast: { value: 1 }, uMurk: { value: 0 }, uGlow: { value: 1 }, uSun: { value: new THREE.Vector3() }, uClear: c(), uDeep: c(), uMud: c(), uZenith: c(), uHorizon: c(), uHaze: c(), uKey: c(),
      uIn: { value: Array.from({ length: MOST }, () => new THREE.Vector4()) }, uCount: { value: 0 }, uDry: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uDryAt: { value: [0, 0, 0, 0] },
    };
    const mirror = mirrored ? mirrorUniforms() : null;
    if (mirror) Object.assign(u, mirror);
    const make = (fragmentShader: string) => new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, fragmentShader,
      vertexShader: "attribute float aDeep; varying vec3 vAt; varying float vDeep; void main(){ vAt = position; vDeep = aDeep; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    });
    const top = make(TOP(mirrored));
    if (mirror) top.userData.mirror = mirror;
    return [u, top, make(CUT)] as const;
  }, [mirrored]);
  uniforms.uFlow.value = flow; uniforms.uFast.value = speed; uniforms.uGlow.value = day.sky.sun * (1 - day.wet); uniforms.uSun.value.set(...day.sun);
  uniforms.uClear.value.set(finish.water_clear); uniforms.uDeep.value.set(finish.water_deep); uniforms.uMud.value.set(finish.water_flood);
  uniforms.uZenith.value.set(day.sky.zenith); uniforms.uHorizon.value.set(day.sky.horizon); uniforms.uHaze.value.set(day.sky.haze);
  uniforms.uKey.value.set("#FFF1DC").lerp(new THREE.Color("#FFB36B"), day.low).multiplyScalar(1 - 0.5 * day.wet);
  const wet = wading(state.things, y);
  uniforms.uCount.value = wet.length; wet.forEach((b, i) => uniforms.uIn.value[i]!.set(...b));
  uniforms.uDry.value.forEach((v, i) => { const b = boxes[i]; if (b) v.set(b.at[0], b.at[2], b.size[0] / 2 - 0.12, b.size[2] / 2 - 0.12); else v.set(0, 0, 0, 0); });
  boxes.forEach((b, i) => { uniforms.uDryAt.value[i] = y + (groundAt(place, state.pits, b.at[0], b.at[2]) - 0.3 - y) * state.pumped[b.id]!; });

  const [cols, rows] = [110, 190];
  const key = JSON.stringify([place, state.pits, edge, y]);
  const deep = (g: THREE.BufferGeometry, level: (x: number, y: number, z: number) => number) => {
    const p = g.getAttribute("position");
    return g.setAttribute("aDeep", new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => level(p.getX(i), p.getY(i), p.getZ(i))), 1));
  };
  const surface = useGeometry(() => deep(sheet(cols, rows, (c, r) => {
    const z = BACK + (edge - BACK) * (1 - (1 - r / rows) ** 1.6);
    return [riverMiddle(z) + half * (2 * (c / cols) - 1), y, z];
  }), (x, _y, z) => y - groundAt(place, state.pits, x, z)), key);
  const face = useGeometry(() => deep(sheet(160, 10, (c, r) => {
    const x = riverMiddle(edge) + half * (2 * (c / 160) - 1), ground = Math.min(y, groundAt(place, state.pits, x, edge));
    return [x, y + (ground - y) * (r / 10), edge + 0.012];
  }), (_x, at) => y - at), `f${key}`);
  return <>
    <mesh geometry={surface} material={top} renderOrder={2} {...(mirrored ? { userData: { mirror: [{ y, box: [-half - 8, half + 8, BACK, edge], strength: 1 - Math.min(1, Math.max(0, (speed - 1) / 2.5)), open: (x: number, z: number) => groundAt(place, state.pits, x, z) < y }] } } : {})} />
    {state.slice > 0.01 && <mesh geometry={face} material={cut} renderOrder={3} />}
    {boxes.map((b, i) => {
      const [back, front] = [b.at[2] - b.size[2] / 2, Math.min(edge, b.at[2] + b.size[2] / 2)];
      return state.pumped[b.id]! < 0.98 && front > back && <mesh key={b.id} position={[b.at[0], uniforms.uDryAt.value[i]!, (front + back) / 2]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
        <planeGeometry args={[b.size[0] - 0.3, front - back]} /><meshStandardMaterial color={finish.water_deep} transparent opacity={0.72} roughness={0.12} depthWrite={false} /></mesh>;
    })}
  </>;
};
