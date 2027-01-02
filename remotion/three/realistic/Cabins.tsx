/** Draws the vehicle interiors of `lib/realisticCabins.ts`: scenery passing the windows, the sun coming in through them, and lamps. */
import React, { useMemo } from "react";
import { SCREEN } from "../finish/lights";
import * as THREE from "three";
import type { Scene3dSpec } from "../../../src/script/scriptJson.js";
import { buildCabin, buildCabinCeiling, buildStrap, CABIN, type CabinKind, DISPLAY_Z, DISPLAYS, STRAPS } from "../../lib/realisticCabins";
import type { RealisticSky } from "../../lib/realisticLight";
import { BuiltParts } from "./House";
import { Outside, OUTSIDE } from "./Room";

type Lighting = Scene3dSpec["lighting"];
export const CABIN_OF: Partial<Record<NonNullable<Scene3dSpec["enclosure"]>["type"], CabinKind>> = {
  "car-interior": "car", "bus-interior": "bus", "train-interior": "train", "aircraft-interior": "aircraft", cockpit: "cockpit",
};
/** How fast the scenery passes, in metres of the view a second, and how the cabin shakes: how often and how far. */
const RIDE: Record<CabinKind, { speed: number; beat: number; bob: number }> = {
  car: { speed: 9, beat: 13.5, bob: 0.008 }, bus: { speed: 7, beat: 12.6, bob: 0.012 }, train: { speed: 16, beat: 14.4, bob: 0.008 }, aircraft: { speed: 0.5, beat: 2.2, bob: 0.004 }, cockpit: { speed: 0, beat: 2.2, bob: 0.004 },
};
const isFlight = (kind: CabinKind) => kind === "aircraft" || kind === "cockpit";

/** The sun or moon beside the vehicle. A wall only its light can see lets it in through the windows alone. */
const SideSun: React.FC<{ kind: CabinKind; lighting: Lighting; side: 1 | -1; strength: number }> = ({ kind, lighting, side, strength }) => {
  const [color, power, high] = OUTSIDE[lighting];
  const { half, windows } = CABIN[kind];
  const target = useMemo(() => { const o = new THREE.Object3D(); o.position.set(0, 1.2, -0.5); return o; }, []);
  const screen = useMemo(() => {
    const s = new THREE.Shape([[-60, -2], [60, -2], [60, 45], [-60, 45]].map(([x, y]) => new THREE.Vector2(x!, y!)));
    for (const w of windows) s.holes.push(new THREE.Path([[w.z, w.y], [w.z, w.y + w.h], [w.z + w.w, w.y + w.h], [w.z + w.w, w.y]].map(([z, y]) => new THREE.Vector2(z! * -side, y!))));
    return new THREE.ShapeGeometry(s);
  }, [windows, side]);
  const e = (Math.min(high, 32) * Math.PI) / 180;
  return (
    <>
      <primitive object={target} />
      <directionalLight
        position={[side * Math.cos(e) * 30, 1.2 + Math.sin(e) * 30, -0.5 + Math.cos(e) * 9]} target={target} color={color} intensity={power * strength} castShadow
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={0.02} shadow-radius={3}
        shadow-camera-near={1} shadow-camera-far={60} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={8} shadow-camera-bottom={-8}
      />
      <mesh geometry={screen} position={[side * (half + 0.18), 0, 0]} rotation={[0, side * Math.PI / 2, 0]} castShadow userData={{ ink: false }}>
        <meshBasicMaterial colorWrite={false} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </>
  );
};

const screens = new Map<string, THREE.CanvasTexture>();
/** What a flight display shows: the horizon with its speed and height tapes, the route, or the engines. */
function display(kind: string): THREE.CanvasTexture {
  const hit = screens.get(kind);
  if (hit) return hit;
  const c = document.createElement("canvas");
  [c.width, c.height] = [440, 512];
  const g = c.getContext("2d")!;
  g.fillStyle = "#05080B"; g.fillRect(0, 0, 440, 512);
  g.lineWidth = 3; g.lineCap = "round"; g.font = "20px monospace"; g.textAlign = "center"; g.textBaseline = "middle";
  const stroke = (color: string, ...p: number[]) => { g.strokeStyle = color; g.beginPath(); g.moveTo(p[0]!, p[1]!); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!); g.stroke(); };
  const arc = (color: string, x: number, y: number, r: number, a: number, b: number) => { g.strokeStyle = color; g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
  if (kind === "flight") {
    g.save(); g.beginPath(); g.roundRect(86, 60, 268, 270, 40); g.clip();
    g.fillStyle = "#2673B8"; g.fillRect(86, 60, 268, 148); g.fillStyle = "#6E4A25"; g.fillRect(86, 208, 268, 130);
    stroke("#F2F2F2", 86, 208, 354, 208);
    for (const [i, w] of [[-3, 46], [-2, 26], [-1, 46], [1, 46], [2, 26], [3, 46]] as const) stroke("#F2F2F2", 220 - w, 208 + i * 30, 220 + w, 208 + i * 30);
    g.restore();
    g.lineWidth = 7; stroke("#111", 130, 208, 184, 208, 184, 220); stroke("#111", 310, 208, 256, 208, 256, 220); g.lineWidth = 3; stroke("#F4D13A", 130, 208, 184, 208, 184, 220); stroke("#F4D13A", 310, 208, 256, 208, 256, 220);
    for (const x of [18, 366]) { g.fillStyle = "#1B2228"; g.fillRect(x, 60, 56, 270); for (let i = 0; i < 9; i++) stroke("#C9D0D3", x === 18 ? 64 : 366, 74 + i * 30, x === 18 ? 74 : 376, 74 + i * 30); g.fillStyle = "#05080B"; g.fillRect(x - 2, 190, 60, 36); g.strokeStyle = "#E9EDEE"; g.strokeRect(x - 2, 190, 60, 36); g.fillStyle = "#EFF3F3"; g.fillText(x === 18 ? "280" : "350", x + 28, 209); }
    arc("#C9D0D3", 220, 500, 118, Math.PI * 1.12, Math.PI * 1.88); for (let i = 0; i < 13; i++) { const a = Math.PI * (1.14 + i * 0.06); stroke("#C9D0D3", 220 + Math.cos(a) * 118, 500 + Math.sin(a) * 118, 220 + Math.cos(a) * 106, 500 + Math.sin(a) * 106); }
    stroke("#D65BD0", 220, 392, 220, 470);
  } else if (kind === "map") {
    for (const r of [110, 210, 310]) arc(r === 310 ? "#DDE3E4" : "#5C686D", 220, 440, r, Math.PI * 1.17, Math.PI * 1.83);
    for (let i = 0; i < 23; i++) { const a = Math.PI * (1.18 + i * 0.029); stroke("#DDE3E4", 220 + Math.cos(a) * 310, 440 + Math.sin(a) * 310, 220 + Math.cos(a) * (i % 3 ? 300 : 290), 440 + Math.sin(a) * (i % 3 ? 300 : 290)); }
    for (const [x, y, r, col] of [[120, 280, 46, "#1E6B35"], [140, 290, 26, "#B59B26"], [96, 262, 24, "#1E6B35"], [330, 220, 30, "#1E6B35"]] as const) { g.fillStyle = col; g.globalAlpha = 0.75; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(x + Math.cos(i * 2.1) * r * 0.6, y + Math.sin(i * 2.7) * r * 0.5, r * 0.6, 0, 7); g.fill(); } g.globalAlpha = 1; }
    g.lineWidth = 4; stroke("#D65BD0", 220, 440, 214, 330, 262, 230, 250, 150); g.lineWidth = 3;
    for (const [x, y] of [[214, 330], [262, 230], [250, 150]] as const) stroke("#EFF3F3", x, y - 9, x + 9, y, x, y + 9, x - 9, y, x, y - 9);
    stroke("#F2F2F2", 220, 420, 204, 456, 236, 456, 220, 420);
  } else {
    for (const [x, v] of [[120, 0.72], [320, 0.7]] as const) for (const [y, k] of [[100, v], [250, v * 0.9]] as const) { g.lineWidth = 7; arc("#59646A", x, y, 58, Math.PI * 0.75, Math.PI * 2.1); g.lineWidth = 5; const a = Math.PI * (0.75 + 1.35 * k); stroke("#47C97A", x, y, x + Math.cos(a) * 52, y + Math.sin(a) * 52); g.lineWidth = 3; g.fillStyle = "#47C97A"; g.fillText((k * 125).toFixed(1), x + 36, y - 22); }
    for (let i = 0; i < 5; i++) { g.fillStyle = "#20292E"; g.fillRect(50, 350 + i * 28, 340, 10); g.fillStyle = "#47C97A"; g.fillRect(50, 350 + i * 28, 150 + 34 * ((i * 3) % 5), 10); }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  screens.set(kind, t);
  return t;
}
const Displays: React.FC<{ glow: number }> = ({ glow }) => (
  <>
    {DISPLAYS.map(([x, y, w, h, kind], i) => (
      <mesh key={i} position={[x, y, DISPLAY_Z + 0.002]} userData={{ ink: false, ...SCREEN }}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color="#050607" roughness={0.18} emissive="#FFFFFF" emissiveMap={display(kind)} emissiveIntensity={glow} />
      </mesh>
    ))}
  </>
);

export const RealisticCabin: React.FC<{ kind: CabinKind; lighting: Lighting; wallColor?: string | undefined; trimColor?: string | undefined; sky: RealisticSky; sunSide: 1 | -1; backdrop: string; weather: string; t: number }> = ({ kind, lighting, wallColor, trimColor, sky, sunSide, backdrop, weather, t }) => {
  const colors = { wall: wallColor, seat: trimColor };
  const { speed, beat, bob } = RIDE[kind];
  const { half } = CABIN[kind];
  const night = sky.dark > 0.5;
  const flight = isFlight(kind);
  const view = { sky, t, rain: weather === "rain" || weather === "mist", backdrop: flight ? "clouds" : backdrop !== "none" ? backdrop : kind === "bus" ? "skyline" : night ? "town" : "none" };
  const lampsOn = night || sky.dark > 0.3 || kind !== "car";
  const straps = kind === "bus" || kind === "train" ? STRAPS[kind] : undefined;
  // Two beats that never line up shake the cabin as a road or track does.
  const shake = bob * (Math.sin(t * beat) * 0.6 + Math.sin(t * beat * 1.73 + 1) * 0.4);
  return (
    <>
      <group position={[0, flight ? -3 : -0.6, 0]}>
        {([-1, 1] as const).map(s => <group key={s} position={[s * (half + 9), 0, -1]} rotation={[0, -s * Math.PI / 2, 0]}><Outside {...view} shift={s * speed * t} flat /></group>)}
        <group position={[0, 0, kind === "cockpit" ? -20 : -15]}><Outside {...view} shift={0} flat /></group>
      </group>
      <SideSun kind={kind} lighting={lighting} side={sunSide} strength={(weather === "rain" ? 0.4 : 1) * 0.8} />
      <group position={[0, shake, 0]}>
        <BuiltParts built={buildCabin(kind, colors)} indoors lit={lampsOn ? (night ? 0.95 : 0.7) : 0.12} cast={false} />
        <BuiltParts built={buildCabinCeiling(kind, colors)} indoors cast={false} bounce={[night ? "#D8D2C4" : "#FFF6E8", kind === "cockpit" ? 0.05 : night ? (kind === "car" ? 0.05 : 0.2) : 0.36]} />
        {straps && ([-1, 1] as const).flatMap(s => straps.z.map((z, i) => (
          <group key={`${s}${i}`} position={[s * straps.x, straps.y, z]} rotation={[Math.sin(t * 1.9 + i * 0.7) * 0.05, Math.PI / 2, Math.sin(t * 2.5 + i * 0.45 + s) * 0.09]}>
            <BuiltParts built={buildStrap(kind === "bus")} indoors cast={false} />
          </group>
        )))}
        {kind === "cockpit" && <Displays glow={night ? 0.62 : 0.85} />}
      </group>
      {kind === "car" ? <pointLight position={[0, 2.9, 0.6]} intensity={night ? 1.6 : 0.9} distance={9} color={night ? "#FFD9A6" : "#FFF4E2"} />
        : kind === "cockpit" ? <><pointLight position={[0, 1.7, -1.7]} intensity={night ? 0.9 : 0.5} distance={7} color="#BBD6E8" /><pointLight position={[0, 2.8, 1.5]} intensity={night ? 1.1 : 1.6} distance={10} color={night ? "#FFCF96" : "#F2F6FA"} /></>
          : [-5, -1.5, 2.5].map(z => <pointLight key={z} position={[0, 3.7, z]} intensity={night ? (kind === "aircraft" ? 4.5 : 7) : 3} distance={11} color={kind === "aircraft" ? "#FFEBCD" : "#FBF6EA"} />)}
    </>
  );
};
