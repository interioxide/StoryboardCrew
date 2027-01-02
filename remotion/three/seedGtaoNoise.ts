import { DataTexture, RepeatWrapping, RGBAFormat, UnsignedByteType } from "three";
import type { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { SimplexNoise } from "three/examples/jsm/math/SimplexNoise.js";

/** A repeatable 0–1 generator (mulberry32). */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * three.js draws this pass's denoise noise from Math.random, so every render process shaded crevices differently
 * and a video could flicker between workers. This swaps in the same noise every time.
 */
export function seedGtaoNoise(pass: GTAOPass, size = 64): void {
  const simplex = new SimplexNoise({ random: seeded(1) });
  const data = new Uint8Array(size * size * 4);
  for (let x = 0; x < size; x++) {
    for (let y = 0; y < size; y++) {
      [[x, y], [x + size, y], [x, y + size], [x + size, y + size]].forEach(([u, v], c) => {
        data[(x * size + y) * 4 + c] = (simplex.noise(u!, v!) * 0.5 + 0.5) * 255;
      });
    }
  }
  const noise = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  noise.wrapS = noise.wrapT = RepeatWrapping;
  noise.needsUpdate = true;
  pass.pdNoiseTexture.dispose();
  pass.pdNoiseTexture = noise;
  pass.pdMaterial.uniforms.tNoise!.value = noise;
}
