/** A multi-cylinder car engine as a subject of the engineering stage, built round the single cylinder's moving parts. */
import React, { useMemo } from "react";
import { GLOWS } from "../finish/lights";
import * as THREE from "three";
import { carBounds, FLYWHEEL_R, PAN_FLOOR } from "../../lib/engineering/carBounds";
import { combustion, cylinderAngle, cylinders, engineSize, type CarEngine, type Cylinder } from "../../lib/engineering/carEngine";
import { dimensionOf } from "../../lib/engineering/annotations";
import { explodeOffset } from "../../lib/engineering/explode";
import { chamberGas } from "../../lib/engineering/flow";
import { engineLayout, engineSolids } from "../../lib/engineering/geometry";
import { gasHeat, heatColor, PART_HEAT } from "../../lib/engineering/heat";
import { camLobeRadius, enginePose, strokeName, type Valve } from "../../lib/engineering/kinematics";
import { crankAngleAt, settledAtS } from "../../lib/engineering/motion";
import type { CarEnginePart, EnginePart } from "../../lib/engineering/parts";
import { ENGINEERING_FINISHES } from "../../lib/materials";
import type { MachineData, MachineSpec } from "../../../src/script/scriptJson";
import { GRID_MM, Group, ValveSet, type Parts } from "./engineSubject";
import { Solid, type Finish } from "./Solid";
import type { Look, PartLooks, Subject } from "./subject";

const WATER: Finish = { color: "#4FA3E3", metalness: 0, roughness: 0.5, grain: 0 };
const BUCKET = 7;
const INK = "#1D1D1F";

const extrude = (shape: THREE.Shape, depth: number) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 32 });
const rect = (x: number, y: number) => new THREE.Shape([[-x, -y], [x, -y], [x, y], [-x, y]].map(([a, b]) => new THREE.Vector2(a, b)));
const hole = (x: number, y: number, r: number) => new THREE.Path().absarc(x, y, r, 0, Math.PI * 2, true);
/** A shape drawn in plan (x, z), stood up from `from` to `to`. */
const plan = (shape: THREE.Shape, from: number, to: number) => extrude(shape, to - from).rotateX(-Math.PI / 2).translate(0, from, 0);
const disc = (r: number, inner: number, depth: number) => {
  const s = new THREE.Shape().absarc(0, 0, r, 0, Math.PI * 2, false);
  if (inner) s.holes.push(hole(0, 0, inner));
  return extrude(s, depth);
};

/** Where the two camshafts sit and which way each follower lies from its cam. */
function camPlace(d: MachineData["dims"], side: -1 | 1) {
  const l = engineLayout(d);
  const up = l.stemLength + BUCKET + l.camBaseRadius;
  return {
    x: side * (l.seatX + up * Math.sin(l.lean)),
    y: l.seatY + up * Math.cos(l.lean),
    follower: (Math.atan2(-Math.cos(l.lean), -side * Math.sin(l.lean)) * 180) / Math.PI,
  };
}

/** Everything that does not move, and the lobes and webs every cylinder shares. */
function build(d: MachineData["dims"], e: CarEngine) {
  const l = engineLayout(d);
  const size = engineSize(d, e);
  const bore = d.bore / 2;
  const rows = Array.from({ length: size.rows }, (_, i) => size.rowZ(i));
  const holed = (x: number, r: number) => {
    const s = rect(x, size.length / 2);
    // Plan y is -z, and the rows are spread evenly about the middle.
    for (const z of rows) s.holes.push(hole(0, -z, r));
    return s;
  };
  const frame = rect(size.half, size.length / 2);
  for (const z of rows) {
    frame.holes.push(new THREE.Path([[-size.half + 7, -z - size.pitch / 2 + 6], [-size.half + 7, -z + size.pitch / 2 - 6], [size.half - 7, -z + size.pitch / 2 - 6], [size.half - 7, -z - size.pitch / 2 + 6]]
      .map(([x, y]) => new THREE.Vector2(x, y))));
  }
  const lobe = (valve: Valve, follower: number) => {
    const points = Array.from({ length: 180 }, (_, i) => {
      const phi = i * 2;
      const r = camLobeRadius(d, valve, phi, l.camBaseRadius, follower, 1);
      return new THREE.Vector2(r * Math.cos((phi * Math.PI) / 180), r * Math.sin((phi * Math.PI) / 180));
    });
    return extrude(new THREE.Shape(points), 8).translate(0, 0, -4);
  };
  const flywheel = disc(FLYWHEEL_R, 14, 14);
  const teeth = Array.from({ length: 60 }, (_, i) =>
    new THREE.BoxGeometry(5, 7, 14).translate(0, FLYWHEEL_R + 2, 7).rotateZ((i / 60) * Math.PI * 2));
  // Five holes so the turning shows.
  const studs = Array.from({ length: 5 }, (_, i) =>
    new THREE.CylinderGeometry(7, 7, 20, 20).rotateX(Math.PI / 2).translate(FLYWHEEL_R * 0.6 * Math.cos((i / 5) * Math.PI * 2), FLYWHEEL_R * 0.6 * Math.sin((i / 5) * Math.PI * 2), 8));
  return {
    block: plan(holed(size.half, bore + 10), 44, l.deckY),
    liner: rows.map(z => disc(bore + 4, bore, l.deckY - 44).rotateX(-Math.PI / 2).translate(0, 44, z)),
    water: rows.map(z => disc(bore + 10, bore + 4, l.deckY - 66).rotateX(-Math.PI / 2).translate(0, 60, z)),
    head: plan(frame, l.deckY, l.deckY + 40),
    panWalls: plan((() => { const s = rect(size.half, size.length / 2); s.holes.push(new THREE.Path(rect(size.half - 6, size.length / 2 - 6).getPoints())); return s; })(), PAN_FLOOR, -40),
    panFloor: plan(rect(size.half, size.length / 2), PAN_FLOOR - 6, PAN_FLOOR),
    journal: new THREE.CylinderGeometry(11, 11, size.length + 40, 32).rotateX(Math.PI / 2).translate(0, 0, -10),
    camBar: new THREE.CylinderGeometry(6, 6, size.length + 6, 24).rotateX(Math.PI / 2),
    lobes: { [-1]: lobe("intake", camPlace(d, -1).follower), [1]: lobe("exhaust", camPlace(d, 1).follower) } as Record<-1 | 1, THREE.BufferGeometry>,
    bucket: new THREE.CylinderGeometry(9, 9, BUCKET, 24).translate(0, BUCKET / 2, 0),
    flywheel: [flywheel, ...teeth, ...studs],
    spray: new THREE.ConeGeometry(bore * 0.75, 16, 24, 1, true).translate(0, -8, 0),
  };
}

/** Where along its cylinder a valve pair sits: one in the middle, or two either side. */
const valveZ = (d: MachineData["dims"], e: CarEngine) => (e.valves === 4 ? [-d.bore / 4, d.bore / 4] : [0]);

export function useCarEngineSubject(machine: MachineSpec & { data: MachineData }, look: Look): Subject<number> {
  const data = machine.data;
  const d = data.dims;
  const e = data.car!;
  const l = engineLayout(d);
  const solids = engineSolids(d);
  const size = engineSize(d, e);
  const list = useMemo(() => cylinders(e), [e]);
  const made = useMemo(() => build(d, e), [solids, e]);
  const bounds = useMemo(() => carBounds(d, e), [solids, e]);
  const m = machine.motion;
  const motion = (durationSec: number) => ({
    startDeg: m.startDeg,
    shownRpm: m.shownRpm,
    startS: (m.atPct ?? 0) * durationSec,
    ...(m.holdAtPct !== undefined ? { holdS: m.holdAtPct * durationSec } : {}),
    ...(m.holdAtDeg !== undefined ? { holdAtDeg: m.holdAtDeg } : {}),
  });
  const finishOf = (part: string): Finish => (part === "water-jacket" ? WATER
    : ENGINEERING_FINISHES[data.materials[part as EnginePart] ?? (part === "cylinder-head" || part === "piston" ? "aluminium" : part === "cylinder-block" ? "cast-iron" : "forged-steel")]);
  const top = bounds.camshaft.max.y;
  const half = Math.max(bounds["cylinder-block"].max.x, bounds.flywheel.max.x, bounds.camshaft.max.x);
  const first = list[0]!;
  /** A point of cylinder `c`'s own frame, in the engine's. */
  const placed = (c: Cylinder, [x, y, z]: [number, number, number]): [number, number, number] => {
    const a = (-c.bank * Math.PI) / 180;
    return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z + size.rowZ(c.row)];
  };
  const anchor = (part: CarEnginePart, deg: number): [number, number, number] => {
    const pose = enginePose(d, cylinderAngle(first, deg));
    const front = d.bore / 2;
    const at: Record<CarEnginePart, [number, number, number]> = {
      "cylinder-block": [-size.half, 100, 0], "cylinder-head": [-size.half, l.deckY + 30, 0], "water-jacket": [-front - 7, l.deckY - 12, 0],
      crankshaft: [0, 0, 20], "connecting-rod": [pose.crankPin[0] / 2, (pose.crankPin[1] + pose.pistonPinY) / 2, 7],
      piston: [0, pose.pistonPinY + 10, front], "piston-pin": [0, pose.pistonPinY, front - 3], "piston-rings": [-front, pose.pistonPinY + 14, 0],
      camshaft: [camPlace(d, -1).x, camPlace(d, -1).y, 6], tappets: [camPlace(d, -1).x, camPlace(d, -1).y - 16, 6],
      "intake-valve": [-l.seatX, l.seatY + 4, 6], "exhaust-valve": [l.seatX, l.seatY + 4, 6], "valve-springs": [-l.seatX - 12, l.seatY + l.springSeat, 6],
      "spark-plug": [0, l.deckY + 40, 0], "fuel-injector": [0, l.deckY + 40, 0],
      flywheel: [0, FLYWHEEL_R, -size.length / 2 - 36], "oil-pan": [-size.half, PAN_FLOOR + 10, 0],
    };
    if (part === "flywheel" || part === "oil-pan" || part === "crankshaft") return at[part];
    return placed(first, at[part]);
  };
  const apart: Partial<Record<CarEnginePart, [number, number, number]>> = {
    "water-jacket": [-90, 0, 0], flywheel: [0, 0, -130], "oil-pan": [0, -110, 0], tappets: [0, 150, 0], "fuel-injector": [0, 190, 0],
  };

  return {
    stageFrame: "upright",
    extents: { min: [-half, PAN_FLOOR - 6, -size.length / 2 - 46], max: [half, top, size.length / 2] },
    gridMm: GRID_MM,
    gridLabel: `${GRID_MM} mm`,
    bounds,
    cuttable: [
      "block", "liner", "water", "head", "panWalls", "panFloor",
    ].map(key => ({ key, part: key === "water" ? "water-jacket" : key === "head" ? "cylinder-head" : key.startsWith("pan") ? "oil-pan" : "cylinder-block" })),
    cutColor: part => (part === "water-jacket" ? WATER.color : undefined),
    hatchAngle: part => (part === "cylinder-head" || part === "water-jacket" ? Math.PI / 2 : 0),
    poseAt: (tSec, durationSec) => crankAngleAt(motion(durationSec), tSec),
    settledAtS: durationSec => settledAtS(motion(durationSec)),
    explodeOffset: (part, amount, only) => {
      const own = apart[part as CarEnginePart];
      if (!own) return explodeOffset(part as EnginePart, amount, only);
      return !only || only.includes(part) ? (own.map(v => v * amount) as [number, number, number]) : [0, 0, 0];
    },
    heatLevel: part => PART_HEAT[part as EnginePart] ?? 0.3,
    finishOf,
    annotations: deg => ({
      anchor: part => anchor(part as CarEnginePart, deg),
      restAnchor: part => anchor(part as CarEnginePart, m.startDeg),
      dimension: value => {
        if (value !== "bore" && value !== "stroke" && value !== "rodLength") return null;
        const own = dimensionOf(d, value);
        return { ...own, points: own.points.map(p => placed(first, p)) };
      },
      arrow: (kind, part) => {
        if (kind === "torque") {
          return part === "crankshaft" ? Array.from({ length: 25 }, (_, i) => {
            const a = ((200 - (i / 24) * 260) * Math.PI) / 180;
            return [50 * Math.cos(a), 50 * Math.sin(a), size.length / 2 + 20] as [number, number, number];
          }) : null;
        }
        // The gas pushes whichever piston is on its power stroke.
        const firing = list.find(c => cylinderAngle(c, deg) < 180);
        if (part !== "piston" || !firing) return null;
        const y = enginePose(d, cylinderAngle(firing, deg)).pistonPinY + 18;
        return [placed(firing, [0, y + 34, 16]), placed(firing, [0, y, 16])];
      },
      notes: [
        ...(data.slowed && data.slowed !== 1 ? [data.notes.slowed.replace("{n}", data.slowed.toLocaleString("en-US"))] : []),
        ...(data.typicalTiming ? [data.notes.typical] : []),
        ...(machine.strokeName ? [data.notes[strokeName(cylinderAngle(first, deg))]] : []),
      ],
    }),
    render: (looks: PartLooks, deg, view) => {
      const parts: Parts = { ...looks, solids, cutOf: (name, i) => looks.cutOf(`${name}-${i}`) };
      const still = (key: string, part: CarEnginePart, geometry: THREE.BufferGeometry, id = key, position?: [number, number, number]) => (
        <group key={id} position={looks.shiftOf(part)}>
          <group {...(position ? { position } : {})}>
            <Solid
              geometry={geometry} finish={looks.dimOf(part) ? { ...finishOf(part), color: `#${new THREE.Color(finishOf(part).color).lerp(new THREE.Color(looks.backdrop), looks.dimOf(part)).getHexString()}` } : finishOf(part)}
              ink={INK} strong={looks.spot === part} cut={looks.cutOf(key)} opacity={looks.opacityOf(part)}
              {...(looks.heatOf(part) ? { flat: looks.heatOf(part)! } : {})}
            />
          </group>
        </group>
      );
      // The shaft angle that puts cylinder 1's pin where its own cycle says.
      const shaft = deg + first.bank - first.pin;
      const banks = [...new Set(list.map(c => c.bank))];
      const flow = (machine.flow || view.heated) && view.exploded === 0;
      return (
        <>
          {banks.map(bank => (
            <group key={bank} rotation={[0, 0, (-bank * Math.PI) / 180]}>
              {still("block", "cylinder-block", made.block)}
              {made.liner.map((g, i) => still("liner", "cylinder-block", g, `liner${i}`))}
              {made.water.map((g, i) => still("water", "water-jacket", g, `water${i}`))}
              {still("head", "cylinder-head", made.head)}
              {([-1, 1] as const).map(side => {
                const cam = camPlace(d, side);
                return (
                  <React.Fragment key={side}>
                    {still("camBar", "camshaft", made.camBar, `bar${side}`, [cam.x, cam.y, 0])}
                  </React.Fragment>
                );
              })}
            </group>
          ))}
          {still("panWalls", "oil-pan", made.panWalls)}
          {still("panFloor", "oil-pan", made.panFloor)}
          <group position={looks.shiftOf("crankshaft")}>
            <group rotation={[0, 0, (-shaft * Math.PI) / 180]}>
              <Solid geometry={made.journal} finish={finishOf("crankshaft")} ink={INK} opacity={looks.opacityOf("crankshaft")} />
            </group>
          </group>
          <group position={looks.shiftOf("flywheel")}>
            <group position={[0, 0, -size.length / 2 - 42]} rotation={[0, 0, (-shaft * Math.PI) / 180]}>
              {made.flywheel.map((g, i) => (
                <Solid key={i} geometry={g} finish={finishOf("flywheel")} {...(i === 0 ? { ink: INK } : {})} opacity={looks.opacityOf("flywheel")} />
              ))}
            </group>
          </group>
          {list.map(c => {
            const a = cylinderAngle(c, deg);
            const pose = enginePose(d, a);
            const turn = (-a * Math.PI) / 180;
            // Two rods on one crank pin sit side by side.
            const z = size.rowZ(c.row) + (e.layout === "v" ? (c.bank < 0 ? 6 : -6) : 0);
            const gas = chamberGas(d, a);
            const fire = combustion(d, e, a);
            const color = view.heated ? heatColor(look.heat_stops, gasHeat(a))
              : { air: "#A9D4FF", fresh: look.intake_flow, burning: look.force_arrow, burnt: look.exhaust_flow }[fire.gas];
            return (
              <group key={c.n} rotation={[0, 0, (-c.bank * Math.PI) / 180]}>
                <group position={[0, 0, z]}>
                  <group position={looks.shiftOf("crankshaft")}>
                    <group rotation={[0, 0, turn]}>
                      {[0, 1, 2].map(i => <Group {...parts} key={i} name="crankshaft" only={i} />)}
                    </group>
                  </group>
                  <group position={looks.shiftOf("connecting-rod")}>
                    <group position={[pose.crankPin[0], pose.crankPin[1], 0]} rotation={[0, 0, pose.rodAngleRad]}>
                      <Group {...parts} name="rod" />
                    </group>
                  </group>
                  <group position={[0, pose.pistonPinY, 0]}>
                    <group position={looks.shiftOf("piston")}><Group {...parts} name="piston" /></group>
                    <group position={looks.shiftOf("piston-rings")}><Group {...parts} name="rings" /></group>
                    <group position={looks.shiftOf("piston-pin")}><Group {...parts} name="pin" /></group>
                  </group>
                  {valveZ(d, e).map(vz => (
                    <group key={vz} position={[0, 0, vz]}>
                      <ValveSet {...parts} data={data} side={-1} lift={pose.intakeLift} />
                      <ValveSet {...parts} data={data} side={1} lift={pose.exhaustLift} />
                      {([-1, 1] as const).map(side => {
                        const lift = side < 0 ? pose.intakeLift : pose.exhaustLift;
                        const cam = camPlace(d, side);
                        return (
                          <React.Fragment key={side}>
                            <group position={looks.shiftOf("tappets")}>
                              <group position={[side * l.seatX, l.seatY, 0]} rotation={[0, 0, -side * l.lean]}>
                                <group position={[0, l.stemLength - lift, 0]}>
                                  <Solid geometry={made.bucket} finish={finishOf("tappets")} ink={INK} opacity={looks.opacityOf("tappets")} />
                                </group>
                              </group>
                            </group>
                            <group position={looks.shiftOf("camshaft")}>
                              <group position={[cam.x, cam.y, 0]} rotation={[0, 0, turn / 2]}>
                                <Solid geometry={made.lobes[side]} finish={finishOf("camshaft")} ink={INK} opacity={looks.opacityOf("camshaft")} />
                              </group>
                            </group>
                          </React.Fragment>
                        );
                      })}
                    </group>
                  ))}
                  <group position={looks.shiftOf(e.fuel === "diesel" ? "fuel-injector" : "spark-plug")}>
                    <group position={[0, l.deckY - 1.5, 0]}>
                      {[0, 1, 2, 3].map(i => <Group {...parts} key={i} name="plug" only={i} {...(e.fuel === "diesel" ? { finish: ENGINEERING_FINISHES.brass } : {})} />)}
                    </group>
                  </group>
                  {fire.sparking && (
                    <mesh position={[0, l.deckY - 4, 0]} renderOrder={1002} userData={GLOWS}>
                      <sphereGeometry args={[6, 16, 12]} />
                      <meshBasicMaterial color="#FFF2A8" toneMapped={false} />
                    </mesh>
                  )}
                  {fire.spraying && (
                    <mesh geometry={made.spray} position={[0, l.deckY - 1, 0]} renderOrder={1002}>
                      <meshBasicMaterial color="#FFB02E" toneMapped={false} transparent opacity={0.75} depthWrite={false} side={THREE.DoubleSide} />
                    </mesh>
                  )}
                  {flow && (
                    <mesh position={[0, (gas.from + gas.to) / 2, 0]} renderOrder={1001}>
                      <cylinderGeometry args={[d.bore / 2 - 0.8, d.bore / 2 - 0.8, gas.to - gas.from, 40]} />
                      <meshBasicMaterial color={color} toneMapped={false} transparent opacity={view.heated ? 0.9 : 0.2 + gas.density * 0.7} depthWrite={false} side={THREE.DoubleSide} />
                    </mesh>
                  )}
                </group>
              </group>
            );
          })}
        </>
      );
    },
  };
}
