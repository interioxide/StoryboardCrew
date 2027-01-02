/**
 * Draws the rooms of `lib/realisticRoom.ts`. The view outside stands behind the wall, and the sun or moon shines in
 * through the real openings: a second shadow light behind the house, held back by a wall only that light can see.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import type { Scene3dSpec } from "../../../src/script/scriptJson.js";
import { REALISTIC_SKY, type RealisticSky } from "../../lib/realisticLight";
import { buildRoom, type RoomOptions } from "../../lib/realisticRoom";
import { getStainedGlassTexture } from "../textures";
import { NOISE } from "./glsl";
import { BuiltParts } from "./House";
import { SUNBEAM, windowBeam } from "../../lib/beams";
import { Beams } from "../finish/beams";

type Lighting = Scene3dSpec["lighting"];
/** Light from outside: colour, strength, height above the horizon in degrees, and how far round to the left. */
export const OUTSIDE: Record<Lighting, readonly [string, number, number, number]> = {
  day: ["#FFF0D6", 7, 24, 24], golden: ["#FFB870", 8, 19, 30], sunset: ["#FF9A5C", 6, 16, 32], clinical: ["#FFFFFF", 3.4, 28, 20],
  overcast: ["#DDE6EE", 0.9, 55, 8], storm: ["#B6C6D6", 0.6, 55, 10], night: ["#8FA9DE", 2.4, 24, 26], noir: ["#D5DEEA", 4, 21, 30], dramatic: ["#9DB2D8", 2.2, 21, 30], candlelit: ["#7F96C6", 1.2, 24, 26],
};

const VIEW = /* glsl */ `
  varying vec2 vAt; uniform vec3 uTop, uLow, uHaze, uLand; uniform float uDark, uCover, uKind, uTime, uRain, uShift;
  ${NOISE}
  float ridge(float x, float k){ return fbm3(vec2(x * k, 3.0 + k)); }
  void main(){
    float y = vAt.y, x = vAt.x; float up = clamp(y / 9.0, 0.0, 1.0);
    vec3 sky = mix(uLow, uTop, pow(up, 0.75));
    float cloud = smoothstep(1.0 - uCover, 1.25 - uCover * 0.6, fbm(vec2(x * 0.16 + uTime * 0.01, y * 0.42) + 4.0) + 0.12);
    sky = mix(sky, mix(uLow, vec3(1.0), 0.6 * (1.0 - uDark)), cloud * 0.7 * (1.0 - 0.7 * uDark));
    vec2 s = floor(vAt * 9.0); vec2 o = fract(vAt * 9.0) - 0.5 - 0.6 * (h2(s) - 0.5);
    sky += uDark * (1.0 - cloud) * step(0.94, h1(s + 5.0)) * smoothstep(0.09, 0.0, length(o)) * smoothstep(2.0, 5.0, y) * 0.8;
    vec3 col = sky;
    // Near things pass a moving window faster than far ones.
    if (uKind > 2.5) { float up = fbm(vec2(x * 0.22 + uShift * 0.3, y * 0.5 + 3.0)), puff = fbm(vec2(x * 0.7 + uShift, y * 1.4)), top = 5.2 + 1.5 * up; float sea = smoothstep(0.35, -0.35, y - top); vec3 lit = mix(mix(uLow, vec3(1.0), 0.75), uTop * 1.1, 0.55 * smoothstep(0.35, 0.8, puff) + 0.25 * smoothstep(5.0, 0.0, y)) * mix(1.0, 0.14, uDark); gl_FragColor = vec4(mix(sky, lit, sea) * mix(1.12, 0.8, uDark), 1.0); }
    else {
    x += uShift * 0.16;
    // Far hills, then trees or roofs, out of focus as they would be from indoors.
    float far = 2.6 + 1.5 * ridge(x, 0.22); col = mix(col, mix(uHaze, uLand * vec3(0.4, 0.46, 0.42), 0.45), smoothstep(0.05, -0.05, y - far) * 0.9);
    x += uShift * 0.34;
    if (uKind > 1.5) { float c = floor(x / 0.9), tall = 1.6 + 3.4 * h1(vec2(c, 2.0)); float in_ = smoothstep(0.03, -0.03, y - tall); vec2 w = fract(vec2(x / 0.18, y / 0.26)); float win = step(0.25, w.x) * step(w.x, 0.75) * step(0.3, w.y) * step(w.y, 0.8), lamp = h1(floor(vec2(x / 0.18, y / 0.26))), on = smoothstep(0.7, 1.0, lamp) * uDark;
      vec3 wall = mix(uHaze, uLand * (0.3 + 0.3 * h1(vec2(c, 9.0))), 0.7); col = mix(col, mix(wall, wall * 0.7, win) + win * on * vec3(0.9, 0.62, 0.3), in_); }
    else if (uKind > 0.5) { float c = x / 3.6, id = floor(c), f = abs(fract(c) - 0.5) * 2.0, h = 3.0 + 0.7 * h1(vec2(id, 1.0)); float roof = h + 1.1 * (1.0 - f); float in_ = smoothstep(0.03, -0.03, y - roof) * step(f, 0.93); vec3 wall = mix(uLand * vec3(0.5, 0.45, 0.38), uHaze, 0.2), tile = mix(uLand * vec3(0.4, 0.2, 0.14), uHaze, 0.12); vec2 w = abs(vec2(f - 0.45, y - h + 0.62)); float lamp = smoothstep(0.02, -0.02, max(w.x - 0.16, w.y - 0.26)); vec3 house = mix(wall, tile, smoothstep(-0.02, 0.02, y - h)); house = mix(house, mix(house * 0.35, vec3(1.0, 0.7, 0.36), uDark), lamp); col = mix(col, house, in_); }
    x += uShift * 0.5;
    float crown = 2.0 + 2.6 * pow(fbm3(vec2(x * 0.75, 8.0)), 1.4) + 0.2 * fbm3(vec2(x * 6.0, 1.0)); float leafy = smoothstep(0.1, -0.1, y - (uKind > 0.5 ? crown * 0.75 : crown));
    float dapple = fbm(vec2(vAt.x + uShift, vAt.y) * vec2(2.4, 3.0) + 7.0); col = mix(col, mix(uLand * mix(vec3(0.07, 0.13, 0.05), vec3(0.34, 0.45, 0.17), dapple * dapple * 1.7), uHaze, 0.12), leafy);
    col = mix(col, uLand * vec3(0.33, 0.4, 0.18) * (0.75 + 0.5 * dapple), smoothstep(0.75, 0.55, y + 0.1 * dapple));
    // A room is darker than the day outside, so the view is a little overexposed.
    col *= mix(1.3, 0.8, uDark); col = mix(col, uHaze, 0.25 * uRain);
    gl_FragColor = vec4(col, 1.0); }
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** The view through a room's windows. `pane` shows it in a single window of that size instead. */
export const Outside: React.FC<{ sky: RealisticSky; backdrop: string; t: number; rain: boolean; pane?: readonly [number, number]; /** How far the view has moved past, for a vehicle. */ shift?: number; /** Stand it where its parent is. */ flat?: boolean }> = ({ sky, backdrop, t, rain, pane, shift = 0, flat }) => {
  const m = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: "varying vec2 vAt; uniform vec2 uAt; void main(){ vAt = position.xy * uAt.x + vec2(0.0, uAt.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: VIEW,
    uniforms: { uShift: { value: 0 }, uAt: { value: new THREE.Vector2(1, 11) }, uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uLand: { value: new THREE.Color() }, uDark: { value: 0 }, uCover: { value: 0 }, uKind: { value: 0 }, uTime: { value: 0 }, uRain: { value: 0 } },
  }), []);
  const u = m.uniforms;
  if (pane) u.uAt!.value.set(2.2, 2.6);
  u.uTop!.value.set(sky.zenith); u.uLow!.value.set(sky.horizon); u.uHaze!.value.set(sky.haze);
  u.uLand!.value.set(sky.ground).multiplyScalar(1 - 0.72 * sky.dark);
  u.uDark!.value = sky.dark; u.uCover!.value = sky.cover; u.uTime!.value = t; u.uRain!.value = rain ? 1 : 0;
  u.uShift!.value = shift;
  u.uKind!.value = backdrop === "clouds" ? 3 : backdrop === "skyline" ? 2 : backdrop === "town" ? 1 : 0;
  return <mesh position={pane ? [0, 0, 0.02] : flat ? [0, 10, 0] : [0, 10, -5]} material={m} userData={{ ink: false }}><planeGeometry args={pane ? [...pane] : [70, 22]} /></mesh>;
};

/** Sun or moon behind the back wall. Only its own openings let it in. */
const LightIn: React.FC<{ lighting: Lighting; holes: ReturnType<typeof buildRoom>["holes"]; strength: number; t: number }> = ({ lighting, holes, strength, t }) => {
  const [color, power, high, round] = OUTSIDE[lighting];
  const target = useMemo(() => { const o = new THREE.Object3D(); o.position.set(0, 1.5, 7); return o; }, []);
  const from = useMemo(() => {
    const [e, a] = [(high * Math.PI) / 180, (round * Math.PI) / 180];
    return [-Math.sin(a) * Math.cos(e) * 34, 1.5 + Math.sin(e) * 34, 7 - Math.cos(a) * Math.cos(e) * 34] as [number, number, number];
  }, [high, round]);
  const screen = useMemo(() => {
    const s = new THREE.Shape([new THREE.Vector2(-60, -2), new THREE.Vector2(60, -2), new THREE.Vector2(60, 45), new THREE.Vector2(-60, 45)]);
    for (const h of holes) s.holes.push(new THREE.Path([[h.x, h.y], [h.x, h.y + h.h], [h.x + h.w, h.y + h.h], [h.x + h.w, h.y]].map(([x, y]) => new THREE.Vector2(x! - 13, y!))));
    return new THREE.ShapeGeometry(s);
  }, [holes]);
  const beams = useMemo(() => {
    const way = [-from[0], 1.5 - from[1], 7 - from[2]] as const;
    return holes.map(h => windowBeam({ x: h.x - 13, y: h.y, w: h.w, h: h.h }, way, color, SUNBEAM[lighting]! * Math.min(1, strength)));
  }, [from, holes, color, lighting, strength]);
  return (
    <>
      <Beams beams={beams} t={t} />
      <primitive object={target} />
      <directionalLight
        position={from} target={target} color={color} intensity={power * strength} castShadow
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={0.02} shadow-radius={3}
        shadow-camera-near={1} shadow-camera-far={70} shadow-camera-left={-20} shadow-camera-right={20} shadow-camera-top={12} shadow-camera-bottom={-12}
      />
      <mesh geometry={screen} position={[0, 0, 0.12]} castShadow userData={{ ink: false }}>
        <meshBasicMaterial colorWrite={false} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </>
  );
};

/** Paper screens and stained glass glow with the light behind them. */
const Panes: React.FC<{ holes: ReturnType<typeof buildRoom>["holes"]; lighting: Lighting; kind: "paper" | "stained" }> = ({ holes, lighting, kind }) => {
  const dark = lighting === "night" || lighting === "noir" || lighting === "candlelit" || lighting === "dramatic";
  return (
    <>
      {holes.map((h, i) => (
        <mesh key={i} position={[h.x + h.w / 2 - 13, h.y + h.h / 2, kind === "paper" ? 0.19 : 0.04]} userData={{ ink: false }}>
          <planeGeometry args={[h.w, h.h]} />
          {kind === "paper"
            ? <meshStandardMaterial color="#D9CFB8" emissive={dark ? "#33415F" : "#F3E4C4"} emissiveIntensity={dark ? 0.25 : 0.5} roughness={0.95} />
            : <meshBasicMaterial map={getStainedGlassTexture(lighting, i)} />}
        </mesh>
      ))}
    </>
  );
};

export const RealisticRoom: React.FC<{ options: RoomOptions; lighting: Lighting; sky: RealisticSky; backdrop: string; weather: string; t: number }> = ({ options, lighting, sky, backdrop, weather, t }) => {
  const key = JSON.stringify(options);
  const room = useMemo(() => buildRoom(options), [key]);
  const pane = room.paper ? "paper" as const : !options.house && options.windows === "stained-glass" ? "stained" as const : undefined;
  return (
    <>
      <BuiltParts built={room.built} indoors cast={false} lit={sky.dark < 0.3 ? 0.8 : sky.dark < 0.5 ? 0.45 : 0.05} />
      <BuiltParts built={room.ceiling} indoors cast={false} bounce={[sky.dark > 0.3 ? "#8C7A6A" : "#FFF3E2", sky.dark > 0.3 ? 0.24 : 0.42]} />
      {room.holes.length > 0 && <Outside sky={lighting === "candlelit" ? REALISTIC_SKY.night : sky} backdrop={backdrop} t={t} rain={weather === "rain" || weather === "mist"} />}
      {room.holes.length > 0 && <LightIn lighting={lighting} holes={room.holes} strength={room.paper ? 0 : (weather === "rain" ? 0.4 : 1) * (pane === "stained" ? 0.5 : 1)} t={t} />}
      {pane && <Panes holes={room.holes} lighting={lighting} kind={pane} />}
    </>
  );
};
