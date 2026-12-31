/** The one 3D person of the living worlds: a rounded adult in work clothes and a hard hat, drawn from a pose. */
import React from "react";
import * as THREE from "three";
import { HAMMER, SHOVEL } from "../../lib/world/jobs";
import { ANKLE, HEIGHT, skeleton, type Limb } from "../../lib/world/limbs";
import type { Posed } from "../../lib/world/people";
import type { P3, WorldStyle } from "../../lib/world/types";
import { Surface, type Stuff } from "./finish";

export type Wear = WorldStyle["worker"]["colours"];
type Clip = { clip: THREE.Plane[] };

// Shapes are the same for everyone, so each is built once.
const made = new Map<string, THREE.BufferGeometry>();
const once = <T extends THREE.BufferGeometry>(key: string, make: () => T): T => {
  if (!made.has(key)) made.set(key, make());
  return made.get(key) as T;
};
const lathe = (points: readonly (readonly [number, number])[], smooth = true): THREE.LatheGeometry => {
  const at = points.map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(smooth ? new THREE.SplineCurve(at).getPoints(40).map(p => new THREE.Vector2(Math.max(0, p.x), p.y)) : at, 32);
};
const ball = () => once("ball", () => new THREE.SphereGeometry(1, 28, 20));

const Cloth: React.FC<{ colour: string; shine?: number; stuff?: Stuff } & Clip> = ({ colour, shine = 0, stuff = "cloth", clip }) =>
  <Surface colour={colour} shine={shine} stuff={stuff} dull={0.92} clip={clip} />;

const Shape: React.FC<{ geometry: THREE.BufferGeometry; colour: string; at?: P3; turn?: P3 | [number, number, number, THREE.EulerOrder]; size?: P3 | number; shine?: number; stuff?: Stuff } & Clip> =
  ({ geometry, colour, at = [0, 0, 0], turn = [0, 0, 0], size = 1, shine = 0, stuff, clip }) => (
    <mesh geometry={geometry} position={at} rotation={turn} scale={size} castShadow receiveShadow><Cloth colour={colour} shine={shine} {...(stuff ? { stuff } : {})} clip={clip} /></mesh>
  );

/** A round limb from a to b, `ra` thick at one end and `rb` at the other, with rounded ends that fill the joints. */
const Tube: React.FC<{ a: P3; b: P3; ra: number; rb: number; belly?: number; colour: string } & Clip> = ({ a, b, ra, rb, belly = 0, colour, clip }) => {
  const along = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
  const len = Math.round(along.length() * 1e4) / 1e4;
  const geometry = once(`tube ${len} ${ra} ${rb} ${belly}`, () => {
    const cap = (r: number, y: number, from: number, to: number) => Array.from({ length: 9 }, (_, i) => { const t = from + ((to - from) * i) / 8; return [r * Math.cos(t), y + r * Math.sin(t)] as const; });
    const side = Array.from({ length: 9 }, (_, i) => { const k = (i + 1) / 10; return [ra + (rb - ra) * k + belly * Math.sin(k * Math.PI), len * k] as const; });
    return lathe([...cap(ra, 0, -Math.PI / 2, 0), ...side, ...cap(rb, len, 0, Math.PI / 2)], false);
  });
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize());
  return <mesh geometry={geometry} position={a} quaternion={turn} castShadow receiveShadow><Cloth colour={colour} clip={clip} /></mesh>;
};

/** Things that sit at the end of a limb and follow its direction: y runs on from the limb, x is the front of the body. */
const AtEnd: React.FC<{ limb: Limb; children: React.ReactNode }> = ({ limb, children }) => {
  const y = new THREE.Vector3(...limb.end).sub(new THREE.Vector3(...limb.mid)).normalize();
  const z = new THREE.Vector3(1, 0, 0).cross(y);
  if (z.lengthSq() < 1e-6) z.set(0, 0, 1);
  z.normalize();
  const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
  return <group position={limb.end} quaternion={turn}>{children}</group>;
};

const JACKET = [[0.198, -0.055], [0.201, -0.045], [0.197, 0.01], [0.182, 0.1], [0.178, 0.22], [0.192, 0.34], [0.205, 0.42], [0.204, 0.47], [0.176, 0.513], [0.12, 0.545], [0.06, 0.568]] as const;

const Torso: React.FC<{ wear: Wear } & Clip> = ({ wear, clip }) => {
  const depth: P3 = [0.74, 1, 1];
  return <>
    {/* A jacket with a hem, a pale band and a collar, closed below so that nobody is hollow when they bend. */}
    <Shape geometry={ball()} colour={wear.trousers} at={[0, -0.035, 0]} size={[0.14, 0.03, 0.192]} clip={clip} />
    <Shape geometry={once("jacket", () => lathe(JACKET))} colour={wear.clothes} size={depth} clip={clip} />
    <Shape geometry={once("hem", () => lathe([[0.12, -0.056], [0.2, -0.055], [0.207, -0.038], [0.205, -0.02], [0.195, -0.013]]))} colour={wear.clothes} size={depth} clip={clip} />
    <Shape geometry={once("band", () => lathe([[0.17, 0.215], [0.183, 0.22], [0.187, 0.245], [0.19, 0.27], [0.18, 0.275]]))} colour={wear.band} size={depth} shine={0.3} clip={clip} />
    <Shape geometry={once("collar", () => lathe([[0.075, 0.525], [0.086, 0.54], [0.08, 0.565], [0.071, 0.582], [0.06, 0.575]]))} colour={wear.clothes} size={[0.95, 1, 1]} clip={clip} />
    {/* Front seam. */}
    <Shape geometry={once("seam", () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(JACKET.slice(1, -2).map(([r, y]) => new THREE.Vector3(r * depth[0], y, 0))), 40, 0.004, 8))} colour={wear.trousers} clip={clip} />
  </>;
};

const Head: React.FC<{ wear: Wear } & Clip> = ({ wear, clip }) => {
  const dark = "#2A211C";
  return <>
    <Shape geometry={once("neck", () => new THREE.CylinderGeometry(0.052, 0.058, 0.13, 20))} colour={wear.skin} stuff="skin" at={[0, 0.01, 0]} clip={clip} />
    <group position={[0.012, 0.12, 0]} scale={1.1}>
      <Shape geometry={once("head", () => lathe([[0, -0.116], [0.036, -0.112], [0.064, -0.09], [0.083, -0.045], [0.094, 0.01], [0.098, 0.06], [0.088, 0.105], [0, 0.13]]))} colour={wear.skin} stuff="skin" size={[1.06, 1, 0.94]} clip={clip} />
      <Shape geometry={ball()} colour={wear.skin} stuff="skin" at={[0.107, -0.005, 0]} size={[0.02, 0.022, 0.017]} clip={clip} />
      {[1, -1].map(s => <React.Fragment key={s}>
        <Shape geometry={ball()} colour={wear.skin} stuff="skin" at={[-0.004, -0.002, s * 0.093]} size={[0.02, 0.028, 0.012]} clip={clip} />
        <Shape geometry={ball()} colour={dark} stuff="skin" at={[0.0925, 0.02, s * 0.036]} size={[0.008, 0.0135, 0.0095]} shine={0.6} clip={clip} />
        <Shape geometry={once("brow", () => new THREE.CapsuleGeometry(0.0045, 0.024, 4, 8))} colour={wear.hair} stuff="leather" at={[0.095, 0.047, s * 0.037]} turn={[Math.PI / 2 + s * 0.16, 0, 0]} clip={clip} />
      </React.Fragment>)}
      <Shape geometry={once("mouth", () => new THREE.TorusGeometry(0.034, 0.0034, 8, 20, 1.15))} colour={dark} stuff="skin" at={[0.0835, -0.018, 0]} turn={[0, Math.PI / 2, -Math.PI / 2 - 0.575, "YXZ"]} clip={clip} />
      <Shape geometry={ball()} colour={wear.hair} stuff="leather" at={[-0.032, 0.012, 0]} size={[0.084, 0.098, 0.093]} clip={clip} />
      {/* Hard hat: a dome with a ridge, a brim all round and a longer peak. */}
      <group position={[-0.004, 0.052, 0]} rotation={[0, 0, 0.06]}>
        <Shape geometry={once("dome", () => lathe([[0.121, 0], [0.12, 0.03], [0.108, 0.07], [0.075, 0.104], [0.035, 0.118], [0, 0.12]]))} colour={wear.hat} stuff="hat" size={[1.04, 1, 0.94]} shine={0.45} clip={clip} />
        <Shape geometry={once("brim", () => lathe([[0.1, 0.008], [0.135, 0.004], [0.143, -0.003], [0.135, -0.007], [0.1, -0.004]]))} colour={wear.hat} stuff="hat" at={[0.01, 0, 0]} size={[1.08, 1, 0.94]} shine={0.45} clip={clip} />
        <Shape geometry={ball()} colour={wear.hat} stuff="hat" at={[0.105, -0.002, 0]} size={[0.075, 0.0085, 0.088]} turn={[0, 0, -0.12]} shine={0.45} clip={clip} />
        <Shape geometry={once("ridge", () => new THREE.TorusGeometry(0.115, 0.011, 10, 40, Math.PI * 0.8))} colour={wear.hat} stuff="hat" at={[0, 0.006, 0]} turn={[0, 0, Math.PI * 0.1]} size={[1.04, 1, 1.3]} shine={0.45} clip={clip} />
      </group>
    </group>
  </>;
};

const Boot: React.FC<{ at: P3; pitch: number; yaw: number; wear: Wear } & Clip> = ({ at, pitch, yaw, wear, clip }) => (
  <group position={at} rotation={[0, yaw, pitch, "YZX"]}>
    <Shape geometry={once("boot shaft", () => lathe([[0.056, -0.04], [0.06, 0], [0.061, 0.06], [0.066, 0.075], [0.055, 0.08]]))} colour={wear.boots} stuff="leather" clip={clip} />
    <Shape geometry={once("foot", () => new THREE.CapsuleGeometry(0.049, 0.115, 10, 20))} colour={wear.boots} stuff="leather" at={[0.05, -0.036, 0]} turn={[0, 0, Math.PI / 2]} size={[0.8, 1, 1.02]} clip={clip} />
    <Shape geometry={once("sole", () => { const g = new THREE.CapsuleGeometry(0.054, 0.115, 8, 24); g.rotateZ(Math.PI / 2); g.scale(1, 0.24, 1); return g; })} colour="#2B2624" stuff="rubber" at={[0.05, -ANKLE + 0.013, 0]} clip={clip} />
  </group>
);

/** A gloved hand, half closed: palm, curled fingers and a thumb towards the front. */
const Glove: React.FC<{ wear: Wear; pointing?: number } & Clip> = ({ wear, pointing = 0, clip }) => <>
  {pointing > 0.01 && <Shape geometry={once("finger", () => { const g = new THREE.CapsuleGeometry(0.0115, 0.06, 6, 12); g.translate(0, 0.03, 0); return g; })} colour={wear.boots} stuff="leather" at={[0.018, 0.095, 0]} size={[1, pointing, 1]} clip={clip} />}
  <Shape geometry={once("cuff", () => lathe([[0.034, -0.03], [0.043, -0.025], [0.044, 0.012], [0.034, 0.018]]))} colour={wear.boots} stuff="leather" clip={clip} />
  <Shape geometry={ball()} colour={wear.boots} stuff="leather" at={[0.004, 0.05, 0]} size={[0.043, 0.05, 0.027]} clip={clip} />
  <Shape geometry={ball()} colour={wear.boots} stuff="leather" at={[0.008, 0.092, 0]} size={[0.037, 0.034, 0.025]} clip={clip} />
  <Shape geometry={once("thumb", () => new THREE.CapsuleGeometry(0.0125, 0.03, 6, 12))} colour={wear.boots} stuff="leather" at={[0.043, 0.058, 0]} turn={[0, 0, -0.35]} clip={clip} />
</>;

export type ToolColours = { wood: string; steel: string };

/** Drawn with y running from the grip to the working end, and x towards what it hits. */
const ToolShape: React.FC<{ tool: NonNullable<Posed["tool"]>; colours: ToolColours } & Clip> = ({ tool, colours, clip }) => {
  const y = new THREE.Vector3(...tool.dir).normalize();
  const z = new THREE.Vector3(0, 0, 1).addScaledVector(y, -y.z).normalize();
  const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
  return <group position={tool.at} quaternion={turn} scale={tool.size}>
    {tool.kind === "hammer" ? <>
      <Shape geometry={once("hammer handle", () => new THREE.CapsuleGeometry(0.0145, HAMMER.long + 0.05, 6, 12))} colour={colours.wood} stuff="timber" at={[0, HAMMER.long / 2 - 0.02, 0]} clip={clip} />
      {/* The face is on the side the blow comes from: down, when the handle lies level. */}
      <Shape geometry={once("hammer head", () => { const g = new THREE.CylinderGeometry(0.024, 0.024, HAMMER.face * 2, 16); g.rotateZ(Math.PI / 2); return g; })} colour={colours.steel} stuff="steel" at={[0, HAMMER.long, 0]} shine={0.4} clip={clip} />
    </> : <>
      <Shape geometry={once("shaft", () => new THREE.CylinderGeometry(0.0155, 0.0155, SHOVEL.long - 0.26, 12))} colour={colours.wood} stuff="timber" at={[0, (SHOVEL.long - 0.26) / 2, 0]} clip={clip} />
      <Shape geometry={once("grip", () => { const g = new THREE.CapsuleGeometry(0.0165, 0.09, 6, 12); g.rotateX(Math.PI / 2); return g; })} colour={colours.wood} stuff="timber" clip={clip} />
      <Shape geometry={once("blade", () => { const s = new THREE.Shape(); s.moveTo(-0.1, 0); s.lineTo(0.1, 0); s.lineTo(0.1, 0.17); s.quadraticCurveTo(0.08, 0.25, 0, 0.29); s.quadraticCurveTo(-0.08, 0.25, -0.1, 0.17); const g = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: false }); g.rotateY(Math.PI / 2); return g; })} colour={colours.steel} stuff="steel" at={[0, SHOVEL.long - 0.05 - 0.29, 0]} shine={0.35} clip={clip} />
    </>}
  </group>;
};

/** Drawn standing on y = 0 and facing x. */
export const Worker: React.FC<{ height: number; posed: Posed; wear: Wear; tools: ToolColours } & Clip> = ({ height, posed, wear, tools, clip }) => {
  const { pose, tool, pointing } = posed;
  const { legs, arms, neck } = skeleton(pose);
  const c = { wear, clip };
  return <group scale={height / HEIGHT}>
    {/* The seat of the trousers tips half way with the back. */}
    <group position={pose.hips} rotation={[0, 0, -pose.lean * 0.5]}><Shape geometry={ball()} colour={wear.trousers} at={[-0.008, -0.06, 0]} size={[0.122, 0.1, 0.16]} clip={clip} /></group>
    <group position={pose.hips} rotation={[0, pose.twist, -pose.lean, "ZYX"]}><Torso {...c} /></group>
    <group position={neck} rotation={[0, pose.turn, pose.nod - pose.lean * 0.5, "YZX"]}><Head {...c} /></group>
    {legs.map((l, i) => <React.Fragment key={i}>
      <Tube a={l.root} b={l.mid} ra={0.076} rb={0.064} colour={wear.trousers} clip={clip} />
      <Tube a={l.mid} b={l.end} ra={0.064} rb={0.055} belly={0.006} colour={wear.trousers} clip={clip} />
      <Boot at={l.end} pitch={pose.pitch[i]!} yaw={pose.yaw[i]!} {...c} />
    </React.Fragment>)}
    {arms.map((a, i) => <React.Fragment key={i}>
      <Tube a={a.root} b={a.mid} ra={0.064} rb={0.049} colour={wear.clothes} clip={clip} />
      <Tube a={a.mid} b={a.end} ra={0.049} rb={0.038} colour={wear.clothes} clip={clip} />
      <AtEnd limb={a}><Glove pointing={i ? 0 : pointing} {...c} /></AtEnd>
    </React.Fragment>)}
    {tool && tool.size > 0.01 && <ToolShape tool={tool} colours={tools} clip={clip} />}
  </group>;
};
