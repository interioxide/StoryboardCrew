/** The four-stroke engine as a subject of the engineering stage: its own exact geometry, poses and annotations. */
import React, { useMemo } from "react";
import { GLOWS } from "../finish/lights";
import * as THREE from "three";
import { chamberGas, flowMarkers } from "../../lib/engineering/flow";
import { gasHeat, heatColor, PART_HEAT } from "../../lib/engineering/heat";
import { explodeOffset } from "../../lib/engineering/explode";
import { partBounds } from "../../lib/engineering/bounds";
import { CASE_END, CASE_SUMP, COVER_TOP, engineLayout, engineSolids, chainPath, SOLID_PART, type EngineSolids } from "../../lib/engineering/geometry";
import { dimensionOf, forceArrow, partAnchor, torqueArrow, DIMENSION_VALUES, FORCE_PARTS, TORQUE_PARTS } from "../../lib/engineering/annotations";
import { enginePose, rockerAngleRad, strokeName, type EnginePose } from "../../lib/engineering/kinematics";
import { crankAngleAt, CRANK_SPROCKET_TEETH, settledAtS } from "../../lib/engineering/motion";
import type { EnginePart } from "../../lib/engineering/parts";
import { jolt } from "../../lib/model/cutawayCamera";
import { engineFlight, engineLens, engineMove } from "../../lib/engineering/engineCamera";
import { GROUND, MOTORCYCLE_BOX } from "../../lib/engineering/motorcycleShape";
import { ENGINEERING_FINISHES } from "../../lib/materials";
import type { MachineData, MachineSpec } from "../../../src/script/scriptJson";
import { Solid, type Cut, type Finish, type SolidTextureKind } from "./Solid";
import { MotorcycleShell } from "./MotorcycleShell";
import type { Look, PartLooks, Subject } from "./subject";

/** Real millimetres between the grid lines. */
export const GRID_MM = 50;
const INK = "#1D1D1F";

type Box = { min: [number, number, number]; max: [number, number, number] };

/** The engine in its own frame, from the back of its crankcase to the top of its head cover. */
const reach = (d: MachineData["dims"]): Box => ({ min: [-61, -CASE_END, -47], max: [CASE_SUMP, engineLayout(d).deckY + COVER_TOP, 47] });

/** A box of the engine's own frame as it lies on the stage. */
const lyingBox = (b: Box): Box => ({ min: [b.min[1], -b.max[0], b.min[2]], max: [b.max[1], -b.min[0], b.max[2]] });

/** The whole motorcycle filling the picture; only the handlebar ends and mirrors may pass its edge. */
const BIKE_SHOT: Box = { min: [MOTORCYCLE_BOX.min[0], MOTORCYCLE_BOX.min[1], -140], max: [MOTORCYCLE_BOX.max[0], MOTORCYCLE_BOX.max[1], 140] };

/** What a close-up of one part frames: the part with enough round it to know where it is. */
function closeUp(b: THREE.Box3): Box {
  const c = b.getCenter(new THREE.Vector3());
  const size = b.getSize(new THREE.Vector3());
  const [x, y] = [Math.max(46, size.x * 0.55), Math.max(76, size.y * 0.55)];
  return { min: [c.x - x, c.y - y, -30], max: [c.x + x, c.y + y, 30] };
}

export type Parts = Omit<PartLooks, "cutOf"> & { solids: EngineSolids; cutOf: (name: keyof EngineSolids, i: number) => Cut | undefined };

const mix = (a: string, b: string, t: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;

export const Group: React.FC<Parts & { name: keyof EngineSolids; only?: number; finish?: Finish; emissive?: string; textureKind?: SolidTextureKind }> = ({
  solids, finishOf, cutOf, name, only, finish, emissive, textureKind,
  opacityOf, shiftOf, heatOf, dimOf, spot, backdrop,
}) => {
  const part = SOLID_PART[name] as EnginePart;
  const base = finish ?? finishOf(part);
  const dim = dimOf(part);
  const look = dim ? { ...base, color: mix(base.color, backdrop, dim), metalness: base.metalness * (1 - dim * 0.25) } : base;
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
          inkOpacity={0.24}
          cut={cutOf(name, i)}
          ink={INK}
          opacity={opacityOf(part)}
          {...(textureKind ? { textureKind } : {})}
          {...(emissive ? { emissive } : {})}
        />
      ),
    )}
  </>
  );
};

/** A valve and its spring on the valve's leaning axis. */
export const ValveSet: React.FC<Parts & { data: MachineData; side: -1 | 1; lift: number }> = ({ data, side, lift, ...parts }) => {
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
const linkGeometry = () => (link ??= new THREE.ExtrudeGeometry(
  // One link: a plate with round ends, lying along the chain.
  new THREE.Shape().absarc(-1.9, 0, 1.9, Math.PI / 2, Math.PI * 1.5, false).absarc(1.9, 0, 1.9, -Math.PI / 2, Math.PI / 2, false).closePath(),
  { depth: 5, bevelEnabled: false, curveSegments: 8 },
).translate(0, 0, -2.5));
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
  const deg = ((angle % 720) + 720) % 720;
  const blast = deg < 120 ? Math.sin((deg / 120) * Math.PI) * (1 - deg / 160) : 0;
  const sparkLight = pose.sparking ? 5.5 : blast * 7.5;
  const sparkLightColor = pose.sparking ? "#C8EBFF" : "#FF7B24";
  return (
    <>
      <group position={shift("cylinder-block")}>
        <Group {...parts} name="block" only={0} />
        <Group {...parts} name="block" only={1} />
        <Group {...parts} name="block" only={2} finish={ENGINEERING_FINISHES["cast-iron"]} />
      </group>
      <group position={shift("crankcase")}>
        <Group {...parts} name="crankcase" />
      </group>
      <group position={shift("head-cover")}>
        <Group {...parts} name="cover" />
      </group>
      <group position={shift("cylinder-head")}>
        <Group {...parts} name="head" only={0} />
        <Group {...parts} name="head" only={1} finish={ENGINEERING_FINISHES.brass} />
        <Group {...parts} name="intakePort" finish={{ color: "#2D4C6E", metalness: 0.25, roughness: 0.55, grain: 0 }} />
        <Group {...parts} name="exhaustPort" finish={{ color: "#6E3E26", metalness: 0.25, roughness: 0.55, grain: 0 }} />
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
          const [nx, ny] = at(s + travel + 1);
          return (
            <group key={s} position={[x, y, l.chainZ]} rotation={[0, 0, Math.atan2(ny - y, nx - x)]}>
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

      {/* The plug enters from the near side, opposite the cam chain. It stays whole when the head is cut, so all of it shows. */}
      <group position={shift("spark-plug")}>
        <group position={[0, l.deckY - 1.5, 10]} rotation={[Math.PI / 4, 0, 0]}>
          <Group {...parts} name="plug" only={0} />
          <Group {...parts} name="plug" only={1} />
          <Group {...parts} name="plug" only={2} />
          <Group {...parts} name="plug" only={3} finish={porcelain} />
        </group>
      </group>
      {/* Dynamic internal combustion light illuminating piston crown, valves & cylinder bore */}
      {sparkLight > 0.1 && (
        <pointLight position={[0, l.deckY - 14, 14]} color={sparkLightColor} intensity={sparkLight} distance={2.6} decay={2} />
      )}
      {pose.sparking && (
        <group position={[0, l.deckY - 3, 8]} renderOrder={1002}>
          <mesh userData={GLOWS}>
            <sphereGeometry args={[2.6, 16, 12]} />
            <meshBasicMaterial color="#FFFFFF" toneMapped={false} />
          </mesh>
          <mesh userData={GLOWS}>
            <sphereGeometry args={[5.2, 16, 12]} />
            <meshBasicMaterial color="#60B6FF" toneMapped={false} transparent opacity={0.62} depthWrite={false} />
          </mesh>
          {[0, 0.78, 1.57, 2.35].map(rot => (
            <mesh key={rot} rotation={[0, 0, rot]}>
              <boxGeometry args={[12, 0.9, 0.9]} />
              <meshBasicMaterial color="#E0F4FF" toneMapped={false} transparent opacity={0.85} depthWrite={false} />
            </mesh>
          ))}
        </group>
      )}
    </>
  );
};

/** Shells of the flame from its orange edge to its white heart; many thin ones blend into a glow. */
const FLAME = Array.from({ length: 12 }, (_, i) => {
  const k = i / 11;
  return { share: 1 - 0.82 * k, color: k < 0.5 ? mix("#FF5A14", "#FFB02E", k * 2) : mix("#FFB02E", "#FFF6D2", k * 2 - 1) };
});

/** Gas in the ports and above the piston, with volumetric combustion plasma core & streamlined flow markers. */
const Gas: React.FC<{
  data: MachineData; angle: number; look: Look; flow: boolean; heat: boolean; cut: THREE.Plane | undefined;
}> = ({ data, angle, look, flow, heat, cut }) => {
  const d = data.dims;
  const gas = chamberGas(d, angle);
  const deg = ((angle % 720) + 720) % 720;
  const burning = gas.kind === "burning";
  const flameIntensity = burning ? Math.max(0, 1 - (deg / 165) ** 1.6) : 0;
  const color = heat ? heatColor(look.heat_stops, gasHeat(angle))
    : burning ? (deg < 35 ? "#FFB338" : "#FF5A1F")
      : { fresh: "#38BDF8", burning: "#FF5A1F", burnt: "#D97706" }[gas.kind];
  const height = gas.to - gas.from;
  return (
    <>
      <mesh position={[0, gas.from + height / 2, 0]} renderOrder={1001}>
        <cylinderGeometry args={[d.bore / 2 - 0.8, d.bore / 2 - 0.8, height, 40]} />
        <meshBasicMaterial
          color={color}
          toneMapped={false}
          transparent
          opacity={heat ? 0.86 : burning ? 0.3 + flameIntensity * 0.35 : 0.14 + gas.density * 0.5}
          depthWrite={false}
          side={THREE.DoubleSide}
          clippingPlanes={cut ? [cut] : null}
        />
      </mesh>
      {/* The flame front: it leaves the plug as a small bright ball and grows until it fills the cylinder. */}
      {burning && !heat && flameIntensity > 0.05 && FLAME.map(({ share, color }, i) => {
        const grown = Math.min(1, 0.28 + deg / 42) * share;
        const up = Math.max(3, (height / 2) * grown);
        return (
          <mesh key={share} userData={GLOWS} position={[0, gas.to - up - 0.6, 0]} scale={[(d.bore / 2 - 1.4) * grown, up, (d.bore / 2 - 1.4) * grown]} renderOrder={1002 + i}>
            <sphereGeometry args={[1, 32, 22]} />
            <meshBasicMaterial
              color={color}
              toneMapped={false}
              transparent
              opacity={flameIntensity * 0.26}
              depthWrite={false}
              // Cut open, it is the far half of the ball that shows.
              side={cut ? THREE.BackSide : THREE.FrontSide}
              clippingPlanes={cut ? [cut] : null}
            />
          </mesh>
        );
      })}
      {flow && (["intake", "exhaust"] as const).flatMap(valve =>
        flowMarkers(d, valve, angle).map((m, i) => {
          const c = valve === "intake" ? "#38BDF8" : "#F97316";
          const core = valve === "intake" ? "#E0F7FF" : "#FFE6B3";
          const rotZ = Math.atan2(-m.dir[0], m.dir[1]);
          return (
            <group key={`${valve}-${i}`} position={m.pos} rotation={[0, 0, rotZ]} scale={m.size} renderOrder={1002}>
              <mesh>
                <coneGeometry args={[2.6, 8.5, 12]} />
                <meshBasicMaterial color={c} toneMapped={false} transparent opacity={0.9} />
              </mesh>
              <mesh position={[0, -5.5, 0]}>
                <sphereGeometry args={[1.4, 10, 8]} />
                <meshBasicMaterial color={core} toneMapped={false} transparent opacity={0.75} />
              </mesh>
            </group>
          );
        }),
      )}
    </>
  );
};

/** Where the exhaust's tail ends, on the stage. */
const TAIL_X = -125;

/** The exhaust on its own engine, as it runs in the motorcycle but cut short: down from the port, back beneath the case, and a haze of smoke. */
const Exhaust: React.FC<{ data: MachineData; angle: number }> = ({ data, angle }) => {
  const port = engineLayout(data.dims).deckY + 20;
  const pipes = useMemo(() => {
    const tube = (points: [number, number, number][], r: number) =>
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal"), 48, r, 24, false);
    return {
      header: tube([[port, -42, 0], [port + 4, -78, 6], [port - 28, -112, 30], [70, -122, 58], [0, -120, 66]], 13),
      muffler: tube([[6, -120, 66], [-20, -118, 66], [TAIL_X + 16, -108, 66]], 26),
      tip: tube([[TAIL_X + 18, -108, 66], [TAIL_X, -107, 66]], 16),
    };
  }, [port]);
  const deg = ((angle % 720) + 720) % 720;
  const puff = deg >= 140 && deg <= 400 ? 1 : 0.55;
  return (
    <group>
      <mesh position={[port, -46, 0]} castShadow>
        <cylinderGeometry args={[18, 18, 6, 32]} />
        <meshStandardMaterial color="#8A929E" metalness={0.85} roughness={0.32} />
      </mesh>
      <mesh geometry={pipes.header} castShadow><meshStandardMaterial color="#C9B9A2" metalness={0.95} roughness={0.2} /></mesh>
      <mesh geometry={pipes.muffler} castShadow><meshStandardMaterial color="#1B1E23" metalness={0.5} roughness={0.38} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={pipes.tip} castShadow><meshStandardMaterial color="#D5DCE3" metalness={0.95} roughness={0.15} side={THREE.DoubleSide} /></mesh>
      {Array.from({ length: 12 }, (_, i) => {
        const u = ((angle / 240 + i / 12) % 1 + 1) % 1;
        return (
          <mesh key={i} position={[TAIL_X - 8 - 46 * Math.sqrt(u), -104 + u * 210 + Math.sin(u * 5 + i) * 6, 66 - u * 30]} renderOrder={1002}>
            <sphereGeometry args={[11 + u * 40, 20, 14]} />
            <meshBasicMaterial color="#B9BEC6" transparent opacity={puff * 0.13 * Math.sin(u * Math.PI)} depthWrite={false} />
          </mesh>
        );
      })}
    </group>
  );
};

/** The steel stand that holds the engine by its crankcase, as it lies and at the height it has in the motorcycle. */
const EngineStand: React.FC<{ opacity: number }> = ({ opacity }) => {
  if (opacity <= 0.01) return null;
  const faded = opacity < 0.99;
  const part = (at: [number, number, number], size: [number, number, number], color = "#2B4A5A") => (
    <mesh key={at.join()} position={at} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial key={faded ? "faded" : "solid"} color={color} metalness={0.45} roughness={0.42} transparent={faded} opacity={opacity} />
    </mesh>
  );
  const top = -CASE_SUMP;
  return (
    <group>
      {part([-2, top - 4, -3], [96, 8, 96], "#59636D")}
      {part([-2, top - 20, -3], [70, 26, 50])}
      {part([-2, (top + GROUND) / 2 - 12, -3], [40, top - GROUND - 40, 40])}
      {part([30, GROUND + 7, -3], [330, 14, 44])}
      {part([-2, GROUND + 7, -3], [44, 13, 260])}
    </group>
  );
};

/** Engine oil lying in the sump, behind the cut. Drawn in the engine's own frame, where down is +x. */
const Oil: React.FC = () => {
  const geometry = useMemo(() => new THREE.ExtrudeGeometry(
    new THREE.Shape().moveTo(52, -46).lineTo(58, -42).lineTo(69.5, -19).lineTo(69.5, 14).lineTo(58, 31).lineTo(52, 34).closePath(),
    { depth: 42, bevelEnabled: false },
  ).translate(0, 0, -42.6), []);
  return (
    <mesh geometry={geometry} receiveShadow>
      <meshPhysicalMaterial color="#7A4708" roughness={0.18} clearcoat={0.6} />
    </mesh>
  );
};

export function useEngineSubject(machine: MachineSpec & { data: MachineData }, look: Look, camera?: string): Subject<number> {
  const data = machine.data;
  const solids = engineSolids(data.dims);
  const bounds = useMemo(() => partBounds(data.dims), [solids]);
  const cuttable = useMemo(() => [
    ...(Object.entries(solids) as [keyof EngineSolids, THREE.BufferGeometry[]][])
      .flatMap(([name, list]) => list.map((_, i) => ({ key: `${name}-${i}`, part: SOLID_PART[name] as string }))),
    { key: `sprockets-${LINKS}`, part: "timing-drive" },
  ], [solids]);
  const m = machine.motion;
  const motion = (durationSec: number) => ({
    startDeg: m.startDeg,
    shownRpm: m.shownRpm,
    startS: (m.atPct ?? 0) * durationSec,
    ...(m.holdAtPct !== undefined ? { holdS: m.holdAtPct * durationSec } : {}),
    ...(m.holdAtDeg !== undefined ? { holdAtDeg: m.holdAtDeg } : {}),
  });
  const finishOf = (part: string): Finish => {
    const finish = ENGINEERING_FINISHES[data.materials[part as EnginePart] ?? (part === "crankcase" || part === "head-cover" ? "aluminium" : "forged-steel")];
    // Broad flat forgings: any smoother and a whole face flashes white under the work lamp.
    return part === "crankshaft" || part === "connecting-rod" ? { ...finish, roughness: Math.max(finish.roughness, 0.64) } : finish;
  };
  const d = data.dims;
  const bike = machine.motorcycle;
  const move = engineMove(camera, bike === "whole");
  const lying = lyingBox(reach(d));
  const piped = machine.exhaust && !bike;
  const framed: Box = piped ? { min: [TAIL_X - 38, -146, lying.min[2]], max: lying.max } : lying;
  return {
    stageStyle: "workshop",
    shot: part => {
      if (bike === "whole") return part ? lying : BIKE_SHOT;
      // The piston is shown with the valves it works with, from one end of its stroke to the other.
      if (part === "piston") return lyingBox({ min: [-50, bounds.piston.min.y, -30], max: [50, bounds["valve-springs"].max.y, 30] });
      return part && bounds[part as EnginePart] ? lyingBox(closeUp(bounds[part as EnginePart])) : framed;
    },
    flight: {
      lensDeg: engineLens(move),
      at: t => engineFlight(move, t),
      shake: (tSec, durationSec) => {
        const deg = ((crankAngleAt(motion(durationSec), tSec) % 720) + 720) % 720;
        // The picture kicks as the gas fires, and settles within a quarter turn.
        const since = (deg + 5) % 720;
        return since < 60 ? jolt(tSec, (camera === "close-up-push" ? 0.3 : 0.1) * (1 - since / 60)) : [0, 0];
      },
    },
    // The cylinder lies nearly level in the motorcycle, head forward, and stays that way when shown on its own.
    stageFrame: "lying",
    extents: bike === "whole" ? MOTORCYCLE_BOX : { min: [framed.min[0], GROUND, framed.min[2]], max: framed.max },
    gridMm: GRID_MM,
    gridLabel: `${GRID_MM} mm`,
    bounds,
    cuttable,
    hatchAngle: part => (part === "cylinder-head" || part === "crankcase" || part === "piston-rings" ? Math.PI / 2 : 0),
    poseAt: (tSec, durationSec) => crankAngleAt(motion(durationSec), tSec),
    settledAtS: durationSec => settledAtS(motion(durationSec)),
    explodeOffset: (part, amount, only) => explodeOffset(part as EnginePart, amount, only),
    heatLevel: part => PART_HEAT[part as EnginePart],
    finishOf,
    annotations: angle => ({
      anchor: part => partAnchor(d, angle, part as EnginePart),
      restAnchor: part => partAnchor(d, m.startDeg, part as EnginePart),
      dimension: value => ((DIMENSION_VALUES as readonly string[]).includes(value)
        ? dimensionOf(d, value as (typeof DIMENSION_VALUES)[number]) : null),
      arrow: (kind, part) => {
        if (kind === "torque") {
          return (TORQUE_PARTS as readonly string[]).includes(part) ? torqueArrow(d, part as (typeof TORQUE_PARTS)[number]) : null;
        }
        const push = (FORCE_PARTS as readonly string[]).includes(part) ? forceArrow(d, angle, part as (typeof FORCE_PARTS)[number]) : null;
        return push ? [push.from, push.to] : null;
      },
      notes: [
        ...(data.slowed && data.slowed !== 1 ? [data.notes.slowed.replace("{n}", data.slowed.toLocaleString("en-US"))] : []),
        ...(data.typicalTiming ? [data.notes.typical] : []),
        ...(machine.strokeName ? [data.notes[strokeName(angle)]] : []),
      ],
    }),
    render: (looks, angle, view) => {
      const parts: Parts = {
        ...looks,
        solids,
        cutOf: (name, i) => looks.cutOf(`${name}-${i}`),
      };
      const pct = view.scenePct ?? 0.5;
      const shown = bike === "whole" ? 1 : bike === "fade" ? Math.max(0, 1 - pct / 0.2) : 0;
      const cutOpen = bike === "whole" ? Math.min(1, Math.max(0, (pct - 0.22) / 0.26)) : 1;
      const alone = bike !== "whole" && view.exploded === 0;
      return (
        <>
          {/* Drawn as they stand on the floor, not in the engine's own frame. */}
          <group rotation={[0, 0, Math.PI / 2]}>
            {shown > 0.01 && <MotorcycleShell angle={angle} opacity={shown} cutOpen={cutOpen} />}
            {alone && <EngineStand opacity={bike === "fade" ? Math.min(1, Math.max(0, (pct - 0.08) / 0.16)) : 1} />}
            {piped && <Exhaust data={data} angle={angle} />}
          </group>
          {!view.heated && view.exploded === 0 && view.cutPlane("crankcase") && machine.cut?.axis === "z" && machine.cut.at === 0 && <Oil />}
          <Engine {...parts} data={data} pose={enginePose(d, angle)} angle={angle} />
          {(machine.flow || view.heated) && view.exploded === 0 && (
            <Gas data={data} angle={angle} look={look} flow={machine.flow} heat={view.heated} cut={view.cutPlane("cylinder-block")} />
          )}
        </>
      );
    },
  };
}
