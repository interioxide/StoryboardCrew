import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { calm, mirrorFor, type MirrorEye, type MirrorPlane, type Vec3 } from "../../remotion/lib/mirror.js";
import { Mirror, mirroredCamera, mirrorUniforms, UNMIRRORED } from "../../remotion/three/finish/mirror.js";

const camera = (pos: Vec3, look: Vec3) => { const c = new THREE.PerspectiveCamera(45, 9 / 16, 0.1, 260); c.position.set(pos[0], pos[1], pos[2]); c.lookAt(look[0], look[1], look[2]); c.updateMatrixWorld(); return c; };
const eye = (pos: Vec3, look: Vec3): MirrorEye => {
  const c = camera(pos, look), col = (i: number) => new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, i).toArray() as [number, number, number];
  const tall = Math.tan((c.fov * Math.PI) / 360);
  return { pos, right: col(0), up: col(1), ahead: col(2).map(n => -n) as unknown as Vec3, tan: [tall * c.aspect, tall] };
};
const front = eye([0, 1.6, 8], [0, 1, 0]);
const lake: MirrorPlane = { y: -0.12, box: [-230, 230, -230, -8], strength: 1 }, land: MirrorPlane = { y: 0, box: [-300, 300, -8, 112], strength: 0 };

describe("the surface a frame mirrors", () => {
  it("is the one that fills most of the picture", () => {
    expect(mirrorFor([lake, land], front)?.y).toBe(-0.12);
    const floor = { ...land, box: [-300, 300, -60, 112] as const, strength: 1 };
    expect(mirrorFor([lake, floor], front)?.y).toBe(0);
  });
  it("is none on dry ground, in the sky, off the picture or under water", () => {
    expect(mirrorFor([land], front)).toBeNull();
    expect(mirrorFor([lake, land], eye([0, 1.6, 8], [0, 9, 0]))).toBeNull();
    expect(mirrorFor([{ ...lake, box: [-9, 9, 20, 40] }], front)).toBeNull();
    expect(mirrorFor([lake], eye([0, -0.5, -20], [0, -1, -30]))).toBeNull();
  });
  it("is not water that lies under dry land, or outside its own banks", () => {
    expect(mirrorFor([{ ...lake, box: [-230, 230, -8, 48] }, land], front)).toBeNull();
    expect(mirrorFor([{ ...lake, open: () => false }, land], front)).toBeNull();
  });
  it("fades as waves rise", () => {
    expect(calm(0)).toBe(1);
    expect(calm(0.25)).toBeCloseTo(0.2);
    expect(calm(0.15)).toBeLessThan(calm(0.1));
  });
});

describe("the mirrored camera", () => {
  const y = -0.12, c = camera([1.2, 1.7, 7], [-0.4, 0.8, -3]), m = mirroredCamera(c, y);
  const at = (cam: THREE.Camera, p: Vec3) => new THREE.Vector4(...p, 1).applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix);
  it("shows a point where the surface reflects it, flipped left to right", () => {
    for (const p of [[0.3, 1.4, -2], [-1, 0.2, -6], [2, 5, -30]] as Vec3[]) {
      const real = at(c, [p[0], 2 * y - p[1], p[2]]), seen = at(m, p);
      expect(-seen.x / seen.w).toBeCloseTo(real.x / real.w, 5);
      expect(seen.y / seen.w).toBeCloseTo(real.y / real.w, 5);
    }
  });
  it("joins a thing to its reflection where it touches the surface", () => {
    const p: Vec3 = [0.5, y, -4], real = at(c, p), seen = at(m, p);
    expect(-seen.x / seen.w).toBeCloseTo(real.x / real.w, 5);
    expect(seen.y / seen.w).toBeCloseTo(real.y / real.w, 5);
  });
  it("cuts away what is below the surface and keeps what is above", () => {
    const inside = (p: Vec3) => { const q = at(m, p); return q.z >= -q.w && q.z <= q.w; };
    expect(inside([0, y + 0.05, -4])).toBe(true);
    expect(inside([0, 3, -20])).toBe(true);
    expect(inside([0, y - 0.05, -4])).toBe(false);
    expect(inside([0, -2, -20])).toBe(false);
  });
  it("keeps faces the right way round", () => expect(m.matrixWorld.determinant()).toBeGreaterThan(0));
});

describe("drawing the mirror", () => {
  const place = (strength: number) => {
    const scene = new THREE.Scene(), floor = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), new THREE.MeshStandardMaterial()), rain = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    floor.rotation.x = -Math.PI / 2; floor.userData = { mirror: [{ strength }] }; floor.material.userData.mirror = mirrorUniforms(); rain.userData = UNMIRRORED;
    scene.add(floor, rain); scene.background = new THREE.Color("red");
    const drawn: boolean[][] = [];
    const gl = { autoClear: false, getClearColor: (c: THREE.Color) => c, getClearAlpha: () => 1, setClearColor: () => {}, getRenderTarget: () => null, setRenderTarget: () => {}, render: () => { drawn.push([floor.visible, rain.visible]); } } as unknown as THREE.WebGLRenderer;
    const c = new THREE.PerspectiveCamera(45, 9 / 16, 0.1, 260); c.position.set(0, 1.6, 8); c.lookAt(0, 1, 0);
    const draw = () => new Mirror(108, 192, 0.5).render(gl, scene, c, 0.85);
    return { scene, floor, rain, drawn, draw, u: floor.material.userData.mirror as ReturnType<typeof mirrorUniforms> };
  };
  it("costs nothing over dry ground", () => {
    const p = place(0);
    expect(p.draw()).toBe(false);
    expect(p.drawn).toEqual([]);
    expect(p.u.uMirror.value).toBe(0);
  });
  it("draws once, without the surface itself or the rain, and puts all back", () => {
    const p = place(1);
    expect(p.draw()).toBe(true);
    expect(p.drawn).toEqual([[false, false]]);
    expect([p.floor.visible, p.rain.visible, p.scene.background !== null]).toEqual([true, true, true]);
    expect(p.u.uMirror.value).toBeCloseTo(0.85);
  });
  it("leaves the shadows to the scene when something left out throws one", () => {
    const p = place(1);
    p.rain.castShadow = true;
    expect(p.draw()).toBe(false);
    expect(p.drawn).toHaveLength(1);
  });
});
