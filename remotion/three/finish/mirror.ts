/**
 * True reflections for the cinematic finish. A mirrored camera draws the scene above one level surface into a small picture
 * before the main one, and the surface's shader reads it at its own place on screen.
 *
 * A level surface joins in by `userData.mirror` (its planes) on the mesh and `userData.mirror` (`mirrorUniforms()`) on its
 * material, whose shader has `MIRROR_GLSL`. Rain, grass and dust stay out by `userData={UNMIRRORED}`.
 */
import * as THREE from "three";
import { mirrorFor, SAME_LEVEL, type MirrorPlane, type Vec3 } from "../../lib/mirror.ts";

/** Planes in the mesh's own place; without a box the shape's own outline is taken. */
export type MirrorMark = { y?: number; box?: MirrorPlane["box"]; strength: number; open?: MirrorPlane["open"] };
export const UNMIRRORED = { unmirrored: true } as const;

export type MirrorUniforms = { tMirror: THREE.IUniform<THREE.Texture | null>; uMirror: THREE.IUniform<number>; uMirrorY: THREE.IUniform<number>; uMirrorDot: THREE.IUniform<THREE.Vector2> };
export const mirrorUniforms = (): MirrorUniforms => ({ tMirror: { value: null }, uMirror: { value: 0 }, uMirrorY: { value: 0 }, uMirrorDot: { value: new THREE.Vector2() } });

/** `mirrorAt`: what is mirrored here, moved by the surface's slope and softened by `soft` 0 to 1. Its alpha is 0 where there is nothing. */
export const MIRROR_GLSL = /* glsl */ `
  uniform sampler2D tMirror; uniform float uMirror, uMirrorY; uniform vec2 uMirrorDot;
  vec4 mirrorAt(vec2 shift, float soft){
    if (uMirror <= 0.0) return vec4(0.0);
    vec2 uv = gl_FragCoord.xy * uMirrorDot; uv = vec2(1.0 - uv.x - shift.x, uv.y + shift.y); vec4 sum = vec4(0.0); float all = 0.0;
    // Rough surfaces draw a reflection out toward the eye more than sideways.
    for (int i = -3; i <= 3; i++) { float w = exp(-float(i * i) * 0.22); vec4 c = textureLod(tMirror, clamp(uv + vec2(0.0, float(i) * 0.016 * soft), 0.002, 0.998), soft * 4.5); sum += vec4(min(c.rgb, vec3(4.0)), c.a) * w; all += w; }
    return sum / all;
  }`;

type Drawn = THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
const FLIP = new THREE.Matrix4().makeScale(-1, 1, 1);

/** `camera` as seen in a level mirror at height `y`, cutting away everything under it. Its picture is flipped left to right. */
export function mirroredCamera(camera: THREE.PerspectiveCamera, y: number, out = new THREE.PerspectiveCamera()): THREE.PerspectiveCamera {
  const over = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * y, 0, 0, 1, 0, 0, 0, 0, 1);
  out.near = camera.near; out.far = camera.far; out.fov = camera.fov; out.aspect = camera.aspect;
  out.layers.mask = camera.layers.mask;
  out.matrixAutoUpdate = false;
  // Mirrored twice, once in the world and once in the eye, so that faces still turn the right way round.
  out.matrixWorld.multiplyMatrices(over, camera.matrixWorld).multiply(FLIP);
  out.matrix.copy(out.matrixWorld);
  out.matrixWorldAutoUpdate = false;
  out.matrix.decompose(out.position, out.quaternion, out.scale);
  out.matrixWorldInverse.copy(out.matrixWorld).invert();
  out.projectionMatrix.copy(camera.projectionMatrix);
  // The near plane is laid along the surface (Lengyel's oblique frustum), so nothing below it can be drawn.
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y - 0.004).applyMatrix4(out.matrixWorldInverse), c = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
  const p = out.projectionMatrix.elements;
  const q = new THREE.Vector4((Math.sign(c.x) + p[8]!) / p[0]!, (Math.sign(c.y) + p[9]!) / p[5]!, -1, (1 + p[10]!) / p[14]!);
  c.multiplyScalar(2 / c.dot(q));
  p[2] = c.x; p[6] = c.y; p[10] = c.z + 1; p[14] = c.w;
  out.projectionMatrixInverse.copy(out.projectionMatrix).invert();
  return out;
}

export class Mirror {
  readonly target: THREE.WebGLRenderTarget;
  private camera = new THREE.PerspectiveCamera();
  constructor(private w: number, private h: number, scale: number) {
    this.target = new THREE.WebGLRenderTarget(Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)), { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  }

  /** Draws this frame's mirror and tells every surface what it may show. True when the shadows it made can serve the scene too. */
  render(gl: THREE.WebGLRenderer, scene: THREE.Scene, eye: THREE.PerspectiveCamera, strength: number): boolean {
    scene.updateMatrixWorld();
    eye.updateMatrixWorld();
    const surfaces: { mesh: Drawn; planes: MirrorPlane[] }[] = [], out: THREE.Object3D[] = [], v = new THREE.Vector3(), box = new THREE.Box3();
    scene.traverseVisible(o => {
      if (o.userData.unmirrored) out.push(o);
      const marks = o.userData.mirror as readonly MirrorMark[] | undefined;
      if (!marks) return;
      const mesh = o as Drawn, base = v.setFromMatrixPosition(mesh.matrixWorld).clone();
      surfaces.push({ mesh, planes: marks.map(m => {
        if (m.box) {
          const { open } = m;
          return { y: base.y + (m.y ?? 0), box: [m.box[0] + base.x, m.box[1] + base.x, m.box[2] + base.z, m.box[3] + base.z] as const, strength: m.strength, ...(open ? { open: (x: number, z: number) => open(x - base.x, z - base.z) } : {}) };
        }
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        box.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld);
        return { y: base.y + (m.y ?? 0), box: [box.min.x, box.max.x, box.min.z, box.max.z] as const, strength: m.strength };
      }) });
    });
    const own = (m: Drawn) => m.material.userData.mirror as MirrorUniforms | undefined;
    for (const s of surfaces) { const u = own(s.mesh); if (u) { u.uMirror.value = 0; u.tMirror.value = null; } }
    if (!(strength > 0) || !surfaces.length) return false;
    const axis = (i: number): Vec3 => { v.setFromMatrixColumn(eye.matrixWorld, i).normalize(); return [v.x, v.y, v.z]; };
    const ahead = axis(2).map(n => -n) as unknown as Vec3, tall = Math.tan((eye.fov * Math.PI) / 360) / eye.zoom, at = v.setFromMatrixPosition(eye.matrixWorld);
    const found = mirrorFor(surfaces.flatMap(s => s.planes), { pos: [at.x, at.y, at.z], right: axis(0), up: axis(1), ahead, tan: [tall * eye.aspect, tall] });
    if (!found) return false;
    const chosen = surfaces.flatMap(s => { const p = s.planes.find(q => q.strength > 0 && Math.abs(q.y - found.y) < SAME_LEVEL); return p ? [{ mesh: s.mesh, strength: p.strength }] : []; });

    const hidden = [...out, ...chosen.map(c => c.mesh)], auto = gl.autoClear, colour = gl.getClearColor(new THREE.Color()).clone(), alpha = gl.getClearAlpha(), { background } = scene, was = gl.getRenderTarget();
    hidden.forEach(o => { o.visible = false; });
    scene.background = null;
    gl.setClearColor(0x000000, 0);
    gl.autoClear = true;
    try {
      gl.setRenderTarget(this.target);
      gl.render(scene, mirroredCamera(eye, found.y, this.camera));
    } finally {
      gl.setRenderTarget(was);
      hidden.forEach(o => { o.visible = true; });
      scene.background = background;
      gl.setClearColor(colour, alpha);
      gl.autoClear = auto;
    }
    for (const { mesh, strength: k } of chosen) {
      const u = own(mesh);
      if (!u) continue;
      u.tMirror.value = this.target.texture; u.uMirror.value = k * strength; u.uMirrorY.value = found.y - mesh.matrixWorld.elements[13]!; u.uMirrorDot.value.set(1 / this.w, 1 / this.h);
      // Hand-written shaders do not look at their numbers again within one frame unless told to.
      if (mesh.material instanceof THREE.ShaderMaterial) mesh.material.uniformsNeedUpdate = true;
    }
    // Something left out of the mirror may still throw a shadow, which the scene must then make for itself.
    let casts = false;
    hidden.forEach(o => o.traverseVisible(c => { casts ||= c.castShadow; }));
    return !casts;
  }
  dispose(): void { this.target.dispose(); }
}
