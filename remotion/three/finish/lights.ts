/**
 * Which things give off light, for the cinematic finish. Only these can glow: nothing is ever picked because it is bright.
 *
 * To make something glow, mark it: `userData={GLOWS}` on a lamp, flame or spark whose whole face shines, `userData={SCREEN}`
 * on a lit face that is read. `SurfaceMaterial` marks itself when it is given `emissive`, and so do built parts with lamps in them.
 * A shader that mixes light with ordinary surfaces takes a `uLightOnly` uniform and puts it in `userData.lightOnly`.
 */
import * as THREE from "three";

export const GLOWS = { light: "self" } as const;
export const SCREEN = { light: "screen" } as const;
/** For the `userData` of a lit material that shines by its emissive colour. */
export const SHINES = { shines: true } as const;
/** Drawn in the light picture only. */
export const LIGHT_LAYER = 11;

type Twins = WeakMap<THREE.Material, THREE.Material>;
const BRIGHTEST = 4;
/** Built lamps lit less than this only catch the daylight. */
const SWITCHED_ON = 0.3;

/** Built parts mix lamps with ordinary surfaces in one shader, so the twin draws only what that shader calls glow. */
function builtTwin(own: THREE.MeshStandardMaterial): THREE.Material {
  const t = (own instanceof THREE.MeshPhysicalMaterial ? new THREE.MeshPhysicalMaterial() : new THREE.MeshStandardMaterial()).copy(own as THREE.MeshPhysicalMaterial);
  t.userData = {};
  t.envMapIntensity = 0;
  t.onBeforeCompile = (p, r) => {
    own.onBeforeCompile(p, r);
    p.fragmentShader = p.fragmentShader.replace("#include <dithering_fragment>", `#include <dithering_fragment>\ngl_FragColor = vec4(min(sGlow * uLit, vec3(${BRIGHTEST.toFixed(1)})), 1.0);`);
  };
  t.customProgramCacheKey = () => `${own.customProgramCacheKey()}-light`;
  return t;
}

/** What to draw for one material in the light picture: null when it gives off none. */
function lightMaterial(own: THREE.Material, marked: boolean, twins: Twins): THREE.Material | null {
  if (marked) {
    // Haze is not light, so a fogged lamp is drawn without it.
    if (!(own instanceof THREE.MeshBasicMaterial) || !own.fog) return own;
    let t = twins.get(own) as THREE.MeshBasicMaterial | undefined;
    if (!t) twins.set(own, (t = own.clone()));
    t.fog = false;
    t.color.copy(own.color);
    t.opacity = own.opacity;
    return t;
  }
  if (own.userData.lightOnly) return own;
  if (own.userData.glowing) {
    if (!(own.userData.uLit?.value > SWITCHED_ON)) return null;
    let t = twins.get(own);
    if (!t) twins.set(own, (t = builtTwin(own as THREE.MeshStandardMaterial)));
    return t;
  }
  if (!own.userData.shines) return null;
  const lit = own as THREE.MeshStandardMaterial;
  if (!(lit.emissiveIntensity > 0) || lit.emissive.getHex() === 0) return null;
  let t = twins.get(own) as THREE.MeshBasicMaterial | undefined;
  if (!t) twins.set(own, (t = new THREE.MeshBasicMaterial({ fog: false, side: own.side, transparent: own.transparent, depthWrite: own.depthWrite })));
  t.color.copy(lit.emissive).multiplyScalar(lit.emissiveIntensity);
  t.opacity = own.opacity;
  t.clippingPlanes = own.clippingPlanes;
  return t;
}

const DARK = new THREE.MeshBasicMaterial({ color: 0x000000, fog: false });

export type Lit = { object: THREE.Object3D; screen: boolean };
type Drawn = THREE.Object3D & { material?: THREE.Material | THREE.Material[] };

/** Every shining thing in sight of `scene`. Their materials are swapped by `asLights`, and only while it runs. */
export function findLights(scene: THREE.Object3D, twins: Twins): { lit: Lit[]; swaps: [Drawn, THREE.Material | THREE.Material[]][] } {
  const lit: Lit[] = [], swaps: [Drawn, THREE.Material | THREE.Material[]][] = [];
  scene.traverseVisible(o => {
    const own = (o as Drawn).material;
    if (!own) return;
    const mark = o.userData.light as string | undefined;
    const all = Array.isArray(own) ? own : [own];
    const drawn = all.map(m => lightMaterial(m, mark !== undefined, twins));
    if (drawn.every(m => m === null)) return;
    lit.push({ object: o, screen: mark === "screen" });
    const next = drawn.map(m => m ?? DARK);
    swaps.push([o as Drawn, Array.isArray(own) ? next : next[0]!]);
  });
  return { lit, swaps };
}

/** Runs `draw` with every light drawn as its glow alone. */
export function asLights(found: ReturnType<typeof findLights>, draw: () => void): void {
  const before = found.swaps.map(([o]) => o.material!);
  const masks = found.lit.map(l => l.object.layers.mask);
  found.swaps.forEach(([o, m]) => { o.material = m; });
  found.lit.forEach(l => l.object.layers.enable(LIGHT_LAYER));
  const only = (on: number) => found.swaps.forEach(([, m]) => {
    for (const x of Array.isArray(m) ? m : [m]) if (x.userData.lightOnly) { x.userData.lightOnly.value = on; (x as THREE.ShaderMaterial).uniformsNeedUpdate = true; }
  });
  only(1);
  try { draw(); } finally {
    only(0);
    found.swaps.forEach(([o], i) => { o.material = before[i]!; });
    found.lit.forEach((l, i) => { l.object.layers.mask = masks[i]!; });
  }
}
