/** A living world, drawn once behind the whole video. Everything comes from the frame number, so frames can be drawn in any order. */
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import React from "react";
import * as THREE from "three";
import { project, type Lens, type Seen } from "../../lib/model/aim";
import { daylight } from "../../lib/world/look";
import { cameraPath } from "../../lib/world/path";
import { pick, worldAt } from "../../lib/world/state";
import { frontEdge } from "../../lib/world/terrain";
import type { P3, WorldPlan, WorldState } from "../../lib/world/types";
import { FONT } from "../../theme";
import { Bushes, Land, River, Trees } from "./Ground";
import { FinishContext } from "./finish";
import { Grass, Woods } from "./real/Plants";
import { RealLand } from "./real/Land";
import { RealBursts } from "./real/Bursts";
import { RealRain } from "./real/Rain";
import { RealRiver } from "./real/River";
import { Sky } from "./real/Sky";
import { Things } from "./Things";

const Rig: React.FC<{ seen: Seen; fov: number }> = ({ seen, fov }) => {
  const camera = useThree(s => s.camera) as THREE.PerspectiveCamera;
  const gl = useThree(s => s.gl);
  gl.localClippingEnabled = true;
  camera.position.set(...seen.pos);
  camera.up.set(0, 1, 0);
  camera.lookAt(...seen.lookAt);
  camera.fov = fov;
  camera.near = 0.2;
  camera.far = 400;
  camera.updateProjectionMatrix();
  return null;
};

/** Water gone by at each frame: the sum of its speed so far. */
function flows(plan: WorldPlan): number[] {
  const out: number[] = [];
  let gone = 0;
  const river = { ...plan, events: plan.events.filter(e => e.do === "water") };
  for (let f = 0; f <= plan.durationFrames; f++) { out.push(gone); gone += (worldAt(river, f).water.speed * 2.2) / plan.fps; }
  return out;
}

const Light: React.FC<{ state: WorldState; look: P3; colours: WorldPlan["style"]["colours"] }> = ({ state, look, colours }) => {
  const sun = Math.max(0.12, Math.sin(((state.hour - 6) / 12) * Math.PI));
  const low = 1 - THREE.MathUtils.smoothstep(sun, 0.1, 0.65);
  const dull = 1 - 0.55 * state.rain;
  const sky = new THREE.Color(colours.sky).lerp(new THREE.Color(colours.sunset), low).lerp(new THREE.Color(colours.storm), state.rain * 0.85);
  const target = React.useMemo(() => new THREE.Object3D(), []);
  target.position.set(...look);
  const across = Math.cos(((state.hour - 6) / 12) * Math.PI);
  return <>
    <color attach="background" args={[sky]} />
    <fog attach="fog" args={[sky, 70, 210]} />
    <hemisphereLight args={[sky, new THREE.Color(colours.grass), (1.5 + low * 0.6) * dull]} />
    <primitive object={target} />
    <directionalLight target={target} position={[look[0] - across * 45, look[1] + 8 + sun * 45, look[2] + 26]} intensity={2.6 * dull * (0.7 + 0.3 * sun)}
      color={new THREE.Color("#FFFFFF").lerp(new THREE.Color(colours.sunset), low * 0.5)} castShadow
      shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={0.05}
      shadow-camera-left={-34} shadow-camera-right={34} shadow-camera-top={34} shadow-camera-bottom={-34} shadow-camera-far={160} />
  </>;
};

const Rain: React.FC<{ amount: number; near: P3; frame: number; colour: string }> = ({ amount, near, frame, colour }) => <>
  {Array.from({ length: Math.round(320 * amount) }, (_, i) => {
    const y = 20 - ((pick("rain", i) * 26 + frame * 0.9) % 26);
    return <mesh key={i} position={[near[0] + (pick("rain", i + 700) - 0.5) * 34, near[1] + y - 6, near[2] + (pick("rain", i + 1400) - 0.4) * 30]}>
      <boxGeometry args={[0.03, 0.9, 0.03]} /><meshBasicMaterial color={colour} transparent opacity={0.5} />
    </mesh>;
  })}
</>;

const Puffs: React.FC<{ state: WorldState; colours: WorldPlan["style"]["colours"] }> = ({ state, colours }) => <>
  {state.puffs.filter(p => p.kind !== "chips").flatMap((puff, k) => Array.from({ length: 22 }, (_, i) => {
    const turn = pick("puff", i + k * 40) * Math.PI * 2;
    const out = puff.size * (0.4 + 0.9 * pick("puff", i + 300)) * Math.sqrt(puff.p);
    const wet = puff.kind === "splash";
    const up = wet ? (2 + 3.5 * pick("puff", i + 600)) * 4 * puff.p * (1 - puff.p) : 0.3 + puff.p * (0.6 + pick("puff", i + 600));
    const r = (wet ? 0.16 : 0.45) * (0.6 + pick("puff", i + 900)) * (wet ? 1 : 0.5 + puff.p);
    return <mesh key={`${k}-${i}`} position={[puff.at[0] + Math.cos(turn) * out, puff.at[1] + up, puff.at[2] + Math.sin(turn) * out * 0.6]}>
      <sphereGeometry args={[r, 10, 8]} /><meshStandardMaterial color={wet ? colours.foam : colours.dust} transparent opacity={0.75 * (1 - puff.p)} depthWrite={false} />
    </mesh>;
  }))}
</>;

const Arrow: React.FC<{ from: P3; to: P3; show: number; colour: string }> = ({ from, to, show, colour }) => {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const along = b.clone().sub(a);
  const length = Math.max(0.01, along.length() * show);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize());
  const head = Math.min(0.9, length * 0.45);
  return <group position={a} quaternion={turn} renderOrder={5}>
    <mesh position={[0, (length - head) / 2, 0]}><cylinderGeometry args={[0.13, 0.13, length - head, 12]} /><meshBasicMaterial color={colour} depthTest={false} /></mesh>
    <mesh position={[0, length - head / 2, 0]}><coneGeometry args={[0.38, head, 16]} /><meshBasicMaterial color={colour} depthTest={false} /></mesh>
  </group>;
};

export const WorldView: React.FC<{ plan: WorldPlan; frame: number; width: number; height: number; clear: Lens["clear"] }> = ({ plan, frame, width, height, clear }) => {
  const { style } = plan;
  const { colours } = style;
  const lens = React.useMemo<Lens>(() => ({ fovDeg: style.lens_fov_deg, aspect: width / height, clear }), [style, width, height, clear.left, clear.right, clear.top, clear.bottom]); // eslint-disable-line react-hooks/exhaustive-deps
  const camera = React.useMemo(() => cameraPath(plan, lens), [plan, lens]);
  const flow = React.useMemo(() => flows(plan), [plan]);
  const seen = camera(frame);
  const state = worldAt(plan, frame);
  const edge = frontEdge(state.slice);
  const day = daylight(state);
  const gone = flow[Math.min(frame, flow.length - 1)]!;
  const clip = [new THREE.Plane(new THREE.Vector3(0, 0, -1), edge + 0.02)];
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <ThreeCanvas width={width} height={height} shadows="percentage" camera={{ position: seen.pos, fov: style.lens_fov_deg, far: 400 }}>
        <Rig seen={seen} fov={style.lens_fov_deg} />
        {plan.draft ? <>
          <Light state={state} look={[0, 0, 0]} colours={colours} />
          <Land place={plan.place} state={state} colours={colours} />
          <River place={plan.place} state={state} colours={colours} flow={gone} />
          <Trees place={plan.place} colours={colours} />
          <Bushes place={plan.place} colours={colours} edge={edge} />
        </> : <>
          <Sky day={day} eye={seen.pos} t={frame / plan.fps} />
          <RealLand place={plan.place} state={state} finish={style.finish} />
          <RealRiver place={plan.place} state={state} finish={style.finish} day={day} flow={gone} />
        </>}
        <FinishContext.Provider value={plan.draft ? null : { colours: style.finish, wet: state.rain }}>
          {!plan.draft && <Woods place={plan.place} finish={style.finish} t={frame / plan.fps} edge={edge} />}
          {!plan.draft && <Grass place={plan.place} pits={state.pits} finish={style.finish} eye={seen.pos} edge={edge} t={frame / plan.fps} />}
          {!plan.draft && <RealBursts bursts={state.puffs} finish={style.finish} seconds={1.1} />}
          <Things things={state.things} colours={colours} worker={style.worker.colours} clip={clip} />
        </FinishContext.Provider>
        {plan.draft && <Puffs state={state} colours={colours} />}
        {state.rain > 0 && !plan.draft && <RealRain amount={state.rain} eye={seen.pos} look={seen.lookAt} t={frame / plan.fps} />}
        {state.rain > 0 && plan.draft && <Rain amount={state.rain} near={seen.lookAt} frame={frame} colour={colours.foam} />}
        {state.marks.map((m, i) => m.do === "arrow" && m.end ? <Arrow key={i} from={m.at} to={m.end} show={m.show} colour={colours.mark} /> : null)}
      </ThreeCanvas>
      {state.marks.map((m, i) => {
        if (!m.text) return null;
        const [x, y] = project(seen, lens, m.at);
        return <div key={i} style={{
          position: "absolute", left: `${x * 100}%`, top: `${y * 100}%`, transform: "translate(-50%, -120%)", opacity: m.show, whiteSpace: "nowrap",
          fontFamily: FONT, fontWeight: 800, fontSize: 46, color: colours.mark, background: colours.dark, borderRadius: 14, padding: "8px 20px",
        }}>{m.text}</div>;
      })}
      {plan.draft && <div style={{
        position: "absolute", left: `${clear.left * 100}%`, top: `${clear.top * 100}%`, fontFamily: FONT, fontWeight: 800, fontSize: 26, letterSpacing: 4,
        color: colours.foam, background: colours.dark, opacity: 0.7, borderRadius: 8, padding: "6px 14px",
      }}>BLOCKOUT</div>}
    </div>
  );
};
