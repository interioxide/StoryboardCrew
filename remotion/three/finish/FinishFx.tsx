/**
 * The cinematic finish, drawn over any 3D place: its reflection, the scene with its depth, a soft glow from real lights only, depth of field
 * and one film grade. Takes over rendering (useFrame priority 1). Every pass depends on this frame alone.
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { Pass } from "three/examples/jsm/postprocessing/Pass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { GRADE_GLSL, type Finish3d, type GradeNumbers } from "../../lib/finish";
import type { DofParams } from "../../lib/postfx";
import { CutoutBokeh } from "../realistic/CutoutBokeh";
import { seedGtaoNoise } from "../seedGtaoNoise";
import { asLights, findLights, GLOWS, LIGHT_LAYER } from "./lights";
import { Mirror } from "./mirror";
import { lowSun, sunInView } from "../../lib/beams";
import { Air } from "./beams";
import { picture, quad, VERTEX } from "./quad";


/** Edge smoothing of the scene picture. */
const SAMPLES = 4;
/** Sizes of the glow, against the frame. */
const STEPS = [4, 8, 16, 32] as const;

/** Copies the scene's depth into a smaller picture, a touch farther, so that a light is not hidden by its own surface. */
const DEPTH = /* glsl */ `uniform sampler2D tDepth; uniform vec2 uDot; varying vec2 vUv;
  void main(){ float d = 0.0; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) d = max(d, texture2D(tDepth, vUv + vec2(i, j) * uDot).x);
    gl_FragDepth = min(1.0, d + (1.0 - d) * 0.004); gl_FragColor = vec4(0.0); }`;
const BLUR = /* glsl */ `uniform sampler2D tMap; uniform vec2 uStep; varying vec2 vUv;
  void main(){ vec3 sum = vec3(0.0); float all = 0.0; for (int i = -6; i <= 6; i++) { float w = exp(-float(i * i) / 14.0); sum += min(texture2D(tMap, vUv + uStep * float(i)).rgb, vec3(4.0)) * w; all += w; } gl_FragColor = vec4(sum / all, 1.0); }`;
const JOIN = /* glsl */ `uniform sampler2D tScene, tA, tB, tC, tD, tFace; uniform sampler2D tBeams, tRays, tDepth; uniform vec2 uNearFar; uniform float uGlow, uReach, uFaces, uBeams, uRays; varying vec2 vUv;
  void main(){ vec4 c = texture2D(tScene, vUv);
    vec3 halo = texture2D(tA, vUv).rgb * (1.0 - 0.7 * uReach) + texture2D(tB, vUv).rgb * 1.2 + texture2D(tC, vUv).rgb * (0.8 + 2.4 * uReach) + texture2D(tD, vUv).rgb * (0.6 + 5.0 * uReach);
    // A small lamp gets a halo that can be seen; a large fire does not flood the picture.
    halo /= 1.0 + 2.6 * max(halo.r, max(halo.g, halo.b));
    // A lit sign lights the air round it, never its own words.
    float face = uFaces > 0.5 ? texture2D(tFace, vUv).r : 0.0; // Rays lie in the air between the eye and a thing, so a near face stays clear and the far trees are hazy.
    float z = texture2D(tDepth, vUv).x * 2.0 - 1.0, away = 2.0 * uNearFar.x * uNearFar.y / (uNearFar.y + uNearFar.x - z * (uNearFar.y - uNearFar.x));
    vec3 air = texture2D(tBeams, vUv).rgb * uBeams + texture2D(tRays, vUv).rgb * uRays * (1.0 - exp(-away / 26.0));
    gl_FragColor = vec4(c.rgb + (halo * uGlow + air) * (1.0 - face), c.a); }`;

/** The scene, smooth-edged, with a depth picture the passes after it can read. */
export class ScenePass extends Pass {
  readonly target: THREE.WebGLRenderTarget;
  private copy = quad("uniform sampler2D tMap; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tMap, vUv); }", { tMap: { value: null } });
  constructor(private scene: THREE.Scene, private camera: THREE.Camera, w: number, h: number, samples = SAMPLES, stencil = false) {
    super();
    const depthTexture = new THREE.DepthTexture(w, h, stencil ? THREE.UnsignedInt248Type : THREE.UnsignedIntType);
    if (stencil) depthTexture.format = THREE.DepthStencilFormat;
    this.target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, stencilBuffer: stencil, depthTexture });
  }
  override render(gl: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget): void {
    const auto = gl.autoClear;
    gl.autoClear = false;
    gl.setRenderTarget(this.target);
    gl.clear(true, true, true);
    gl.render(this.scene, this.camera);
    (this.copy.material as THREE.ShaderMaterial).uniforms.tMap!.value = this.target.texture;
    gl.setRenderTarget(writeBuffer);
    this.copy.render(gl);
    gl.autoClear = auto;
  }
  override dispose(): void {
    this.target.depthTexture?.dispose();
    this.target.dispose();
    (this.copy.material as THREE.Material).dispose();
    this.copy.dispose();
  }
}

/** Draws the lights alone, small, hidden by whatever stands in front of them, and spreads them softly over the picture. */
export class LightPass extends Pass {
  glow = 0; reach = 0;
  /** Strength of light seen in the air. */
  air = 0;
  private haze: Air;
  private light: THREE.WebGLRenderTarget; private face: THREE.WebGLRenderTarget;
  private steps: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget][];
  private depth = quad(DEPTH, { tDepth: { value: null }, uDot: { value: new THREE.Vector2() } }, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth, colorWrite: false });
  private blur = quad(BLUR, { tMap: { value: null }, uStep: { value: new THREE.Vector2() } });
  private join = quad(JOIN, { tScene: { value: null }, tA: { value: null }, tB: { value: null }, tC: { value: null }, tD: { value: null }, tFace: { value: null }, uGlow: { value: 0 }, uReach: { value: 0 }, uFaces: { value: 0 }, tBeams: { value: null }, tRays: { value: null }, tDepth: { value: null }, uNearFar: { value: new THREE.Vector2(0.1, 100) }, uBeams: { value: 0 }, uRays: { value: 0 } });
  private twins = new WeakMap<THREE.Material, THREE.Material>();
  /** Holds the lights by reference only: they stay where they are in the real scene, whose lamps, haze and sky are left out. */
  private lights = new THREE.Scene();
  private white = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, fog: false });

  constructor(private scene: THREE.Scene, private camera: THREE.Camera, private from: ScenePass) {
    super();
    const { width: w, height: h } = from.target;
    this.light = picture(w / 2, h / 2, true);
    this.face = picture(w / 2, h / 2, true);
    this.steps = STEPS.map(s => [picture(w / s, h / s), picture(w / s, h / s)]);
    this.lights.matrixWorldAutoUpdate = false;
    this.haze = new Air(w, h);
  }

  private draw(gl: THREE.WebGLRenderer, to: THREE.WebGLRenderTarget): void {
    gl.setRenderTarget(to);
    gl.clear(true, true, false);
    this.depth.render(gl);
    gl.render(this.lights, this.camera);
  }

  private drawLights(gl: THREE.WebGLRenderer): { any: boolean; faces: boolean } {
    const found = findLights(this.scene, this.twins);
    if (!found.lit.length) return { any: false, faces: false };
    const { target } = this.from, d = (this.depth.material as THREE.ShaderMaterial).uniforms;
    d.tDepth!.value = target.depthTexture;
    d.uDot!.value.set(1 / target.width, 1 / target.height);
    const layers = this.camera.layers.mask, screens = found.lit.filter(l => l.screen);
    this.camera.layers.set(LIGHT_LAYER);
    asLights(found, () => {
      this.lights.children = found.lit.map(l => l.object);
      this.draw(gl, this.light);
      if (screens.length) {
        this.lights.children = screens.map(l => l.object);
        this.lights.overrideMaterial = this.white;
        this.draw(gl, this.face);
        this.lights.overrideMaterial = null;
      }
    });
    this.lights.children = [];
    this.camera.layers.mask = layers;
    const u = (this.blur.material as THREE.ShaderMaterial).uniforms;
    let from: THREE.Texture = this.light.texture;
    for (const [a, b] of this.steps) {
      u.tMap!.value = from; u.uStep!.value.set(1 / a.width, 0); gl.setRenderTarget(a); this.blur.render(gl);
      u.tMap!.value = a.texture; u.uStep!.value.set(0, 1 / a.height); gl.setRenderTarget(b); this.blur.render(gl);
      from = b.texture;
    }
    return { any: true, faces: screens.length > 0 };
  }

  /** Rays spread from the sun's place in the picture; their strength is 0 when it is high, hidden by weather or far outside. */
  private drawRays(gl: THREE.WebGLRenderer, depth: THREE.Texture): number {
    let sun: THREE.Mesh | undefined;
    if (this.air > 0) this.scene.traverseVisible(o => { if (o.userData.rays > 0) sun = o as THREE.Mesh; });
    if (!sun) return 0;
    const at = sun.getWorldPosition(new THREE.Vector3()), ahead = at.clone().applyMatrix4(this.camera.matrixWorldInverse).z < 0;
    at.project(this.camera);
    const [x, y] = [at.x / 2 + 0.5, at.y / 2 + 0.5], left = (sun.userData.rays as number) * sunInView(x, y, ahead);
    if (left <= 0.01) return 0;
    this.haze.drawRays(gl, depth, { x, y }, (sun.material as THREE.MeshBasicMaterial).color, this.from.target.width / this.from.target.height);
    return left * this.air;
  }

  override render(gl: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget): void {
    const auto = gl.autoClear, colour = gl.getClearColor(new THREE.Color()).clone(), alpha = gl.getClearAlpha();
    gl.autoClear = false;
    gl.setClearColor(0x000000, 0);
    const { any, faces } = this.glow > 0 ? this.drawLights(gl) : { any: false, faces: false };
    const u = (this.join.material as THREE.ShaderMaterial).uniforms;
    u.tScene!.value = readBuffer.texture;
    const depth = this.from.target.depthTexture!;
    u.uBeams!.value = this.haze.drawBeams(gl, this.scene, this.camera, depth, this.air) ? 1 : 0;
    u.uRays!.value = this.drawRays(gl, depth);
    u.tBeams!.value = this.haze.beams.texture; u.tRays!.value = this.haze.rays.texture; u.tDepth!.value = depth;
    const { near, far } = this.camera as THREE.PerspectiveCamera;
    u.uNearFar!.value.set(near, far);
    [u.tA!, u.tB!, u.tC!, u.tD!].forEach((t, i) => { t.value = this.steps[i]![1].texture; });
    u.tFace!.value = this.face.texture; u.uFaces!.value = faces ? 1 : 0;
    u.uGlow!.value = any ? this.glow : 0; u.uReach!.value = this.reach;
    gl.setRenderTarget(writeBuffer);
    this.join.render(gl);
    gl.setClearColor(colour, alpha);
    gl.autoClear = auto;
  }

  override dispose(): void {
    for (const t of [this.light, this.face, ...this.steps.flat()]) t.dispose();
    for (const q of [this.depth, this.blur, this.join]) { (q.material as THREE.Material).dispose(); q.dispose(); }
    this.white.dispose();
    this.haze.dispose();
  }
}

/** The sun as a light: seen only by the light pass, just inside the far edge of the picture. `strength` 0 leaves it out. */
export const Sun: React.FC<{ towards: readonly [number, number, number]; strength: number; mist?: boolean }> = ({ towards, strength, mist = false }) => {
  const ref = useRef<THREE.Mesh>(null);
  const colour = useMemo(() => new THREE.Color(), []);
  useLayoutEffect(() => { ref.current?.layers.set(LIGHT_LAYER); });
  useFrame(({ camera }) => {
    const far = (camera as THREE.PerspectiveCamera).far * 0.85, l = Math.hypot(...towards);
    ref.current?.position.copy(camera.position).add(new THREE.Vector3(...towards).multiplyScalar(far / l));
    ref.current?.scale.setScalar(far * 0.028);
    ref.current?.updateMatrixWorld();
  });
  return strength > 0.02 ? (
    <mesh ref={ref} userData={{ ...GLOWS, rays: lowSun(towards, mist) }} frustumCulled={false}>
      <sphereGeometry args={[1, 24, 16]} />
      <meshBasicMaterial color={colour.setRGB(1.6 * strength, 1.25 * strength, 0.85 * strength)} fog={false} />
    </mesh>
  ) : null;
};

const GRADE = {
  uniforms: {
    tDiffuse: { value: null }, gContrast: { value: 0 }, gSaturation: { value: 1 }, gLift: { value: 0 }, gStrength: { value: 0 },
    gShadows: { value: new THREE.Vector3(1, 1, 1) }, gMids: { value: new THREE.Vector3(1, 1, 1) }, gHighlights: { value: new THREE.Vector3(1, 1, 1) }, uEdge: { value: 0 },
  },
  vertexShader: VERTEX,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uEdge; varying vec2 vUv; ${GRADE_GLSL}
    void main(){ vec4 t = texture2D(tDiffuse, vUv); vec3 c = grade(t.rgb); vec2 q = vUv - vec2(0.5, 0.54); c *= 1.0 - uEdge * smoothstep(0.32, 0.86, length(q * vec2(1.0, 0.92))); gl_FragColor = vec4(c, t.a); }`,
};
export function setGrade(pass: ShaderPass, g: GradeNumbers, edge: number): void {
  const u = pass.uniforms;
  u.gContrast!.value = g.contrast; u.gSaturation!.value = g.saturation; u.gLift!.value = g.lift; u.gStrength!.value = g.strength;
  u.gShadows!.value.set(...g.shadows); u.gMids!.value.set(...g.mids); u.gHighlights!.value.set(...g.highlights); u.uEdge!.value = edge;
}
export const gradePass = (): ShaderPass => new ShaderPass(GRADE);

export type FinishFxProps = {
  finish: Finish3d;
  grade: GradeNumbers;
  /** Darker corners, 0 for none; ordinary scenes already have their own. */
  edge?: number;
  lens?: { focus: number; dof: DofParams };
  ao?: number;
};
export const FinishFx: React.FC<FinishFxProps> = ({ finish, grade, edge = 0, lens, ao = 0 }) => {
  const { gl, scene, camera, size } = useThree();
  const shaded = ao > 0, focused = Boolean(lens);
  const fx = useMemo(() => {
    const k = gl.getPixelRatio(), w = Math.round(size.width * k), h = Math.round(size.height * k);
    const composer = new EffectComposer(gl, new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType }));
    const first = new ScenePass(scene, camera, w, h);
    composer.addPass(first);
    let gtao: GTAOPass | null = null;
    if (shaded) {
      gtao = new GTAOPass(scene, camera, Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2)));
      seedGtaoNoise(gtao);
      gtao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.0, scale: 1.0, samples: 8 });
      gtao.output = GTAOPass.OUTPUT.Default;
      composer.addPass(gtao);
      gtao.setSize(Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2)));
    }
    const lights = new LightPass(scene, camera, first);
    composer.addPass(lights);
    const bokeh = focused ? new CutoutBokeh(scene, camera, { focus: 1, aperture: 0, maxblur: 0 }) : null;
    if (bokeh) composer.addPass(bokeh);
    composer.addPass(new OutputPass());
    const last = gradePass();
    composer.addPass(last);
    return { composer, first, lights, gtao, bokeh, last, mirror: new Mirror(w, h, finish.reflection_scale) };
  }, [gl, scene, camera, size.width, size.height, shaded, focused, finish.reflection_scale]);
  useEffect(() => () => { fx.first.dispose(); fx.lights.dispose(); fx.gtao?.dispose(); fx.bokeh?.dispose(); fx.last.dispose(); fx.mirror.dispose(); fx.composer.dispose(); }, [fx]);

  useFrame(() => {
    fx.lights.glow = finish.glow_strength;
    fx.lights.reach = finish.glow_reach;
    fx.lights.air = finish.beam_strength;
    if (fx.gtao) fx.gtao.blendIntensity = ao;
    if (fx.bokeh && lens) {
      const u = fx.bokeh.uniforms as Record<string, { value: number }>;
      fx.bokeh.enabled = lens.dof.enabled;
      u.focus!.value = lens.focus; u.aperture!.value = lens.dof.aperture; u.maxblur!.value = lens.dof.maxblur;
    }
    setGrade(fx.last, grade, edge);
    // The mirror is drawn first and makes this frame's shadows; the scene then uses the same ones.
    const { autoUpdate } = gl.shadowMap;
    if (fx.mirror.render(gl, scene, camera as THREE.PerspectiveCamera, finish.reflection_strength)) gl.shadowMap.autoUpdate = false;
    try { fx.composer.render(); } finally { gl.shadowMap.autoUpdate = autoUpdate; }
  }, 1);
  return null;
};
