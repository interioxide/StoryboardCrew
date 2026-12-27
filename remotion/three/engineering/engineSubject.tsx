/** The four-stroke engine as a subject of the engineering stage: its own exact geometry, poses and annotations. */
import React, { useMemo } from "react";
import * as THREE from "three";
import { chamberGas, flowMarkers } from "../../lib/engineering/flow";
import { gasHeat, heatColor, PART_HEAT } from "../../lib/engineering/heat";
import { explodeOffset } from "../../lib/engineering/explode";
import { partBounds } from "../../lib/engineering/bounds";
import { engineLayout, engineSolids, chainPath, SOLID_PART, type EngineSolids } from "../../lib/engineering/geometry";
import { dimensionOf, forceArrow, partAnchor, torqueArrow, DIMENSION_VALUES, FORCE_PARTS, TORQUE_PARTS } from "../../lib/engineering/annotations";
import { enginePose, rockerAngleRad, strokeName, type EnginePose } from "../../lib/engineering/kinematics";
import { crankAngleAt, CRANK_SPROCKET_TEETH, settledAtS } from "../../lib/engineering/motion";
import type { EnginePart } from "../../lib/engineering/parts";
import { ENGINEERING_FINISHES } from "../../lib/materials";
import type { MachineData, MachineSpec } from "../../../src/script/scriptJson";
import { Solid, type Cut, type Finish } from "./Solid";
import type { Look, PartLooks, Subject } from "./subject";

/** Real millimetres between the grid lines. */
export const GRID_MM = 50;
const INK = "#1D1D1F";

/** Engine extents in its own millimetres: along the bore, and across it. */
const extents = (d: MachineData["dims"]) => {
  const l = engineLayout(d);
  return { from: -44, to: l.camY + 20, half: 56 };
};

export type Parts = Omit<PartLooks, "cutOf"> & { solids: EngineSolids; cutOf: (name: keyof EngineSolids, i: number) => Cut | undefined };

const mix = (a: string, b: string, t: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;

export const Group: React.FC<Parts & { name: keyof EngineSolids; only?: number; finish?: Finish; emissive?: string }> = ({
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


export function useEngineSubject(machine: MachineSpec & { data: MachineData }, look: Look): Subject<number> {
  const data = machine.data;
  const solids = engineSolids(data.dims);
  const bounds = useMemo(() => partBounds(data.dims), [solids]);
  const cuttable = useMemo(() => [
    ...(Object.entries(solids) as [keyof EngineSolids, THREE.BufferGeometry[]][])
      .flatMap(([name, list]) => list.map((_, i) => ({ key: `${name}-${i}`, part: SOLID_PART[name] as string }))),
    { key: `sprockets-${LINKS}`, part: "timing-drive" },
  ], [solids]);
  const e = extents(data.dims);
  const m = machine.motion;
  const motion = (durationSec: number) => ({
    startDeg: m.startDeg,
    shownRpm: m.shownRpm,
    startS: (m.atPct ?? 0) * durationSec,
    ...(m.holdAtPct !== undefined ? { holdS: m.holdAtPct * durationSec } : {}),
    ...(m.holdAtDeg !== undefined ? { holdAtDeg: m.holdAtDeg } : {}),
  });
  const finishOf = (part: string): Finish => ENGINEERING_FINISHES[data.materials[part as EnginePart] ?? "forged-steel"];
  const d = data.dims;
  return {
    // The cylinder lies level and points right, intake on top.
    stageFrame: "lying",
    extents: { min: [e.from, -e.half, -45], max: [e.to, e.half, 30] },
    gridMm: GRID_MM,
    gridLabel: `${GRID_MM} mm`,
    bounds,
    cuttable,
    hatchAngle: part => (part === "cylinder-head" || part === "piston-rings" ? Math.PI / 2 : 0),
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
      return (
        <>
          <Engine {...parts} data={data} pose={enginePose(d, angle)} angle={angle} />
          {(machine.flow || view.heated) && view.exploded === 0 && (
            <Gas data={data} angle={angle} look={look} flow={machine.flow} heat={view.heated} cut={view.cutPlane("cylinder-block")} />
          )}
        </>
      );
    },
  };
}
