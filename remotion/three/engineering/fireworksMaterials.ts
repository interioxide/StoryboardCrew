/**
 * Surfaces of the fireworks view, worked out for each pixel so they stay sharp from a finger's width to a skyline: pasted
 * paper, powder, stars, tube, wood, grass, night sky, city and burning trails. Metres; colours are linear. Time comes in
 * as a uniform, so a frame is always the same.
 */
import * as THREE from "three";
import type { FireworkPlan } from "../../lib/model/fireworksSite";
import { NOISE, uniforms } from "./cutawayMaterials";
import { puffTexture } from "./volcanoMaterials";

/** Lights that come and go: bursts, the muzzle, burning stars. */
export const FLASHES = 8;

export type FireworkUniforms = ReturnType<typeof fireworkUniforms>;
export const fireworkUniforms = (p: FireworkPlan) => ({
  ...uniforms([p.R, p.paper, p.bore / 2, p.wall], 1, -1e6),
  /** The cut, measured from the shell's middle plane; everything nearer the viewer is gone. */
  uCut: { value: 1e3 },
  /** What the work lamp shines on. */
  uFocus: { value: new THREE.Vector3(0, p.rest, 0) },
  uShell: { value: new THREE.Vector3(0, p.rest, 0) },
  uMouth: { value: new THREE.Vector3(p.plug, p.tube, p.bag) },
  uGap: { value: p.gap },
  /** Each light: where, how far it reaches; and its colour times its strength. */
  uFlashAt: { value: Array.from({ length: FLASHES }, () => new THREE.Vector4(0, 0, 0, 1)) },
  uFlash: { value: Array.from({ length: FLASHES }, () => new THREE.Vector3()) },
  /** How far out of focus the distance is, 0 to 1, in a close shot. */
  uBlur: { value: 0 },
  /** How far up the delay fuse has burnt, 0 to 1, and whether it is burning. */
  uBurnt: { value: 0 }, uAlight: { value: 0 },
});

const SHARED = /* glsl */ `
  uniform float uT, uCut, uGap, uBurnt, uAlight, uBlur; uniform vec3 uEye, uFocus, uShell, uMouth; uniform vec4 uSize;
  uniform vec4 uFlashAt[${FLASHES}]; uniform vec3 uFlash[${FLASHES}];
  float h13(vec3 p){ p = fract(p * vec3(0.1031, 0.1137, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z * 5.31); }
  float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + 1.0), f.x), f.y), f.z); }
  float f3(vec3 p){ return 0.55 * vn3(p) + 0.29 * vn3(p * 2.07 + 11.0) + 0.16 * vn3(p * 4.3 + 5.0); }
  vec3 nightAt(vec3 r){
    float up = max(r.y, 0.0);
    vec3 c = mix(srgb(vec3(0.19, 0.225, 0.32)), srgb(vec3(0.085, 0.13, 0.24)), smoothstep(0.0, 0.2, up));
    c = mix(c, srgb(vec3(0.03, 0.05, 0.115)), smoothstep(0.1, 0.75, up));
    // The city's glow on the haze over it.
    return c + vec3(0.085, 0.044, 0.020) * exp(-up * 14.0) * smoothstep(0.6, -0.8, r.z);
  }
  /** Colour of the light that bursts throw on a point facing n. */
  vec3 flashed(vec3 p, vec3 n, float wrap){
    vec3 sum = vec3(0.0);
    for (int i = 0; i < ${FLASHES}; i++) {
      vec3 d = uFlashAt[i].xyz - p; float l = length(d);
      sum += uFlash[i] * clamp((dot(n, d / max(l, 1e-4)) + wrap) / (1.0 + wrap), 0.0, 1.0) / (1.0 + (l * l) / (uFlashAt[i].w * uFlashAt[i].w));
    }
    return sum;
  }
  /** Work lamp from the left front, moon from behind on the right, night sky from above. */
  vec3 lit(vec3 col, vec3 n, vec3 p, float gloss, float open){
    vec3 v = normalize(uEye - p);
    float pool = exp(-dot(p.xz - uFocus.xz, p.xz - uFocus.xz) / 7.0);
    vec3 lamp = normalize(vec3(-0.62, 0.62, 0.72)), moon = normalize(vec3(0.72, 0.42, -0.55));
    float d = max(dot(n, lamp), 0.0), m = max(dot(n, moon), 0.0);
    vec3 warm = vec3(1.0, 0.86, 0.68) * 2.3 * pool, cool = vec3(0.42, 0.60, 1.0);
    vec3 sum = col * (warm * d * mix(0.35, 1.0, open) + cool * m * 0.75
      + (mix(vec3(0.045, 0.05, 0.045), vec3(0.10, 0.15, 0.27), n.y * 0.5 + 0.5) + vec3(0.13, 0.11, 0.10) * pool) * open);
    float s = pow(max(dot(n, normalize(lamp + v)), 0.0), mix(12.0, 90.0, gloss)), e = pow(1.0 - max(dot(n, v), 0.0), 4.0);
    sum += (warm * s * gloss * 0.55 + cool * e * (0.05 + 0.4 * gloss) * (0.4 + 0.6 * m)) * open;
    return sum + (col + 0.04 * gloss) * flashed(p, n, 0.25) * mix(0.4, 1.0, open);
  }
  /** Leans a surface by the slope of a height given in metres. */
  vec3 bumped(vec3 n, vec3 p, float h){
    vec3 a = dFdx(p), b = dFdy(p); vec3 r1 = cross(b, n), r2 = cross(n, a); float det = dot(a, r1);
    vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
    return normalize(abs(det) * n - g);
  }`;

const PLACE = /* glsl */ `
  uniform mat4 uInv; varying vec3 vP, vL, vN, vM; varying vec3 vId;
  #ifdef LUMPY
    float hv(vec3 p){ p = fract(p * vec3(0.1031, 0.1137, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z * 5.31); }
    float nv(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(hv(i), hv(i + vec3(1,0,0)), f.x), mix(hv(i + vec3(0,1,0)), hv(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(hv(i + vec3(0,0,1)), hv(i + vec3(1,0,1)), f.x), mix(hv(i + vec3(0,1,1)), hv(i + 1.0), f.x), f.y), f.z); }
  #endif
  void main(){
    vec3 at = position, up = normal; mat4 m = modelMatrix; vId = vec3(0.0);
    #ifdef USE_INSTANCING
      m = modelMatrix * instanceMatrix; vId = vec3(instanceMatrix[3].xyz * 911.0);
    #endif
    #ifdef LUMPY
      vec3 q = normalize(position); at *= 0.86 + LUMPY * nv(q * 2.1 + vId) + LUMPY * 0.4 * nv(q * 5.3 + vId);
    #endif
    vL = at; vec4 w = uInv * m * vec4(at, 1.0); vP = w.xyz; vM = (uInv * m * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vN = normalize(mat3(uInv) * mat3(m) * up);
    gl_Position = projectionMatrix * viewMatrix * m * vec4(at, 1.0);
  }`;

const HEAD = "uniform vec3 uTone; varying vec3 vP, vL, vN, vM; varying vec3 vId;";
const solid = (u: FireworkUniforms, body: string, more: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({
  uniforms: u as unknown as Record<string, THREE.IUniform>, vertexShader: PLACE, side: THREE.DoubleSide,
  fragmentShader: `${NOISE}${SHARED}${HEAD}\nvoid main(){ vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 q = vP; vec3 col = vec3(0.5); float gloss = 0.0, open = 1.0;\n${body}\n gl_FragColor = vec4(lit(col, n, vP, gloss, open), 1.0); }`,
  ...more,
});
/** Nothing in front of the cut. `shell` things are cut where the shell is, others at the mortar. */
const CUT = "if (vP.z > uCut) discard;";

/** Brown paper pasted in crossing strips, wrinkled as it dried, and bound with twine. Seen inside, it is plain board. */
export const paperMaterial = (u: FireworkUniforms) => solid(u, /* glsl */ `
  ${CUT}
  float R = uSize.x; vec3 s = q - uShell; float r = length(s); vec3 d = s / r;
  vec3 kraft = srgb(vec3(0.60, 0.51, 0.41)); col = kraft; float h = 0.0;
  bool inside = r < R - uSize.y * 0.5;
  if (!inside) {
    float under = 1.0, tone = 0.5;
    for (int k = 0; k < 3; k++) {
      float a = float(k) * 1.047 + 0.35; vec3 e = k == 0 ? d.xyz : k == 1 ? vec3(d.y * cos(a) - d.x * sin(a), d.x * cos(a) + d.y * sin(a), d.z) : vec3(d.z, d.x, d.y);
      float lon = atan(e.x, e.z) / 6.2832 * 11.0 + (vn3(d * 4.0 + float(k) * 9.0) - 0.5) * 0.16, id = floor(lon), f = fract(lon);
      float tall = 0.62 + 0.3 * h1(vec2(id, float(k) + 3.0)); if (abs(e.y) > tall || h1(vec2(id, float(k) * 7.0 + 1.0)) < 0.22) continue;
      float side = min(f, 1.0 - f) / 11.0 * 6.2832 * sqrt(max(0.0, 1.0 - e.y * e.y)), end = tall - abs(e.y);
      float edge = min(side, end) + (vn3(d * 60.0) - 0.5) * 0.006;
      if (edge < 0.0) continue;
      h = float(k + 1) * 0.0035 * R * 2.0 + smoothstep(0.0, 0.012, edge) * 0.007 * R; tone = h1(vec2(id * 3.1, float(k) + 17.0)); under = mix(0.62, 1.0, smoothstep(0.0, 0.022, edge));
    }
    float fibre = vn3(d * vec3(160.0, 28.0, 160.0)) * 0.5 + vn3(d * vec3(40.0, 210.0, 60.0)) * 0.5, crease = f3(d * vec3(17.0, 8.0, 17.0));
    col = kraft * mix(0.80, 1.14, tone) * under * (0.78 + 0.42 * fibre) * mix(0.86, 1.08, crease) * (0.8 + 0.4 * f3(d * 3.0));
    h += R * (0.0016 * fibre + 0.013 * crease + 0.012 * f3(d * 5.0)); gloss = 0.12;
    // Scorched where the lifting powder burnt under it.
    col *= mix(0.45, 1.0, smoothstep(-0.98, -0.72, d.y + 0.12 * (f3(d * 7.0) - 0.5)));
  } else { col = srgb(vec3(0.60, 0.46, 0.32)) * (0.7 + 0.5 * f3(d * 30.0)); open = 0.55; }
  n = bumped(n, vP, h);`);

/** The sawn face of the shell: its paper wall in layers. */
export const paperFaceMaterial = (u: FireworkUniforms) => solid(u, /* glsl */ `
  float R = uSize.x; vec2 s = vP.xy - uShell.xy; float r = sqrt(dot(s, s) + uCut * uCut); float a = atan(s.y, s.x);
  float wob = (vn(vec2(a * 9.0, 2.0)) - 0.5) * uSize.y * 0.12; float k = (r + wob - (R - uSize.y)) / uSize.y;
  if (k < 0.0 || k > 1.0) discard;
  float lay = k * 5.0 + (vn(vec2(a * 14.0, floor(k * 5.0))) - 0.5) * 0.3, f = fract(lay);
  col = srgb(vec3(0.76, 0.64, 0.49)) * mix(0.82, 1.1, h1(vec2(floor(lay), 4.0))) * mix(0.66, 1.0, smoothstep(0.0, 0.3, f)) * (0.75 + 0.45 * vn(vec2(a * 260.0, lay * 3.0)));
  n = vec3(0.0, 0.0, 1.0); n = bumped(n, vP, uSize.y * 0.03 * smoothstep(0.0, 0.4, f));`);

/** A dark plastic mortar with scuffs and a dusty foot; its inside is blackened by powder. */
export const tubeMaterial = (u: FireworkUniforms) => solid(u, /* glsl */ `
  if (abs(vM.x) < uGap * 0.5 && vP.z > uCut) discard;
  vec2 c = vec2(vP.x - vM.x, vP.z); float r = length(c), a = atan(c.x, c.y), b = uSize.z; float y = vP.y / uMouth.y;
  float scratch = 0.4 * smoothstep(0.84, 0.95, vn(vec2(a * 15.0 + vM.x * 31.0, vP.y * 19.0))) * smoothstep(0.45, 0.7, vn(vec2(a * 5.0, vP.y * 60.0)));
  if (r > b + uSize.w * 0.5) {
    col = srgb(vec3(0.105, 0.115, 0.125)) * (0.8 + 0.5 * f3(vP * 26.0)) + vec3(0.11) * scratch;
    col = mix(col, srgb(vec3(0.42, 0.36, 0.27)), smoothstep(0.32, 0.0, y + 0.16 * (f3(vP * 11.0) - 0.5)) * 0.5);
    col = mix(col, srgb(vec3(0.50, 0.47, 0.43)), smoothstep(0.93, 1.0, y) * f3(vP * 40.0) * 0.6);
    // A strip of tape near the top with a number on it.
    float tape = smoothstep(0.003, 0.0, abs(vP.y - uMouth.y * 0.86) - b * 0.32); col = mix(col, srgb(vec3(0.80, 0.77, 0.68)) * (0.8 + 0.3 * f3(vP * 50.0)), tape * 0.92);
    gloss = 0.55 * (1.0 - tape); n = bumped(n, vP, 0.0006 * f3(vec3(a * 9.0, vP.y * 14.0, 1.0)) + 0.0003 * scratch);
  } else {
    col = srgb(vec3(0.17, 0.155, 0.145)) * (0.55 + 0.75 * f3(vec3(a * 5.0, vP.y * 9.0, vM.x)));
    col = mix(col, srgb(vec3(0.34, 0.31, 0.28)), smoothstep(0.55, 0.8, vn(vec2(a * 13.0, vP.y * 3.5))) * 0.5);
    open = uCut < 1.0 ? 0.62 : mix(0.08, 1.0, smoothstep(0.55, 1.0, y)); gloss = 0.12;
  }`);

/** The sawn face of the mortar: its wall, and the wooden plug that closes its foot. */
export const tubeFaceMaterial = (u: FireworkUniforms) => solid(u, /* glsl */ `
  float b = uSize.z, o = b + uSize.w; float r = sqrt(vP.x * vP.x + uCut * uCut);
  if (r > o || vP.y > uMouth.y || vP.y < 0.0) discard; n = vec3(0.0, 0.0, 1.0);
  if (r > b) { col = srgb(vec3(0.20, 0.215, 0.235)) * (0.85 + 0.3 * vn(vP.xy * vec2(900.0, 90.0))); gloss = 0.3; float k = min(r - b, o - r) / uSize.w; col *= mix(1.5, 1.0, smoothstep(0.0, 0.14, k)); }
  else if (vP.y < uMouth.x) { float g = vP.y * 190.0 + (fbm3(vP.xy * vec2(7.0, 30.0)) - 0.5) * 6.0; col = srgb(vec3(0.52, 0.42, 0.31)) * (0.62 + 0.45 * vn(vec2(vP.x * 9.0, g))) * (0.85 + 0.3 * vn(vP.xy * vec2(60.0, 700.0))); col *= mix(0.3, 1.0, smoothstep(0.0, 0.012, uMouth.x - vP.y)); }
  else discard;`);

/** Rough pine: grain along the board, knots, and weather. */
export const woodMaterial = (u: FireworkUniforms) => solid(u, /* glsl */ `
  if (abs(vP.x) < uGap * 0.5 && vP.z > uCut) discard;
  vec3 g = vL; vec3 an = abs(normalize(cross(dFdx(vL), dFdy(vL))));
  vec2 s = an.y > 0.6 ? g.xz : an.x > 0.6 ? g.zy * vec2(1.0, 1.0) : g.xy; float seed = h1(floor(vM.xz * 37.0) + floor(vM.y * 53.0));
  // Knots push the grain round them.
  float knot = 0.0; vec2 cell = vec2(0.23, 0.06), kc = floor(s / cell + seed * 7.0);
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 c = kc + vec2(float(i), float(j)); if (h1(c + seed * 31.0) < 0.72) continue; vec2 o = s - (c + 0.25 + 0.5 * h2(c + 5.0) - seed * 7.0) * cell; float l = length(o * vec2(0.55, 1.0)); knot += exp(-l * l / 0.00007); }
  float ring = s.y * 170.0 + knot * 7.0 + (fbm3(vec2(s.x * 2.6 + seed * 50.0, s.y * 14.0)) - 0.5) * 9.0; float grain = vn(vec2(s.x * 11.0 + seed * 9.0, ring)), fine = vn(s * vec2(190.0, 1500.0)), pore = smoothstep(0.66, 0.86, vn(s * vec2(130.0, 2600.0) + 9.0)), late = smoothstep(0.55, 0.95, abs(fract(ring * 0.5) * 2.0 - 1.0));
  col = mix(srgb(vec3(0.40, 0.32, 0.24)), srgb(vec3(0.60, 0.50, 0.38)), grain) * (0.72 + 0.4 * fine) * (0.8 + 0.3 * seed) * (1.0 - 0.3 * late) * (1.0 - 0.35 * pore) * (1.0 - 0.6 * min(1.0, knot * knot));
  col = mix(col, vec3(dot(col, vec3(0.33))) * vec3(0.95, 0.96, 1.0), 0.45) * mix(0.7, 1.0, smoothstep(0.2, 0.6, f3(vP * 8.0)));
  n = bumped(n, vP, 0.0007 * grain + 0.0003 * fine);`);

/** Loose black powder: angular grains with a dull glint. */
export const powderMaterial = (u: FireworkUniforms) => solid(u, /* glsl */ `
  vec3 e = normalize(vL); float id = h13(floor(vId * 7.0));
  col = mix(srgb(vec3(0.115, 0.11, 0.115)), srgb(vec3(0.26, 0.245, 0.23)), id * id) * (0.7 + 0.6 * f3(e * 6.0 + vId)); gloss = 0.32 * id;
  n = bumped(n, vP, length(dFdx(vP)) * 1.2 * f3(e * 9.0 + vId)); open = 0.5 + 0.5 * smoothstep(-0.7, 0.8, e.z + 0.5 * e.y);`, { defines: { LUMPY: "0.42" } });

/** An unlit star: a rough dark pellet dusted with priming powder, never smooth or shiny. */
export const starMaterial = (u: FireworkUniforms) => solid(u, /* glsl */ `
  if (vM.z > uCut) discard;
  vec3 e = normalize(vL); float id = h13(floor(vId * 5.0)); float grain = vn3(e * 21.0 + vId), fine = vn3(e * 58.0 + vId);
  vec3 dust = mix(srgb(vec3(0.34, 0.31, 0.29)), id < 0.34 ? srgb(vec3(0.44, 0.28, 0.24)) : id < 0.67 ? srgb(vec3(0.33, 0.37, 0.31)) : srgb(vec3(0.42, 0.38, 0.28)), 0.6);
  col = 1.5 * mix(srgb(vec3(0.17, 0.165, 0.165)), dust, smoothstep(0.3, 0.75, 0.55 * grain + 0.45 * fine)) * (0.75 + 0.35 * f3(e * 3.0 + vId));
  col += vec3(0.30) * smoothstep(0.86, 0.93, vn3(e * 74.0 + vId));
  float size = length(vP - vM); n = bumped(n, vP, size * (0.075 * grain + 0.018 * fine)); open = 0.42 + 0.58 * smoothstep(-0.75, 0.7, e.z + 0.35 * e.y);
  gl_FragColor = vec4(lit(col, n, vP, 0.0, open) + uTone * (0.5 + 0.9 * grain), 1.0); return;`, { defines: { LUMPY: "0.2" } });

/** Cord: twine, quick fuse and the delay fuse, wound from strands. `strand` is twists per metre. */
export const cordMaterial = (u: FireworkUniforms, tone: string, strand: number, cut: boolean) => solid({ ...u, uTone: { value: new THREE.Color(tone) } } as FireworkUniforms, /* glsl */ `
  ${cut ? CUT : ""}
  float a = atan(vN.x, vN.z), w = fract((vL.x + vL.y + vL.z) * ${strand.toFixed(1)} + a * 0.32), ply = abs(w - 0.5) * 2.0;
  col = uTone * mix(0.42, 1.12, smoothstep(0.95, 0.3, ply)) * (0.75 + 0.45 * vn3(vL * 2600.0)); n = bumped(n, vP, ${(0.22 / strand).toFixed(6)} * (1.0 - ply * ply)); gloss = 0.08;`, {});

/** The delay fuse: a wrapped tube, black with ash as far as it has burnt. */
export const fuseMaterial = (u: FireworkUniforms) => solid(u, /* glsl */ `
  float R = uSize.x, y = (vP.y - (uShell.y - R * 1.08)) / R, a = atan(vN.x, vN.z);
  float w = fract(y * 7.5 + a / 6.2832), seam = smoothstep(0.0, 0.10, w) * smoothstep(1.0, 0.94, w);
  col = srgb(vec3(0.60, 0.62, 0.50)) * mix(0.5, 1.0, seam) * (0.8 + 0.35 * vn3(vP * 2300.0));
  float edge = y - uBurnt + 0.03 * (vn(vec2(a * 3.0, 5.0)) - 0.5);
  vec3 ash = srgb(vec3(0.15, 0.135, 0.13)) * (0.5 + 0.9 * vn3(vP * 1500.0)); col = mix(col, ash, smoothstep(0.03, -0.01, edge) * step(0.001, uBurnt));
  n = bumped(n, vP, R * 0.008 * seam); gloss = 0.1;
  float ember = smoothstep(0.05, 0.0, abs(edge)) * uAlight; gl_FragColor = vec4(lit(col, n, vP, gloss, open) + vec3(1.0, 0.34, 0.06) * 2.6 * ember * (0.7 + 0.6 * vn3(vP * 1900.0)), 1.0); return;`);

/** Thin cloth round the lifting powder, gathered and tied; its sawn edge is lighter. */
export const bagMaterial = (u: FireworkUniforms) => solid(u, /* glsl */ `
  ${CUT}
  float a = atan(vL.x, vL.z), fold = vn(vec2(a * 7.0, vL.y * 60.0)) * 0.7 + vn(vec2(a * 17.0, vL.y * 25.0)) * 0.3;
  col = srgb(vec3(0.70, 0.62, 0.49)) * (0.6 + 0.5 * fold) * (0.86 + 0.2 * vn(vec2(a * 420.0, vL.y * 9000.0))); n = bumped(n, vP, uSize.x * 0.03 * fold);
  if (!gl_FrontFacing) { col *= 0.5; open = 0.5; }`);

/** The card a ring or heart of stars is glued to. */
export const cardMaterial = (u: FireworkUniforms) => solid(u, /* glsl */ `
  float R = uSize.x; vec2 s = vP.xy - uShell.xy; float r = length(s); if (r > R - uSize.y) discard;
  float flute = sin(s.x / R * 150.0); col = srgb(vec3(0.66, 0.55, 0.42)) * (0.9 + 0.025 * flute) * (0.8 + 0.28 * fbm(s / R * 9.0)) * (0.9 + 0.2 * vn(s / R * vec2(240.0, 60.0)));
  col *= mix(0.45, 1.0, smoothstep(0.0, 0.14, (R - uSize.y - r) / R)); n = bumped(vec3(0.0, 0.0, 1.0), vP, R * (0.0007 * flute + 0.003 * fbm3(s / R * 5.0)));`);

/** Trodden grass and bare earth, blue under the night sky. */
export const groundMaterial = (u: FireworkUniforms) => solid(u, /* glsl */ `
  vec2 g = vP.xz; float far = length(vP - uEye), bare = smoothstep(0.40, 0.64, fbm3(g * 0.55 + 3.0) + 0.24 * exp(-dot(g, g) * 0.7));
  float tuft = far < 60.0 ? fbm(g * 9.0) : 0.5, blade = 0.5;
  // Blades lie every way: two directions that wander, never a weave.
  if (far < 25.0) { float w = fbm3(g * 2.3) * 5.0; mat2 r1 = mat2(cos(w), sin(w), -sin(w), cos(w)), r2 = mat2(cos(w + 1.1), sin(w + 1.1), -sin(w + 1.1), cos(w + 1.1)); blade = max(vn(r1 * g * vec2(150.0, 34.0)), vn(r2 * g * vec2(38.0, 170.0) + 7.0)) * 0.9; }
  float grit = far < 12.0 ? fbm(g * 70.0 + 3.0) : 0.5;
  vec3 grass = mix(srgb(vec3(0.15, 0.18, 0.10)), srgb(vec3(0.34, 0.38, 0.23)), tuft) * (0.55 + 0.8 * blade);
  vec3 earth = srgb(vec3(0.36, 0.29, 0.22)) * (0.45 + 0.5 * fbm(g * 16.0) + 0.5 * grit);
  col = mix(grass, earth, bare * 0.85) * (0.75 + 0.5 * fbm3(g * 0.05));
  if (far < 40.0) n = bumped(n, vP, mix(0.02 * tuft + 0.004 * blade, 0.012 * tuft + 0.006 * grit, bare));
  // Shade where the rack stands.
  float w = uGap * 2.65; vec2 e = max(abs(g) - vec2(w, uSize.z * 1.7), 0.0); open = mix(0.3, 1.0, smoothstep(0.0, 0.22, length(e)));
  vec3 lt = lit(col, n, vP, 0.0, open);
  // The town beyond the field, seen from above: lamps along its streets.
  float town = smoothstep(-560.0, -760.0, g.y + 60.0 * fbm3(g * 0.01)); if (town > 0.0) {
    float px = max(length(dFdx(g)), length(dFdy(g))); vec2 c = g / 21.0, id = floor(c), o = fract(c) - 0.5 - 0.5 * (h2(id) - 0.5); float street = max(step(0.78, h1(vec2(id.x, 3.0))), step(0.80, h1(vec2(id.y, 8.0))));
    float wide = max(max(1.6, px * 0.8), 7.0 * uBlur), spot = smoothstep(wide / 21.0, 0.0, length(o)) * min(1.0, 2.6 / wide) * step(0.35, h1(id + 2.0)) * mix(0.35, 1.0, street);
    vec3 lamp = mix(vec3(1.0, 0.55, 0.20), vec3(0.8, 0.88, 1.0), step(0.75, h1(id + 6.0))); lt = mix(lt, vec3(0.012, 0.014, 0.022), town) + lamp * town * (spot * 1.3 + 0.016 * street);
  } vec3 v = normalize(vP - uEye);
  gl_FragColor = vec4(mix(lt, nightAt(normalize(vec3(v.x, 0.0, v.z))), 1.0 - exp(-max(0.0, far - 30.0) / 1500.0)), 1.0); return;`);

/** Blades of grass near the rack, each a leaning strip. */
export const bladeMaterial = (u: FireworkUniforms) => new THREE.ShaderMaterial({
  uniforms: u as unknown as Record<string, THREE.IUniform>, side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec4 aAt, aLook; uniform float uT; uniform mat4 uInv; varying vec3 vP, vN; varying float vUp, vId;
    void main(){ float k = position.y; float lean = aLook.y * k * k + 0.012 * sin(uT * 1.7 + aAt.x * 5.0) * k * k; vec2 way = vec2(cos(aLook.x), sin(aLook.x));
      vec3 p = vec3(aAt.x, 0.0, aAt.z) + vec3(way.x * lean, aAt.w * k, way.y * lean) + vec3(-way.y, 0.0, way.x) * position.x * aLook.z * (1.0 - k * k);
      vP = p; vUp = k; vId = aLook.w; vN = normalize(vec3(way.x * 0.6, 0.7, way.y * 0.6 + 0.4)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
  fragmentShader: `${NOISE}${SHARED}varying vec3 vP, vN; varying float vUp, vId;
    void main(){ if (vP.z > uCut - 0.12 && abs(vP.x) < uGap * 0.62 && vP.z < 1.3) discard; vec3 col = mix(srgb(vec3(0.21, 0.27, 0.13)), srgb(vec3(0.52, 0.52, 0.31)), vId) * mix(0.25, 1.05, vUp); gl_FragColor = vec4(lit(col, normalize(vN), vP, 0.05, mix(0.35, 1.0, vUp)), 1.0); }`,
});

/** Night sky all round the eye: thin cloud, faint stars, the city's glow, and whatever is bursting lighting the haze. */
export const nightMaterial = (u: FireworkUniforms) => new THREE.ShaderMaterial({
  uniforms: u as unknown as Record<string, THREE.IUniform>, side: THREE.BackSide, depthWrite: false, depthTest: false,
  vertexShader: "varying vec3 vD; uniform vec3 uEye; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position + uEye, 1.0); }",
  fragmentShader: `${NOISE}${SHARED}varying vec3 vD;
    void main(){
      vec3 r = normalize(vD); vec3 col = nightAt(r); float up = max(r.y, 0.0);
      vec2 c = r.xz / (up + 0.16) * 0.9 + vec2(uT * 0.006, 0.0) + 31.0; float a = fbm(c + fbm3(c * 0.7) * 0.7); float body = smoothstep(0.46, 0.78, a) * smoothstep(0.02, 0.2, r.y);
      vec2 s = vec2(atan(r.x, -r.z) * 95.0, r.y * 105.0); vec2 g = floor(s); float id = h1(g + 5.0); vec2 o = fract(s) - 0.2 - 0.6 * h2(g);
      col += vec3(0.75, 0.84, 1.0) * step(0.94, id) * smoothstep(0.11, 0.02, length(o)) * (0.25 + 0.6 * h1(g + 9.0)) * smoothstep(0.03, 0.25, r.y) * (1.0 - body);
      col = mix(col, srgb(vec3(0.17, 0.20, 0.29)) * (0.7 + 0.6 * a), body * 0.55);
      for (int i = 0; i < ${FLASHES}; i++) { vec3 d = uFlashAt[i].xyz - uEye; float l = length(d); if (uFlashAt[i].w < 20.0) continue; float k = max(dot(r, d / l), 0.0); col += uFlash[i] * (0.006 + 0.024 * body) * pow(k, 22.0); }
      gl_FragColor = vec4(col, 1.0);
    }`,
});

/** A line of buildings far off: `uv.x` runs along it in metres, `uv.y` up. */
export const cityMaterial = (u: FireworkUniforms, layer: number) => new THREE.ShaderMaterial({
  uniforms: { ...u, uLayer: { value: layer } } as unknown as Record<string, THREE.IUniform>, side: THREE.DoubleSide, transparent: true, depthWrite: false,
  vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `${NOISE}${SHARED}uniform float uLayer; varying vec3 vP;
    void main(){
      float top = 0.0, id = 0.0, left = 0.0, wide = 1.0; float seed = uLayer * 37.0;
      for (int k = 0; k < 2; k++) {
        float w = k == 0 ? 34.0 : 21.0, x = vP.x / w + float(k) * 0.37 + seed, c = floor(x), r = h1(vec2(c, 3.0 + float(k)));
        float inset = 0.06 + 0.2 * h1(vec2(c, 11.0)), f = fract(x); if (f < inset || f > 1.0 - inset * 0.5) continue;
        float centre = exp(-pow((vP.x - 90.0 + uLayer * 160.0) / 420.0, 2.0)); float h = 9.0 + 26.0 * r + 92.0 * centre * pow(r, 3.0) * (k == 0 ? 1.0 : 0.5);
        if (h > top) { top = h; id = c + float(k) * 71.0; left = (f - inset) * w; wide = w; }
      }
      float tree = 7.0 + 7.0 * fbm3(vec2(vP.x * 0.05 + seed, 1.0)) + 2.5 * vn(vec2(vP.x * 0.45, seed)); float px = max(fwidth(vP.x), uBlur * 7.0);
      float a = max(smoothstep(top + px, top - px, vP.y), smoothstep(tree + px, tree - px, vP.y)); if (a < 0.02) discard;
      vec3 haze = nightAt(vec3(0.0, 0.03, -1.0)); vec3 col = mix(srgb(vec3(0.055, 0.065, 0.10)), haze, 0.18 + 0.2 * uLayer);
      if (vP.y < top && vP.y > tree) {
        vec2 cell = vec2(left / (2.1 + 2.6 * h1(vec2(id, 5.0))), vP.y / (2.9 + 1.5 * h1(vec2(id, 6.0)))), g = floor(cell), f = fract(cell); float on = step(0.80 - 0.26 * h1(vec2(id, 2.0)), h1(g + id * 13.0)) * step(0.12, h1(vec2(g.y, id))) * step(0.16, h1(vec2(floor(g.x / 3.0), id + 40.0))); float soft = clamp(fwidth(vP.x) / 1.6, 0.0, 1.0);
        float pane = smoothstep(0.16, 0.26, f.x) * smoothstep(0.88, 0.78, f.x) * smoothstep(0.22, 0.32, f.y) * smoothstep(0.84, 0.74, f.y); pane = mix(pane, 0.30, soft); on = mix(on, 0.26, smoothstep(0.7, 1.0, soft));
        vec3 lamp = mix(vec3(1.0, 0.62, 0.28), vec3(0.72, 0.85, 1.0), step(0.8, h1(g * 1.7 + id))); col += lamp * on * pane * (0.10 + 0.5 * pow(h1(g + 3.3 + id), 2.0)) * (1.0 - 0.22 * uLayer) * (1.0 - smoothstep(0.1, 0.8, uBlur));
      }
      // Out of focus, each lit window spreads into a soft round spot.
      if (uBlur > 0.1) for (int k = 0; k < 2; k++) {
        vec2 c = vP.xy / vec2(13.0, 11.0) + float(k) * 0.5 + seed, g = floor(c), o = (fract(c) - 0.5 - 0.35 * (h2(g + 2.0) - 0.5)) * vec2(13.0, 11.0);
        float r = 5.2, on = step(0.62, h1(g + float(k) * 9.0)) * smoothstep(top + 4.0, top - 6.0, vP.y) * step(tree * 0.8, vP.y);
        vec3 lamp = mix(vec3(1.0, 0.60, 0.27), vec3(0.72, 0.85, 1.0), step(0.8, h1(g * 1.7 + 4.0))); col += lamp * on * smoothstep(r, r * 0.72, length(o)) * 0.075 * (0.4 + h1(g + 6.0)) * uBlur;
      }
      col += flashed(vP, vec3(0.0, 0.3, 1.0), 0.6) * 0.05;
      gl_FragColor = vec4(col, a);
    }`,
});

/** Steps along one trail. */
export const TRAIL_STEPS = 18;
/**
 * Trails of a burst: each star's place follows from its age, and its trail is the same sum a little earlier. `uBurst` is
 * drag, sag times gravity, half width and seconds of trail; a trail is never thinner on screen than the eye can hold.
 */
export const trailMaterial = (colours: THREE.Vector3[], habit: THREE.Vector4, crackle: number) => new THREE.ShaderMaterial({
  uniforms: { uAge: { value: 0 }, uBurst: { value: habit }, uColour: { value: colours }, uPixel: { value: 1 }, uCrackle: { value: crackle } },
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec3 aWay; attribute vec3 aStar; uniform float uAge, uPixel; uniform vec4 uBurst; uniform vec3 uColour[4];
    varying float vAlong, vSide, vId, vLeft, vThin; varying vec3 vColour;
    vec3 starAt(float t){ float gone = (1.0 - exp(-uBurst.x * t)) / uBurst.x; return aWay * uBurst.z * uBurst.x * gone - vec3(0.0, uBurst.y / uBurst.x * (t - gone), 0.0); }
    void main(){
      float s = position.x, head = min(uAge, aStar.x), t = max(0.0, uAge - s * uBurst.w); t = min(t, aStar.x);
      vec4 a = modelViewMatrix * vec4(starAt(t), 1.0), b = modelViewMatrix * vec4(starAt(max(0.0, t - 0.03)) - vec3(0.0, 1e-4, 0.0), 1.0);
      vec4 ca = projectionMatrix * a, cb = projectionMatrix * b; vec2 along = ca.xy / ca.w - cb.xy / cb.w; along.x *= projectionMatrix[1][1] / projectionMatrix[0][0];
      vec2 side = normalize(vec2(-along.y, along.x) + 1e-6); float unit = length(modelViewMatrix[0].xyz);
      // Real width in the picture, held to a least number of pixels, dimmed instead of thinned below it.
      float wide = 0.0062 * uBurst.z * unit * projectionMatrix[1][1] / ca.w * mix(1.0, 0.35, s), least = uPixel * mix(1.75, 1.0, s); vThin = clamp(wide / least, 0.35, 1.0); wide = max(wide, least);
      vAlong = s; vSide = position.y; vId = aStar.z; vLeft = clamp((aStar.x - uAge + s * uBurst.w) / aStar.x, 0.0, 1.0);
      vColour = uColour[int(aStar.y + 0.5)]; ca.xy += side * position.y * wide * 2.2 * ca.w * vec2(projectionMatrix[0][0] / projectionMatrix[1][1], 1.0);
      if (uAge - s * uBurst.w < 0.0) vLeft = 0.0; gl_Position = ca;
    }`,
  fragmentShader: `${NOISE}uniform float uAge, uCrackle; varying float vAlong, vSide, vId, vLeft, vThin; varying vec3 vColour;
    void main(){
      float e = abs(vSide), core = smoothstep(0.42, 0.08, e), body = exp(-e * e * 5.5) - 0.004;
      float cool = pow(1.0 - vAlong, 1.7), head = smoothstep(0.075, 0.0, vAlong), dying = smoothstep(0.0, 0.22, vLeft) * (0.55 + 0.45 * vLeft);
      float grit = mix(1.0, 0.35 + 1.3 * vn(vec2(vAlong * 34.0 - uAge * 9.0, vId * 7.1)), smoothstep(0.05, 0.5, vAlong) * uCrackle);
      float flick = 0.82 + 0.36 * h1(vec2(floor(uAge * 24.0), vId)); vec3 ember = mix(vColour, vec3(1.0, 0.36, 0.07), 0.5 * smoothstep(0.15, 0.9, vAlong) * uCrackle);
      vec3 white = mix(vColour, vec3(1.0), 0.75); float early = exp(-uAge * 5.0);
      vec3 col = ember * body * cool * grit * 2.6 + white * core * (head * 3.4 * flick + cool * early * 1.6);
      gl_FragColor = vec4(col * dying * vThin, 1.0); if (dot(col, vec3(1.0)) * dying < 0.004) discard;
    }`,
});

/** Smoke: soft lit cloud with no round edge, coloured by whatever burns near it. */
export const smokeMaterial = (u: FireworkUniforms) => new THREE.ShaderMaterial({
  uniforms: { ...u, uArt: { value: puffTexture() } } as unknown as Record<string, THREE.IUniform>, transparent: true, depthWrite: false,
  vertexShader: /* glsl */ `
    attribute vec4 aAt, aLook; varying vec2 vUv; varying vec4 vLook; varying vec3 vP; varying mat3 vFace;
    void main(){ vUv = uv; vLook = aLook; vP = aAt.xyz; vec2 q = mat2(cos(aLook.x), sin(aLook.x), -sin(aLook.x), cos(aLook.x)) * position.xy;
      vec4 e = modelViewMatrix * vec4(aAt.xyz, 1.0); e.xy += q * aAt.w * 2.0 * length(modelViewMatrix[0].xyz);
      vFace = transpose(mat3(normalize(modelViewMatrix[0].xyz), normalize(modelViewMatrix[1].xyz), normalize(modelViewMatrix[2].xyz))); gl_Position = projectionMatrix * e; }`,
  fragmentShader: `${NOISE}${SHARED}uniform sampler2D uArt; varying vec2 vUv; varying vec4 vLook; varying vec3 vP; varying mat3 vFace;
    void main(){
      vec4 t = texture2D(uArt, vec2((clamp(vUv.x, 0.004, 0.996) + vLook.w) / 4.0, vUv.y)); float a = t.a * vLook.y; if (a < 0.008) discard;
      vec2 s = t.xy * 2.0 - 1.0; s = mat2(cos(vLook.x), sin(vLook.x), -sin(vLook.x), cos(vLook.x)) * s; vec3 n = normalize(vFace * vec3(s * 0.75, 0.75));
      vec3 col = srgb(vec3(0.52, 0.52, 0.55)) * mix(0.55, 1.0, smoothstep(0.3, 0.85, t.z)); gl_FragColor = vec4(lit(col, n, vP, 0.0, 0.8), a * mix(0.6, 1.0, a));
    }`,
});

/** A soft light with no edge: the first flash, a burning tip. `uGlow` is its colour times its strength. */
export const glowMaterial = () => new THREE.ShaderMaterial({
  uniforms: { uGlow: { value: new THREE.Vector3() }, uT: { value: 0 }, uSpread: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: "varying vec2 vQ; void main(){ vQ = position.xy * 2.0; vec4 e = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); e.xy += position.xy * length(modelViewMatrix[0].xyz); gl_Position = projectionMatrix * e; }",
  fragmentShader: "uniform vec3 uGlow; uniform float uSpread; varying vec2 vQ; void main(){ float d = length(vQ); if (d > 1.0) discard; float k = 1.0 - d; gl_FragColor = vec4(uGlow * (pow(k, 9.0) * 1.8 + pow(k, 3.0) * 0.28 * uSpread), 1.0); }",
});

/** Many small soft lights drawn at once: sparks, licks of flame, a burning star. Never smaller on screen than a dot. */
export const emberMaterial = () => new THREE.ShaderMaterial({
  uniforms: { uPixel: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `attribute vec4 aAt; attribute vec3 aTone; uniform float uPixel; varying vec2 vQ; varying vec3 vTone;
    void main(){ vQ = position.xy * 2.0; vec4 e = modelViewMatrix * vec4(aAt.xyz, 1.0), c = projectionMatrix * e; float unit = length(modelViewMatrix[0].xyz);
      float wide = aAt.w * unit, least = uPixel * 3.0 * c.w / projectionMatrix[1][1]; vTone = aTone * clamp(wide / least, 0.55, 1.0); e.xy += position.xy * max(wide, least); gl_Position = projectionMatrix * e; }`,
  fragmentShader: "varying vec2 vQ; varying vec3 vTone; void main(){ float d = length(vQ); if (d > 1.0) discard; float k = 1.0 - d * d; gl_FragColor = vec4(vTone * k * k * k, 1.0); }",
});

/** The pressure wave of a burst: a ball seen only as a faint, soft band inside its rim, spreading at the speed of sound. */
export const waveMaterial = () => new THREE.ShaderMaterial({
  uniforms: { uStrong: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: "varying vec3 vN, vV; void main(){ vec4 e = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-e.xyz); gl_Position = projectionMatrix * e; }",
  fragmentShader: "uniform float uStrong; varying vec3 vN, vV; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); float r = (sqrt(max(0.0, 1.0 - f * f)) - 0.68) / 0.14; float rim = exp(-r * r); gl_FragColor = vec4(vec3(0.62, 0.72, 0.95) * rim * uStrong, 1.0); }",
});
