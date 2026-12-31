/** Sun, sky and reflected light of a finished world. Hour and rain change all of them together. */
import { useThree } from "@react-three/fiber";
import React from "react";
import * as THREE from "three";
import { REALISTIC_SKY } from "../../../lib/realisticLight";
import type { Daylight } from "../../../lib/world/look";
import type { P3 } from "../../../lib/world/types";
import { RealisticSkyDome } from "../../realistic/Outdoors";

/** A small sky for shiny things to mirror; built once, as its strength is what changes. */
const mirrored = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
function mirror(gl: THREE.WebGLRenderer): THREE.Texture {
  const had = mirrored.get(gl);
  if (had) return had;
  const scene = new THREE.Scene();
  const ball = new THREE.SphereGeometry(20, 24, 24);
  const [up, side, down, k] = [new THREE.Color(REALISTIC_SKY.day.zenith), new THREE.Color(REALISTIC_SKY.day.horizon), new THREE.Color("#5F6B42"), new THREE.Color()];
  const colours: number[] = [];
  const at = ball.getAttribute("position");
  for (let i = 0; i < at.count; i++) {
    const y = at.getY(i) / 20;
    if (y >= 0) k.lerpColors(side, up, Math.sqrt(y)); else k.lerpColors(side, down, Math.min(1, -y * 5));
    colours.push(k.r, k.g, k.b);
  }
  ball.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  scene.add(new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(2.2, 12, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8.4, 7.2) }));
  lamp.position.set(-6, 13, 8);
  scene.add(lamp);
  const make = new THREE.PMREMGenerator(gl);
  const out = make.fromScene(scene, 0.03).texture;
  make.dispose();
  mirrored.set(gl, out);
  return out;
}

export const Sky: React.FC<{ day: Daylight; eye: P3; t: number }> = ({ day: { sky, sun, low, wet }, eye, t }) => {
  const { gl, scene } = useThree();
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.02;
  scene.environment = mirror(gl);
  scene.environmentIntensity = 0.5 * (1 - 0.1 * wet) * (1 - 0.15 * low);
  const target = React.useMemo(() => new THREE.Object3D(), []);
  const key = new THREE.Color("#FFF1DC").lerp(new THREE.Color("#FFC48A"), low * 0.6);
  return <>
    <RealisticSkyDome sky={sky} sun={sun} eye={eye} t={t} far="plain" land={sky.haze} clear={1 - 0.5 * wet} />
    <fog attach="fog" args={[sky.haze, 55, 340]} />
    <hemisphereLight args={[new THREE.Color(sky.horizon), new THREE.Color("#6E7A45"), 0.95 * (1 + 0.95 * wet + 0.3 * low)]} />
    <primitive object={target} />
    <directionalLight target={target} position={[sun[0] * 70, sun[1] * 70, sun[2] * 70]} intensity={3.5 * (1 - 0.7 * wet) * (1 + 0.12 * low)} color={key} castShadow
      shadow-mapSize={[3072, 3072]} shadow-bias={-0.0005} shadow-normalBias={0.05} shadow-radius={2 + 5 * wet}
      shadow-camera-left={-36} shadow-camera-right={36} shadow-camera-top={36} shadow-camera-bottom={-36} shadow-camera-near={1} shadow-camera-far={170} />
  </>;
};
