/**
 * Depth of field that knows the true outline of flat cut-outs such as hands. The plain pass takes their whole square as
 * near, which leaves a sharp patch of background round them. Meshes opt in with `userData.cutout`; without any, it is
 * exactly the plain pass.
 */
import * as THREE from "three";
import { BokehPass } from "three/examples/jsm/postprocessing/BokehPass.js";

const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent));

export class CutoutBokeh extends BokehPass {
  private depths = new WeakMap<THREE.Texture, THREE.MeshDepthMaterial>();

  private depthOf(map: THREE.Texture, alphaTest: number): THREE.MeshDepthMaterial {
    let m = this.depths.get(map);
    if (!m) {
      m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest, side: THREE.DoubleSide, blending: THREE.NoBlending });
      this.depths.set(map, m);
    }
    return m;
  }

  override render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget, deltaTime: number, maskActive: boolean): void {
    const cut: THREE.Mesh[] = [];
    this.scene.traverse(o => { if (o.userData.cutout && shown(o)) cut.push(o as THREE.Mesh); });
    if (!cut.length) { super.render(renderer, writeBuffer, readBuffer, deltaTime, maskActive); return; }
    const plain = renderer.render.bind(renderer);
    let first = true;
    // The pass draws depth first. Leave the cut-outs out of that, then add each with its real outline.
    renderer.render = (scene, camera) => {
      if (!first) { plain(scene, camera); return; }
      first = false;
      for (const m of cut) m.visible = false;
      plain(scene, camera);
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      for (const m of cut) {
        const own = m.material as THREE.MeshStandardMaterial;
        m.visible = true;
        if (!own.map) continue;
        m.material = this.depthOf(own.map, own.alphaTest);
        plain(m, camera);
        m.material = own;
      }
      renderer.autoClear = auto;
    };
    try { super.render(renderer, writeBuffer, readBuffer, deltaTime, maskActive); } finally { renderer.render = plain; for (const m of cut) m.visible = true; }
  }
}
