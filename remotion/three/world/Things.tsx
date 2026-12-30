/** Plain stand-in shapes for the things in a living world, whole, sagging, cracked or in pieces. */
import React from "react";
import * as THREE from "three";
import { heap, topAt } from "../../lib/world/state";
import type { P3, Piece, ThingState, WorldStyle } from "../../lib/world/types";

type Paint = { colours: WorldStyle["colours"]; clip: THREE.Plane[] };
type BoxProps = { at: P3; size: P3; colour: string; clip: THREE.Plane[]; turn?: P3 | undefined };

const Surface: React.FC<{ colour: string; clip: THREE.Plane[] }> = ({ colour, clip }) =>
  <meshStandardMaterial color={colour} roughness={0.9} side={THREE.DoubleSide} clippingPlanes={clip} clipShadows />;

const Box: React.FC<BoxProps> = ({ at, size, colour, clip, turn }) => (
  <mesh position={at} rotation={turn ?? [0, 0, 0]} castShadow receiveShadow>
    <boxGeometry args={size} />
    <Surface colour={colour} clip={clip} />
  </mesh>
);

/** A box that stands square to the slice: cut short there instead of clipped, so its cut face is solid. */
const CutBox: React.FC<BoxProps> = ({ at, size, clip, ...rest }) => {
  const [back, front] = [at[2] - size[2] / 2, Math.min(at[2] + size[2] / 2, clip[0]?.constant ?? Infinity)];
  return front <= back ? null : <Box at={[at[0], at[1], (back + front) / 2]} size={[size[0], size[1], front - back]} clip={[]} {...rest} />;
};

/** A bar along x: round for a log, square for the rest. */
const Bar: React.FC<BoxProps & { round: boolean }> = ({ round, ...p }) => round ? (
  <mesh position={p.at} rotation={p.turn ?? [0, 0, 0]} castShadow receiveShadow>
    <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
      <cylinderGeometry args={[p.size[1] / 2, p.size[1] / 2, p.size[0], 14]} />
      <Surface colour={p.colour} clip={p.clip} />
    </mesh>
  </mesh>
) : p.turn?.[0] || p.turn?.[1] ? <Box {...p} /> : <CutBox {...p} />;

const Wheel: React.FC<{ at: P3; r: number; roll: number } & Paint> = ({ at, r, roll, colours, clip }) => (
  <group position={at} rotation={[0, 0, -roll / r]}>
    <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
      <cylinderGeometry args={[r, r, 0.22, 16]} />
      <Surface colour={colours.dark} clip={clip} />
    </mesh>
    {/* A spoke, so turning can be seen. */}
    <Box at={[0, 0, 0]} size={[r * 1.7, r * 0.22, 0.26]} colour={colours.thing} clip={clip} />
  </group>
);

/** Things that stay whole when they fall, drawn about the middle of their underside. */
const Whole: React.FC<{ t: ThingState } & Paint> = ({ t, colours, clip }) => {
  const [l, h, w] = t.size;
  const c = { colours, clip };
  switch (t.kind) {
    case "cart": {
      const r = h * 0.3;
      return <>
        <Box at={[0, h * 0.5, 0]} size={[l, h * 0.3, w * 0.8]} colour={colours.vehicle} clip={clip} />
        <Box at={[-l * 0.05, h * 0.82, 0]} size={[l * 0.7, h * 0.34, w * 0.65]} colour={colours.load} clip={clip} />
        {[-w / 2, w / 2].map(z => <Wheel key={z} at={[0, r, z]} r={r} roll={t.travelled} {...c} />)}
      </>;
    }
    case "truck": {
      const r = h * 0.17;
      return <>
        <Box at={[l * 0.38, h * 0.48, 0]} size={[l * 0.22, h * 0.66, w * 0.92]} colour={colours.vehicle} clip={clip} />
        <Box at={[-l * 0.12, h * 0.6, 0]} size={[l * 0.74, h * 0.8, w]} colour={colours.load} clip={clip} />
        {[-0.36, -0.2, 0.36].flatMap(x => [-w / 2, w / 2].map(z => <Wheel key={`${x}${z}`} at={[l * x, r, z]} r={r} roll={t.travelled} {...c} />))}
      </>;
    }
    case "person": {
      const swing = Math.sin(t.travelled * 3.2) * 0.5;
      return <>
        {[1, -1].map(s => <group key={s} position={[0, h * 0.46, s * w * 0.18]} rotation={[0, 0, swing * s]}>
          <Box at={[0, -h * 0.23, 0]} size={[l * 0.4, h * 0.46, w * 0.28]} colour={colours.dark} clip={clip} />
        </group>)}
        <Box at={[0, h * 0.64, 0]} size={[l * 0.5, h * 0.36, w * 0.75]} colour={colours.person} clip={clip} />
        {[1, -1].map(s => <group key={s} position={[0, h * 0.8, s * w * 0.46]} rotation={[0, 0, -swing * s]}>
          <Box at={[0, -h * 0.17, 0]} size={[l * 0.28, h * 0.34, w * 0.2]} colour={colours.person} clip={clip} />
        </group>)}
        <mesh position={[0, h * 0.92, 0]} castShadow><sphereGeometry args={[h * 0.085, 16, 12]} /><Surface colour={colours.skin} clip={clip} /></mesh>
      </>;
    }
    case "bench": return <>
      <Box at={[0, h * 0.8, 0]} size={[l, h * 0.4, w]} colour={colours.wood} clip={clip} />
      {[-0.35, 0.35].map(x => <Box key={x} at={[l * x, h * 0.3, 0]} size={[l * 0.08, h * 0.6, w * 0.8]} colour={colours.dark} clip={clip} />)}
    </>;
    default: return <>
      <Box at={[0, h * 0.07, 0]} size={[l * 0.3, h * 0.14, w]} colour={colours.dark} clip={clip} />
      <Box at={[0, h / 2, 0]} size={[l * 0.05, h, l * 0.05]} colour={colours.vehicle} clip={clip} />
      <Box at={[l * 0.22, h * 0.94, 0]} size={[l, h * 0.05, l * 0.05]} colour={colours.vehicle} clip={clip} />
    </>;
  }
};

const WHOLE = new Set(["cart", "truck", "person", "bench", "crane"]);
const colourOf = (t: ThingState, c: WorldStyle["colours"]) =>
  t.kind === "log" || t.kind === "beam" ? c.wood : t.kind === "girder" || t.kind === "wall-box" ? c.steel : t.kind === "stones" ? c.rock : c.thing;

/** Left out whole when it lies in front of the slice, so no stone is hollow. */
const Stone: React.FC<{ at: P3; r: number; turn: P3; colour: string; clip: THREE.Plane[] }> = ({ at, r, turn, colour, clip }) =>
  at[2] > (clip[0]?.constant ?? Infinity) ? null : (
    <mesh position={at} rotation={turn} castShadow receiveShadow><dodecahedronGeometry args={[r]} /><Surface colour={colour} clip={[]} /></mesh>
  );

const Standing: React.FC<{ t: ThingState } & Paint> = ({ t, colours, clip }) => {
  const [l, h, w] = t.size;
  const colour = colourOf(t, colours);
  const [x, y, z] = t.at;
  if (WHOLE.has(t.kind)) return <group position={t.at} rotation={[0, t.facing, 0]}><Whole t={t} colours={colours} clip={clip} /></group>;
  if (t.kind === "stones") {
    const stones = heap(t);
    return <>{stones.slice(0, Math.ceil(stones.length * t.built)).map((p, i) => <Stone key={i} {...p} colour={colour} clip={clip} />)}</>;
  }
  const tall = h * t.built;
  if (t.kind === "wall-box") {
    const thick = 0.25;
    return <>
      {[-1, 1].map(s => <CutBox key={`x${s}`} at={[x + s * (l - thick) / 2, y + tall / 2, z]} size={[thick, tall, w]} colour={colour} clip={clip} />)}
      {[-1, 1].map(s => <CutBox key={`z${s}`} at={[x, y + tall / 2, z + s * (w - thick) / 2]} size={[l, tall, thick]} colour={colour} clip={clip} />)}
    </>;
  }
  if (h > l || t.kind === "footing") return <CutBox at={[x, y + tall / 2, z]} size={[l, tall, w]} colour={colour} clip={clip} />;
  // Long and flat: short lengths laid along the sag, coming out from the left when it is being laid.
  const n = t.bend === 0 && t.built === 1 ? 1 : 14;
  const crack = Math.max(0, t.crack);
  return <>
    {Array.from({ length: Math.ceil(n * t.built) }, (_, i) => {
      const [a, b] = [x + l * (i / n - 0.5), x + l * ((i + 1) / n - 0.5)];
      const [ya, yb] = [topAt(t, a), topAt(t, b)];
      return <Bar key={i} round={t.kind === "log"} at={[(a + b) / 2, (ya + yb) / 2 - h / 2, z]} size={[Math.hypot(b - a, yb - ya) * 1.004, h, w]}
        turn={[0, 0, Math.atan2(yb - ya, b - a)]} colour={colour} clip={clip} />;
    })}
    {crack > 0 && [-0.02, 0.015, 0.05].map((u, i) => {
      const at = x + l * u;
      return <Box key={`c${i}`} at={[at, topAt(t, at) - h + (h * crack) / 2, z]} size={[0.07, h * crack, w * 1.03]} turn={[0, 0, (i - 1) * 0.35]} colour={colours.danger} clip={clip} />;
    })}
  </>;
};

const Broken: React.FC<{ t: ThingState; piece: Piece } & Paint> = ({ t, piece, colours, clip }) => {
  if (WHOLE.has(t.kind)) return (
    <group position={piece.at} rotation={piece.turn}><group position={[0, -t.size[1] / 2, 0]} rotation={[0, t.facing, 0]}><Whole t={t} colours={colours} clip={clip} /></group></group>
  );
  if (t.kind === "stones") return <Stone at={piece.at} r={piece.size[0] / 2} turn={piece.turn} colour={colourOf(t, colours)} clip={clip} />;
  return <Bar round={t.kind === "log"} at={piece.at} size={piece.size} turn={piece.turn} colour={colourOf(t, colours)} clip={clip} />;
};

export const Things: React.FC<{ things: ThingState[]; colours: WorldStyle["colours"]; clip: THREE.Plane[] }> = ({ things, colours, clip }) => (
  <>
    {things.map(t => (
      <group key={t.id}>
        {t.pieces
          ? t.pieces.map((p, i) => <group key={i} position={p.at} scale={t.scale}><group position={[-p.at[0], -p.at[1], -p.at[2]]}><Broken t={t} piece={p} colours={colours} clip={clip} /></group></group>)
          : <group position={t.at} scale={t.scale}><group position={[-t.at[0], -t.at[1], -t.at[2]]}><Standing t={t} colours={colours} clip={clip} /></group></group>}
        {t.hanging && <Box at={[t.at[0], t.at[1] + t.size[1] + 15, t.at[2]]} size={[0.08, 30, 0.08]} colour={colours.dark} clip={[]} />}
      </group>
    ))}
  </>
);
