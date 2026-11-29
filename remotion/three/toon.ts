import * as THREE from "three";

let gradient3: THREE.DataTexture | null = null;

/** 3-band cartoon light ramp (shadow, mid, lit) shared by every toon material. */
export function toonGradient(steps: 3): THREE.DataTexture {
  if (steps !== 3) throw new Error("only 3-step toon gradients are defined");
  if (!gradient3) {
    gradient3 = new THREE.DataTexture(new Uint8Array([115, 191, 255]), 3, 1, THREE.RedFormat);
    gradient3.minFilter = THREE.NearestFilter;
    gradient3.magFilter = THREE.NearestFilter;
    gradient3.generateMipmaps = false;
    gradient3.needsUpdate = true;
  }
  return gradient3;
}

/** Props for a cartoon (toon) material; a texture map is shown at its own colours (white base). */
export function toonMaterialProps(color: string, map?: THREE.Texture, bumpMap?: THREE.Texture) {
  return {
    color: map ? "#FFFFFF" : color,
    gradientMap: toonGradient(3),
    ...(map ? { map } : {}),
    ...(bumpMap ? { bumpMap } : {}),
  };
}
