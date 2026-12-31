/**
 * Draws the houses of `lib/realisticHouse.ts`. Every surface is worked out for each pixel in metres, so close-ups stay
 * sharp, and it uses the scene's own light, shadow and fog. Windows light up with `lit`.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { buildHouse, type House, type HouseOptions, type HousePattern } from "../../lib/realisticHouse";
import { NOISE, NOISE_3D, SAFE, STEADY, WOOD } from "./glsl";

/** A ship's side in long planks `tall` metres high: tarred seams, never thinner than a pixel, and weed up to `wet` metres. */
const planked = (tall: number, wet: number) => `float row = floor(s.y / ${tall.toFixed(3)}), fy = fract(s.y / ${tall.toFixed(3)}), along = s.x / 3.1 + h1(vec2(row, 8.0)), piece = floor(along); Wood w = woodAt(s, h1(vec2(row, piece)) + uSeed); float n = near(0.05), wide = max(0.012, px), seam = smoothstep(wide * 1.7, 0.0, min(fy, 1.0 - fy) * ${tall.toFixed(3)}) * min(1.0, 0.012 / wide), end = smoothstep(wide * 1.7, 0.0, min(fract(along), 1.0 - fract(along)) * 3.1) * min(1.0, 0.012 / wide), old = f3(P * 0.8), wet = smoothstep(${wet.toFixed(2)}, ${(wet * 0.42).toFixed(2)}, P.y + ${(wet * 0.3).toFixed(2)} * vn(vec2(s.x * 2.3, 4.0)));
    tint = vec3((0.8 + 0.32 * h1(vec2(row, piece + 3.0))) * mix(1.0, mix(0.82, 1.12, w.grain) * w.dark, near(0.012)) * (0.7 + 0.55 * old) * (1.0 - 0.6 * max(seam, end) * n)); diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.17, 0.19, 0.13)), 0.8 * wet); bump = -0.012 * max(seam, end) * near(0.012); rough = 0.85 - 0.4 * wet;`;

/** Given `s` metres along and up the face, `P` metres on the house, `near(x)` 1 while a detail x metres wide shows. */
const PATTERN: Record<HousePattern, string> = {
  sawali: `vec2 q = s / 0.028, c = floor(q), f = fract(q); float over = step(mod(c.x + c.y * 2.0, 4.0), 1.5), id = over > 0.5 ? h1(vec2(floor(c.y), floor((c.x + 1.0) / 4.0))) : h1(vec2(floor(c.x), floor(c.y / 4.0) + 50.0)); float across = over > 0.5 ? f.y : f.x, edge = smoothstep(0.0, 0.2, min(across, 1.0 - across)), fine = vn(over > 0.5 ? s * vec2(40.0, 900.0) : s * vec2(900.0, 40.0));
    float n = near(0.017), age = fbm(s * 1.4 + 3.0); tint = vec3(mix(0.84, (0.52 + 0.48 * edge) * (0.74 + 0.42 * id) * (0.88 + 0.2 * fine), n) * (0.7 + 0.55 * age)); tint = mix(tint, tint * vec3(0.8, 0.84, 0.88), smoothstep(0.45, 0.7, age)); bump = 0.004 * edge * near(0.009) * (over > 0.5 ? 1.0 : 0.75); rough = 0.72;`,
  bamboo: `float seg = s.x / 0.31, node = min(fract(seg), 1.0 - fract(seg)) * 0.31, line = smoothstep(0.009, 0.002, node), fine = vn(s * vec2(16.0, 700.0)); tint = vec3((0.78 + 0.3 * vn(s * vec2(3.0, 30.0))) * (0.9 + 0.18 * fine * near(0.004)) * (1.0 - 0.5 * line * near(0.012)) * (0.88 + 0.2 * h1(vec2(floor(seg), 3.0)))); bump = 0.003 * smoothstep(0.02, 0.0, node) * near(0.02); rough = 0.48;`,
  thatch: `float a = vn(vec2(s.x * 95.0, s.y * 3.4)), b = vn(vec2(s.x * 260.0 + s.y * 9.0, s.y * 7.0)), c = vn(vec2(s.x * 28.0, s.y * 1.7)); float n = near(0.01), hair = mix(0.5, 0.6 * a + 0.4 * b, n), old = fbm(s * vec2(1.1, 0.8) + uSeed * 9.0), rot = smoothstep(0.55, 0.75, fbm(s * vec2(2.6, 0.9) + 20.0));
    tint = vec3((0.42 + 0.85 * hair) * (0.72 + 0.45 * c) * (0.72 + 0.5 * old)); tint = mix(tint, vec3(dot(tint, vec3(0.33))) * vec3(1.02, 1.0, 0.95), 0.45 * old); tint *= 1.0 - 0.35 * rot; bump = 0.02 * c * near(0.05) + 0.009 * hair * n; rough = 0.97;`,
  tiles: `float row = floor(s.y / 0.3), col = floor(s.x / 0.19), id = h1(vec2(row, col) + uSeed * 9.0), burn = fbm(s * 7.0), moss = smoothstep(0.52, 0.72, fbm(s * vec2(1.3, 1.0) + 31.0)) * smoothstep(0.35, 0.6, vn(s * 34.0)); tint = vec3(0.62 + 0.55 * id) * (0.72 + 0.5 * burn); tint *= mix(vec3(1.0), vec3(1.08, 0.98, 0.86), h1(vec2(col, row + 7.0))); diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.33, 0.35, 0.24)), 0.5 * moss); bump = 0.002 * burn * near(0.06) + 0.004 * moss * near(0.02); rough = 0.84;`,
  shingles: `float row = floor(s.y / 0.16), fy = fract(s.y / 0.16), off = h1(vec2(row, 1.0)) * 0.3, x = (s.x + off) / 0.15, col = floor(x), fx = fract(x), id = h1(vec2(col, row)); float n = near(0.05), gap = smoothstep(0.05, 0.0, min(fx, 1.0 - fx)), foot = smoothstep(0.16, 0.0, fy), grain = vn(vec2(s.x * 330.0, s.y * 14.0)), old = fbm(s * 1.1 + 5.0);
    tint = vec3((0.68 + 0.6 * mix(0.5, id, n)) * (0.8 + 0.36 * grain * near(0.006)) * (0.74 + 0.5 * old) * (1.0 - 0.6 * gap * n) * (1.0 - 0.45 * foot * n)); tint *= mix(vec3(0.95, 1.0, 1.06), vec3(1.1, 0.98, 0.84), id * n + 0.5 * (1.0 - n)); bump = (0.014 * (1.0 - fy) + 0.004 * id - 0.008 * gap) * n + 0.001 * grain * near(0.006); rough = 0.93;`,
  sheet: `float lap = fract(s.x / 0.78), sheet = h1(vec2(floor(s.x / 0.78), 2.0)), joint = smoothstep(0.02, 0.0, lap), run = vn(vec2(s.x * 14.0, s.y * 0.7)), eat = fbm(s * vec2(2.2, 1.1) + uSeed * 20.0), rust = smoothstep(0.42, 0.72, 0.5 * eat + 0.3 * run + 0.25 * sheet), nail = smoothstep(0.014, 0.008, length(vec2(fract(s.x / 0.255 + 0.5) - 0.5, fract(s.y / 0.62 + 0.5) - 0.5) * vec2(0.255, 0.62))) * near(0.02);
    tint = vec3((0.86 + 0.22 * sheet) * (0.84 + 0.26 * vn(s * vec2(5.0, 1.4))) * (1.0 - 0.4 * joint)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(srgb(vec3(0.36, 0.2, 0.12)), srgb(vec3(0.56, 0.33, 0.19)), vn(s * 26.0)), 0.8 * rust); tint *= 1.0 - 0.5 * nail; bump = 0.0012 * rust * vn(s * 90.0) * near(0.02) + 0.003 * nail; rough = mix(0.5, 0.92, rust);`,
  boards: `float row = floor(s.y / 0.135), fy = fract(s.y / 0.135), piece = floor(s.x / 2.7 + h1(vec2(row, 8.0))); Wood w = woodAt(vec2(s.x, (fy - 0.5) * 0.13), h1(vec2(row, piece))); float n = near(0.03), lap = smoothstep(0.14, 0.0, fy), end = smoothstep(0.004, 0.0, abs(fract(s.x / 2.7 + h1(vec2(row, 8.0))) - 0.5) * 2.7 - 0.0) * n, peel = smoothstep(0.62, 0.72, fbm(s * vec2(2.4, 9.0) + uSeed * 30.0) + 0.12 * smoothstep(0.7, 0.0, P.y) + 0.06 * w.grain);
    tint = vec3((0.9 + 0.16 * h1(vec2(row, piece + 3.0))) * mix(1.0, 0.9 + 0.14 * w.grain, near(0.006)) * (0.82 + 0.3 * fbm(s * 0.9)) * (1.0 - 0.62 * lap * n) * (1.0 - 0.5 * end)); diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.47, 0.43, 0.38)) * (0.65 + 0.6 * w.grain) * w.dark, 0.85 * peel * n); bump = (0.014 * (1.0 - fy) - 0.0008 * peel) * n + 0.0005 * w.grain * near(0.006); rough = mix(0.62, 0.9, peel);`,
  stucco: `float big = fbm(s * 0.8 + uSeed * 9.0), mid = fbm(s * 5.0), small = vn(s * 130.0), crack = smoothstep(0.006, 0.0, abs(fbm(s * 1.1 + 40.0) - 0.5)) * smoothstep(0.5, 0.62, big) * near(0.012), run = smoothstep(0.5, 0.85, vn(vec2(s.x * 9.0, s.y * 0.6))) * vn(vec2(s.x * 30.0, s.y * 1.3));
    tint = vec3((0.8 + 0.3 * big) * (0.9 + 0.18 * mid) * mix(1.0, 0.92 + 0.16 * small, near(0.008)) * (1.0 - 0.28 * run) * (1.0 - 0.5 * crack)); bump = 0.0035 * mid * near(0.12) + 0.0009 * small * near(0.008) - 0.002 * crack; rough = 0.9;`,
  masonry: `float row = floor(s.y / 0.2 + 0.25 * (vn(vec2(s.x * 0.8, 4.0)) - 0.5)); vec2 q = vec2(s.x / (0.3 + 0.14 * h1(vec2(row, 5.0))) + h1(vec2(row, 2.0)), s.y / 0.2 + 0.25 * (vn(vec2(s.x * 0.8, 4.0)) - 0.5)); q += 0.12 * (vec2(vn(s * 9.0), vn(s * 9.0 + 7.0)) - 0.5); vec2 id = floor(q), f = min(fract(q), 1.0 - fract(q)) * vec2(0.36, 0.2); float n = near(0.05), joint = smoothstep(0.02, 0.006, min(f.x, f.y)), one = h1(id), mid = fbm(s * 8.0), small = vn(s * 75.0);
    tint = vec3(mix(0.95, 0.62 + 0.6 * one, n) * (0.7 + 0.5 * mid) * mix(1.0, 0.8 + 0.36 * small, near(0.014))); tint *= mix(vec3(1.08, 1.0, 0.88), vec3(0.93, 0.98, 1.05), h1(id + 9.0)); tint = mix(tint, vec3(0.72 + 0.3 * mid) * vec3(1.05, 1.0, 0.92), joint * n); bump = (0.016 * (1.0 - joint) + 0.008 * mid) * n + 0.002 * small * near(0.014); rough = 0.93;`,
  adobe: `float big = fbm(s * 0.9 + 3.0), mid = fbm(s * 4.0 + uSeed * 9.0), small = vn(s * 90.0), straw = smoothstep(0.86, 0.95, vn(mat2(0.8, 0.6, -0.6, 0.8) * s * vec2(30.0, 330.0))) * near(0.005), crack = smoothstep(0.007, 0.0, abs(fbm(s * 1.5 + 11.0) - 0.5)) * near(0.014), lost = smoothstep(0.6, 0.66, fbm(s * 0.75 + 60.0)); vec2 q = vec2(s.x / 0.38 + 0.5 * mod(floor(s.y / 0.13), 2.0), s.y / 0.13); vec2 g = min(fract(q), 1.0 - fract(q)) * vec2(0.38, 0.13); float joint = smoothstep(0.014, 0.004, min(g.x, g.y)) * lost;
    tint = vec3((0.76 + 0.36 * big) * (0.84 + 0.28 * mid) * mix(1.0, 0.9 + 0.2 * small, near(0.012)) * (1.0 + 0.3 * straw) * (1.0 - 0.4 * crack) * (1.0 - 0.16 * lost) * (1.0 - 0.35 * joint)); bump = 0.014 * mid * near(0.2) + 0.0014 * small * near(0.012) - 0.003 * crack - 0.01 * lost - 0.006 * joint; rough = 0.96;`,
  timber: `Wood w = woodAt(s, vTone + uSeed); float n = near(0.006), old = f3(P * 1.7); tint = vec3(mix(1.0, mix(0.74, 1.2, w.grain) * mix(0.86, 1.08, w.fine) * w.dark, n) * (0.76 + 0.44 * old)); bump = (0.0009 * w.grain + 0.0004 * w.fine) * n; rough = 0.72 - 0.08 * w.grain;`,
  iron: `float spot = f3(P * 15.0), rust = smoothstep(0.56, 0.74, spot); tint = vec3(0.8 + 0.35 * f3(P * 6.0)); diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.38, 0.23, 0.15)), 0.6 * rust); rough = mix(0.5, 0.9, rust);`,
  capiz: `vec2 c = floor(s / 0.13); float id = h1(c + 3.0), swirl = fbm(s * 22.0 + id * 30.0); tint = vec3((0.72 + 0.34 * id) * (0.82 + 0.3 * swirl)); tint *= mix(vec3(1.0, 0.98, 0.93), vec3(0.93, 0.99, 1.03), swirl); glow = vec3(1.0, 0.74, 0.42) * (0.42 + 0.26 * id) * (0.75 + 0.5 * swirl); rough = 0.34;`,
  // A lamplit or dark room: curtains at the sides, a brighter wall behind, a shelf or two.
  room: `float side = abs(s.x - 0.5) * 2.0, fold = 0.5 + 0.5 * sin(s.x * 74.0 + 3.0 * vn(vec2(s.x * 8.0, s.y * 2.0))), curtain = smoothstep(0.5 + 0.1 * s.y, 0.56 + 0.1 * s.y, side), lamp = exp(-3.2 * length((s - vec2(0.36 + 0.3 * vTone, 0.74)) * vec2(1.0, 1.1))), low = smoothstep(0.34, 0.3, s.y) * step(0.3, fract(s.x * 2.0 + vTone));
    vec3 wall = mix(vec3(0.46, 0.25, 0.11), vec3(1.0, 0.68, 0.34), lamp) * (1.0 - 0.6 * low); diffuseColor.rgb = mix(vec3(0.012, 0.014, 0.018) * (1.0 + 0.8 * s.y), vec3(0.16, 0.15, 0.135) * (0.45 + 0.6 * fold), curtain); glow = mix(wall * 0.8, vec3(0.86, 0.55, 0.28) * (0.42 + 0.4 * fold) * (0.6 + 0.5 * lamp), curtain); rough = 0.95;`,
  glass: `tint = vec3(1.0); rough = 0.06 + 0.1 * fbm(s * 5.0); bump = 0.0012 * fbm(s * 2.6);`,
  cloth: `float n = near(0.008); vec2 q = s / 0.013, c = floor(q), f = abs(fract(q) - 0.5); float yarn = mix(0.5, h1(c), 1.0), over = step(0.5, fract((c.x + c.y) * 0.5)), hill = 1.0 - 2.0 * (over > 0.5 ? f.y : f.x), worn = fbm(s * 1.6 + uSeed * 9.0); tint = vec3(mix(0.9, (0.7 + 0.36 * hill) * (0.84 + 0.32 * yarn), n) * (0.84 + 0.32 * worn)); bump = 0.002 * hill * n + 0.006 * fbm(s * 3.0); rough = 0.94;`,
  linen: `float a = fbm(s * vec2(2.4, 1.5) + uSeed * 9.0), b = fbm(s * vec2(5.0, 3.4) + 20.0), fold = 1.0 - abs(2.0 * a - 1.0), small = 1.0 - abs(2.0 * b - 1.0); tint = vec3((0.86 + 0.16 * fold) * (0.95 + 0.07 * vn(s * 260.0) * near(0.006))); bump = 0.03 * fold * fold + 0.008 * small; rough = 0.92;`,
  plaster: `float big = fbm(s * 0.45 + uSeed * 9.0), roll = fbm(s * vec2(26.0, 20.0)), mark = smoothstep(0.62, 0.8, fbm(s * 1.7 + 30.0)); tint = vec3((0.95 + 0.08 * big) * (0.985 + 0.03 * roll * near(0.03)) * (1.0 - 0.02 * mark)); bump = 0.0016 * roll * near(0.03) + 0.004 * fbm(s * 1.2); rough = 0.92;`,
  paint: `float brush = vn(s * vec2(5.0, 170.0)), old = f3(P * 0.9); tint = vec3((0.95 + 0.05 * brush * near(0.008)) * (0.94 + 0.1 * old)); bump = 0.0004 * brush * near(0.008); rough = 0.46 + 0.12 * old;`,
  enamel: `float smear = f3(P * vec3(2.0, 1.2, 2.0)); tint = vec3(0.96 + 0.06 * smear); bump = 0.0006 * fbm(s * 14.0); rough = 0.2 + 0.14 * smear;`,
  steel: `float line = vn(s * vec2(3.0, 420.0)); tint = vec3(0.82 + 0.26 * line * near(0.004) + 0.1 * f3(P * 2.0)); rough = 0.3 + 0.16 * line;`,
  marble: `float drift = fbm(s * 1.3 + uSeed * 9.0), vein = pow(1.0 - abs(2.0 * fbm(s * vec2(1.7, 2.6) + 3.0 * drift) - 1.0), 14.0), speck = vn(s * 160.0); tint = vec3((0.92 + 0.1 * drift) * (0.96 + 0.06 * speck * near(0.008)) * (1.0 - 0.34 * vein)); rough = 0.2 + 0.1 * drift;`,
  leaf: `float mid = smoothstep(0.012, 0.003, abs(s.x)), side = abs(fract((s.y + abs(s.x) * 0.9) * 16.0) - 0.5), vein = smoothstep(0.12, 0.02, side) * near(0.02), blot = fbm(s * 14.0 + vTone * 30.0); tint = vec3(0.74 + 0.46 * blot) * mix(vec3(1.0), vec3(1.3, 1.22, 0.9), 0.6 * mid + 0.22 * vein); tint *= mix(vec3(1.0), vec3(1.16, 1.06, 0.66), smoothstep(0.35, 0.9, blot) * 0.4); bump = 0.002 * (mid + 0.5 * vein); rough = 0.46;`,
  clay: `float a = f3(P * 6.0), ring = vn(vec2(P.y * 90.0, 2.0)), salt = smoothstep(0.55, 0.8, f3(P * 4.0 + 9.0)) * smoothstep(0.35, 0.0, P.y); tint = vec3((0.8 + 0.34 * a) * (0.94 + 0.1 * ring * near(0.02))); tint = mix(tint, vec3(1.25, 1.3, 1.35), 0.3 * salt); bump = 0.0012 * ring * near(0.02); rough = 0.9;`,
  shade: `float yarn = vn(s * vec2(420.0, 60.0)) * 0.5 + vn(s * vec2(60.0, 420.0)) * 0.5; tint = vec3(0.9 + 0.16 * yarn * near(0.006)); glow = diffuseColor.rgb * vec3(1.0, 0.72, 0.42) * (0.85 + 0.45 * smoothstep(0.42, 0.0, abs(s.y - 0.16))) * (0.94 + 0.08 * yarn); rough = 0.95;`,
  // `s` is measured from the middle of the rug and vTone carries nothing: rows of knots in a repeating diamond.
  pile: `vec2 g = floor(s / 0.024); vec2 d = abs(fract(g * 0.024 / vec2(0.62, 0.5) + 0.5) - 0.5); float gem = d.x + d.y, ring = step(0.2, gem) * step(gem, 0.27) + step(gem, 0.09), row = step(0.44, gem) * step(gem, 0.49), n = near(0.02), knot = h1(g), worn = fbm(s * 1.4 + 6.0), tuft = vn(s * 190.0);
    tint = mix(vec3(1.0), vec3(0.5, 0.46, 0.48), 0.75 * ring) * mix(vec3(1.0), vec3(1.35, 1.3, 1.16), 0.5 * row) * (mix(1.0, 0.82 + 0.34 * knot, n) * (0.78 + 0.4 * worn) * mix(1.0, 0.86 + 0.24 * tuft, near(0.006))); bump = 0.004 * tuft * near(0.006) + 0.004 * knot * n; rough = 0.98;`,
  slats: `float every = 0.078, row = floor(s.y / every), f = abs(fract(s.y / every) - 0.5) * 2.0, gap = smoothstep(0.86, 0.97, f), id = h1(vec2(row, 4.0)), seg = s.x / 0.42 + id * 9.0, node = min(fract(seg), 1.0 - fract(seg)) * 0.42, line = smoothstep(0.012, 0.003, node), n = near(0.028), fine = vn(s * vec2(12.0, 620.0));
    tint = vec3((0.74 + 0.42 * id) * (0.9 + 0.16 * fine * near(0.005)) * (0.8 + 0.34 * fbm(s * 0.9)) * (1.0 - 0.4 * line * n) * (1.0 - 0.85 * gap * n)); bump = 0.007 * sqrt(max(0.0, 1.0 - f * f)) * near(0.012); rough = 0.5;`,
  paper: `float leafs = vn(s * vec2(700.0, 3.0)); tint = vec3(0.84 + 0.2 * leafs * near(0.003)); rough = 0.95;`,
  // `s.x` counts ribs of 0.08, with a crest at each whole one.
  cactus: `float crest = abs(fract(s.x / 0.08 + 0.5) - 0.5) * 2.0, old = f3(P * 2.3 + 5.0), fine = vn(s * vec2(60.0, 240.0)), dot_ = length(vec2(crest * 0.04, (fract(s.y / 0.075) - 0.5) * 0.075)), tuft = smoothstep(0.011, 0.005, dot_) * near(0.016), scar = smoothstep(0.62, 0.7, fbm(s * vec2(9.0, 7.0) + 13.0)), cork = smoothstep(0.75, 0.1, P.y + 0.5 * (fbm(s * 6.0) - 0.5));
    tint = mix(vec3(1.22, 1.16, 1.02), vec3(0.5, 0.6, 0.5), smoothstep(0.1, 1.0, crest)) * (0.78 + 0.44 * old) * (0.95 + 0.1 * fine * near(0.01)); diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.5, 0.42, 0.3)), 0.4 * scar * near(0.05) + 0.7 * cork); diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.66, 0.6, 0.46)), 0.8 * tuft); bump = 0.004 * tuft + 0.0012 * fine * near(0.01); rough = 0.68;`,
  spine: `rough = 0.6;`,
  rock: `float big = f3(P * 1.6 + uSeed * 9.0), mid = f3(P * 6.0), grit = f3(P * 46.0), bed = f3(vec3(P.x * 0.7, P.y * 11.0 + 1.2 * f3(P * 1.3), P.z * 0.7)), fine = f3(vec3(P.x * 2.0, P.y * 46.0, P.z * 2.0)), crack = smoothstep(0.03, 0.0, abs(f3(P * vec3(2.4, 3.6, 2.4) + 17.0) - 0.5)) * smoothstep(0.42, 0.62, mid); float n = near(0.03);
    tint = vec3((0.62 + 0.6 * bed) * (0.76 + 0.44 * big) * mix(1.0, 0.8 + 0.4 * grit, n) * (0.93 + 0.14 * fine * near(0.04)) * (1.0 - 0.24 * crack)); tint *= mix(vec3(1.08, 0.97, 0.86), vec3(0.92, 0.98, 1.04), f3(P * 3.0 + 40.0)); tint *= mix(0.7, 1.0, smoothstep(0.0, 0.16, P.y)); bump = 0.022 * mid * near(0.2) + 0.012 * bed * near(0.1) + 0.0035 * grit * n - 0.005 * crack * near(0.05); rough = 0.95;`,
  // Paint under lacquer: fine flakes, and road dust low down.
  carpaint: `float flake = h1(floor(s * 900.0)), wave = f3(P * 1.7), dust = smoothstep(0.62, 0.22, P.y) * (0.5 + 0.7 * f3(P * 7.0)); tint = vec3((0.97 + 0.06 * wave) * (1.0 + 0.14 * (flake - 0.5) * near(0.003))); diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.5, 0.45, 0.38)), 0.3 * dust); rough = 0.34 + 0.45 * dust;`,
  rubber: `float a = f3(P * 9.0), dust = f3(P * 2.6 + 4.0); tint = vec3(0.85 + 0.3 * a); diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.4, 0.37, 0.33)), 0.16 * dust); rough = 0.86;`,
  // Cabin windows, marked by their tone, glow softly when the lamps are on.
  tint: `glow = vec3(1.0, 0.66, 0.3) * 0.13 * smoothstep(0.4, 1.0, uLit) * step(1.5, vTone); rough = 0.04 + 0.05 * f3(P * 3.0);`,
  // Lamps: a clear cover over a bright bowl, cut into flutes.
  lamp: `float cut = 0.5 + 0.5 * sin(s.x * 260.0), bowl = 0.5 + 0.5 * sin(s.y * 34.0 + 1.0); tint = vec3(0.72 + 0.34 * cut * bowl); glow = vec3(1.0, 0.93, 0.78) * (0.7 + 0.5 * bowl); rough = 0.06;`,
  tail: `vec2 q = abs(fract(s * 46.0) - 0.5); tint = vec3(0.7 + 0.5 * smoothstep(0.5, 0.1, max(q.x, q.y)) * near(0.02)); glow = diffuseColor.rgb * 1.3; rough = 0.1;`,
  // Sheet metal in long riveted panels under satin paint, with thin streaks of grime running back.
  airframe: `float seam = fract(P.x / 0.31), edge = min(seam, 1.0 - seam) * 0.31, line = smoothstep(0.0035, 0.001, edge) * near(0.02), streak = vn(vec2(P.x * 1.6, P.y * 60.0 + P.z * 40.0)); tint = vec3((1.0 - 0.22 * line) * (0.95 + 0.07 * f3(P * 2.0)) * (1.0 - 0.07 * streak * streak)); rough = 0.3 + 0.12 * streak;`,
  warpaint: `float seam = fract(P.x / 0.23), edge = min(seam, 1.0 - seam) * 0.23, line = smoothstep(0.0035, 0.001, edge) * near(0.02), a = f3(P * vec3(1.5, 1.5, 2.2) + 3.0), streak = vn(vec2(P.x * 2.0, P.z * 55.0 + P.y * 40.0)); tint = vec3(mix(0.8, 1.1, smoothstep(0.46, 0.52, a)) * (1.0 - 0.3 * line) * (1.0 - 0.14 * streak * streak)); rough = 0.52 + 0.14 * streak;`,
  // Small windows, dark by day and lit from inside at night.
  cabin: `glow = vec3(1.0, 0.82, 0.55) * 0.75 * smoothstep(0.4, 1.0, uLit); rough = 0.12;`,
  // Broken stone round the sleepers, rusty along the rails.
  ballast: `vec4 a = stones(P.xz * 15.0, 0.95), b2 = stones(P.xz * 21.0 + 7.3, 0.9); float n = near(0.05), pick = mix(b2.w, a.w, a.z), cover = max(a.z, b2.z * 0.8); float rust = smoothstep(0.2, 0.0, abs(abs(P.z) - 0.43)); tint = vec3(mix(0.85, mix(0.35, 0.72 + 0.6 * pick, cover), n)); tint = mix(tint, tint * vec3(1.05, 0.82, 0.64), 0.55 * rust); bump = cover * 0.02 * n; rough = 0.95;`,
  hullwood: planked(0.2, 0.55),
  boatwood: planked(0.11, 0.16),
  // Welded plates, with rust run down from the seams and along the waterline.
  hullsteel: `vec2 q = s / vec2(1.3, 0.55), f = fract(q); float n = near(0.03), w = max(0.008, px * 0.9), seam = max(smoothstep(w * 1.6, 0.0, min(f.x, 1.0 - f.x) * 1.3), smoothstep(w * 1.6, 0.0, min(f.y, 1.0 - f.y) * 0.55)) * min(1.0, 0.012 / w), run = smoothstep(0.7, 0.95, vn(vec2(s.x * 7.0, s.y * 0.35 + 2.0))) * smoothstep(0.35, 0.8, fbm3(vec2(s.x * 0.9, s.y * 0.6))), dent = f3(P * 1.3);
    tint = vec3((0.9 + 0.18 * dent) * (1.0 - 0.16 * seam * n)); diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.42, 0.25, 0.15)), 0.42 * run); bump = 0.004 * seam * near(0.012) + 0.006 * dent; rough = 0.42 + 0.3 * run;`,
  // Sailcloth in sewn strips, stained and creased.
  canvas: `float strip = fract(s.x / 0.58), seam = smoothstep(0.03, 0.01, min(strip, 1.0 - strip)) * near(0.03), stain = fbm(s * 0.7), crease = fbm(vec2(s.x * 1.7 + s.y * 0.5, s.y * 0.6 + 7.0)); tint = vec3((0.8 + 0.3 * stain) * (0.9 + 0.2 * crease) * (1.0 - 0.16 * seam)); tint = mix(tint, tint * vec3(1.02, 0.95, 0.82), 0.6 * stain); bump = 0.05 * crease + 0.004 * seam; glow = diffuseColor.rgb * 0.05; rough = 0.95;`,
  // A liner's side: rows of balconies with glass doors behind them, some lit at night.
  decks: `vec2 c = vec2(0.34, 0.36), q = s / c, id = floor(q), f = fract(q); float n = near(0.12), door = step(0.1, f.x) * step(f.x, 0.9) * step(0.34, f.y) * step(f.y, 0.84), low = step(0.1, f.x) * step(f.x, 0.9) * step(0.08, f.y) * step(f.y, 0.34), r = h1(id + 5.0);
    float dark = mix(0.44, 0.82 * door + 0.38 * low, n); diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.16, 0.22, 0.27)) * (0.6 + 0.8 * r), dark); glow = vec3(1.0, 0.6, 0.24) * smoothstep(0.4, 1.0, uLit) * mix(0.09, 0.3 * door * step(0.42, r), n); rough = mix(0.5, 0.15, door);`,
  // Broken water along a hull: `s.y` runs from the side, 0, outwards, 1.
  foam: `float f = fbm(s * vec2(1.6, 2.6)), g = vn(s * vec2(9.0, 13.0)); diffuseColor.a = smoothstep(0.42, 0.95, 0.62 * f + 0.4 * g + 0.75 * (1.0 - s.y) - 0.25) * smoothstep(1.0, 0.3, s.y) * 0.62; rough = 0.9;`,
  // Moulded plastic: a fine grain, rubbed a little darker low down.
  panel: `float grain = vn(s * 190.0), big = fbm(s * 1.1); tint = vec3((0.95 + 0.08 * big) * (0.985 + 0.03 * grain * near(0.005))); bump = 0.0007 * grain * near(0.006); rough = 0.58 + 0.1 * big;`,
  leather: `float cell = vn(s * 130.0) * 0.6 + vn(s * 310.0) * 0.4, fold = fbm(s * vec2(4.0, 7.0)), worn = smoothstep(0.5, 0.8, fbm(s * 1.6 + 4.0)); tint = vec3((0.84 + 0.26 * fold) * mix(1.0, 0.86 + 0.24 * cell, near(0.007))); tint = mix(tint, tint * 1.14, 0.5 * worn); bump = 0.0016 * cell * near(0.008) + 0.006 * fold; rough = 0.52 - 0.1 * worn;`,
  carpet: `float tuft = vn(s * 150.0), big = fbm(s * 0.9); tint = vec3((0.8 + 0.3 * big) * mix(1.0, 0.68 + 0.6 * tuft, near(0.007))); bump = 0.003 * tuft * near(0.008); rough = 0.98;`,
  // Woven seat cloth with a small repeated figure.
  moquette: `vec2 q = s / 0.12; q.x += 0.5 * mod(floor(q.y), 2.0); vec2 f = fract(q) - 0.5, id = floor(q); float n = near(0.03), d = abs(f.x) + abs(f.y), figure = smoothstep(0.36, 0.3, d) - 0.75 * smoothstep(0.2, 0.15, d), dot_ = smoothstep(0.09, 0.05, length(abs(f) - 0.42)), pile = vn(s * 240.0), wear = fbm(s * 1.7);
    vec3 pale = mix(diffuseColor.rgb, vec3(0.62, 0.66, 0.68), 0.42), warm = srgb(vec3(0.72, 0.42, 0.2)); diffuseColor.rgb = mix(mix(diffuseColor.rgb, pale, figure * mix(0.4, 0.8, n) * step(0.0, 1.0)), warm, dot_ * 0.75 * n); tint = vec3((0.84 + 0.26 * wear) * mix(1.0, 0.8 + 0.4 * pile, near(0.005))); bump = 0.0016 * pile * near(0.006); rough = 0.95;`,
  // Hard-wearing floor with flecks, scuffed along the way people walk.
  vinyl: `vec2 q = s * 26.0, id = floor(q); float r = h1(id), fleck = smoothstep(0.24, 0.12, length(fract(q) - 0.5 - 0.3 * (h2(id) - 0.5))) * step(0.55, r) * near(0.03), scuff = fbm(vec2(s.x * 3.0, s.y * 0.7)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(r > 0.8 ? 0.5 : 0.02), fleck * 0.45); tint = vec3(0.8 + 0.34 * scuff); rough = 0.5 + 0.3 * scuff;`,
  strip: `glow = diffuseColor.rgb * 0.95; rough = 0.5;`,
  // Lamps in a grid: arrows pointing the way.
  leds: `vec2 q = s / 0.02, id = floor(q), f = fract(q) - 0.5; float dot_ = smoothstep(0.42, 0.25, length(f)), cy = abs(id.y - 4.5), word = step(cy, 3.6) * step(abs(mod(id.x, 14.0) - 8.0 + cy), 1.1); diffuseColor.rgb = mix(vec3(0.012), diffuseColor.rgb, dot_ * word); glow = diffuseColor.rgb * 1.1; rough = 0.4;`,
  // Thick rough-cast plate in broken bands of paint, dusty low down and rubbed bare in spots.
  armour: `float a = f3(P * vec3(0.8, 1.1, 0.95) + 3.0), c = f3(P * vec3(0.95, 1.2, 0.8) + 11.0), pit = fbm(s * 30.0), streak = vn(vec2(s.x * 16.0, s.y * 0.8)), dust = smoothstep(1.5, 0.35, P.y + 0.7 * (f3(P * 2.1) - 0.5)), chip = smoothstep(0.7, 0.74, f3(P * 11.0)) * near(0.04);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.4, 0.42, 0.42), smoothstep(0.52, 0.535, a)); diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.36, 0.28, 0.2)), 0.85 * smoothstep(0.56, 0.575, c)); diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.24, 0.23, 0.22)), 0.7 * chip); diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.5, 0.44, 0.35)), 0.55 * dust * (0.5 + 0.5 * vn(s * 7.0)) + 0.07);
    tint = vec3((0.9 + 0.2 * f3(P * 1.7)) * (1.0 - 0.16 * streak * streak)); bump = 0.0022 * pit * near(0.03); rough = 0.8 + 0.12 * dust;`,
  // Crinkled foil: many small flat facets, each catching the light its own way.
  goldfoil: `vec2 q = s * 9.0 + 0.8 * vec2(vn(s * 5.0), vn(s * 5.0 + 7.0)); float fold = abs(vn(q) - 0.5) + 0.6 * abs(vn(q * 2.3 + 4.0) - 0.5) + 0.3 * abs(vn(q * 5.1 + 9.0) - 0.5) * near(0.02); tint = vec3(0.95 + 0.9 * fold); bump = 0.02 * fold; rough = 0.2 + 0.14 * vn(q * 1.7);`,
  // Solar cells with cut corners, thin silver lines and a gap between them.
  solar: `vec2 q = s / 0.068, id = floor(q), f = abs(fract(q) - 0.5); float n = near(0.02), e = max(max(f.x, f.y), (f.x + f.y) * 0.72), gap = smoothstep(0.455, 0.485, e) * n, bar = smoothstep(0.03, 0.012, abs(f.x - 0.2)) * near(0.006), sheen = h1(id); diffuseColor.rgb = mix(diffuseColor.rgb * (0.8 + 0.5 * sheen), vec3(0.42, 0.44, 0.46), max(gap * 0.7, bar * 0.5)); tint = vec3(1.0); rough = 0.66;`,
  container: `float rib = sin(s.x * 90.0), n = near(0.035), wear = f3(P * 1.9), run = smoothstep(0.68, 0.95, vn(vec2(s.x * 12.0, s.y * 1.5))); tint = vec3((1.0 + 0.17 * rib * n) * (0.78 + 0.4 * wear)); diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.38, 0.24, 0.16)), 0.35 * run); rough = 0.62;`,
  // Petals: fine lines from the root, paler at the tip.
  petal: `float ray = vn(vec2(s.x * 900.0, s.y * 14.0)), root = smoothstep(0.045, 0.0, s.y), tip = smoothstep(0.06, 0.13, s.y); tint = vec3((0.9 + 0.2 * ray * near(0.004)) * (0.92 + 0.16 * tip)) * mix(vec3(1.0), vec3(0.72, 0.6, 0.62), 0.7 * root); glow = vec3(0.0); rough = 0.8;`,
  // `s.x` counts ribs, with a groove at each whole one.
  pumpkin: `float rib = abs(fract(s.x) - 0.5) * 2.0, mottle = f3(P * 13.0 + uSeed * 9.0), fleck = smoothstep(0.62, 0.8, f3(P * 85.0)) * near(0.01), line = vn(vec2(s.x * 26.0, s.y * 5.0)), scar = smoothstep(0.7, 0.76, fbm(vec2(s.x * 1.4, s.y * 15.0) + uSeed * 7.0)); tint = mix(vec3(1.08, 1.03, 0.98), vec3(0.72, 0.6, 0.5), rib * rib * rib) * (0.82 + 0.34 * mottle) * (0.94 + 0.1 * line);
    diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.8, 0.62, 0.38)), 0.35 * fleck + 0.5 * scar * near(0.03)); diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.42, 0.4, 0.16)), 0.45 * smoothstep(0.34, 0.41, P.y)); bump = 0.0016 * mottle + 0.0006 * line * near(0.01); rough = 0.4 + 0.2 * mottle;`,
  // Outdoor paint on boards: lifting along the grain, muddy at the foot.
  oldpaint: `Wood w = woodAt(s, vTone + uSeed); float n = near(0.012), wear = 0.55 * fbm(s * vec2(3.0, 26.0) + vTone * 40.0) + 0.45 * fbm(s * 5.0 + vTone * 9.0), foot = smoothstep(0.34, 0.0, P.y), peel = smoothstep(0.585, 0.625, wear + 0.13 * foot), rim = smoothstep(0.56, 0.585, wear + 0.13 * foot) * (1.0 - peel); vec3 bare = srgb(vec3(0.5, 0.45, 0.39)) * (0.6 + 0.6 * w.grain) * w.dark;
    tint = vec3((0.9 + 0.12 * fbm(s * 1.7)) * (0.96 + 0.06 * w.grain * n) * (1.0 - 0.18 * rim * n)); diffuseColor.rgb = mix(diffuseColor.rgb, bare, 0.9 * peel * mix(0.5, 1.0, n)); diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.42, 0.36, 0.26)), 0.45 * foot * vn(P.xy * vec2(24.0, 9.0))); bump = 0.0007 * (1.0 - peel) * n + 0.0004 * w.grain * n; rough = 0.66 + 0.2 * peel;`,
  // Zinc in large dull crystals, stained and dented with use.
  galvanised: `vec2 q = s * 26.0, id = floor(q); float best = 9.0, who = 0.0; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 c = id + vec2(float(i), float(j)); float l = length(q - c - h2(c)); if (l < best) { best = l; who = h1(c + 4.0); } } float n = near(0.03), run = smoothstep(0.62, 0.9, vn(vec2(s.x * 16.0, s.y * 1.3))), rust = smoothstep(0.6, 0.74, f3(P * 5.0 + uSeed * 9.0) + 0.2 * smoothstep(0.16, 0.0, P.y));
    tint = vec3(mix(1.0, 0.84 + 0.32 * who, n) * (0.84 + 0.24 * f3(P * 2.4)) * (1.0 - 0.16 * run)); diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.42, 0.26, 0.17)), 0.55 * rust); bump = 0.003 * f3(P * 4.0); rough = mix(0.36 + 0.2 * who * n, 0.85, rust);`,
  globe: `tint = vec3(0.98); glow = vec3(1.0, 0.8, 0.5) * 0.7; rough = 0.35;`,
  // A wall of windows, one bay of 0.42 to a floor of 0.62: sills, frames, blinds and rain marks; some rooms are lit at night.
  facade: `vec2 c = vec2(0.42, 0.62), q = s / c, id = floor(q), f = fract(q); float n = near(0.3), fine = near(0.05), r = h1(id + floor(vTone * 90.0)), r2 = h1(id * 1.7 + 11.0), open = smoothstep(0.17, 0.19, f.x) * smoothstep(0.83, 0.81, f.x) * smoothstep(0.22, 0.24, f.y) * smoothstep(0.84, 0.82, f.y), bar = smoothstep(0.03, 0.015, abs(f.x - 0.5)) + smoothstep(0.02, 0.01, abs(f.y - 0.62)) + smoothstep(0.21, 0.2, f.x) + smoothstep(0.79, 0.8, f.x), sill = smoothstep(0.03, 0.01, abs(f.y - 0.205)) * smoothstep(0.13, 0.15, f.x) * smoothstep(0.87, 0.85, f.x), head = smoothstep(0.62, 0.83, f.y), run = vn(vec2(s.x * 22.0, s.y * 0.8)) * smoothstep(0.24, 0.0, f.y) * open;
    float blind = step(0.55, r2) * step(0.84 - 0.5 * h1(id + 31.0), f.y), pane = open * (1.0 - 0.75 * min(1.0, bar) * fine), stain = fbm(s * vec2(0.9, 0.35) + vTone * 20.0), streak = smoothstep(0.55, 0.9, vn(vec2(s.x * 9.0, s.y * 0.4))); vec3 glassy = srgb(mix(vec3(0.15, 0.2, 0.25), vec3(0.36, 0.44, 0.5), r * 0.7 + 0.3 * f.y)); glassy = mix(glassy, srgb(vec3(0.72, 0.69, 0.62)), blind * 0.8); glassy *= 1.0 - 0.45 * head;
    tint = vec3((0.78 + 0.34 * stain) * (1.0 - 0.12 * streak)); diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 + 0.16 * sill * n) * (1.0 - 0.3 * smoothstep(0.2, 0.12, f.y) * smoothstep(0.06, 0.18, f.y) * n), glassy, mix(0.36, pane, n)); bump = 0.05 * (1.0 - open) * near(0.1) + 0.02 * sill * near(0.06); rough = mix(0.85, 0.12, pane * n);
    glow = mix(vec3(1.0, 0.72, 0.4), vec3(0.86, 0.92, 1.0), step(0.8, r2)) * (0.45 + 0.5 * r2) * mix(0.13, 0.85 * pane * step(0.66, r) * (1.0 - 0.45 * blind), n);`,
  // Glass from floor to floor, in thin metal frames. Each pane sits a hair out of true.
  curtain: `vec2 c = vec2(0.36, 0.62), q = s / c, id = floor(q), f = fract(q); float n = near(0.25), r = h1(id + floor(vTone * 90.0)), r2 = h1(id * 1.7 + 11.0), low = step(f.y, 0.24), frame_ = max(max(smoothstep(0.045, 0.03, f.x), smoothstep(0.955, 0.97, f.x)), max(smoothstep(0.03, 0.018, f.y), smoothstep(0.016, 0.008, abs(f.y - 0.24)))), up = smoothstep(0.0, 9.0, P.y);
    vec3 pane = diffuseColor.rgb * (0.62 + 0.5 * r) * mix(1.0, 0.62, low) + vec3(0.05, 0.075, 0.1) * up; diffuseColor.rgb = mix(pane, srgb(vec3(0.62, 0.64, 0.66)), frame_ * mix(0.0, 0.8, n)); tint = vec3(0.94 + 0.1 * fbm(s * 0.5)); bump = 0.012 * (r - 0.5) * f.x * near(0.1) + 0.01 * frame_ * near(0.05); rough = mix(0.1 + 0.08 * r2, 0.45, frame_ * n);
    glow = mix(vec3(1.0, 0.8, 0.52), vec3(0.8, 0.9, 1.0), step(0.55, r2)) * (0.3 + 0.5 * r2) * mix(0.14, (1.0 - low) * (1.0 - frame_) * 0.8 * step(0.64, h1(vec2(floor(id.x / 3.0), id.y) + 5.0) * 0.6 + 0.4 * r), n);`,
  // Felt laid in strips, patched, with dried puddles.
  roofing: `float strip = fract(s.x / 0.5), lap = smoothstep(0.03, 0.0, strip) * near(0.06), pond = smoothstep(0.5, 0.56, fbm(s * 0.9 + vTone * 30.0)), edge = pond * (1.0 - smoothstep(0.56, 0.6, fbm(s * 0.9 + vTone * 30.0))), patch_ = step(0.86, h1(floor(s / vec2(0.7, 0.55)) + vTone * 40.0)), grit = vn(s * 120.0); tint = vec3((0.84 + 0.24 * fbm(s * 2.6)) * (1.0 - 0.22 * pond) * (1.0 + 0.22 * edge) * (1.0 - 0.18 * patch_) * (1.0 - 0.3 * lap) * (0.92 + 0.16 * grit * near(0.01))); bump = 0.004 * lap; rough = mix(0.95, 0.6, pond);`,
  chrome: `tint = vec3(0.94 + 0.08 * f3(P * 5.0)); rough = 0.07 + 0.08 * f3(P * 4.0 + 7.0);`,
  wax: `float a = f3(P * 30.0); tint = vec3(0.92 + 0.12 * a); glow = vec3(0.9, 0.5, 0.18) * 0.3 * smoothstep(0.55, 0.72, P.y); rough = 0.42;`,
  crystal: `float cut = h1(floor(s * 90.0) + 3.0); tint = vec3(0.7 + 0.5 * cut); glow = vec3(1.0, 0.82, 0.56) * (0.05 + 0.35 * cut * cut); rough = 0.05;`,
  // Painted concrete blocks: joints show through thick old paint, chipped here and there.
  blocks: `float row = floor(s.y / 0.3), x = s.x / 0.6 + 0.5 * mod(row, 2.0); vec2 f = abs(fract(vec2(x, s.y / 0.3)) - 0.5) * vec2(0.6, 0.3), id = vec2(floor(x), row); float edge = min(0.3 - f.x, 0.15 - f.y), joint = smoothstep(0.013, 0.004, edge) * near(0.05), grit = fbm(s * 60.0), big = fbm(s * 0.6 + uSeed * 9.0), chip = smoothstep(0.7, 0.74, fbm(s * 5.0 + 21.0) + 0.05 * joint), run = smoothstep(0.62, 0.9, vn(vec2(s.x * 6.0, s.y * 0.4)));
    tint = vec3((0.82 + 0.26 * big) * (0.95 + 0.07 * h1(id)) * (1.0 - 0.3 * joint) * (0.96 + 0.08 * grit * near(0.02)) * (1.0 - 0.16 * run)); diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.55, 0.53, 0.5)) * (0.7 + 0.5 * grit), chip * near(0.08)); bump = -0.006 * joint + 0.002 * grit * near(0.02) - 0.002 * chip * near(0.08); rough = 0.62 + 0.3 * chip;`,
};
const METAL: Partial<Record<HousePattern, number>> = { sheet: 0.25, iron: 0.55, steel: 0.85, chrome: 1, carpaint: 0.3, goldfoil: 0.9, galvanised: 0.6, curtain: 0.35 };
const WALLS: readonly HousePattern[] = ["sawali", "boards", "stucco", "masonry", "adobe", "plaster", "blocks"];
/** Thin things seen from both sides. */
const THIN: readonly HousePattern[] = ["cloth", "leaf", "shade", "spine", "rubber", "canvas", "petal"];

/** `copies`: each copy brings its own seed, for one draw of many. */
function material(pattern: HousePattern, color: string, eave: number, indoors = false, copies = false): THREE.MeshStandardMaterial {
  const glass = pattern === "glass" || pattern === "tint" || pattern === "foam";
  const lacquer = pattern === "carpaint" || pattern === "airframe";
  const m = new (lacquer ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({
    color, metalness: METAL[pattern] ?? 0, envMapIntensity: glass || lacquer || pattern === "chrome" || pattern === "curtain" ? 1.5 : 0.6,
    ...(lacquer ? { clearcoat: 1, clearcoatRoughness: 0.04 } : {}),
    ...(THIN.includes(pattern) ? { side: THREE.DoubleSide } : {}),
    ...(glass ? { transparent: true, opacity: pattern === "foam" ? 1 : pattern === "tint" ? 0.62 : 0.3, depthWrite: false } : {}),
  });
  const own = { uLit: { value: 0 }, uEave: { value: eave }, uSeed: { value: 0 }, uIn: { value: indoors ? 1 : 0 }, uBounce: { value: new THREE.Color(0, 0, 0) } };
  m.userData = { ...own, glowing: /\bglow = /.test(PATTERN[pattern] ?? "") };
  m.onBeforeCompile = p => {
    Object.assign(p.uniforms, own);
    p.vertexShader = p.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 aLaid; attribute float aTone; varying vec2 vLaid; varying float vTone; varying vec3 vHouse;" + (copies ? " attribute float aSeed; varying float vSeed;" : ""))
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLaid = aLaid; vTone = aTone; vHouse = position;" + (copies ? " vSeed = aSeed;" : ""));
    p.fragmentShader = p.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec2 vLaid; varying float vTone; varying vec3 vHouse; uniform float uLit, uEave, ${copies ? "" : "uSeed, "}uIn; uniform vec3 uBounce; float sBump, sRough; vec3 sGlow;${copies ? "\n        varying float vSeed;\n        #define uSeed vSeed" : ""}
        ${NOISE}${NOISE_3D}${WOOD}${STEADY}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        { vec2 s = vLaid; vec3 P = vHouse, tint = vec3(1.0), glow = vec3(0.0); float bump = 0.0, rough = 0.9, px = length(fwidth(s)) * 0.7;
          #define near(x) smoothstep((x), (x) * 0.3, px)
          ${PATTERN[pattern]}
          ${pattern === "room" || glass ? "" : "tint *= vTone;"}
          ${WALLS.includes(pattern) ? `float splash = smoothstep(0.55, 0.0, P.y - 0.3 * vn(vec2(P.x + P.z, 1.0) * 5.0)); tint *= mix(vec3(1.0), vec3(0.62, 0.55, 0.46), 0.6 * splash * (1.0 - uIn)); tint *= 1.0 - (0.42 - 0.2 * uIn) * smoothstep(0.55 + 0.9 * uIn, 0.0, abs(uEave - P.y)); tint *= 1.0 - 0.24 * uIn * smoothstep(0.9, 0.0, P.y);` : ""}
          diffuseColor.rgb *= tint; sBump = bump; sRough = rough; sGlow = glow; }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(sRough, 0.05, 1.0);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition); vec3 r1 = cross(b, normal), r2 = cross(normal, a); float det = dot(a, r1);
          normal = steady(abs(det) * normal - sign(det) * (dFdx(sBump) * r1 + dFdy(sBump) * r2), normal); }`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += sGlow * uLit + diffuseColor.rgb * uBounce;")
      .replace("#include <opaque_fragment>", pattern === "chrome" ? `outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, vec3(0.3, 0.59, 0.11))), 0.55);\n${SAFE}` : SAFE);
  };
  m.customProgramCacheKey = () => `realistic-house-${pattern}${copies ? "-copies" : ""}`;
  return m;
}

const cache = new Map<string, House>();
const built = (o: HouseOptions): House => {
  const key = JSON.stringify([o.style, o.size, o.color, o.roofColor, o.seed, o.far]);
  let h = cache.get(key);
  if (!h) cache.set(key, (h = buildHouse(o)));
  return h;
};

/** Draws built parts. `lit`: how brightly lamps, shades and rooms glow, 0 to 1. `indoors` leaves out mud and rain marks;
 * `bounce` is light thrown up from the floor, which a ceiling lives on. */
export const BuiltParts: React.FC<{ built: House; lit?: number; seed?: number; cast?: boolean; indoors?: boolean; bounce?: readonly [string, number] }> = ({ built: house, lit = 0, seed = 0, cast = true, indoors = false, bounce }) => {
  const materials = useMemo(() => house.parts.map(p => material(p.pattern, p.color, house.eave, indoors)), [house, indoors]);
  for (const m of materials) { m.userData.uLit.value = lit; m.userData.uSeed.value = (seed * 0.37) % 1; if (bounce) m.userData.uBounce.value.set(bounce[0]).multiplyScalar(bounce[1]); }
  return (
    <group userData={{ ink: false }}>
      {house.parts.map((p, i) => (
        <mesh key={i} geometry={p.geo} material={materials[i]!} castShadow={cast && p.pattern !== "glass" && p.pattern !== "tint" && p.pattern !== "foam" && p.pattern !== "room"} receiveShadow userData={{ ink: false }} renderOrder={p.pattern === "glass" || p.pattern === "tint" ? 1 : 0} />
      ))}
    </group>
  );
};

export type CopyPlace = { at: readonly [number, number, number]; turn: number; scale: number; seed: number };
/** The same built thing in many places: one draw for each of its parts, however many there are. */
export const BuiltCopies: React.FC<{ built: House; places: readonly CopyPlace[]; indoors?: boolean }> = ({ built: house, places, indoors = false }) => {
  const parts = useMemo(() => house.parts.map(p => {
    // Shares the shape, and adds a seed for each copy.
    const geo = new THREE.BufferGeometry().copy(p.geo);
    geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(new Float32Array(places.map(c => (c.seed * 0.37) % 1)), 1));
    const mesh = new THREE.InstancedMesh(geo, material(p.pattern, p.color, house.eave, indoors, true), places.length);
    const [m, q, up] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0)];
    places.forEach((c, i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(...c.at), q.setFromAxisAngle(up, c.turn), new THREE.Vector3(c.scale, c.scale, c.scale))));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.ink = false;
    return mesh;
  }), [house, places, indoors]);
  return <group userData={{ ink: false }}>{parts.map((m, i) => <primitive key={i} object={m} />)}</group>;
};

/** `lit`: how brightly the rooms are lit, 0 to 1. */
export const RealisticHouse: React.FC<HouseOptions & { lit?: number; cast?: boolean }> = ({ lit = 0, cast = true, ...o }) => (
  <BuiltParts built={built(o)} lit={lit} cast={cast} seed={o.seed ?? 0} />
);
