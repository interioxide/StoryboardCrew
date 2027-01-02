/**
 * Surfaces of the volcano view, worked out for each pixel so they stay sharp from kilometres away to a few metres: worn
 * slopes, forest, lava, the cut through the mountain, its pipe and magma, sky, ash and bubbles. Metres; colours are
 * linear. Time comes in as a uniform, so a frame is always the same.
 */
import * as THREE from "three";
import { CRATER_FLOOR, lakeEdge, YOUNG, type VolcanoPlan } from "../../lib/model/volcanoSection";
import { tileFbm2D, tileWorley2D } from "../../lib/noise";
import { NOISE } from "../realistic/glsl";
import { uniforms } from "./cutawayMaterials";

export const FLOW_POINTS = 32;
export type Light = "day" | "golden" | "storm";
const LIGHTS: Record<Light, { sun: [number, number, number]; tint: string; warm: number; storm: number }> = {
  day: { sun: [-0.66, 0.6, 0.45], tint: "#FFF1DC", warm: 0.25, storm: 0 },
  golden: { sun: [-0.84, 0.36, 0.4], tint: "#FFE0B8", warm: 0.72, storm: 0 },
  storm: { sun: [-0.7, 0.5, 0.5], tint: "#C9D3E2", warm: 0, storm: 1 },
};

export type VolcanoUniforms = ReturnType<typeof volcanoUniforms>;
export function volcanoUniforms(p: VolcanoPlan, light: Light) {
  const l = LIGHTS[light];
  const flow = Array.from({ length: FLOW_POINTS }, () => new THREE.Vector3());
  let along = 0;
  p.lava.forEach(([x, , z], n) => {
    if (n) along += Math.hypot(x - p.lava[n - 1]![0], z - p.lava[n - 1]![2]);
    flow[n]!.set(x, z, along);
  });
  const own = uniforms([p.height, p.radius, p.crater, p.pipe], 1, -1e6);
  own.uSun.value = new THREE.Vector3(...l.sun).normalize();
  own.uStorm.value = l.storm;
  return {
    ...own,
    uTint: { value: new THREE.Color(l.tint) }, uWarm: { value: l.warm },
    /** Share of its full height the mountain has reached. */
    uGrown: { value: 1 },
    /** Everything nearer than this is cut away. */
    uCut: { value: 1e7 },
    uFlow: { value: flow }, uFlowCount: { value: p.lava.length }, uFlowLong: { value: along },
    /** How far down its path the lava has come, 0 to 1, and how strongly the vent glows. */
    uLava: { value: 0 }, uVent: { value: 0 },
    /** Height a lava lake stands at in the crater; far below the ground for none. */
    uLake: { value: -1e6 },
    /** Zone: depth, half width and half height. */
    uZone: { value: new THREE.Vector3(p.zone.depth, p.zone.width / 2, p.zone.height / 2) },
    uLayers: { value: p.layers },
    /** Height magma has reached in the pipe, and the foot of a plug that stops it. */
    uMagma: { value: 1e6 }, uPlug: { value: 1e6 },
    /** 1 while only what gives off light is drawn. */
    uLightOnly: { value: 0 },
  };
}

const SHARED = /* glsl */ `
  uniform float uT, uGrown, uCut, uWarm, uStorm, uLava, uVent, uLake, uFlowLong, uLayers, uMagma, uPlug, uLightOnly; uniform int uFlowCount;
  uniform vec3 uSun, uEye, uTint, uZone; uniform vec4 uSize; uniform vec3 uFlow[${FLOW_POINTS}];
  float coneAt(float r, float g){
    float top = uSize.x * g, rim = uSize.z * mix(${YOUNG.crater.toFixed(3)}, 1.0, g), foot = uSize.y * mix(${YOUNG.foot.toFixed(3)}, 1.0, g);
    if (r <= rim) return top * (${CRATER_FLOOR.toFixed(3)} + ${(1 - CRATER_FLOOR).toFixed(3)} * (r / rim) * (r / rim));
    return top * pow(max(0.0, (foot - r) / (foot - rim)), 1.7);
  }
  float bendAt(float y){ return uSize.w * (0.5 * sin(y / 610.0 + 0.7) + 0.28 * sin(y / 233.0)) * smoothstep(-uZone.x, -uZone.x * 0.7, y); }
  vec3 skyAt(vec3 r){
    float up = max(r.y, 0.0);
    vec3 low = mix(srgb(vec3(0.80, 0.86, 0.90)), srgb(vec3(0.97, 0.84, 0.66)), uWarm);
    vec3 c = mix(low, srgb(vec3(0.60, 0.76, 0.90)), smoothstep(0.0, 0.2, up));
    c = mix(c, srgb(vec3(0.21, 0.42, 0.70)), smoothstep(0.12, 0.7, up));
    float s = max(dot(r, uSun), 0.0);
    c += vec3(1.0, 0.7, 0.4) * pow(s, 8.0) * 0.25;
    vec3 dark = mix(srgb(vec3(0.60, 0.60, 0.60)), srgb(vec3(0.27, 0.29, 0.32)), smoothstep(0.0, 0.4, up));
    return mix(c, dark, uStorm);
  }
  /** Air between the eye and a point: thicker low down and far off. */
  vec3 airy(vec3 col, vec3 p){
    vec3 d = p - uEye; float far = length(d); vec3 v = d / far;
    float low = exp(-max(0.0, min(p.y, uEye.y)) / 1500.0);
    float haze = 1.0 - exp(-max(0.0, far - 900.0) / mix(110000.0, 58000.0, low));
    return mix(col, skyAt(normalize(vec3(v.x, 0.02, v.z))) * 0.96, clamp(haze, 0.0, 0.93));
  }
  /** Nearest and next nearest of a scatter of cells: distances, a number for the cell, and the way to its middle. */
  vec4 cells(vec2 p, out vec2 to){
    vec2 c = floor(p); float a = 9.0, b = 9.0, id = 0.0; to = vec2(0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = c + vec2(x, y); vec2 o = g + 0.12 + 0.76 * h2(g) - p; float d = length(o);
      if (d < a) { b = a; a = d; id = h1(g + 5.3); to = o; } else if (d < b) b = d;
    }
    return vec4(a, b, id, b - a);
  }
  /** Streaks running down the slope, about 'wide' metres across at any distance from the summit. */
  float streaks(vec2 p, float r, float wide, vec2 sway){
    vec2 dir = p / max(r, 1.0); float level = log2(max(r, 60.0) / wide), k = floor(level), f = smoothstep(0.25, 0.75, level - k);
    vec2 along = vec2(r / (wide * 9.0), -r / (wide * 13.0));
    return mix(fbm3(dir * exp2(k) + along + sway + k * 3.7), fbm3(dir * exp2(k + 1.0) + along + sway + (k + 1.0) * 3.7), f);
  }
  float seen(float size, float px){ return smoothstep(size * 0.55, size * 0.16, px); }
  /** Molten rock: bright where it is freshly opened, skinned with dark crust between. \`q\` in crust plates. */
  vec3 molten(vec2 q, float crust, out float hot){
    vec2 to; vec4 c = cells(q + (fbm3(q * 1.7) - 0.5) * 0.9, to);
    float gap = smoothstep(0.02 + 0.30 * (1.0 - crust), 0.0, c.w - 0.05 * (1.0 - crust));
    float swirl = fbm3(q * vec2(1.3, 2.1) + 3.0);
    hot = clamp(gap * 0.9 + (1.0 - crust) * (0.35 + 0.8 * swirl), 0.0, 1.0);
    vec3 skin = srgb(vec3(0.13, 0.105, 0.10)) * (0.6 + 0.9 * fbm3(q * 6.0));
    vec3 glow = mix(vec3(0.42, 0.028, 0.004), vec3(1.15, 0.31, 0.035), smoothstep(0.25, 0.95, hot));
    return mix(skin + vec3(0.10, 0.012, 0.0) * hot, glow, smoothstep(0.12, 0.5, hot));
  }`;

const shader = (u: VolcanoUniforms, vertexShader: string, fragmentShader: string, more: THREE.ShaderMaterialParameters = {}) =>
  new THREE.ShaderMaterial({ uniforms: u as unknown as Record<string, THREE.IUniform>, vertexShader: NOISE + SHARED + vertexShader, fragmentShader: NOISE + SHARED + fragmentShader, ...more });

/** Bends a normal by a bump of height `h` metres on a surface at `vP`. */
const BUMP = /* glsl */ `
  vec3 bumped(vec3 n, vec3 p, float h, float strong){
    vec3 sx = dFdx(p), sy = dFdy(p); vec3 r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1);
    vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); float a = abs(det);
    vec3 t = g / max(a, 1e-6); float l = length(t); t *= min(1.0, 1.5 / max(l, 1e-6));
    return normalize(n - t * strong);
  }`;

/** The whole land: ash and rock above, forest and fields below, lava where it runs. */
export const landMaterial = (u: VolcanoUniforms) => shader(u, /* glsl */ `
  attribute float aWorn, aPlain; varying vec3 vP, vN; varying float vWorn, vDeep;
  void main(){
    float r = length(position.xz), g = uGrown;
    vP = vec3(position.x, coneAt(r, g) + aWorn * g + aPlain, position.z); vWorn = aWorn;
    // A lake lies level over the ground it covers, and draws down into the break in the rim.
    vDeep = r < uSize.z * 1.3 ? uLake - max(0.0, r - uSize.z * ${lakeEdge(1).toFixed(3)}) * 0.42 - vP.y : -1e3; vP.y += max(vDeep, 0.0);
    float full = coneAt(r + 40.0, 1.0) - coneAt(r - 40.0, 1.0), now = coneAt(r + 40.0, g) - coneAt(max(0.0, r - 40.0), g);
    vec2 out2 = position.xz / max(r, 1.0);
    vec3 n = normal / max(normal.y, 0.05);
    vN = normalize(vec3(n.xz * g + out2 * ((full * g - now) / 80.0), 1.0).xzy);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.0);
  }`, BUMP + /* glsl */ `
  varying vec3 vP, vN; varying float vWorn, vDeep;
  void main(){
    if (vP.z > uCut) discard;
    vec2 p = vP.xz; float r = length(p), px = max(length(dFdx(vP)), length(dFdy(vP)));
    float H = uSize.x, C = uSize.z * mix(${YOUNG.crater.toFixed(3)}, 1.0, uGrown), high = vP.y / H;
    vec3 n = normalize(vN); float steep = 1.0 - n.y;
    float turn = atan(p.y, p.x); vec2 sway = (vec2(fbm3(p / 380.0), fbm3(p / 380.0 + 17.0)) - 0.5) * 1.5;
    float streak = streaks(p, r, 190.0, sway), fine = streaks(p, r, 46.0, sway * 1.6);
    float mid = fbm(p / 210.0), small = fbm(p / 34.0 + 9.0), grit = fbm3(p / 5.5 + 4.0);
    float gully = clamp(vWorn / (0.05 * H), -1.0, 1.0);

    // Ash, cinder and old lava, washed into streaks down the slope.
    vec3 ash = mix(srgb(vec3(0.47, 0.43, 0.40)), srgb(vec3(0.66, 0.61, 0.55)), smoothstep(0.3, 0.72, streak));
    ash = mix(ash, srgb(vec3(0.30, 0.27, 0.26)), smoothstep(0.50, 0.74, fine) * 0.42 * seen(46.0, px));
    ash = mix(ash, srgb(vec3(0.52, 0.36, 0.28)), smoothstep(0.5, 0.8, mid) * smoothstep(0.55, 0.95, high) * 0.55);
    ash *= 0.72 + 0.32 * mid + 0.22 * small * seen(34.0, px) + 0.16 * (grit - 0.5) * seen(5.0, px);
    vec2 to; vec4 rubble = cells(p / 9.0 + (small - 0.5) * 1.4, to);
    // Boulders gather in drifts and gullies, no two the same size.
    float block = step(0.8, rubble.z) * smoothstep(0.42 * rubble.z, 0.42 * rubble.z - 0.14, rubble.x + (grit - 0.5) * 0.35) * smoothstep(0.44, 0.62, vn(p / 85.0) * 0.7 + 0.3 * small - gully * 0.12) * seen(8.0, px);
    ash = mix(ash, srgb(vec3(0.50, 0.46, 0.43)) * (0.62 + 0.6 * h1(floor(p / 9.0))), block * 0.7);
    float bump = mid * 26.0 * seen(210.0, px) + (streak * 30.0 * seen(190.0, px) + fine * 9.0 * seen(46.0, px)) + small * 6.0 * seen(34.0, px) + grit * 0.9 * seen(5.5, px) + block * 3.4 * (0.6 - rubble.x);

    // Forest climbs the ridges and thins out toward the ash.
    float line = high + (fbm3(p / 900.0 + 31.0) - 0.5) * 0.34 - gully * 0.05 + (streak - 0.5) * 0.24 + (small - 0.5) * 0.06;
    float wood = smoothstep(0.40, 0.27, line) * step(C * 1.2, r);
    vec4 crown = cells(p / 21.0 + (small - 0.5) * 0.5, to); vec4 clump = cells(p / 95.0 + (mid - 0.5), to);
    float dome = 1.0 - crown.x, heap = 1.0 - clump.x;
    float open = smoothstep(0.52, 0.68, fbm3(p / 640.0 + 12.0) + (mid - 0.5) * 0.45 + (small - 0.5) * 0.22) * smoothstep(0.13, 0.03, high);
    vec3 leaf = mix(srgb(vec3(0.15, 0.24, 0.11)), srgb(vec3(0.33, 0.43, 0.18)), clamp(0.25 + 0.55 * (crown.z - 0.3) * seen(21.0, px) + 0.6 * (clump.z - 0.4) * seen(95.0, px) + (mid - 0.45), 0.0, 1.0));
    leaf *= mix(0.86, 0.45 + 0.75 * dome, seen(21.0, px)) * mix(0.9, 0.62 + 0.55 * heap, seen(95.0, px));
    vec3 field = mix(srgb(vec3(0.36, 0.45, 0.22)), srgb(vec3(0.54, 0.54, 0.32)), fbm3(p / 260.0 + 7.0)) * (0.75 + 0.4 * small);
    vec3 green = mix(leaf, field, open);
    float close = smoothstep(3.2, 0.9, px); leaf = mix(leaf, mix(srgb(vec3(0.13, 0.19, 0.08)), srgb(vec3(0.27, 0.34, 0.14)), small) * (0.55 + 0.7 * grit), close);
    green = mix(leaf, field, open * mix(1.0, 0.5, close));
    float leafy = (dome * 15.0 * seen(21.0, px) + heap * 26.0 * seen(95.0, px)) * (1.0 - open) + mid * 20.0 * seen(210.0, px); leafy = mix(leafy, small * 7.0 + grit * 1.2, close);
    vec3 col = mix(ash, green, wood); float h = mix(bump, leafy, wood);

    // Crater walls: pale altered rock in beds, darker rubble on the floor.
    float in1 = smoothstep(C * 1.02, C * 0.82, r);
    float beds = fbm3(vec2(vP.y / 26.0 + (mid - 0.5) * 3.0, turn * 2.0));
    vec3 wall = mix(srgb(vec3(0.43, 0.38, 0.35)), srgb(vec3(0.70, 0.62, 0.50)), beds) * (0.7 + 0.5 * small);
    wall = mix(wall, srgb(vec3(0.72, 0.66, 0.38)), smoothstep(0.58, 0.75, fbm3(p / 70.0 + 3.0)) * 0.35 * smoothstep(0.7, 0.3, r / C));
    col = mix(col, wall, in1); h = mix(h, beds * 14.0 + small * 9.0 + grit * 1.2 * seen(5.5, px) + block * 3.4 * (0.6 - rubble.x), in1);

    vec3 glow = vec3(0.0); float shine = 0.0;
    // The vent: a small pool under broken crust.
    float vent = r / (C * 0.26) + (fbm3(p / 45.0) - 0.5) * 0.7;
    if (uVent > 0.0 && r < C) {
      float hot; vec3 pool = molten(p / 23.0 + vec2(uT * 0.05, -uT * 0.03), 0.72, hot);
      float inside = smoothstep(1.0, 0.86, vent) * uVent;
      col = mix(col, pool * 0.25, inside); glow += pool * inside; h = mix(h, -hot * 5.0, inside);
      glow += vec3(0.85, 0.20, 0.03) * exp(-max(vent - 1.0, 0.0) * 2.4) * 0.20 * uVent * (1.0 - inside) * (0.5 + small);
    }
    // A lake up to the break in the rim, its crust opening toward the way out.
    float lake = smoothstep(0.0, 7.0, vDeep + (fbm3(p / 14.0) - 0.35) * 9.0);
    if (lake > 0.0) {
      float hot, mouth = exp(-length(p - uFlow[1].xy) / (C * 0.26));
      vec2 pull = normalize(uFlow[1].xy) * uT * 6.0;
      vec3 pool = molten((p - pull) / 30.0, mix(0.7, 0.38, mouth), hot);
      n = normalize(mix(n, vec3(0.0, 1.0, 0.0), lake));
      col = mix(col, pool * 0.22, lake); glow = mix(glow, pool, lake); h = mix(h, (1.0 - hot) * 4.0, lake); in1 *= 1.0 - lake; gully *= 1.0 - lake;
    }
    // Heat on the rock just above it.
    if (r < C * 1.3) glow += vec3(0.85, 0.20, 0.03) * exp(-max(-vDeep, 0.0) / 26.0) * 0.16 * (1.0 - lake) * (0.5 + small);
    // Lava down its path: a hot middle, plates of crust riding on it, and banks of rubble.
    if (uLava > 0.0) {
      float near = 1e9, along = 0.0, side = 0.0;
      for (int i = 0; i < ${FLOW_POINTS - 1}; i++) {
        if (i >= uFlowCount - 1) break;
        vec2 a = uFlow[i].xy, ab = uFlow[i + 1].xy - a; float k = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0); vec2 o = p - a - ab * k; float d = length(o);
        if (d < near) { near = d; along = mix(uFlow[i].z, uFlow[i + 1].z, k); side = sign(ab.x * o.y - ab.y * o.x) * d; }
      }
      float s = along / uFlowLong, reach = uLava * 1.03 - s;
      float wide = mix(30.0, 78.0, s) * (0.75 + 0.6 * vn(vec2(along / 160.0, 3.0))) * (1.0 + 0.9 * exp(-along / 260.0)) * smoothstep(0.0, 0.035, reach);
      float edge = near + (fbm3(p / 26.0) - 0.5) * 30.0;
      float on = smoothstep(wide, wide * 0.82, edge) * step(0.001, reach) * mix(1.0, smoothstep(0.0, C * 0.3, along), lake);
      vec2 q = vec2(along - uT * mix(46.0, 20.0, s), side) / 30.0; float hot;
      float crust = clamp(0.35 + 0.35 * s + 0.75 * smoothstep(0.35, 1.0, edge / max(wide, 1.0)) * (1.0 - 0.85 * lake) - 0.5 * smoothstep(0.05, 0.0, reach), 0.0, 1.0);
      vec3 run = molten(q, crust, hot);
      float bank = smoothstep(wide * 1.75, wide, edge) * step(0.001, reach) * (1.0 - on) * (1.0 - lake);
      col = mix(col, srgb(vec3(0.15, 0.13, 0.125)) * (0.6 + 0.8 * small), bank * 0.92); h += bank * (6.0 + 9.0 * small + 6.0 * grit * seen(5.5, px));
      col = mix(col, run * 0.2, on); glow = mix(glow, run, on); h = mix(h, (1.0 - hot) * 5.0, on);
      glow += vec3(0.8, 0.17, 0.02) * exp(-max(near - wide, 0.0) / 34.0) * 0.13 * step(0.001, reach) * (1.0 - on) * (1.0 - lake);
    }
    n = bumped(n, vP, h, 0.85);
    float sun = max(dot(n, uSun), 0.0) * mix(1.0, 0.34, uStorm);
    float shade = mix(1.0, 0.62, clamp(-gully, 0.0, 1.0)) * mix(1.0, 0.86, in1 * smoothstep(1.0, 0.0, r / C));
    // Cloud shadows cross the land.
    float cloud = smoothstep(0.5, 0.64, fbm3(p / 5200.0 + vec2(uT * 0.012, 3.0))); sun *= 1.0 - 0.42 * cloud * (1.0 - uStorm);
    vec3 sky = mix(vec3(0.30, 0.37, 0.47), vec3(0.24, 0.27, 0.32), uStorm) * (0.55 + 0.45 * n.y);
    col = col * (sky * shade + srgb(uTint) * sun * 1.75 * mix(0.75, 1.0, shade) + vec3(0.10, 0.08, 0.05) * max(-n.y + 0.6, 0.0));
    col = airy(col + glow, vP);
    gl_FragColor = vec4(mix(col, glow, uLightOnly), 1.0);
  }`, { side: THREE.DoubleSide, userData: { lightOnly: u.uLightOnly } });

/** The mountain and the ground sawn open: beds, uneven layers of lava and ash, the pipe and the magma zone. */
export const faceMaterial = (u: VolcanoUniforms) => shader(u, /* glsl */ `
  attribute float aWorn, aPlain; varying vec3 vP; varying float vWorn, vPlain;
  void main(){ vP = vec3(position.xy, uCut); vWorn = aWorn; vPlain = aPlain; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.0); }`, /* glsl */ `
  varying vec3 vP; varying float vWorn, vPlain;
  float grainAt(vec2 p, float px){ return (vn(p / 9.0) * 0.5 * seen(9.0, px) + vn(p / 3.1) * 0.5 * seen(3.1, px)); }
  void main(){
    vec2 p = vP.xy; float H = uSize.x, r = length(vec2(p.x, uCut));
    float top = coneAt(r, uGrown) + vWorn * uGrown + vPlain;
    if (p.y > top) discard;
    float px = max(length(dFdx(p)), length(dFdy(p))), d = top - p.y, h; vec3 col, glow = vec3(0.0);
    float mid = fbm(p / 260.0), small = fbm(p / 38.0 + 5.0), grain = grainAt(p, px), warp = fbm3(p / 1900.0) - 0.5;
    float base = vPlain + 6.0 + fbm3(vec2(p.x / 900.0, 3.0)) * 0.07 * H;
    vec2 to;
    if (p.y > base) {
      // Which stage of growth laid this down: the cone that passes through here.
      float lo = 0.0, hi = 1.0;
      for (int i = 0; i < 15; i++) { float g = (lo + hi) * 0.5; if (coneAt(r, g) + vWorn * g + vPlain > p.y) hi = g; else lo = g; }
      float k = hi * uLayers + (fbm3(vec2(p.x / 620.0, hi * 7.0)) - 0.5) * 1.15 + (mid - 0.5) * 0.22, id = floor(k), f = fract(k);
      // Lava sheets swell, pinch and die out; ash fills in between.
      float thick = 0.30 + 0.34 * vn(vec2(p.x / 760.0 + id * 7.1, id)) - 0.34 * smoothstep(0.62, 0.86, vn(vec2(p.x / 1500.0 + id * 3.7, id * 1.9)));
      // Edges are softened over a pixel, so they never step.
      float fw = clamp(length(vec2(dFdx(k), dFdy(k))), 1e-4, 0.12);
      float lava = smoothstep(thick + fw, thick - fw - 0.04 - 0.03 * small, f) * smoothstep(0.0, 2.0 * fw + 0.015, f) * smoothstep(0.5, 1.1, k);
      float lam = vn(vec2(p.x / 300.0, k * 15.0)) * 0.6 + vn(vec2(p.x / 120.0, k * 38.0)) * 0.4;
      vec3 ash = mix(srgb(vec3(0.60, 0.53, 0.45)), srgb(vec3(0.74, 0.67, 0.56)), h1(vec2(id, 4.0))) * (0.68 + 0.42 * lam);
      ash = mix(ash, srgb(vec3(0.56, 0.38, 0.28)), 0.45 * smoothstep(0.55, 0.8, vn(vec2(k * 3.1, id))));
      vec4 clast = cells(p / 21.0, to); float stone = step(0.8, clast.z) * smoothstep(0.42 * clast.z, 0.2, clast.x + (small - 0.5) * 0.3) * seen(9.0, px);
      ash = mix(ash, srgb(vec3(0.36, 0.33, 0.31)) * (0.8 + 0.5 * clast.z), stone * 0.85);
      float joint = smoothstep(0.05, 0.0, abs(fract(p.x / 46.0 + (small - 0.5) * 0.9 + id * 0.3) - 0.5)) * seen(40.0, px);
      vec3 rock = mix(srgb(vec3(0.235, 0.215, 0.21)), srgb(vec3(0.34, 0.30, 0.28)), h1(vec2(id, 8.0))) * (0.66 + 0.6 * small);
      rock = mix(rock, srgb(vec3(0.45, 0.24, 0.17)), smoothstep(0.10, 0.0, min(f, abs(thick - f))) * 0.45);
      rock *= 1.0 - 0.45 * joint;
      col = mix(ash, rock, lava); h = mix(lam * 9.0 + stone * 7.0 * (0.4 - clast.x), 13.0 + small * 14.0 - joint * 6.0, lava);
    } else {
      // Older ground: bedded rock on top, then hard crystalline rock, cracked and veined.
      vec2 q = p + vec2(0.0, warp * 900.0) + (small - 0.5) * 30.0;
      float bed = q.y / 330.0 + q.x * 0.00006, id = floor(bed), f = fract(bed), tone = h1(vec2(id, 5.0));
      float lam = vn(vec2(p.x / 500.0, bed * 9.0));
      vec3 beds = mix(srgb(vec3(0.44, 0.40, 0.36)), srgb(vec3(0.60, 0.54, 0.46)), tone) * (0.66 + 0.4 * lam + 0.3 * (mid - 0.5));
      float seam = smoothstep(0.035 + 2.5 * px / 330.0, 0.0, min(f, 1.0 - f)); beds *= 1.0 - 0.45 * seam;
      vec4 plate = cells(p / vec2(720.0, 900.0) + (mid - 0.5) * 0.8, to);
      vec3 hard = mix(srgb(vec3(0.41, 0.385, 0.37)), srgb(vec3(0.47, 0.43, 0.40)), plate.z) * (0.45 + 0.75 * mid + 0.4 * small);
      hard = mix(hard, srgb(vec3(0.66, 0.60, 0.55)), smoothstep(0.62, 0.72, grain) * 0.35 * seen(9.0, px));
      float crack = smoothstep(0.035, 0.0, plate.w); hard *= 1.0 - 0.3 * crack * smoothstep(0.35, 0.6, vn(p / 800.0 + 3.0));
      // Joints run steeply through it, and pale veins cross them.
      float joints = smoothstep(0.03, 0.0, abs(fract((p.x + p.y * 0.35) / 410.0 + (mid - 0.5) * 0.8) - 0.5)) * smoothstep(0.4, 0.6, vn(p / 520.0)); hard *= 1.0 - 0.3 * joints;
      float deep = smoothstep(-H * 0.95, -H * 1.25, p.y + warp * 700.0 + (mid - 0.5) * 260.0);
      col = mix(beds, hard, deep); h = mix(lam * 16.0 + tone * 3.0 - seam * 10.0, plate.z * 10.0 - crack * 8.0 + mid * 30.0 + small * 8.0, deep) + small * 10.0;
    }
    h += grain * 2.4; col *= 0.86 + 0.28 * grain;

    // The magma zone: grains of hot rock packed together, with melt only in the gaps.
    vec2 z = (p - vec2(0.0, -uZone.x)) / uZone.yz; float e = length(vec3(z, uCut / uZone.y)) + (fbm3(p / 900.0 + 3.0) - 0.5) * 0.5 + (small - 0.5) * 0.08;
    float heat = exp(-max(e - 0.9, 0.0) * 5.5);
    float zone = smoothstep(1.02, 0.94, e);
    if (zone > 0.0) {
      vec2 w = p + (vec2(mid, fbm3(p / 260.0 + 8.0)) - 0.5) * 120.0;
      vec2 t1, t2; vec4 big = cells(w / 300.0, t1), lit = cells(w / 92.0 + 4.0, t2);
      float room = mix(0.05, 0.19, smoothstep(0.95, 0.15, e)) * (0.5 + 1.0 * vn(w / 640.0));
      float gapBig = smoothstep(room + 0.03, room - 0.03, big.w), gapLit = smoothstep(0.17, 0.10, lit.w);
      float melt = gapBig * gapLit;
      bool tiny = gapBig > 0.5; vec2 toMid = tiny ? t2 : t1; float cid = tiny ? lit.z : big.z, off = tiny ? lit.x : big.x;
      vec3 stone = mix(srgb(vec3(0.27, 0.20, 0.17)), srgb(vec3(0.46, 0.35, 0.28)), cid) * (0.55 + 0.7 * small + 0.4 * (grain - 0.3));
      stone *= 1.0 - 0.45 * smoothstep(0.25, 0.75, off);
      // Lit like rounded lumps, and warmed from the gaps.
      stone *= 0.7 + 0.75 * max(dot(normalize(vec3(-toMid * 1.5, 0.75)), normalize(vec3(-0.6, 0.65, 0.5))), 0.0);
      stone += vec3(0.42, 0.075, 0.008) * exp(-max((tiny ? lit.w - 0.1 : big.w - room), 0.0) * 17.0) * 0.55;
      float hot; vec3 liquid = molten(w / 70.0 + vec2(uT * 0.05, uT * 0.08), 0.12, hot);
      col = mix(col, mix(stone, liquid * 0.12, melt), zone); glow += liquid * melt * zone * 0.8; h = mix(h, (1.0 - melt) * (28.0 + small * 16.0) + grain * 3.0, zone);
    }
    glow += col * vec3(1.5, 0.30, 0.05) * heat * 0.42 * (1.0 - zone);

    // The pipe: magma climbing between baked walls, hollow or choked above it.
    float throat = coneAt(0.0, uGrown), wall = uSize.w * 0.5 * (0.86 + 0.42 * (vn(vec2(p.y / 170.0, 4.0)) - 0.5) + 0.16 * (small - 0.5)) ;
    float foot = -uZone.x + uZone.z * 0.25; wall *= pow(smoothstep(foot, -uZone.x + uZone.z * 1.25, p.y), 0.6);
    // The cut meets the round pipe only once it is close enough.
    wall = sqrt(max(0.0, wall * wall - uCut * uCut)); if (uCut > uSize.w) wall = -1e5;
    float dx = abs(p.x - bendAt(p.y) - (mid - 0.5) * 160.0 * smoothstep(-uZone.x + uZone.z * 1.2, foot, p.y)) - wall;
    float inPipe = step(foot, p.y) * step(p.y, throat + 60.0);
    float bore = smoothstep(max(px * 1.3, 1.5), -max(px * 1.3, 1.5), dx) * inPipe;
    float lip = exp(-max(dx, 0.0) / 60.0) * inPipe * (1.0 - bore);
    float up = p.y - uMagma - (small - 0.5) * 40.0, full = smoothstep(max(px, 4.0), -max(px, 4.0), up), stuck = smoothstep(-8.0, 8.0, p.y - uPlug - (small - 0.5) * 60.0);
    col *= 1.0 - 0.45 * lip; glow += vec3(0.55, 0.10, 0.012) * lip * lip * 0.42 * full * (1.0 - stuck);
    if (bore > 0.0) {
      float in2 = clamp(-dx / wall, 0.0, 1.0);
      vec2 q = vec2((p.x - bendAt(p.y)) / 34.0, (p.y - uT * 55.0 * (0.35 + 0.65 * in2)) / 74.0);
      float flow = fbm(q + (fbm3(q * 0.6) - 0.5) * 1.8), threads = fbm3(vec2(q.x * 3.2, q.y * 0.7) + 7.0);
      vec3 liquid = mix(vec3(0.26, 0.022, 0.004), vec3(1.05, 0.27, 0.03), smoothstep(0.34, 0.86, flow * 0.75 + threads * 0.38 + in2 * 0.12));
      liquid *= mix(0.42, 1.0, smoothstep(0.0, 0.3, in2));
      vec4 raft = cells(vec2(q.x * 0.55, q.y * 0.8), to); float skin = step(0.74, raft.z) * smoothstep(0.32, 0.20, raft.x + (small - 0.5) * 0.25);
      liquid = mix(liquid, vec3(0.055, 0.02, 0.014), skin * 0.85 * seen(20.0, px));
      vec3 empty = srgb(vec3(0.21, 0.175, 0.16)) * (0.35 + 1.1 * small);
      vec4 lump = cells(p / 62.0, to);
      vec3 cap = mix(srgb(vec3(0.24, 0.21, 0.20)), srgb(vec3(0.40, 0.35, 0.32)), lump.z) * (0.5 + 0.8 * small) * (1.0 - 0.6 * smoothstep(0.08, 0.0, lump.w));
      vec3 dark = mix(empty, cap, stuck);
      float wet = full * (1.0 - stuck);
      col = mix(col, mix(dark, liquid * 0.08, wet), bore); glow = mix(glow, liquid * wet + vec3(0.6, 0.1, 0.01) * stuck * smoothstep(0.06, 0.0, lump.w) * exp(-max(p.y - uPlug, 0.0) / 70.0) * 0.6, bore);
      h = mix(h, wet * flow * 6.0 + (1.0 - wet) * (lump.z * 9.0 + small * 6.0) - 14.0, bore);
    }

    vec2 slope = clamp(-vec2(dFdx(h), dFdy(h)) / max(length(vec2(dFdx(p.x), dFdy(p.y))), 1e-4), -1.5, 1.5) * smoothstep(60.0, 1.5, px) * 0.75;
    vec3 n = normalize(vec3(slope, 1.0));
    float light = max(dot(n, normalize(vec3(-0.6, 0.62, 0.62))), 0.0);
    float down = smoothstep(0.0, H * 3.4, -p.y);
    col *= vec3(0.36, 0.38, 0.42) + srgb(uTint) * 1.35 * light * mix(1.0, 0.55, uStorm);
    col *= mix(1.0, 0.44, down) * mix(0.62, 1.0, smoothstep(0.0, 26.0, d));
    // Turf and roots along the top edge.
    float turf = smoothstep(26.0, 8.0, d) * smoothstep(0.36, 0.22, p.y / H) * seen(60.0, px); col = mix(col, srgb(vec3(0.24, 0.24, 0.13)) * 0.8, turf * 0.8);
    gl_FragColor = vec4(col * (1.0 - uLightOnly) + glow, 1.0);
  }`, { side: THREE.DoubleSide, userData: { lightOnly: u.uLightOnly } });

/** Sky all round the eye, with heaped cloud lit from the sun's side. */
export const domeMaterial = (u: VolcanoUniforms) => shader(u, /* glsl */ `
  varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position + uEye, 1.0); }`, /* glsl */ `
  varying vec3 vD;
  float cover(vec2 c){ return fbm(c + fbm3(c * 0.6) * 0.6); }
  void main(){
    vec3 r = normalize(vD); vec3 col = skyAt(r); float up = max(r.y, 0.0) + 0.11;
    vec2 c = vec2(r.x, r.z) / up * 0.62 + vec2(uT * 0.012, uT * 0.004) + 23.0;
    float a = cover(c), toward = cover(c + normalize(uSun.xz) * 0.13);
    float body = smoothstep(mix(0.50, 0.18, uStorm), mix(0.70, 0.5, uStorm), a);
    float light = clamp(0.6 + (a - toward) * 3.2 - (a - 0.55) * 0.9, 0.0, 1.0);
    vec3 puff = mix(srgb(vec3(0.62, 0.67, 0.74)), srgb(mix(vec3(0.99, 0.98, 0.96), vec3(1.0, 0.91, 0.78), uWarm)), light);
    puff = mix(puff, srgb(vec3(0.46, 0.47, 0.49)) * (0.4 + 1.4 * smoothstep(0.3, 0.7, a)), uStorm);
    col = mix(col, puff, body * smoothstep(0.03, 0.16, r.y) * 0.92);
    gl_FragColor = vec4(col, 1.0);
  }`, { side: THREE.BackSide, depthWrite: false, depthTest: false });

const PUFF = 256;
let puffArt: THREE.DataTexture | null = null;
/** Four billows side by side: which way each spot faces, and how thick it is. No edge is round. */
export function puffTexture(): THREE.DataTexture {
  if (puffArt) return puffArt;
  const [w, h] = [PUFF * 4, PUFF];
  const out = new Uint8Array(w * h * 4);
  for (let k = 0; k < 4; k++) {
    const rise = new Float32Array(PUFF * PUFF);
    const thick = new Float32Array(PUFF * PUFF);
    for (let y = 0; y < PUFF; y++) {
      for (let x = 0; x < PUFF; x++) {
        const [u, v] = [(x + 0.5) / PUFF, (y + 0.5) / PUFF];
        const [sx, sy] = [11, 19].map(s => (tileFbm2D(u * 4 + 5, v * 4 + 5, 64, 64, 3, s + k) - 0.5) * 0.9) as [number, number];
        // Round heads crowded together with creases between, large ones carrying small, like a cauliflower.
        const heap = (size: number, seed: number) => Math.sqrt(Math.max(0, 1 - Math.min(1, tileWorley2D(u * size + sx + 3, v * size + sy + 3, 64, 64, seed + k * 17) * 1.02) ** 2));
        const lumpy = 0.68 * heap(3, 31) + 0.25 * heap(6.5, 47) + 0.07 * heap(14, 59);
        const far = Math.hypot(u - 0.5, v - 0.5) * 2;
        const ragged = far + (tileFbm2D(u * 5 + 9, v * 5 + 9, 64, 64, 4, 71 + k) - 0.5) * 0.45 + (0.72 - lumpy) * 0.7;
        const t = Math.min(1, Math.max(0, (0.84 - ragged) / 0.4));
        thick[y * PUFF + x] = t * t * (3 - 2 * t) * Math.min(1, Math.max(0, (1 - far) * 7));
        rise[y * PUFF + x] = 0.55 * Math.sqrt(Math.max(0, 1 - far * far)) + 0.3 * lumpy;
      }
    }
    for (let y = 0; y < PUFF; y++) {
      for (let x = 0; x < PUFF; x++) {
        const at = (i: number, j: number) => rise[Math.min(PUFF - 1, Math.max(0, j)) * PUFF + Math.min(PUFF - 1, Math.max(0, i))]!;
        const n = new THREE.Vector3((at(x - 2, y) - at(x + 2, y)) * 19, (at(x, y - 2) - at(x, y + 2)) * 19, 1).normalize();
        out.set([(n.x * 0.5 + 0.5) * 255, (n.y * 0.5 + 0.5) * 255, Math.min(255, rise[y * PUFF + x]! * 290), thick[y * PUFF + x]! * 255], (y * w + k * PUFF + x) * 4);
      }
    }
  }
  puffArt = new THREE.DataTexture(out, w, h);
  puffArt.generateMipmaps = true;
  puffArt.minFilter = THREE.LinearMipmapLinearFilter;
  puffArt.magFilter = THREE.LinearFilter;
  puffArt.needsUpdate = true;
  return puffArt;
}

/** Lit and shaded colour, how much the vent's glow reaches it, and how thin it is, from 0 solid to 1 mist. */
export type Tones = { light: string; dark: string; fire: number; soft: number };

/** Ash or steam: each billow faces the eye and is lit from the sun's side. */
export const puffMaterial = (u: VolcanoUniforms, tones: Tones) => {
  const m = shader({ ...u, uArt: { value: puffTexture() }, uLit: { value: new THREE.Color(tones.light) }, uDim: { value: new THREE.Color(tones.dark) }, uFire: { value: tones.fire }, uSoft: { value: tones.soft } } as VolcanoUniforms, /* glsl */ `
    attribute vec4 aAt, aLook; varying vec2 vUv; varying vec4 vLook; varying vec3 vP, vSun; varying float vTurn;
    void main(){
      vUv = uv; vLook = aLook; vTurn = aLook.x; vP = aAt.xyz;
      vec2 q = position.xy; q = mat2(cos(vTurn), sin(vTurn), -sin(vTurn), cos(vTurn)) * q;
      vec4 eye = modelViewMatrix * vec4(aAt.xyz, 1.0); float unit = length(modelViewMatrix[0].xyz);
      eye.xy += q * aAt.w * 2.0 * unit; vSun = normalize((modelViewMatrix * vec4(uSun, 0.0)).xyz);
      gl_Position = projectionMatrix * eye;
    }`, /* glsl */ `
    uniform sampler2D uArt; uniform vec3 uLit, uDim; uniform float uFire, uSoft; varying vec2 vUv; varying vec4 vLook; varying vec3 vP, vSun; varying float vTurn;
    void main(){
      vec4 t = texture2D(uArt, vec2((clamp(vUv.x, 0.004, 0.996) + vLook.w) / 4.0, vUv.y)); float a = t.a * vLook.y; if (a < 0.012) discard;
      vec2 s = t.xy * 2.0 - 1.0; s = mat2(cos(vTurn), sin(vTurn), -sin(vTurn), cos(vTurn)) * s;
      vec3 n = normalize(mix(vec3(s, sqrt(max(0.05, 1.0 - dot(s, s)))), vec3(0.0, 0.0, 1.0), uSoft)); a *= mix(1.0, a, uSoft);
      float l = clamp(dot(n, vSun) * 0.85 + 0.3, 0.0, 1.0) * mix(0.3, 1.0, vLook.z) * mix(0.35, 1.1, smoothstep(0.35, 0.85, t.z));
      vec3 col = mix(uDim, uLit * srgb(uTint) * 1.35, l) * mix(1.0, 0.82, uStorm);
      col += vec3(1.0, 0.17, 0.012) * uFire * exp(-max(vP.y - uSize.x * 0.9, 0.0) / 190.0) * (0.1 + 1.2 * smoothstep(0.85, 0.3, t.z));
      gl_FragColor = vec4(mix(col, airy(col, vP), 0.55), a);
    }`, { transparent: true, depthWrite: false });
  return m;
};

/** Gas bubbles in the magma: thin bright skins that let the glow through. */
export const bubbleMaterial = (u: VolcanoUniforms) => shader(u, /* glsl */ `
  attribute vec4 aAt; varying vec2 vQ; varying float vId;
  void main(){ vQ = position.xy * 2.0; vId = aAt.w; gl_Position = projectionMatrix * modelViewMatrix * vec4(aAt.xy + position.xy * 2.0 * aAt.z, uCut + 3.0, 1.0); }`, /* glsl */ `
  varying vec2 vQ; varying float vId;
  void main(){
    float a = atan(vQ.y, vQ.x), d = length(vQ) * (1.0 + 0.05 * sin(a * 2.0 + vId * 9.0 + uT * 2.0) + 0.03 * sin(a * 3.0 - uT * 3.0 + vId * 5.0)); if (d > 1.0) discard;
    vec3 n = vec3(vQ, sqrt(max(0.0, 1.0 - d * d))); float rim = pow(d, 5.0), top = max(dot(n, normalize(vec3(-0.45, 0.65, 0.6))), 0.0);
    vec3 col = mix(vec3(0.20, 0.022, 0.004), vec3(0.72, 0.17, 0.02), 0.15 + 0.6 * smoothstep(0.6, -0.8, vQ.y));
    col = mix(col, vec3(1.1, 0.42, 0.09), rim * 0.7) + vec3(1.0, 0.7, 0.4) * pow(top, 46.0) * 0.45 + vec3(0.7, 0.4, 0.2) * pow(max(dot(n, normalize(vec3(0.5, -0.6, 0.6))), 0.0), 9.0) * 0.25;
    gl_FragColor = vec4(col, mix(0.78, 0.95, rim) * smoothstep(1.0, 0.95, d));
  }`, { transparent: true, depthWrite: false });
