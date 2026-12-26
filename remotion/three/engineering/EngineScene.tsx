import React, { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { chamberGas, flowMarkers } from "../../lib/engineering/flow";
import { gasHeat, heatColor, PART_HEAT } from "../../lib/engineering/heat";
import { explodeOffset } from "../../lib/engineering/explode";
import { partBounds } from "../../lib/engineering/bounds";
import { engineLayout, engineSolids, chainPath, SOLID_PART, type EngineSolids } from "../../lib/engineering/geometry";
import { enginePose, rockerAngleRad, type EnginePose } from "../../lib/engineering/kinematics";
import { frameBox, type Vec3 } from "../../lib/engineering/lens";
import { crankAngleAt, CRANK_SPROCKET_TEETH, settledAtS } from "../../lib/engineering/motion";
import type { EnginePart } from "../../lib/engineering/parts";
import { ENGINEERING_FINISHES } from "../../lib/materials";
import { stageCast } from "../../lib/stageCast";
import { DEFAULT_STYLE_BIBLE } from "../../lib/styleBible";
import type { StyleBible } from "../../../src/config/styleBibleTypes";
import type { MachineData, MachineSpec } from "../../../src/script/scriptJson";
import { Character2D3D } from "../Character2D3D";
import type { Scene3DProps } from "../Scene3D";
import { EngineeringPost } from "./EngineeringPost";
import { Overlay } from "./Overlay";
import { overlayContent } from "./overlayContent";
import { CapFace, Solid, type Cut, type Finish } from "./Solid";

type Look = StyleBible["engineering"];

/** Real millimetres between the grid lines. */
export const GRID_MM = 50;
/** Seconds a section cut takes to sweep to its place. */
const CUT_SWEEP_S = 0.6;
/** Seconds an exploded view takes to open or close. */
const EXPLODE_S = 2;
/** How much of a see-through housing remains. */
const SHELL_OPACITY = 0.13;
const INK = "#1D1D1F";
/** The character rig stands about 2.75 units for an adult of 1.72 m, so a machine beside one is at true size. */
const UNITS_PER_METRE = 1.6;
/** Room a standing character takes to either side, gestures included. */
const CAST_HALF_WIDTH = 0.75;

/** Engine extents in its own millimetres: along the bore, and across it. */
const extents = (d: MachineData["dims"]) => {
  const l = engineLayout(d);
  return { from: -44, to: l.camY + 20, half: 56 };
};

const StageSetup: React.FC<{ clipping: boolean }> = ({ clipping }) => {
  const { gl, scene } = useThree();
  // Runs while rendering: an effect would run after the first frame has already been captured.
  useMemo(() => {
    gl.localClippingEnabled = clipping;
    gl.toneMapping = THREE.NeutralToneMapping;
    gl.toneMappingExposure = 1;
    const pmrem = new THREE.PMREMGenerator(gl);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.55;
    pmrem.dispose();
  }, [gl, scene, clipping]);
  return null;
};

const Camera: React.FC<{ pos: Vec3; lookAt: Vec3; fov: number; far: number }> = ({ pos, lookAt, fov, far }) => {
  const camera = useThree(s => s.camera) as THREE.PerspectiveCamera;
  camera.position.set(...pos);
  camera.lookAt(...lookAt);
  camera.fov = fov;
  camera.near = 0.1;
  camera.far = far;
  camera.updateProjectionMatrix();
  return null;
};

/** Studio floor and backdrop with a grid whose spacing states real sizes. No fog, weather or colour grade. */
const Stage: React.FC<{ look: Look; step: number }> = ({ look, step }) => {
  const lines = useMemo(() => {
    const build = (major: boolean) => {
      const p: number[] = [];
      const n = 40;
      for (let i = -n; i <= n; i++) {
        if ((i % 4 === 0) !== major) continue;
        const u = i * step;
        const far = n * step;
        p.push(u, 0.002, -1.2, u, 0.002, 2.5, -far, 0.002, u, far, 0.002, u);
        p.push(u, 0, -1.19, u, far, -1.19);
        if (i >= 0) p.push(-far, u, -1.19, far, u, -1.19);
      }
      return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    };
    return { major: build(true), minor: build(false) };
  }, [step]);
  return (
    <>
      <color attach="background" args={[look.backdrop]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[240, 240]} />
        <meshStandardMaterial color={look.floor} roughness={0.95} />
      </mesh>
      <lineSegments geometry={lines.minor}>
        <lineBasicMaterial color={look.grid_minor} transparent opacity={0.5} />
      </lineSegments>
      <lineSegments geometry={lines.major}>
        <lineBasicMaterial color={look.grid_major} transparent opacity={1} />
      </lineSegments>
    </>
  );
};

type Parts = {
  solids: EngineSolids;
  finishOf: (part: EnginePart) => Finish;
  cutOf: (name: keyof EngineSolids, i: number) => Cut | undefined;
  opacityOf: (part: EnginePart) => number;
  /** The part's heat colour while heat is shown. */
  heatOf: (part: EnginePart) => string | undefined;
  /** 0 at normal strength; more dims the part while another is spotlit. */
  dimOf: (part: EnginePart) => number;
  spot: EnginePart | undefined;
  backdrop: string;
  /** How far the exploded view has moved a part, in engine millimetres. */
  shiftOf: (part: EnginePart) => [number, number, number];
};

const Group: React.FC<Parts & { name: keyof EngineSolids; only?: number; finish?: Finish; emissive?: string }> = ({
  solids, finishOf, cutOf, name, only, finish, emissive,
  opacityOf, shiftOf, heatOf, dimOf, spot, backdrop,
}) => {
  const part = SOLID_PART[name] as EnginePart;
  const base = finish ?? finishOf(part);
  const dim = dimOf(part);
  const look = dim ? { ...base, color: mix(base.color, backdrop, dim), metalness: base.metalness * (1 - dim) } : base;
  const heat = heatOf(part);
  return (
  <>
    {solids[name].map((g, i) =>
      only !== undefined && only !== i ? null : (
        <Solid
          key={i}
          geometry={g}
          finish={look}
          flat={heat}
          strong={spot === part}
          cut={cutOf(name, i)}
          ink={INK}
          opacity={opacityOf(part)}
          {...(emissive ? { emissive } : {})}
        />
      ),
    )}
  </>
  );
};

/** A valve and its spring on the valve's leaning axis. */
const ValveSet: React.FC<Parts & { data: MachineData; side: -1 | 1; lift: number }> = ({ data, side, lift, ...parts }) => {
  const l = engineLayout(data.dims);
  const valvePart: EnginePart = side < 0 ? "intake-valve" : "exhaust-valve";
  const name = side < 0 ? "intakeValve" : "exhaustValve";
  const spring = useMemo(() => parts.solids.springs[0]!.clone(), [parts.solids]);
  // The coil's foot stays on the fixed seat and its top follows the retainer, so it shortens by the lift.
  useMemo(() => {
    const pos = spring.getAttribute("position") as THREE.BufferAttribute;
    const base = parts.solids.springs[0]!.getAttribute("position");
    const t = spring.getAttribute("t");
    for (let i = 0; i < pos.count; i++) pos.setY(i, base.getY(i) - lift * t.getX(i));
    pos.needsUpdate = true;
    spring.computeVertexNormals();
  }, [spring, parts.solids, lift]);
  const seat: [number, number, number] = [side * l.seatX, l.seatY, 0];
  return (
    <>
      <group position={parts.shiftOf(valvePart)}>
        <group position={seat} rotation={[0, 0, -side * l.lean]}>
          <group position={[0, -lift, 0]}>
            <Group {...parts} name={name} />
          </group>
        </group>
      </group>
      <group position={parts.shiftOf("valve-springs")}>
        <group position={seat} rotation={[0, 0, -side * l.lean]}>
          <group position={[0, l.springSeat, 0]}>
            <Solid
              geometry={spring}
              finish={parts.finishOf("valve-springs")}
              cut={parts.cutOf("springs", 0)}
              opacity={parts.opacityOf("valve-springs")}
              flat={parts.heatOf("valve-springs")}
            />
          </group>
        </group>
      </group>
    </>
  );
};

let link: THREE.BufferGeometry | null = null;
const linkGeometry = () => (link ??= new THREE.CylinderGeometry(2.1, 2.1, 6, 10).rotateX(Math.PI / 2));
/** The chain links share one cut face, numbered after the two sprockets. */
const LINKS = 2;

/** The whole engine posed at one crank angle, in its own millimetres. */
const Engine: React.FC<Parts & { data: MachineData; pose: EnginePose; angle: number }> = ({ data, pose, angle, ...parts }) => {
  const d = data.dims;
  const l = engineLayout(d);
  const chain = useMemo(() => chainPath(l), [d]);
  const links = useMemo(() => {
    const pitch = (2 * Math.PI * l.crankSprocketR) / CRANK_SPROCKET_TEETH;
    return Array.from({ length: Math.floor(chain.length / pitch) }, (_, i) => i * pitch);
  }, [chain, l.crankSprocketR]);
  const at = (s: number): [number, number] => {
    let left = ((s % chain.length) + chain.length) % chain.length;
    for (let i = 0; i < chain.points.length; i++) {
      const a = chain.points[i]!;
      const b = chain.points[(i + 1) % chain.points.length]!;
      const step = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (left <= step) {
        const u = step ? left / step : 0;
        return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
      }
      left -= step;
    }
    return chain.points[0]!;
  };
  // The crank turns clockwise seen from the front, so the chain runs the same way.
  const travel = -((angle * Math.PI) / 180) * l.crankSprocketR;
  const turn = -(angle * Math.PI) / 180;
  const porcelain: Finish = { color: "#F1EEE6", metalness: 0, roughness: 0.3, grain: 0 };
  const rocker = (side: -1 | 1) => {
    const valve = side < 0 ? "intake" : "exhaust";
    const name = side < 0 ? "intakeRocker" : "exhaustRocker";
    return (
      <group position={parts.shiftOf(`${valve}-rocker`)}>
        <group position={[side * l.pivotX, l.rockerY, 0]} rotation={[0, 0, -side * rockerAngleRad(d, valve, angle, l.valveArm)]}>
          <Group {...parts} name={name} only={0} />
          <Group {...parts} name={name} only={1} finish={ENGINEERING_FINISHES["forged-steel"]} />
        </group>
      </group>
    );
  };
  const shift = parts.shiftOf;
  return (
    <>
      <group position={shift("cylinder-block")}>
        <Group {...parts} name="block" />
      </group>
      <group position={shift("cylinder-head")}>
        <Group {...parts} name="head" />
        <Group {...parts} name="intakePort" finish={{ color: "#3E5C7E", metalness: 0.1, roughness: 0.8, grain: 0 }} />
        <Group {...parts} name="exhaustPort" finish={{ color: "#7A4A33", metalness: 0.1, roughness: 0.8, grain: 0 }} />
      </group>
      <group position={shift("crankshaft")}>
        <group rotation={[0, 0, turn]}>
          <Group {...parts} name="crankshaft" />
        </group>
      </group>
      <group position={shift("connecting-rod")}>
        <group position={[pose.crankPin[0], pose.crankPin[1], 0]} rotation={[0, 0, pose.rodAngleRad]}>
          <Group {...parts} name="rod" />
        </group>
      </group>
      <group position={[0, pose.pistonPinY, 0]}>
        <group position={shift("piston")}>
          <Group {...parts} name="piston" />
        </group>
        <group position={shift("piston-rings")}>
          <Group {...parts} name="rings" />
        </group>
        <group position={shift("piston-pin")}>
          <Group {...parts} name="pin" />
        </group>
      </group>
      <group position={shift("camshaft")}>
        <group position={[0, l.camY, 0]} rotation={[0, 0, turn / 2]}>
          <Group {...parts} name="camshaft" />
        </group>
      </group>
      {rocker(-1)}
      {rocker(1)}
      <ValveSet {...parts} data={data} side={-1} lift={pose.intakeLift} />
      <ValveSet {...parts} data={data} side={1} lift={pose.exhaustLift} />

      <group position={shift("timing-drive")}>
        <group rotation={[0, 0, turn]}>
          <Group {...parts} name="sprockets" only={0} />
        </group>
        <group position={[0, l.camY, 0]}>
          <group rotation={[0, 0, turn / 2]}>
            <Group {...parts} name="sprockets" only={1} />
          </group>
        </group>
        {links.map(s => {
          const [x, y] = at(s + travel);
          return (
            <group key={s} position={[x, y, l.chainZ]}>
              <Solid
                geometry={linkGeometry()}
                finish={parts.finishOf("timing-drive")}
                cut={parts.cutOf("sprockets", LINKS)}
                opacity={parts.opacityOf("timing-drive")}
                flat={parts.heatOf("timing-drive")}
              />
            </group>
          );
        })}
      </group>

      {/* The plug enters from the far side; only its electrode reaches into the chamber. */}
      <group position={shift("spark-plug")}>
        <group position={[0, l.deckY - 1.5, -10]} rotation={[-Math.PI / 4, 0, 0]}>
          <Group {...parts} name="plug" only={0} />
          <Group {...parts} name="plug" only={1} />
          <Group {...parts} name="plug" only={2} />
          <Group {...parts} name="plug" only={3} finish={porcelain} />
        </group>
      </group>
      {pose.sparking && (
        <mesh position={[0, l.deckY - 3, -8]} renderOrder={1002}>
          <sphereGeometry args={[3.5, 16, 12]} />
          <meshBasicMaterial color="#FFF2A8" toneMapped={false} />
        </mesh>
      )}
    </>
  );
};

/** Dashed lines from each moved part's middle back to where it belongs, in engine millimetres. */
const Guides: React.FC<{ bounds: ReturnType<typeof partBounds>; shiftOf: Parts["shiftOf"]; color: string }> = ({ bounds, shiftOf, color }) => {
  const points: number[] = [];
  for (const [part, box] of Object.entries(bounds) as [EnginePart, THREE.Box3][]) {
    const [dx, dy, dz] = shiftOf(part);
    const length = Math.hypot(dx, dy, dz);
    const c = box.getCenter(new THREE.Vector3());
    for (let s = 0; s < length; s += 12) {
      const a = s / length;
      const b = Math.min(length, s + 7) / length;
      points.push(c.x + dx * a, c.y + dy * a, c.z + dz * a, c.x + dx * b, c.y + dy * b, c.z + dz * b);
    }
  }
  if (!points.length) return null;
  return (
    <lineSegments key={points.length} renderOrder={1003}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[new Float32Array(points), 3]} />
      </bufferGeometry>
      <lineBasicMaterial color={color} transparent opacity={0.8} />
    </lineSegments>
  );
};

const mix = (a: string, b: string, t: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;

/** Gas in the ports and above the piston. */
const Gas: React.FC<{
  data: MachineData; angle: number; look: Look; flow: boolean; heat: boolean; cut: THREE.Plane | undefined;
}> = ({ data, angle, look, flow, heat, cut }) => {
  const d = data.dims;
  const gas = chamberGas(d, angle);
  const color = heat ? heatColor(look.heat_stops, gasHeat(angle))
    : { fresh: look.intake_flow, burning: look.force_arrow, burnt: look.exhaust_flow }[gas.kind];
  const height = gas.to - gas.from;
  return (
    <>
      <mesh position={[0, gas.from + height / 2, 0]} renderOrder={1001}>
        <cylinderGeometry args={[d.bore / 2 - 0.8, d.bore / 2 - 0.8, height, 40]} />
        <meshBasicMaterial
          color={color}
          toneMapped={false}
          transparent
          opacity={heat ? 0.9 : 0.2 + gas.density * 0.7}
          depthWrite={false}
          side={THREE.DoubleSide}
          clippingPlanes={cut ? [cut] : null}
        />
      </mesh>
      {flow && (["intake", "exhaust"] as const).flatMap(valve =>
        flowMarkers(d, valve, angle).map((m, i) => (
          <mesh
            key={`${valve}-${i}`}
            position={m.pos}
            rotation={[0, 0, Math.atan2(-m.dir[0], m.dir[1])]}
            scale={m.size}
            renderOrder={1001}
          >
            <coneGeometry args={[3, 7, 12]} />
            <meshBasicMaterial color={valve === "intake" ? look.intake_flow : look.exhaust_flow} toneMapped={false} />
          </mesh>
        )),
      )}
    </>
  );
};

/** A machine on the engineering stage, with any characters of the scene standing beside it. */
export const EngineScene: React.FC<Scene3DProps> = ({
  scene3d, characters, engineering, zones, width, height, durationFrames, globalFrame, revealAt, staticMode = false, talking = false, mouthShape, photoHeadMeta,
}) => {
  const machine = scene3d.machine as MachineSpec & { data: MachineData };
  const data = machine.data;
  const look = engineering ?? DEFAULT_STYLE_BIBLE.engineering;
  const raw = useCurrentFrame();
  const { fps } = useVideoConfig();
  const frame = staticMode ? Math.max(revealAt + 20, 30) : raw;
  const durationSec = durationFrames / fps;
  const tSec = frame / fps;

  const m = machine.motion;
  const motion = {
    startDeg: m.startDeg,
    shownRpm: m.shownRpm,
    startS: (m.atPct ?? 0) * durationSec,
    ...(m.holdAtPct !== undefined ? { holdS: m.holdAtPct * durationSec } : {}),
    ...(m.holdAtDeg !== undefined ? { holdAtDeg: m.holdAtDeg } : {}),
  };
  const angle = crankAngleAt(motion, tSec);
  const progress = (fromS: number, forS: number) => Math.min(1, Math.max(0, (tSec - fromS) / forS));

  // The view opens only once the engine stands still, and closes again from `untilPct`.
  const ex = machine.explode;
  const exploded = !ex ? 0 : Math.min(
    progress(Math.max((ex.atPct ?? 0) * durationSec, settledAtS(motion)), EXPLODE_S),
    ex.untilPct === undefined ? 1 : 1 - progress(ex.untilPct * durationSec, EXPLODE_S),
  );
  const faded = machine.seeThrough ? progress((machine.seeThrough.atPct ?? 0) * durationSec, CUT_SWEEP_S) : 0;
  const pose = enginePose(data.dims, angle);
  const solids = engineSolids(data.dims);
  const scale = (machine.displayScale / 1000) * UNITS_PER_METRE;
  const bounds = useMemo(() => partBounds(data.dims), [solids]);

  const actors = stageCast(scene3d, characters, frame, durationFrames <= 1 ? 0 : frame / (durationFrames - 1), durationFrames, fps);

  // The cylinder lies level and points right, intake on top.
  const e = extents(data.dims);
  const lift = 0.45;
  // The machine stands clear of the cast, on the side they are not.
  const halfLength = ((e.to - e.from) / 2) * scale;
  const xs = actors.map(a => a.x);
  const middle = !xs.length ? 0
    : xs.reduce((sum, x) => sum + x, 0) <= 0
      ? Math.max(...xs) + CAST_HALF_WIDTH + halfLength
      : Math.min(...xs) - CAST_HALF_WIDTH - halfLength;
  const origin: Vec3 = [middle - ((e.from + e.to) / 2) * scale, lift + e.half * scale, 0];

  const box = useMemo(() => {
    const min: Vec3 = [origin[0] + e.from * scale, lift, -45 * scale];
    const max: Vec3 = [origin[0] + e.to * scale, lift + 2 * e.half * scale, 30 * scale];
    for (const a of actors) {
      min[0] = Math.min(min[0], a.x - CAST_HALF_WIDTH);
      max[0] = Math.max(max[0], a.x + CAST_HALF_WIDTH);
      min[1] = 0;
      max[1] = Math.max(max[1], 3);
    }
    if (ex && exploded > 0) {
      // Room for the parts that have moved: engine x points down on screen, engine y right.
      for (const [part, b] of Object.entries(bounds) as [EnginePart, THREE.Box3][]) {
        const [dx, dy] = explodeOffset(part, exploded, ex.parts);
        min[0] = Math.min(min[0], origin[0] + (b.min.y + dy) * scale);
        max[0] = Math.max(max[0], origin[0] + (b.max.y + dy) * scale);
        min[1] = Math.min(min[1], origin[1] - (b.max.x + dx) * scale);
        max[1] = Math.max(max[1], origin[1] - (b.min.x + dx) * scale);
      }
    }
    return { min, max };
  }, [origin[0], scale, actors.length, actors[0]?.x, exploded]);
  const portrait = height > width;
  const scenePct = durationFrames <= 1 ? 0 : frame / (durationFrames - 1);
  // The camera swings and closes in slowly, so the picture is never still. Label boxes are placed from the middle view.
  const viewAt = (t: number) => {
    const grow = 1 - (look.camera_push_pct / 100) * (1 - t);
    const [w, h] = portrait ? [0.92, 0.55] : [0.82, 0.68];
    return frameBox(box, {
      fovDeg: look.lens_fov_deg, aspect: width / height,
      // A cross or level section turns the camera toward its face.
      azimuth: (machine.cut?.axis === "y" ? 38 : 16) + look.camera_drift_deg * (t - 0.5), elevation: machine.cut?.axis === "x" ? 30 : 9,
      fill: [w * grow, h * grow], centreY: portrait ? 0.4 : 0.48,
    });
  };
  const view = viewAt(scenePct);
  const restView = viewAt(0.5);
  const showing = (t: { atPct?: number | undefined; untilPct?: number | undefined }) =>
    scenePct >= (t.atPct ?? 0) && scenePct < (t.untilPct ?? 1.01);
  const spot = machine.labels.find(l => l.spotlight && showing(l))?.part as EnginePart | undefined;
  const heated = Boolean(machine.heat && scenePct >= (machine.heat.atPct ?? 0));
  const heatOf = (part: EnginePart) => (heated ? heatColor(look.heat_stops, PART_HEAT[part]) : undefined);

  // The cut sweeps in from just beyond the near side of its parts to its place.
  const cut = machine.cut;
  const cutNow = cut ? Math.min(1, Math.max(0, (tSec - (cut.atPct ?? 0) * durationSec) / CUT_SWEEP_S)) : 0;
  const plane = useMemo(() => new THREE.Plane(), []);
  if (cut) {
    // Each axis removes the side the camera sees: +z, the upper (intake) half, or the head end.
    const near = { x: -1, y: 1, z: 1 }[cut.axis];
    const edge = near * Math.max(...cut.parts.filter((p): p is EnginePart => p in bounds)
      .map(p => near * (near > 0 ? bounds[p].max[cut.axis] : bounds[p].min[cut.axis])), near * cut.at);
    const eased = cutNow * cutNow * (3 - 2 * cutNow);
    const at = (edge + (cut.at - edge) * eased) * scale;
    // Engine x points down on screen and engine y points right.
    if (cut.axis === "z") plane.set(new THREE.Vector3(0, 0, -1), at);
    else if (cut.axis === "y") plane.set(new THREE.Vector3(-1, 0, 0), origin[0] + at);
    else plane.set(new THREE.Vector3(0, -1, 0), origin[1] - at);
  }
  const cuts = useMemo(() => {
    const out = new Map<string, Cut>();
    if (!cut || cutNow <= 0) return out;
    let order = 1;
    const add = (key: string, part: string) => {
      if (!cut.parts.includes(part)) return;
      // Touching parts hatch in different directions.
      const angle = part === "cylinder-head" || part === "piston-rings" ? Math.PI / 2 : 0;
      out.set(key, { plane, face: heatOf(part as EnginePart) ?? look.cut_face, hatch: look.cut_hatch, angle, order: order++ });
    };
    for (const [name, list] of Object.entries(solids) as [keyof EngineSolids, THREE.BufferGeometry[]][]) {
      list.forEach((_, i) => add(`${name}-${i}`, SOLID_PART[name]));
    }
    add(`sprockets-${LINKS}`, "timing-drive");
    return out;
  }, [solids, plane, cutNow > 0, cut?.parts.join(), look.cut_face, look.cut_hatch, heated]);

  const finishOf = (part: EnginePart): Finish => ENGINEERING_FINISHES[data.materials[part] ?? "forged-steel"];
  const parts: Parts = {
    solids,
    finishOf,
    cutOf: (name, i) => cuts.get(`${name}-${i}`),
    opacityOf: part => (machine.seeThrough?.parts.includes(part) ? 1 - (1 - SHELL_OPACITY) * faded : 1),
    shiftOf: part => explodeOffset(part, exploded, ex?.parts),
    heatOf,
    dimOf: part => (spot && part !== spot ? 0.55 : 0),
    spot,
    backdrop: look.backdrop,
  };

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <ThreeCanvas width={width} height={height} shadows="percentage" gl={{ stencil: true }} camera={{ position: view.pos, fov: look.lens_fov_deg }}>
        <StageSetup clipping={Boolean(cut)} />
        <Camera pos={view.pos} lookAt={view.lookAt} fov={look.lens_fov_deg} far={view.distance + 30} />
        <EngineeringPost samples={look.edge_samples} aoIntensity={look.ao_intensity} shade={!heated} />
        <hemisphereLight args={["#FFFFFF", "#8A909A", 0.35]} />
        <directionalLight
          position={[-3, 5, 4]}
          intensity={1.15}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-6}
          shadow-camera-right={6}
          shadow-camera-top={6}
          shadow-camera-bottom={-6}
          shadow-normalBias={0.02}
        />
        <directionalLight position={[4, 2, 1]} intensity={0.35} />
        <Stage look={look} step={GRID_MM * scale} />
        <group position={origin} scale={scale}>
          {/* Engine frame (y up the bore) turned so the cylinder lies level. */}
          <group rotation={[0, 0, -Math.PI / 2]}>
            <Engine {...parts} data={data} pose={pose} angle={angle} />
            {(machine.flow || heated) && exploded === 0 && (
              <Gas
                data={data}
                angle={angle}
                look={look}
                flow={machine.flow}
                heat={heated}
                cut={cut?.parts.includes("cylinder-block") && cutNow > 0 ? plane : undefined}
              />
            )}
            {ex?.guides && exploded > 0 && <Guides bounds={bounds} shiftOf={parts.shiftOf} color={look.dimension_line} />}
          </group>
        </group>
        {[...cuts.values()].map(c => (
          <CapFace key={c.order} cut={c} />
        ))}
        {characters.map((c, i) => (
          <Character2D3D
            key={`${c.id ?? c.role}-${i}`}
            spec={c}
            resolvedState={actors[i]!}
            lighting={scene3d.lighting}
            frame={globalFrame}
            sceneFrame={frame}
            durationFrames={durationFrames}
            fps={fps}
            revealAt={revealAt}
            talking={talking}
            mouthShape={mouthShape}
            photoHeadMeta={c.id ? photoHeadMeta?.[c.id] : undefined}
          />
        ))}
      </ThreeCanvas>
      <Overlay
        width={width}
        height={height}
        look={look}
        zones={zones ?? { top: height * 0.08, bottom: height * 0.6, left: 40, right: width * 0.1 }}
        {...overlayContent({
          machine, data, angle, look, height, width,
          view: { ...view, fov: look.lens_fov_deg },
          restView: { ...restView, fov: look.lens_fov_deg },
          toWorld: p => [origin[0] + p[1] * scale, origin[1] - p[0] * scale, p[2] * scale],
          explodedBy: part => explodeOffset(part, exploded, ex?.parts),
          box,
          hasActors: actors.length > 0,
          showing,
        })}
        now={scenePct}
        fade={Math.min(0.2, (0.2 * fps) / Math.max(1, durationFrames))}
      />
    </div>
  );
};
