/**
 * Light seen in the air, for the cinematic finish: beams from windows and lamps, and rays from a low sun. They are drawn
 * small, over the finished scene, and stop at whatever stands in them. `Beams` marks volumes; `Air`, in the chain's light pass, draws them.
 */
import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { BEAM_GLSL, BEAM_STEPS, beamMatrix, type Beam } from "../../lib/beams";
import { NOISE, NOISE_3D } from "../realistic/glsl";
import { useRenderStyle } from "../RenderStyleContext";
import { numbers, picture, quad } from "./quad";

/** Kept off every ordinary camera. */
const AIR_LAYER = 12;

/** `t`: seconds, for the drifting dust. Draws nothing with the standard finish. */
export const Beams: React.FC<{ beams: readonly Beam[]; t?: number }> = ({ beams, t = 0 }) => {
  const { finish } = useRenderStyle();
  return finish && finish.beam_strength > 0 ? <>{beams.filter(b => b.strength > 0.01).map((b, i) => <Volume key={i} beam={b} t={t} />)}</> : null;
};
const Volume: React.FC<{ beam: Beam; t: number }> = ({ beam, t }) => {
  const ref = useRef<THREE.Mesh>(null);
  const [box, colour] = useMemo(() => [new THREE.BoxGeometry().translate(0.5, 0.5, 0.5), new THREE.Color()], []);
  useLayoutEffect(() => {
    const m = ref.current!;
    m.matrixAutoUpdate = false;
    m.matrix.fromArray(beamMatrix(beam));
    m.matrixWorldNeedsUpdate = true;
    m.layers.set(AIR_LAYER);
    m.userData.beam = { round: beam.round === true, colour: colour.set(beam.color), strength: beam.strength, t } satisfies BeamMark;
  });
  return <mesh ref={ref} geometry={box} userData={{ ink: false }} frustumCulled={false}><meshBasicMaterial visible={false} /></mesh>;
};
type BeamMark = { round: boolean; colour: THREE.Color; strength: number; t: number };

const BEAM = {
  vertexShader: "varying vec3 vAt; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
  fragmentShader: /* glsl */ `
    uniform sampler2D tDepth; uniform vec2 uSize; uniform mat4 uInto, uBack; uniform vec3 uColour; uniform float uStrength, uT; uniform bool uRound; varying vec3 vAt;
    ${NOISE}${NOISE_3D}${BEAM_GLSL}
    void main(){
      vec2 uv = gl_FragCoord.xy / uSize; vec4 seen = uBack * vec4(vec3(uv, texture2D(tDepth, uv).x) * 2.0 - 1.0, 1.0);
      vec3 way = normalize(vAt - cameraPosition), o = (uInto * vec4(cameraPosition, 1.0)).xyz, s = (uInto * vec4(way, 0.0)).xyz; float solid = length(seen.xyz / seen.w - cameraPosition);
      s = mix(s, vec3(1e-6), lessThan(abs(s), vec3(1e-6))); vec3 a = -o / s, b = (1.0 - o) / s, lo = min(a, b), hi = max(a, b); float near = max(max(lo.x, max(lo.y, lo.z)), 0.0), end = min(min(hi.x, min(hi.y, hi.z)), solid);
      if (end <= near) discard;
      // A steady dither in place of bands; it depends on the picture's grid only.
      float jump = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))), sum = 0.0, part = (end - near) / ${BEAM_STEPS.toFixed(1)};
      for (int i = 0; i < ${BEAM_STEPS}; i++) { float t = near + (float(i) + jump) * part; vec3 p = cameraPosition + way * t;
        // Thinner close to the eye, so that a page held up to it stays clear. Beside a solid thing it thins out too, without an edge.
        sum += beamAt(o + s * t, uRound) * smoothstep(0.9, 3.0, t) * smoothstep(0.0, 0.25, solid - t) * (0.7 + 0.6 * vn(p.xy * 1.3 + p.z * 0.9 + vec2(uT * 0.10, -uT * 0.06))); }
      gl_FragColor = vec4(uColour * (1.0 - exp(-sum * part * uStrength)), 1.0);
    }`,
};
const RAYS = /* glsl */ `uniform sampler2D tDepth; uniform vec2 uSun; uniform vec3 uColour; uniform float uWide; varying vec2 vUv;
  float open(vec2 p){ if (min(p.x, p.y) < 0.0 || max(p.x, p.y) > 1.0) return 0.0; vec2 d = (p - uSun) * vec2(uWide, 1.0); return step(0.99999, texture2D(tDepth, p).x) * exp(-dot(d, d) * 9.0); }
  void main(){ vec2 way = uSun - vUv; float sum = 0.0, all = 0.0, jump = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
    for (int i = 0; i < 48; i++) { float k = (float(i) + jump) / 48.0, w = 1.0 - 0.6 * k; sum += open(vUv + way * k) * w; all += w; }
    gl_FragColor = vec4(uColour * sum / all, 1.0); }`;
const SOFTEN = /* glsl */ `uniform sampler2D tMap; uniform vec2 uDot; varying vec2 vUv;
  void main(){ vec3 c = vec3(0.0); for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) c += texture2D(tMap, vUv + vec2(i, j) * uDot).rgb; gl_FragColor = vec4(c / 9.0, 1.0); }`;

/** Draws beams and rays for this frame; `beams` and `rays` hold them afterwards. */
export class Air {
  readonly beams: THREE.WebGLRenderTarget; readonly rays: THREE.WebGLRenderTarget;
  private raw: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  private holder = new THREE.Scene();
  private twins = new WeakMap<THREE.Object3D, THREE.ShaderMaterial>();
  private made: THREE.ShaderMaterial[] = [];
  private ray = quad(RAYS, { tDepth: { value: null }, uSun: { value: new THREE.Vector2() }, uColour: { value: new THREE.Color() }, uWide: { value: 1 } });
  private soft = quad(SOFTEN, { tMap: { value: null }, uDot: { value: new THREE.Vector2() } });
  constructor(w: number, h: number) {
    const make = (k: number) => picture(w / k, h / k);
    this.beams = make(2); this.rays = make(4); this.raw = [make(2), make(4)];
    this.holder.matrixWorldAutoUpdate = false;
  }
  private soften(gl: THREE.WebGLRenderer, from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget): void {
    const u = numbers(this.soft);
    u.tMap!.value = from.texture; u.uDot!.value.set(1 / from.width, 1 / from.height);
    gl.setRenderTarget(to); this.soft.render(gl);
  }
  private look(of: THREE.Object3D): THREE.ShaderMaterial {
    let m = this.twins.get(of);
    if (!m) {
      m = new THREE.ShaderMaterial({ ...BEAM, side: THREE.BackSide /* its far faces, so that the eye may stand inside */, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false,
        uniforms: { tDepth: { value: null }, uSize: { value: new THREE.Vector2() }, uInto: { value: new THREE.Matrix4() }, uBack: { value: new THREE.Matrix4() }, uColour: { value: new THREE.Color() }, uStrength: { value: 0 }, uT: { value: 0 }, uRound: { value: false } } });
      this.twins.set(of, m); this.made.push(m);
    }
    return m;
  }
  drawBeams(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, depth: THREE.Texture, strength: number): boolean {
    const found: THREE.Mesh[] = [];
    if (strength > 0) scene.traverseVisible(o => { if (o.userData.beam) found.push(o as THREE.Mesh); });
    if (!found.length) return false;
    const back = new THREE.Matrix4().multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse), own = found.map(m => m.material), layers = camera.layers.mask;
    for (const m of found) {
      const mark = m.userData.beam as BeamMark, look = this.look(m), u = look.uniforms;
      u.tDepth!.value = depth; u.uSize!.value.set(this.raw[0].width, this.raw[0].height); u.uInto!.value.copy(m.matrixWorld).invert(); u.uBack!.value.copy(back);
      u.uColour!.value.copy(mark.colour); u.uStrength!.value = mark.strength * strength; u.uT!.value = mark.t; u.uRound!.value = mark.round;
      m.material = look;
    }
    this.holder.children = found;
    camera.layers.set(AIR_LAYER);
    gl.setRenderTarget(this.raw[0]);
    gl.clear(true, false, false);
    try { gl.render(this.holder, camera); } finally { camera.layers.mask = layers; this.holder.children = []; found.forEach((m, i) => { m.material = own[i]!; }); }
    this.soften(gl, this.raw[0], this.beams);
    return true;
  }
  drawRays(gl: THREE.WebGLRenderer, depth: THREE.Texture, sun: { x: number; y: number }, colour: THREE.Color, wide: number): void {
    const u = numbers(this.ray);
    u.tDepth!.value = depth; u.uSun!.value.set(sun.x, sun.y); u.uColour!.value.copy(colour); u.uWide!.value = wide;
    gl.setRenderTarget(this.raw[1]); this.ray.render(gl);
    this.soften(gl, this.raw[1], this.rays);
  }
  dispose(): void { for (const t of [this.beams, this.rays, ...this.raw]) t.dispose(); for (const m of this.made) m.dispose(); for (const q of [this.ray, this.soft]) { (q.material as THREE.Material).dispose(); q.dispose(); } }
}
