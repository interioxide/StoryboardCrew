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

export const Sky: React.FC<{ day: Daylight; eye: P3; t: number; /** What to keep in the shadows' reach, where that is not the middle of the place, and how far they reach. */ look?: P3; reach?: number; /** Open sea to the horizon: no far hills. */ open?: boolean }> = ({ day: { sky, sun, low, wet }, eye, t, look, reach = 36, open = false }) => {
  const { gl, scene } = useThree();
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.02;
  scene.environment = mirror(gl);
  scene.environmentIntensity = 0.5 * (1 - 0.1 * wet) * (1 - 0.15 * low);
  const target = React.useMemo(() => new THREE.Object3D(), []);
  const mid = new THREE.Vector3();
  if (look) {
    // Moved in whole dots of the shadow picture, so that edges of shadows do not crawl while the camera travels.
    const way = new THREE.Vector3(...sun), right = new THREE.Vector3(0, 1, 0).cross(way).normalize(), up = way.clone().cross(right), dot = (2 * reach) / 3072, p = new THREE.Vector3(...look);
    mid.addScaledVector(right, Math.round(p.dot(right) / dot) * dot).addScaledVector(up, Math.round(p.dot(up) / dot) * dot).addScaledVector(way, p.dot(way));
  }
  target.position.copy(mid);
  const key = new THREE.Color("#FFF1DC").lerp(new THREE.Color("#FFC48A"), low * 0.6);
  return <>
    <RealisticSkyDome sky={sky} sun={sun} eye={eye} t={t} far={open ? null : "plain"} land={sky.haze} clear={1 - 0.5 * wet} />
    <fog attach="fog" args={[sky.haze, 55, 340]} />
    <hemisphereLight args={[new THREE.Color(sky.horizon), new THREE.Color("#6E7A45"), 0.95 * (1 + 0.95 * wet + 0.3 * low)]} />
    <primitive object={target} />
    <directionalLight target={target} position={[mid.x + sun[0] * 2 * (reach - 1), mid.y + sun[1] * 2 * (reach - 1), mid.z + sun[2] * 2 * (reach - 1)]} intensity={3.5 * (1 - 0.7 * wet) * (1 + 0.12 * low)} color={key} castShadow
      shadow-mapSize={[3072, 3072]} shadow-bias={-0.0005} shadow-normalBias={0.05} shadow-radius={2 + 5 * wet}
      shadow-camera-left={-reach} shadow-camera-right={reach} shadow-camera-top={reach} shadow-camera-bottom={-reach} shadow-camera-near={1} shadow-camera-far={reach === 36 ? 170 : reach * 4.6} />
  </>;
};
