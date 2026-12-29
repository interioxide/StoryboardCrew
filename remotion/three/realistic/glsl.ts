/**
 * GLSL shared by every realistic surface: noise, and the patterns built from it. The full views (dam, river, volcano,
 * fireworks) and the ordinary scenes in the realistic look all read these, so a material looks the same in both. Metres.
 */
export const NOISE = /* glsl */ `
  float h1(vec2 p){ p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
  vec2 h2(vec2 p){ return vec2(h1(p), h1(p + 71.7)); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + 1.0), f.x), f.y); }
  float fbm(vec2 p){ float a = 0.5, v = 0.0; for (int i = 0; i < 5; i++) { v += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3; a *= 0.5; } return v; }
  float fbm3(vec2 p){ float a = 0.55, v = 0.0; for (int i = 0; i < 3; i++) { v += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 9.1; a *= 0.5; } return v; }
  vec3 srgb(vec3 c){ return pow(c, vec3(2.2)); }
  /** Rounded stones set in the ground: slope, cover, and a number for each stone. */
  vec4 stones(vec2 p, float share){
    vec2 c = floor(p); vec4 best = vec4(0.0); float near = 9.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = c + vec2(x, y); float id = h1(g + 3.7);
      if (id > share) continue;
      vec2 r = h2(g); float turn = r.x * 6.28; vec2 d = p - g - 0.2 - 0.6 * r;
      d = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * d;
      float size = 0.2 + 0.24 * r.y; vec2 e = d / vec2(size, size * (0.55 + 0.4 * r.x));
      float l = length(e) + (vn(p * 5.0 + id * 40.0) - 0.5) * 0.22;
      if (l < 1.0 && l < near) { near = l; best = vec4(mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * e * l, smoothstep(1.0, 0.86, l), fract(id * 37.0)); }
    }
    return best;
  }`;

/** The same noise through a solid, for things with no flat side to paint on. */
export const NOISE_3D = /* glsl */ `
  float h13(vec3 p){ p = fract(p * vec3(0.1031, 0.1137, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z * 5.31); }
  float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + 1.0), f.x), f.y), f.z); }
  float f3(vec3 p){ return 0.55 * vn3(p) + 0.29 * vn3(p * 2.07 + 11.0) + 0.16 * vn3(p * 4.3 + 5.0); }`;

/** Sawn wood seen at `s`, metres along and across the grain; `seed` tells one board from the next. */
export const WOOD = /* glsl */ `
  struct Wood { float grain, fine, dark; };
  Wood woodAt(vec2 s, float seed){
    // Knots push the grain round them.
    float knot = 0.0; vec2 cell = vec2(0.23, 0.06), kc = floor(s / cell + seed * 7.0);
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 c = kc + vec2(float(i), float(j)); if (h1(c + seed * 31.0) < 0.72) continue; vec2 o = s - (c + 0.25 + 0.5 * h2(c + 5.0) - seed * 7.0) * cell; float l = length(o * vec2(0.55, 1.0)); knot += exp(-l * l / 0.00007); }
    float ring = s.y * 170.0 + knot * 7.0 + (fbm3(vec2(s.x * 2.6 + seed * 50.0, s.y * 14.0)) - 0.5) * 9.0; float grain = vn(vec2(s.x * 11.0 + seed * 9.0, ring)), fine = vn(s * vec2(190.0, 1500.0)), pore = smoothstep(0.66, 0.86, vn(s * vec2(130.0, 2600.0) + 9.0)), late = smoothstep(0.55, 0.95, abs(fract(ring * 0.5) * 2.0 - 1.0));
    return Wood(grain, fine, (1.0 - 0.3 * late) * (1.0 - 0.35 * pore) * (1.0 - 0.6 * min(1.0, knot * knot)));
  }`;

/** A surface seen exactly edge-on has no slope to work out. One such bad pixel would spread into a black block in the glow pass. */
export const STEADY = /* glsl */ `
  vec3 steady(vec3 n, vec3 instead){ float l = dot(n, n); return l > 0.0 && l < 1e30 ? n * inversesqrt(l) : instead; }`;
export const SAFE = `{ float sum = dot(outgoingLight, vec3(1.0)); if (!(sum >= 0.0 && sum < 1e5)) outgoingLight = vec3(0.0); }
#include <opaque_fragment>`;
