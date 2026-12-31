import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { continueRender, delayRender } from "remotion";
import type { DocRevealSpec, Scene3dSpec } from "../../src/script/scriptJson.js";
import {
  blendPlacement, DOC_ASPECT, DOC_FRAME_EXTRA, docStateAt, heldWidth, macroPlacement, outPlacement, PHONE_BEZEL, readPlacement, startPlacement,
  type CameraPoseLike, type DocPlacement, type DocRevealConfig, type DocState, type DocTimeline,
} from "../lib/docReveal";
import { docFontsAvailable, docTextures, loadDocFonts, type DocLook, type DocTextures } from "../lib/docTexture";
import { docLook, sheetShape } from "../lib/docLook";
import { useRenderStyle } from "./RenderStyleContext";

export { docLook, sheetShape };

const INK = "#1D1D1F";
const ROLLER = "#D9C398";
/** The red pen of a correction (as on the struck figure in docTexture). */
const CORRECTION = "#B91C1C";
const KNOB = "#7A4E2D";
const PHONE_BODY = "#1E2128";
/** A lit screen dimmed just under the bloom threshold, so it reads crisp instead of glowing. */
const SCREEN_TINT = "#E9E9E9";

/** True when things are drawn with ink lines round them; the realistic look has none. */
const useInk = (): boolean => useRenderStyle().look !== "realistic";

/** Layers of the soft shadow behind a sheet in the realistic look: how far each reaches past the sheet, and how dark it is. */
const SHADOW: [number, number][] = [[0.2, 0.16], [0.8, 0.1], [1.6, 0.07], [2.6, 0.05]];

/** What sets a sheet off from the scene behind it: an ink line, or a soft shadow falling below it in the realistic look. */
const SheetEdge: React.FC<{ kind: DocRevealSpec["kind"]; w: number; h: number; pad: number; z: number; rounded?: number }> = ({ kind, w, h, pad, z, rounded }) => {
  const ink = useInk();
  if (ink) return <SheetFill kind={kind} w={w + pad * 2} h={h + pad * 2} color={INK} z={z} renderOrder={9} {...(rounded !== undefined ? { rounded: rounded + pad } : {})} />;
  return <>{SHADOW.map(([reach, dark], i) => <group key={i} position={[0, -pad * 0.7, 0]}>
    <SheetFill kind={kind} w={w + pad * 2 * reach} h={h + pad * 2 * reach} color="#000000" opacity={dark} z={z - i * 0.0001} renderOrder={9} {...(rounded !== undefined ? { rounded: rounded + pad * reach } : {})} />
  </group>)}</>;
};

/** Flat mesh of a sheet outline (rounded card/phone, torn receipt) or a plain rectangle. */
const SheetFill: React.FC<{ kind: DocRevealSpec["kind"]; w: number; h: number; color: string; z: number; renderOrder: number; rounded?: number; opacity?: number }> = ({ kind, w, h, color, z, renderOrder, rounded, opacity }) => {
  const geo = useMemo(() => {
    const shape = rounded !== undefined ? roundedRect(w, h, rounded) : sheetShape(kind, w, h);
    return shape ? new THREE.ShapeGeometry(shape, 8) : new THREE.PlaneGeometry(w, h);
  }, [kind, w, h, rounded]);
  return (
    <mesh geometry={geo} position={[0, 0, z]} renderOrder={renderOrder}>
      <meshBasicMaterial color={color} toneMapped={false} side={THREE.DoubleSide} {...(opacity !== undefined ? { transparent: true, opacity, depthWrite: false } : {})} />
    </mesh>
  );
};

function roundedRect(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

type Props = {
  spec: DocRevealSpec;
  placement: DocPlacement;
  state: DocState;
  textures: DocTextures;
  /** Light-mood tint multiplied onto the unlit paper (keeps it readable but sitting in the scene's light). */
  tint: string;
  /** Scene frame (quill wobble). */
  frame: number;
  /** Modern scenes write with a pen instead of a quill. */
  modern?: boolean;
};

/** Plane whose UVs cover [u0,u1]×[v0,v1] of its texture. */
function useCroppedPlane(w: number, h: number, u0: number, u1: number, v0: number, v1: number): THREE.PlaneGeometry {
  return useMemo(() => {
    const g = new THREE.PlaneGeometry(Math.max(1e-4, w), Math.max(1e-4, h));
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) === 0 ? u0 : u1, uv.getY(i) === 0 ? v0 : v1);
    }
    uv.needsUpdate = true;
    return g;
  }, [w, h, u0, u1, v0, v1]);
}

type StripProps = { tex: THREE.CanvasTexture; W: number; H: number; y: number; height: number; cx: number; textFrac: number; progress: number; tint: string };

/** A written line: its ink is wiped on left to right. */
const LineStrip: React.FC<StripProps> = ({ tex, W, H, y, height, cx, textFrac, progress, tint }) => {
  const xL = cx - textFrac / 2;
  const uEnd = progress >= 1 ? 1 : xL + textFrac * progress;
  const w = W * uEnd;
  const geo = useCroppedPlane(w, height * H, 0, uEnd, 0, 1);
  if (progress <= 0) return null;
  return (
    <mesh geometry={geo} position={[-W / 2 + w / 2, H / 2 - y * H, 0.0015]} renderOrder={11}>
      <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} color={tint} side={THREE.DoubleSide} />
    </mesh>
  );
};

/** A red pen stroke drawn left to right through a line: thin at both ends and slightly uphill, like a hand's. */
const CrossOut: React.FC<{ W: number; H: number; y: number; size: number; cx: number; textFrac: number; progress: number; color: string }> = ({ W, H, y, size, cx, textFrac, progress, color }) => {
  const len = W * (textFrac + 0.05);
  const thick = W * size * 0.13;
  const geo = useMemo(() => {
    const l = len * Math.max(0.001, progress);
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.quadraticCurveTo(l * 0.5, thick * 0.9, l, thick * 0.15);
    s.quadraticCurveTo(l * 0.5, -thick * 0.5, 0, 0);
    return new THREE.ShapeGeometry(s, 16);
  }, [len, thick, progress]);
  if (progress <= 0) return null;
  return (
    <mesh geometry={geo} position={[(cx - 0.5) * W - len / 2, H / 2 - y * H, 0.002]} rotation={[0, 0, 0.02]} renderOrder={12}>
      <meshBasicMaterial color={color} transparent depthWrite={false} toneMapped={false} side={THREE.DoubleSide} />
    </mesh>
  );
};

/** A chat bubble: pops in from its own centre with a little overshoot. */
const BubbleStrip: React.FC<StripProps> = ({ tex, W, H, y, height, cx, progress, tint }) => {
  if (progress <= 0) return null;
  const k = Math.min(1, progress);
  const s = k >= 1 ? 1 : 0.4 + 0.6 * (1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2));
  const ox = (cx - 0.5) * W;
  return (
    <group position={[ox, H / 2 - y * H, 0.0015]} scale={[s, s, 1]}>
      <mesh position={[-ox, 0, 0]} renderOrder={11}>
        <planeGeometry args={[W, height * H]} />
        <meshBasicMaterial map={tex} transparent opacity={Math.min(1, k * 2)} depthWrite={false} toneMapped={false} color={tint} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

const Quill: React.FC<{ size: number; frame: number }> = ({ size, frame }) => {
  const L = size * 0.45;
  const ink = useInk();
  const vane = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(size * 0.07, L * 0.15, size * 0.08, L * 0.55, 0, L * 0.78);
    s.bezierCurveTo(-size * 0.05, L * 0.5, -size * 0.045, L * 0.2, 0, 0);
    return new THREE.ShapeGeometry(s, 16);
  }, [size, L]);
  const wob = Math.sin(frame * 1.9) * 0.06;
  return (
    // Local +Y runs up the shaft; leaning back toward the lens and to the right like a hand-held pen.
    <group rotation={[0.85 + wob * 0.3, 0, -0.42 + wob]}>
      <mesh position={[0, L / 2, 0.002]} renderOrder={13}>
        <cylinderGeometry args={[size * 0.006, size * 0.002, L, 8]} />
        <meshBasicMaterial color="#3A2A1A" toneMapped={false} />
      </mesh>
      {ink && <mesh geometry={vane} position={[0, L * 0.22, 0]} scale={[1.18, 1.04, 1]} renderOrder={12}>
        <meshBasicMaterial color={INK} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>}
      <mesh geometry={vane} position={[0, L * 0.22, 0.001]} renderOrder={13}>
        <meshBasicMaterial color="#F5F0E6" toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

/** Modern writing tool: a ballpoint pen with a metal tip and clip, held at the same slant as the quill. */
const Pen: React.FC<{ size: number; frame: number }> = ({ size, frame }) => {
  const L = size * 0.34;
  const ink = useInk();
  const r = size * 0.011;
  const wob = Math.sin(frame * 1.9) * 0.06;
  return (
    <group rotation={[0.85 + wob * 0.3, 0, -0.42 + wob]}>
      <mesh position={[0, L * 0.06, 0.002]} rotation={[Math.PI, 0, 0]} renderOrder={13}>
        <coneGeometry args={[r * 0.95, L * 0.12, 12]} />
        <meshBasicMaterial color="#C3C8D0" toneMapped={false} />
      </mesh>
      <mesh position={[0, L * 0.56, 0.002]} renderOrder={13}>
        <cylinderGeometry args={[r, r, L * 0.88, 12]} />
        <meshBasicMaterial color="#1E3A8A" toneMapped={false} />
      </mesh>
      {ink && <mesh position={[0, L * 0.5, 0.002]} renderOrder={12} scale={[1.35, 1.02, 1.35]}>
        <cylinderGeometry args={[r, r, L * 1.02, 12]} />
        <meshBasicMaterial color={INK} side={THREE.BackSide} toneMapped={false} />
      </mesh>}
      <mesh position={[0, L * 0.18, 0.002]} renderOrder={13}>
        <cylinderGeometry args={[r * 1.04, r * 1.04, L * 0.1, 12]} />
        <meshBasicMaterial color="#9CA3AF" toneMapped={false} />
      </mesh>
      <mesh position={[r * 1.15, L * 0.82, 0.002]} renderOrder={13}>
        <boxGeometry args={[r * 0.45, L * 0.3, r * 0.6]} />
        <meshBasicMaterial color="#D1D5DB" toneMapped={false} />
      </mesh>
    </group>
  );
};

/** A legible in-world document (paper, scroll, receipt, ID card or phone) at a world placement, with written lines, stamp and quill/pen. */
export const Document3D: React.FC<Props> = ({ spec, placement, state, textures, tint, frame, modern }) => {
  const W = placement.width;
  const H = placement.height;
  const scroll = spec.kind === "scroll";
  const u = scroll ? Math.max(0.07, state.unroll) : 1;
  const Hv = H * u;
  const quaternion = useMemo(() => {
    const m = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(...placement.right),
      new THREE.Vector3(...placement.up),
      new THREE.Vector3(...placement.normal),
    );
    return new THREE.Quaternion().setFromRotationMatrix(m);
  }, [placement]);
  const paperGeo = useCroppedPlane(W, Hv, 0, 1, 1 - u, 1);
  const pad = Math.max(W, H) * 0.012;
  const ink = useInk();
  const lay = textures.layout;
  const r = W * 0.034;
  const bounce = 1 + state.bounce * 0.025;
  const stampLay = lay.stamp;
  const stampVisible = state.stamp > 0 && stampLay && textures.stamp && stampLay.y + stampLay.h / 2 <= u + 0.02;
  const quillLine = state.quill ? lay.lines[state.quill.line] : undefined;
  const quillText = state.quill ? textures.lines[state.quill.line] : undefined;
  const shaped = sheetShape(spec.kind, 1, 1) !== null;
  const phone = spec.kind === "phone";
  const Strip = phone ? BubbleStrip : LineStrip;
  return (
    <group position={placement.center} quaternion={quaternion}>
      <group scale={[bounce, bounce, 1]}>
        <group position={[0, H / 2 - Hv / 2, 0]}>
          {phone ? (
            <>
              {/* Phone body around the screen, with an edge and a side button */}
              <SheetEdge kind="phone" w={W * (1 + PHONE_BEZEL.side * 2)} h={Hv + W * PHONE_BEZEL.end * 2} rounded={W * 0.13} pad={pad} z={-0.002} />
              <SheetFill kind="phone" w={W * (1 + PHONE_BEZEL.side * 2)} h={Hv + W * PHONE_BEZEL.end * 2} rounded={W * 0.13} color={PHONE_BODY} z={-0.001} renderOrder={9} />
              <mesh position={[W * (0.5 + PHONE_BEZEL.side) + pad * 0.6, Hv * 0.22, -0.0025]} renderOrder={8}>
                <planeGeometry args={[pad * 1.6, Hv * 0.14]} />
                <meshBasicMaterial color={INK} toneMapped={false} side={THREE.DoubleSide} />
              </mesh>
            </>
          ) : (
            <SheetEdge kind={spec.kind} w={W} h={Hv} pad={pad} z={-0.0015} />
          )}
          <mesh geometry={paperGeo} renderOrder={10}>
            <meshBasicMaterial map={textures.base} toneMapped={false} color={phone ? SCREEN_TINT : tint} side={THREE.DoubleSide} {...(shaped ? { transparent: true, alphaTest: 0.5 } : {})} />
          </mesh>
        </group>
        {textures.lines.map((l, i) => {
          const ly = lay.lines[i]!;
          if (ly.y + ly.height / 2 > u + 0.01) return null;
          return <Strip key={i} tex={l.tex} W={W} H={H} y={ly.y} height={ly.height} cx={l.cx} textFrac={l.textFrac} progress={state.lines[i] ?? 0} tint={phone ? SCREEN_TINT : tint} />;
        })}
        {textures.lines.map((l, i) => {
          const ly = lay.lines[i]!;
          return <CrossOut key={`x${i}`} W={W} H={H} y={ly.y} size={ly.size} cx={l.cx} textFrac={l.textFrac} progress={state.crossed[i] ?? 0} color={CORRECTION} />;
        })}
        {stampVisible && stampLay && textures.stamp && (() => {
          const k = Math.min(1, state.stamp);
          const s = 1 + (1 - k) * 0.7;
          return (
            <mesh
              position={[(stampLay.x - 0.5) * W, H / 2 - stampLay.y * H, 0.003 + (1 - k) * W * 0.25]}
              rotation={[0, 0, -stampLay.rot]}
              scale={[s, s, 1]}
              renderOrder={12}
            >
              <planeGeometry args={[stampLay.w * W, stampLay.h * H]} />
              <meshBasicMaterial map={textures.stamp} transparent opacity={Math.min(1, k * 1.6) * 0.92} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} />
            </mesh>
          );
        })()}
        {scroll && (
          <>
            {[H / 2 + r * 0.35, H / 2 - Hv - r * 0.35].map((y, i) => (
              <group key={i} position={[0, y, r * 0.4]}>
                <mesh rotation={[0, 0, Math.PI / 2]} renderOrder={11}>
                  <cylinderGeometry args={[r, r, W * 1.04, 20]} />
                  <meshBasicMaterial color={ROLLER} toneMapped={false} />
                </mesh>
                {ink && <mesh rotation={[0, 0, Math.PI / 2]} renderOrder={10} scale={[1.12, 1.01, 1.12]}>
                  <cylinderGeometry args={[r, r, W * 1.04, 20]} />
                  <meshBasicMaterial color={INK} side={THREE.BackSide} toneMapped={false} />
                </mesh>}
                {[-1, 1].map(sx => (
                  <mesh key={sx} position={[sx * (W * 0.52 + r * 0.5), 0, 0]} renderOrder={11}>
                    <sphereGeometry args={[r * 0.95, 14, 10]} />
                    <meshBasicMaterial color={KNOB} toneMapped={false} />
                  </mesh>
                ))}
              </group>
            ))}
          </>
        )}
        {state.quill && quillLine && quillText && (
          <group
            position={[
              -W / 2 + W * (quillText.cx - quillText.textFrac / 2 + quillText.textFrac * state.quill.progress),
              H / 2 - quillLine.y * H + quillLine.height * H * (0.08 + Math.sin(frame * 2.3) * 0.12),
              0.004,
            ]}
          >
            {modern ? <Pen size={W} frame={frame} /> : <Quill size={W} frame={frame} />}
          </group>
        )}
      </group>
    </group>
  );
};

let docFontsLoaded = false;

/** The document's textures once its fonts are loaded (holds the render until then). */
export function useDocTextures(spec: DocRevealSpec | undefined, look: DocLook): DocTextures | null {
  // Fonts are normally loaded by the FontGate before any frame; this is the fallback for other entry points.
  const [ready, setReady] = useState(() => (docFontsLoaded ||= docFontsAvailable()));
  const [handle] = useState(() => (ready || !spec ? null : delayRender("Loading document fonts")));
  useEffect(() => {
    if (!handle) return;
    loadDocFonts().then(() => {
      docFontsLoaded = true;
      setReady(true);
      continueRender(handle);
    });
  }, [handle]);
  return useMemo(() => (ready && spec ? docTextures(spec, look, DOC_ASPECT[spec.kind]) : null), [ready, spec, look]);
}

/** Light-mood tint on the unlit paper: it sits in the scene's light but never drops below readable. */
export function docTint(lighting: Scene3dSpec["lighting"]): string {
  switch (lighting) {
    case "golden": return "#FFF0D6";
    case "night": return "#E2E6F2";
    case "dramatic": return "#EADFD2";
    case "noir": return "#DADADA";
    default: return "#FFFFFF";
  }
}

type RevealProps = {
  spec: DocRevealSpec;
  timeline: DocTimeline;
  state: DocState;
  pose: CameraPoseLike;
  aspect: number;
  cfg: DocRevealConfig;
  /** Holder's hand in world space (the paper starts there). */
  hand?: [number, number, number];
  /** The holder shows the sheet flat in both hands, so its flight starts square to us instead of turned. */
  bothHands?: boolean;
  look: DocLook;
  tint: string;
  frame: number;
  fps: number;
};

/** Ink head of the quill shot in paper units (-0.5..0.5), averaged over a few frames so the camera glides. */
function quillFocus(spec: DocRevealSpec, tl: DocTimeline, tex: DocTextures, frame: number, fps: number): [number, number] {
  const SAMPLES = 8;
  let x = 0, y = 0;
  for (let k = 0; k < SAMPLES; k++) {
    const st = docStateAt(tl, spec, Math.max(tl.startF, frame - k), fps);
    const q = st.quill ?? { line: 0, progress: 0 };
    const tf = tex.lines[q.line]?.textFrac ?? 0.5;
    const cx = tex.lines[q.line]?.cx ?? 0.5;
    x += cx - tf / 2 + tf * q.progress - 0.5;
    y += 0.5 - (tex.layout.lines[q.line]?.y ?? 0.5);
  }
  // Follow the ink head only partway, so the start of the line being written stays in frame.
  return [(x / SAMPLES) * 0.55, y / SAMPLES];
}

/** Places the document for this frame (hand -> read pose -> out, or the grazing quill shot) and draws it. */
export const DocReveal3D: React.FC<RevealProps> = ({ spec, timeline, state, pose, aspect, cfg, hand, bothHands, look, tint, frame, fps }) => {
  const textures = useDocTextures(spec, look);
  if (!textures || !state.active) return null;
  // Until it lifts, a held document is drawn by its holder; a second one here would cut through their arm.
  if (spec.style === "push-read" && hand && state.lift <= 0) return null;
  const paperAspect = DOC_ASPECT[spec.kind];
  let placement: DocPlacement;
  if (spec.style === "quill-macro") {
    placement = macroPlacement(pose, aspect, paperAspect, quillFocus(spec, timeline, textures, frame, fps));
    placement = outPlacement(placement, pose, state.out);
  } else {
    const read = readPlacement(pose, aspect, cfg, paperAspect, undefined, DOC_FRAME_EXTRA[spec.kind]);
    const grow = 1 + state.hold * 0.04;
    const held = { ...read, width: read.width * grow, height: read.height * grow };
    const from = startPlacement(held, hand, pose, heldWidth(spec.kind));
    placement = outPlacement(state.lift < 1 ? blendPlacement(from, held, state.lift, ...(bothHands ? [0, 0] : [])) : held, pose, state.out);
  }
  return <Document3D spec={spec} placement={placement} state={state} textures={textures} tint={tint} frame={frame} modern={look.modern} />;
};
