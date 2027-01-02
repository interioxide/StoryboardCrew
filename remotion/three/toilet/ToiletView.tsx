/** A flush toilet cut open in its bathroom, its water, air and waste moving through named stages. It fills the frame; no people. */
import React, { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { sceneGrade } from "../../lib/finish";
import { toiletCamera } from "../../lib/toilet/camera";
import { along, BODY, bowlAt, CREST, RIM_Y, RINGS, S_LEVEL, S_SEEN } from "../../lib/toilet/shape";
import { flowAt, runAt, type Flow, type ToiletStep } from "../../lib/toilet/stages";
import { EngineeringPost } from "../engineering/EngineeringPost";
import type { Scene3DProps } from "../Scene3D";
import { made } from "../realistic/made";
import { cutClay, floorTiles, glaze, groundCut, hollow, innerGlaze, passageWater, pipeCut, pipeInside, rinseWater, streamWater, wallTiles, waste, waterTop, waterUniforms, type WaterUniforms } from "./materials";
import { Marks } from "./Marks";
import { Glass, Pail } from "./Pourers";
import { backEdge, band, body, bodyEdges, DUCT, FLOOR_RING, frontEdge, ground, halfDisc, mouthRing, mouthWall, passage, passageFace, plate, rinseSkin, stream, TANK, WALL } from "./shapes";

/** Stage units for one metre, which keeps shadows and crevice shade at a good size. */
const SCALE = 4;
const LENS = 27;
const SAW = { from: 0.62, to: -0.56 };
const WALL_X = -0.362, BACK_Z = -0.8;

const Setup: React.FC = () => {
  const { gl, scene } = useThree();
  // Runs while rendering: an effect would run after the first frame has already been captured.
  useMemo(() => {
    gl.localClippingEnabled = true;
    gl.toneMapping = THREE.NeutralToneMapping;
    gl.toneMappingExposure = 1.02;
    const pmrem = new THREE.PMREMGenerator(gl);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    scene.environmentIntensity = 0.42;
    pmrem.dispose();
  }, [gl, scene]);
  return null;
};

const Camera: React.FC<{ pos: readonly number[]; lookAt: readonly number[]; far: number }> = ({ pos, lookAt, far }) => {
  const camera = useThree(s => s.camera) as THREE.PerspectiveCamera;
  camera.position.set(pos[0]! * SCALE, pos[1]! * SCALE, pos[2]! * SCALE);
  camera.lookAt(lookAt[0]! * SCALE, lookAt[1]! * SCALE, lookAt[2]! * SCALE);
  camera.fov = LENS;
  camera.near = 0.15;
  camera.far = far;
  camera.updateProjectionMatrix();
  return null;
};

type Skins = ReturnType<typeof useSkins>;
const useSkins = () => useMemo(() => ({
  glaze: glaze(), inner: innerGlaze(), hollow: hollow(), clay: cutClay(), pipeCut: pipeCut(), pipe: pipeInside(), ground: groundCut(), floor: floorTiles(), tiles: wallTiles(), waste: waste(),
  chrome: new THREE.MeshStandardMaterial({ color: "#C9CDD0", metalness: 1, roughness: 0.16, ...made("metal") }),
  rubber: new THREE.MeshStandardMaterial({ color: "#B3342B", roughness: 0.55, side: THREE.DoubleSide, ...made("plastic") }),
  white: new THREE.MeshStandardMaterial({ color: "#E4E5E0", roughness: 0.4, side: THREE.DoubleSide, ...made("plastic") }),
  grey: new THREE.MeshStandardMaterial({ color: "#5E676D", roughness: 0.5, ...made("plastic") }),
  blue: new THREE.MeshStandardMaterial({ color: "#1F63B5", roughness: 0.38, side: THREE.DoubleSide, ...made("plastic") }),
  plaster: new THREE.MeshStandardMaterial({ color: "#8C8578", roughness: 0.95, ...made("plaster") }),
}), []);

const Box: React.FC<{ x: [number, number]; y: [number, number]; z: [number, number]; skin: THREE.Material }> = ({ x, y, z, skin }) => (
  <mesh position={[(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2]} material={skin} castShadow receiveShadow><boxGeometry args={[x[1] - x[0], y[1] - y[0], z[1] - z[0]]} /></mesh>
);

/** One side of the toilet's outside. The near side is sawn away when it opens. */
const Outside: React.FC<{ side: 1 | -1; skins: Skins }> = ({ side, skins }) => {
  const g = useMemo(() => ({ body: body(side), deck: mouthRing(side, 0.4, -0.012, 0.03), lip: mouthWall(side, RIM_Y, 0.4, -0.012), seat: mouthRing(side, 0.424, -0.024, 0.036), seatIn: mouthWall(side, 0.404, 0.424, -0.024), seatOut: mouthWall(side, 0.404, 0.424, 0.036) }), [side]);
  const z = (n: number): [number, number] => (side < 0 ? [-n, -0.001] : [0, n]);
  const T = TANK;
  const shell = side < 0 ? undefined : skins.glaze;
  return (
    <>
      <mesh geometry={g.body} material={skins.glaze} castShadow receiveShadow />
      <mesh geometry={g.deck} material={skins.glaze} receiveShadow /><mesh geometry={g.lip} material={skins.glaze} />
      {/* The ledge the tank stands on. */}
      <Box x={[BODY[0]!.back + 0.004, T.hole - T.holeR]} y={[0.386, 0.4]} z={z(0.165)} skin={skins.glaze} />
      <Box x={[T.hole + T.holeR, -0.03]} y={[0.386, 0.4]} z={z(0.165)} skin={skins.glaze} />
      <mesh geometry={g.seat} material={skins.white} castShadow receiveShadow /><mesh geometry={g.seatIn} material={skins.white} /><mesh geometry={g.seatOut} material={skins.white} />
      {shell ? <Box x={[T.back, T.front]} y={[T.floor - 0.006, T.top]} z={[0, T.half]} skin={shell} /> : (
        <>
          <Box x={[T.back, T.front]} y={[T.floor - 0.006, T.top]} z={[-T.half, -T.half + T.wall]} skin={skins.glaze} />
          <Box x={[T.back, T.back + T.wall]} y={[T.floor - 0.006, T.top]} z={[-T.half, -0.0005]} skin={skins.glaze} />
          <Box x={[T.front - T.wall, T.front]} y={[T.floor - 0.006, T.top]} z={[-T.half, -0.0005]} skin={skins.glaze} />
          <Box x={[T.back, T.front]} y={[T.floor - 0.006, T.floor + 0.004]} z={[-T.half, -0.034]} skin={skins.glaze} />
        </>
      )}
      <Box x={[T.back - 0.008, T.front + 0.01]} y={[T.top, T.top + 0.026]} z={side < 0 ? [-T.half - 0.008, -0.0005] : [0, T.half + 0.008]} skin={skins.glaze} />
    </>
  );
};

/** Every face the saw left, in fired clay, with the hollows behind them. */
const CutFaces: React.FC<{ skins: Skins }> = ({ skins }) => {
  const clay = useMemo(() => {
    const T = TANK, half = WALL;
    return [
      band(backEdge(8, FLOOR_RING), half, 0.0009), band([...frontEdge(0, FLOOR_RING)].reverse(), half, 0.0009),
      band([...bodyEdges.back], -half), band([...bodyEdges.front].reverse(), -half),
      // The rim and its channel, the ledge, and the way in from the tank.
      plate(0.374, 0.416, 0.39, 0.402), plate(0.374, 0.386, 0.36, 0.392), plate(0.404, 0.414, 0.36, 0.392),
      plate(DUCT.from - 0.03, DUCT.from, DUCT.bottom - 0.01, 0.408), plate(DUCT.from - 0.01, DUCT.to - 0.002, DUCT.bottom - WALL, DUCT.bottom),
      plate(TANK.hole + TANK.holeR, DUCT.to, DUCT.top, 0.401), plate(BODY[0]!.back + 0.004, DUCT.from, 0.388, 0.401),
      // The tank.
      plate(T.back, T.back + T.wall, T.floor - 0.006, T.top), plate(T.front - T.wall, T.front, T.floor - 0.006, T.top),
      plate(T.back, T.hole - T.holeR, T.floor - 0.006, T.floor + 0.006), plate(T.hole + T.holeR, T.front, T.floor - 0.006, T.floor + 0.006),
      plate(T.back - 0.008, T.front + 0.01, T.top, T.top + 0.026),
    ];
  }, []);
  const pipe = useMemo(() => [band(backEdge(FLOOR_RING - 6, RINGS.length), 0.007, 0.0006), band([...frontEdge(FLOOR_RING - 6, RINGS.length)].reverse(), 0.007, 0.0006)], []);
  const seat = useMemo(() => [plate(0.362, 0.422, 0.404, 0.424, 0.0006), plate(-0.058, 0.002, 0.404, 0.424, 0.0006)], []);
  return (
    <>
      {clay.map((g, i) => <mesh key={i} geometry={g} material={skins.clay} receiveShadow />)}
      {pipe.map((g, i) => <mesh key={i} geometry={g} material={skins.pipeCut} receiveShadow />)}
      {seat.map((g, i) => <mesh key={i} geometry={g} material={skins.white} />)}
    </>
  );
};

/** What stands in the tank: the valve that opens, the overflow, the float and the chain. */
const Works: React.FC<{ flow: Flow; skins: Skins }> = ({ flow, skins }) => {
  const { hole, floor } = TANK, lift = flow.flap * 1.05, tip: [number, number] = [hole + 0.02 - 0.062 * Math.cos(lift) + 0.03, floor + 0.022 + 0.062 * Math.sin(lift)];
  const arm = floor + 0.325, chain = Math.max(0.05, arm - tip[1]), float = Math.min(0.7, flow.tank) - 0.03;
  const rod = (x: number, y0: number, y1: number, r: number, z: number, skin: THREE.Material) => <mesh position={[x, (y0 + y1) / 2, z]} material={skin} castShadow><cylinderGeometry args={[r, r, y1 - y0, 20]} /></mesh>;
  return (
    <>
      <mesh position={[hole, floor + 0.012, -0.001]} rotation={[-Math.PI / 2, 0, 0]} material={skins.grey}><ringGeometry args={[0.028, 0.038, 40, 1, 0, Math.PI]} /></mesh>
      {rod(hole - 0.05, floor, 0.722, 0.011, -0.05, skins.white)}
      {/* The flapper turns on a hinge beside the overflow. */}
      <group position={[hole + 0.036, floor + 0.016, -0.016]} rotation={[0, 0, -lift]}>
        <mesh position={[-0.036, 0.003, 0]} material={skins.rubber} castShadow><cylinderGeometry args={[0.034, 0.032, 0.008, 36]} /></mesh>
        <mesh position={[-0.036, 0.01, 0]} scale={[1, 0.62, 1]} material={skins.rubber} castShadow><sphereGeometry args={[0.022, 28, 18]} /></mesh>
      </group>
      {Array.from({ length: Math.floor(chain / 0.0085) }, (_, i) => (
        <mesh key={i} position={[tip[0] + 0.004, arm - 0.004 - i * 0.0085, -0.014]} rotation={[0, i % 2 ? Math.PI / 2 : 0, 0]} material={skins.chrome}><torusGeometry args={[0.0042, 0.0011, 8, 14]} /></mesh>
      ))}
      <mesh position={[(tip[0] - 0.16) / 2, arm + 0.002 + flow.flap * 0.006, -0.014]} rotation={[0, 0, Math.PI / 2 - flow.flap * 0.12]} material={skins.chrome} castShadow><cylinderGeometry args={[0.0032, 0.0032, Math.abs(tip[0] + 0.16), 12]} /></mesh>
      {/* The handle outside. */}
      <group position={[TANK.front + 0.006, arm + 0.002, -0.014]} rotation={[flow.flap * 0.5, 0, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]} material={skins.chrome} castShadow><cylinderGeometry args={[0.013, 0.013, 0.014, 28]} /></mesh>
        <mesh position={[0.014, 0, -0.03]} rotation={[Math.PI / 2, 0, 0]} material={skins.chrome} castShadow><capsuleGeometry args={[0.006, 0.06, 8, 16]} /></mesh>
      </group>
      {rod(-0.314, floor, 0.735, 0.0065, -0.075, skins.grey)}
      <mesh position={[-0.314, float, -0.075]} material={skins.blue} castShadow><cylinderGeometry args={[0.019, 0.019, 0.05, 28]} /></mesh>
      <mesh position={[-0.314, 0.738, -0.075]} material={skins.grey} castShadow><cylinderGeometry args={[0.015, 0.012, 0.022, 24]} /></mesh>
    </>
  );
};

/** All the water there is at this moment. */
const Water: React.FC<{ flow: Flow; u: WaterUniforms }> = ({ flow, u }) => {
  const skins = useMemo(() => ({ face: passageWater(u), top: waterTop(u, true), calm: waterTop(u, false), rinse: rinseWater(u) }), [u]);
  const pour = useMemo(() => ({ value: 0 }), []);
  const fall = useMemo(() => streamWater(u, pour), [u, pour]);
  pour.value = Math.min(1, flow.rinse * 1.4);
  const g = useMemo(() => ({ face: passageFace(-0.0012), disc: halfDisc(), rinse: rinseSkin(), box: plate(0, 1, 0, 1, -0.0012) }), []);
  const b = bowlAt(flow.level), T = TANK, inside = { x0: T.back + T.wall, x1: T.front - T.wall };
  const sheet = useMemo(() => stream([-0.018, (DUCT.top + DUCT.bottom) / 2, -0.016], [Math.max(0.045, b.back + 0.045), flow.level, -0.016], 0.017, 0.3), [b.back, flow.level]);
  const tankFace = useMemo(() => faceSkin(u), [u]);
  const runs = flow.rinse > 0.02;
  return (
    <>
      <mesh geometry={g.face} material={skins.face} renderOrder={6} />
      <mesh geometry={g.disc} material={skins.top} position={[(b.back + b.front) / 2, flow.level, -0.0012]} scale={[(b.front - b.back) / 2, 1, b.deep]} renderOrder={5} />
      <mesh geometry={g.rinse} material={skins.rinse} renderOrder={4} />
      {/* The tank. */}
      <mesh geometry={g.box} material={tankFace} position={[inside.x0, T.floor + 0.006, 0]} scale={[inside.x1 - inside.x0, Math.max(0.001, flow.tank - T.floor - 0.006), 1]} renderOrder={6} />
      <mesh material={skins.calm} position={[(inside.x0 + inside.x1) / 2, flow.tank, -(T.half - T.wall) / 2]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={5}><planeGeometry args={[inside.x1 - inside.x0, T.half - T.wall]} onUpdate={runOnPlane} /></mesh>
      {/* Down through the hole and along under the ledge, then over the back of the bowl. */}
      {runs && <mesh geometry={g.box} material={tankFace} position={[T.hole - T.holeR, DUCT.bottom, 0]} scale={[T.holeR * 2, T.floor + 0.008 - DUCT.bottom, 1]} renderOrder={6} />}
      {runs && <mesh geometry={g.box} material={tankFace} position={[T.hole + T.holeR, DUCT.bottom, 0]} scale={[DUCT.to - T.hole - T.holeR, (DUCT.top - DUCT.bottom) * Math.min(1, flow.rinse * 1.2), 1]} renderOrder={6} />}
      {runs && <mesh geometry={sheet} material={fall} renderOrder={7} />}
    </>
  );
};
const runOnPlane = (g: THREE.BufferGeometry) => { if (!g.getAttribute("aRun")) g.setAttribute("aRun", new THREE.BufferAttribute(new Float32Array((g.getAttribute("uv").array as Float32Array).map(v => v * 2 - 1)), 2)); };
/** A plain sheet of water for the tank and the way to the bowl. */
const faceSkin = (u: WaterUniforms) => new THREE.ShaderMaterial({
  uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: "varying vec2 vQ; varying vec3 vW; void main(){ vQ = position.xy; vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform float uTime, uRinse; varying vec2 vQ; varying vec3 vW;
    float h(vec2 p){ p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
    void main(){ vec2 p = vW.xy / ${SCALE.toFixed(1)}; float low = vW.y < ${(TANK.floor * SCALE).toFixed(3)} ? 1.0 : 0.0;
      vec3 col = mix(vec3(0.02, 0.23, 0.41), vec3(0.09, 0.47, 0.63), vQ.y * (1.0 - low) + 0.5 * low);
      vec2 q = p * 30.0 + vec2(uTime * 0.3, -uTime * 0.2); col += vec3(0.08, 0.18, 0.2) * pow(1.0 - abs(2.0 * n(q + 1.5 * n(q + 3.0)) - 1.0), 6.0) * (1.0 - low);
      col += vec3(0.3, 0.42, 0.44) * smoothstep(0.55, 0.9, n(vec2(p.x * 26.0 - uTime * 11.0, p.y * 190.0))) * low * uRinse;
      float top = smoothstep(0.975, 0.995, vQ.y) * (1.0 - low); col += vec3(0.45, 0.58, 0.6) * top; gl_FragColor = vec4(col, 0.74);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

const LUMPS = [{ back: 0, size: 1, turn: 0.4, off: 0.2 }, { back: 0.034, size: 0.82, turn: -0.7, off: -0.35 }, { back: 0.06, size: 0.62, turn: 1.1, off: 0.3 }];
const Waste: React.FC<{ flow: Flow; skins: Skins; run: number }> = ({ flow, skins, run }) => {
  const g = useMemo(() => {
    const c = new THREE.CapsuleGeometry(0.0155, 0.032, 18, 36), at = c.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < at.count; i++) {
      const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)], k = 1 + 0.1 * Math.sin(y * 330 + 1) + 0.07 * Math.sin(x * 420 + z * 380 + y * 120);
      at.setXYZ(i, x * k + 0.004 * Math.sin(y * 70), y, z * k);
    }
    c.computeVertexNormals();
    return c;
  }, []);
  if (flow.soiled < 0.02) return null;
  return (
    <>
      {LUMPS.map((l, i) => {
        const { at, way } = along(flow.waste - l.back), sway = l.off * 0.012, a = Math.atan2(way[1], way[0]) + Math.PI / 2 + l.turn * 0.35 * Math.sin(run * 3 + i * 2);
        return <mesh key={i} geometry={g} material={skins.waste} position={[at[0] - way[1] * sway, at[1] + way[0] * sway, -0.003]} rotation={[0, run * 1.5 + i, a, "ZYX"]} scale={l.size * (0.4 + 0.6 * flow.soiled)} renderOrder={9} />;
      })}
    </>
  );
};

/** The bathroom behind: tiled walls, a window, and a pail with its dipper. */
const Room: React.FC<{ skins: Skins }> = ({ skins }) => {
  const walls = useMemo(() => ({ back: new THREE.PlaneGeometry(4, 2.4).translate(0.6, 1.2, BACK_Z), side: new THREE.PlaneGeometry(-BACK_Z, 2.4).rotateY(Math.PI / 2).translate(WALL_X, 1.2, BACK_Z / 2) }), []);
  return (
  <>
    <mesh geometry={walls.back} material={skins.tiles} receiveShadow />
    <mesh geometry={walls.side} material={skins.tiles} receiveShadow />
    <Box x={[WALL_X - 0.3, WALL_X - 0.0015]} y={[0, 2.4]} z={[-0.02, -0.001]} skin={skins.plaster} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.6, 0, BACK_Z / 2]} receiveShadow><planeGeometry args={[4, -BACK_Z]} /><primitive object={skins.floor} attach="material" /></mesh>
    <group position={[0.56, 0, -0.5]}>
      <mesh position={[0, 0.12, 0]} material={skins.blue} castShadow receiveShadow><cylinderGeometry args={[0.13, 0.1, 0.24, 48, 1, true]} /></mesh>
      <mesh position={[0, 0.24, 0]} rotation={[Math.PI / 2, 0, 0]} material={skins.blue}><torusGeometry args={[0.131, 0.006, 12, 60]} /></mesh>
    </group>
  </>
);
};

/** The thumbnail shows the scene's first change, just before the next one starts. */
const thumbnailAt = (steps: readonly ToiletStep[]) => (steps.length ? Math.max(0, (steps[1]?.atPct ?? 1) - 0.01) : 0.5);

export const ToiletView: React.FC<Scene3DProps> = ({ scene3d, width, height, durationFrames, globalFrame, staticMode = false, zones, renderStyle }) => {
  const spec = scene3d.toilet!;
  const raw = useCurrentFrame();
  const { fps } = useVideoConfig();
  const frame = staticMode ? Math.round(thumbnailAt(spec.steps) * durationFrames) : raw;
  const [t, T] = [frame / fps, durationFrames / fps];
  const clock = staticMode ? 0 : globalFrame / fps;
  const flow = flowAt(spec.from, spec.steps, t, T);
  const run = useMemo(() => runAt(spec.from, spec.steps, t, T), [spec, t, T]);
  const skins = useSkins();
  const u = useMemo(waterUniforms, []);
  const shows = (kind: string) => Math.max(0, ...spec.marks.filter(m => m.kind === kind).map(m => Math.min(1, Math.max(0, (t - (m.atPct ?? 0) * T) / 0.45)) * (m.untilPct === undefined ? 1 : Math.min(1, Math.max(0, (m.untilPct * T - t) / 0.45)))));
  Object.entries({
    uTime: clock, uRun: run.bend, uTurn: run.turn, uLevel: flow.level, uTail: flow.tail, uFront: flow.front, uCrest: CREST.s, uCrestY: CREST.y, uFilm: flow.film, uAir: flow.air,
    uSpeed: flow.speed, uSwirl: flow.swirl, uDrainS: S_LEVEL, uGas: shows("gas"), uRinse: flow.rinse, uEnd: S_SEEN,
  }).forEach(([k, v]) => { u[k as keyof WaterUniforms].value = v; });

  const free = zones ?? { top: height * 0.08, bottom: height * 0.6, left: 40, right: width * 0.1 };
  const lens = { fovDeg: LENS, aspect: width / height, clear: { left: free.left / width, right: 1 - free.right / width, top: free.top / height, bottom: free.bottom / height } };
  // A thumbnail is one clean picture of the first shot, set below its headline.
  const view = staticMode
    ? toiletCamera(spec.shots.slice(0, 1), { ...lens, clear: { left: 0.03, right: 0.97, top: 0.3, bottom: 0.8 } }, 0, T, 0)
    : toiletCamera(spec.shots, lens, t, T, clock);
  const g = useMemo(() => ({ bowl: passage(0, FLOOR_RING), drain: passage(FLOOR_RING - 6, RINGS.length), ground: ground(-0.0006, -1.4, 1.2, -1.2), hollow: body(-1, WALL) }), []);
  useEffect(() => () => { Object.values(g).flat().forEach(x => x.dispose()); }, [g]);

  const saw = useMemo(() => new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0), []);
  saw.constant = (SAW.from + (SAW.to - SAW.from) * flow.open) * SCALE;
  const near = useMemo(() => {
    const cut = <M extends THREE.Material>(m: M): M => { const c = m.clone() as M; c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; c.clippingPlanes = [saw]; c.clipShadows = true; return c; };
    return { ...skins, glaze: cut(skins.glaze), white: cut(skins.white), floor: cut(skins.floor) };
  }, [skins, saw]);
  const far = view.distance * SCALE;
  const finish = renderStyle?.finish;

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <ThreeCanvas width={width} height={height} shadows="percentage" gl={{ stencil: true }} camera={{ position: [0, 1, 6], fov: LENS }}>
        <Setup />
        <Camera pos={view.pos} lookAt={view.lookAt} far={60} />
        <color attach="background" args={["#20282B"]} />
        <EngineeringPost samples={4} aoIntensity={0.55} shade grade cinematic={finish && { finish, grade: sceneGrade(finish.grades, scene3d.lighting) }} blur={{ from: far + 0.32 * SCALE, to: far + 1.3 * SCALE }} />
        <hemisphereLight args={["#E6F1F5", "#6E6254", 0.55]} />
        <directionalLight position={[3.4, 6.4, 5.2]} color="#FFF3DF" intensity={2.1} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-3.6} shadow-camera-right={3.6} shadow-camera-top={3.6} shadow-camera-bottom={-3.6} shadow-normalBias={0.02} shadow-bias={-0.0004} />
        <directionalLight position={[-3, 2, 4]} color="#BFD9EE" intensity={0.5} />
        <group scale={SCALE}>
          <Room skins={skins} />
          {g.ground.map((x, i) => <mesh key={i} geometry={x} material={skins.ground} receiveShadow />)}
          <mesh geometry={g.drain} material={skins.pipe} receiveShadow />
          <Outside side={-1} skins={skins} />
          <mesh geometry={g.hollow} material={skins.hollow} receiveShadow />
          <mesh geometry={g.bowl} material={skins.inner} receiveShadow />
          <CutFaces skins={skins} />
          <Works flow={flow} skins={skins} />
          <Waste flow={flow} skins={skins} run={run.bend} />
          <Water flow={flow} u={u} />
          <Glass flow={flow} u={u} />
          <Pail flow={flow} u={u} skin={skins.blue} />
          <Marks shows={shows} flow={flow} clock={clock} />
          {flow.open < 0.999 && (
            <>
              <Outside side={1} skins={near} />
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.3, -0.0004, 0.75]} material={near.floor} receiveShadow><planeGeometry args={[3, 1.5]} /></mesh>
            </>
          )}
        </group>
      </ThreeCanvas>
    </div>
  );
};
