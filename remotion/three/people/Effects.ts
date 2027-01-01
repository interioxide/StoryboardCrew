/** Marks of feeling round a head, as signs that face the camera, clear of anything worn. Tears and sweat are part of the skin itself (`skin.ts`). */
import * as THREE from "three";
import { signsOf, type CharacterFx, type Sign } from "../../lib/people/effects";
import { bone, type Pose } from "../../lib/people/rig";
import { angerSymbolTexture, glyphTexture, lightbulbTexture, musicalNoteTexture, shockLinesTexture, sparkleTexture } from "../FaceFx3D";
import type { PersonFigure } from "./PersonFigure";

const { max, min, PI } = Math, clamp = (v: number) => max(0, min(1, v)), ease = (v: number) => { const c = clamp(v); return c * c * (3 - 2 * c); };
const soft = new Map<string, THREE.Texture>();
function softTexture(kind: "puff" | "glow"): THREE.Texture {
  const known = soft.get(kind); if (known) return known;
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  if (g) for (const [x, y, r] of kind === "puff" ? [[64, 66, 58], [42, 56, 34], [84, 50, 38], [66, 84, 36]] as const : [[64, 64, 62]] as const) {
    const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, kind === "glow" ? "rgba(255,240,225,1)" : "rgba(255,255,255,0.6)"); if (kind === "glow") { s.addColorStop(0.16, "rgba(255,70,50,0.95)"); s.addColorStop(0.45, "rgba(255,30,20,0.3)"); } s.addColorStop(1, kind === "glow" ? "rgba(255,20,10,0)" : "rgba(255,255,255,0)");
    g.fillStyle = s; g.fillRect(0, 0, 128, 128);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; soft.set(kind, t); return t;
}
const pictureOf = (s: Sign): THREE.Texture | null => {
  switch (s.picture) {
    case "?": case "!": case "Z": return glyphTexture(s.picture, s.colour ?? "#F7F4EC");
    case "bulb": return lightbulbTexture(); case "spark": return sparkleTexture(); case "anger": return angerSymbolTexture(); case "shock": return shockLinesTexture();
    case "eighth": case "beamed": return musicalNoteTexture(s.picture, s.colour ?? "#F7F4EC");
    case "puff": case "glow": return softTexture(s.picture); default: return null;
  }
};

const HEAD = bone("head"), UP = new THREE.Vector3(0, 1, 0);
export class Effects {
  readonly root = new THREE.Group();
  private signs: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  private plane = new THREE.PlaneGeometry(1, 1);
  constructor(private person: PersonFigure) {
    this.root.name = "effects";
  }
  private sign(i: number) {
    while (this.signs.length <= i) { const o = new THREE.Mesh(this.plane, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); o.renderOrder = 20 + this.signs.length; this.signs.push(o); this.root.add(o); }
    return this.signs[i]!;
  }
  /** `camera` turns signs to the lens, in the body's own frame; `from` is the lens itself there. */
  set(fx: { kind: string; since: number } | undefined, pose: Pose, camera: THREE.Quaternion, from: THREE.Vector3, view: { fov: number; aspect: number }, blink = 0) {
    let n = 0;
    if (fx) {
      const { person } = this, head = pose.at[HEAD]!, turn = pose.turn[HEAD]!, put = (v: THREE.Vector3) => v.clone().sub(person.rig.head[HEAD]!).applyQuaternion(turn).add(head), middle = put(person.skull.middle);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera), up = UP.clone().applyQuaternion(camera), near = new THREE.Vector3(0, 0, 1).applyQuaternion(camera), look = new THREE.Vector3(1, 0, 0).applyQuaternion(turn), seen = look.dot(from.clone().sub(middle).normalize());
      // How far the crown reaches up as the camera sees it, even when the head is bowed or lies down.
      const top = UP.clone().applyQuaternion(turn), rise = top.dot(up), crown = { top: Math.max(person.crown.wide * (1 - Math.abs(rise)) + 0.1, person.crown.top * Math.max(0, rise) + person.crown.wide * 0.35 * (1 - Math.abs(rise))), wide: Math.max(person.crown.wide, Math.abs(top.dot(right)) * person.crown.top) };
      const eyes = person.rig.eyes.map(e => put(e.middle)).filter(() => seen > -0.05).map(e => { const v = e.sub(middle); return [v.dot(right), v.dot(up)] as const; }).sort((a, b) => b[0] - a[0]);
      const to = middle.clone().sub(from), far = Math.max(0.2, -to.dot(near) - crown.wide - 0.03), high = far * Math.tan((view.fov * PI) / 360), room = { side: high * view.aspect * 0.94 - Math.abs(to.dot(right)), top: high * 0.9 - to.dot(up) };
      for (const s of signsOf(fx.kind as CharacterFx, fx.since, crown, eyes, room)) {
        const o = this.sign(n++), m = o.material, map = pictureOf(s); if (m.map !== map) { m.map = map; m.needsUpdate = true; }
        m.color.set(s.picture === "line" ? "#475569" : "#FFFFFF"); m.opacity = clamp(s.opacity ?? 1) * (fx.kind === "eye_glint" || fx.kind === "rage_glow" ? 1 - blink : 1);
        o.position.copy(middle).addScaledVector(right, s.at[0]).addScaledVector(up, s.at[1]).addScaledVector(near, s.at[2]);
        o.quaternion.copy(camera).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), s.turn ?? 0)); o.scale.set(Math.max(1e-4, s.size[0]), Math.max(1e-4, s.size[1]), 1);
      }
    }
    this.signs.forEach((o, i) => { o.visible = i < n; });
  }
  dispose() { this.plane.dispose(); for (const s of this.signs) s.material.dispose(); }
}
