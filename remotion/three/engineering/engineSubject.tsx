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
import { cutawayFlight, jolt, type CutawayMove } from "../../lib/model/cutawayCamera";
import { ENGINEERING_FINISHES } from "../../lib/materials";
import type { MachineData, MachineSpec } from "../../../src/script/scriptJson";
import { Solid, type Cut, type Finish, type SolidTextureKind } from "./Solid";
import { MotorcycleShell } from "./MotorcycleShell";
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
  const deg = ((angle % 720) + 720) % 720;
  const blast = deg < 120 ? Math.sin((deg / 120) * Math.PI) * (1 - deg / 160) : 0;
  const sparkLight = pose.sparking ? 5.5 : blast * 7.5;
  const sparkLightColor = pose.sparking ? "#C8EBFF" : "#FF7B24";
  return (
    <>
      <group position={shift("cylinder-block")}>
        <Group {...parts} name="block" textureKind="metal" />
      </group>
      <group position={shift("cylinder-head")}>
        <Group {...parts} name="head" textureKind="metal" />
        <Group {...parts} name="intakePort" finish={{ color: "#2D4C6E", metalness: 0.25, roughness: 0.55, grain: 0 }} />
        <Group {...parts} name="exhaustPort" finish={{ color: "#6E3E26", metalness: 0.25, roughness: 0.55, grain: 0 }} />
      </group>
      <group position={shift("crankshaft")}>
        <group rotation={[0, 0, turn]}>
          <Group {...parts} name="crankshaft" textureKind="metal" />
        </group>
      </group>
      <group position={shift("connecting-rod")}>
        <group position={[pose.crankPin[0], pose.crankPin[1], 0]} rotation={[0, 0, pose.rodAngleRad]}>
          <Group {...parts} name="rod" textureKind="metal" />
        </group>
      </group>
      <group position={[0, pose.pistonPinY, 0]}>
        <group position={shift("piston")}>
          <Group {...parts} name="piston" textureKind="metal" />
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
          <Group {...parts} name="camshaft" textureKind="metal" />
        </group>
      </group>
      {rocker(-1)}
      {rocker(1)}
      <ValveSet {...parts} data={data} side={-1} lift={pose.intakeLift} />
      <ValveSet {...parts} data={data} side={1} lift={pose.exhaustLift} />

      <group position={shift("timing-drive")}>
        <group rotation={[0, 0, turn]}>
          <Group {...parts} name="sprockets" only={0} textureKind="metal" />
        </group>
        <group position={[0, l.camY, 0]}>
          <group rotation={[0, 0, turn / 2]}>
            <Group {...parts} name="sprockets" only={1} textureKind="metal" />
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
      {/* Dynamic internal combustion light illuminating piston crown, valves & cylinder bore */}
      {sparkLight > 0.1 && (
        <pointLight position={[0, l.deckY - 10, 6]} color={sparkLightColor} intensity={sparkLight} distance={2.6} decay={2} />
      )}
      {pose.sparking && (
        <group position={[0, l.deckY - 3, -7]} renderOrder={1002}>
          <mesh>
            <sphereGeometry args={[2.6, 16, 12]} />
            <meshBasicMaterial color="#FFFFFF" toneMapped={false} />
          </mesh>
          <mesh>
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

/** Gas in the ports and above the piston, with volumetric combustion plasma core & streamlined flow markers. */
const Gas: React.FC<{
  data: MachineData; angle: number; look: Look; flow: boolean; heat: boolean; cut: THREE.Plane | undefined;
}> = ({ data, angle, look, flow, heat, cut }) => {
  const d = data.dims;
  const gas = chamberGas(d, angle);
  const deg = ((angle % 720) + 720) % 720;
  const burning = gas.kind === "burning";
  const flameIntensity = burning ? Math.max(0, 1 - deg / 150) : 0;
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
          opacity={heat ? 0.86 : burning ? 0.35 + flameIntensity * 0.5 : 0.18 + gas.density * 0.58}
          depthWrite={false}
          side={THREE.DoubleSide}
          clippingPlanes={cut ? [cut] : null}
        />
      </mesh>
      {/* Incandescent inner fireball core during active Power stroke combustion */}
      {burning && !heat && flameIntensity > 0.08 && (
        <mesh position={[0, gas.to - Math.min(height * 0.45, 16), -1]} scale={[1, Math.max(0.45, height / 34), 0.7]} renderOrder={1002}>
          <sphereGeometry args={[d.bore * (0.24 + 0.16 * (1 - flameIntensity)), 20, 14]} />
          <meshBasicMaterial
            color={deg < 30 ? "#FFF7C2" : "#FFA929"}
            toneMapped={false}
            transparent
            opacity={Math.min(0.92, flameIntensity * 1.1)}
            depthWrite={false}
            clippingPlanes={cut ? [cut] : null}
          />
        </mesh>
      )}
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

/** Attached 3D exhaust header, megaphone muffler canister, chrome heat shield, and animated smoke plume (in engine mm). */
const ExhaustMuffler: React.FC<{ data: MachineData; angle: number }> = ({ data, angle }) => {
  const l = engineLayout(data.dims);
  const { headerGeo, mufflerGeo, shieldGeo } = useMemo(() => {
    const header = new THREE.CatmullRomCurve3([
      new THREE.Vector3(42, l.deckY + 20, 0),
      new THREE.Vector3(66, l.deckY + 12, -2),
      new THREE.Vector3(73, l.deckY - 24, -4),
      new THREE.Vector3(71, 90, -4),
      new THREE.Vector3(66, 18, -4),
    ]);
    const canister = new THREE.CatmullRomCurve3([
      new THREE.Vector3(66, 18, -4),
      new THREE.Vector3(62, -28, -4),
      new THREE.Vector3(56, -78, -4),
    ]);
    const shield = new THREE.CatmullRomCurve3([
      new THREE.Vector3(65, 6, 8),
      new THREE.Vector3(61, -30, 8),
      new THREE.Vector3(57, -64, 8),
    ]);
    return {
      headerGeo: new THREE.TubeGeometry(header, 32, 7.5, 16, false),
      mufflerGeo: new THREE.TubeGeometry(canister, 20, 14.5, 20, false),
      shieldGeo: new THREE.TubeGeometry(shield, 16, 5.5, 12, false),
    };
  }, [l.deckY]);

  const deg = ((angle % 720) + 720) % 720;
  // Smoke pulses strongest during & right after the exhaust stroke (146°..390°)
  const pulse = deg >= 140 && deg <= 400 ? 1 : 0.65;

  return (
    <group>
      {/* Exhaust port mounting flange bolted to cylinder head */}
      <mesh position={[43, l.deckY + 20, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[12.5, 12.5, 5, 20]} />
        <meshStandardMaterial color="#6A727E" metalness={0.85} roughness={0.32} />
      </mesh>
      {/* Curved stainless-steel exhaust header pipe */}
      <mesh geometry={headerGeo} castShadow>
        <meshStandardMaterial color="#8A929E" metalness={0.88} roughness={0.28} />
      </mesh>
      {/* Matte charcoal megaphone muffler body */}
      <mesh geometry={mufflerGeo} castShadow>
        <meshStandardMaterial color="#232933" metalness={0.68} roughness={0.32} />
      </mesh>
      {/* Gleaming brushed-chrome heat shield on near side */}
      <mesh geometry={shieldGeo} castShadow>
        <meshStandardMaterial color="#DFE6EF" metalness={0.95} roughness={0.14} />
      </mesh>
      {/* Machined stainless end-cap + dark hollow tailpipe outlet */}
      <group position={[55.5, -81, -4]} rotation={[0, 0, -0.1]}>
        <mesh>
          <cylinderGeometry args={[11, 14.5, 10, 20]} />
          <meshStandardMaterial color="#C6CED8" metalness={0.88} roughness={0.22} />
        </mesh>
        <mesh position={[0, -6.5, 0]}>
          <cylinderGeometry args={[7, 7, 6, 16]} />
          <meshStandardMaterial color="#0F1218" metalness={0.25} roughness={0.85} />
        </mesh>
      </group>
      {/* Animated volumetric exhaust smoke puffs billowing out of the muffler tip (engine -y = left, -x = up) */}
      {Array.from({ length: 9 }, (_, i) => {
        const phase = (((angle / 180) + i / 9) % 1 + 1) % 1;
        const ex = 55 - phase * 24 + Math.sin(phase * Math.PI * 2 + i * 1.1) * 4.5;
        const ey = -90 - phase * 58;
        const ez = -4 + Math.cos(phase * Math.PI * 2 + i * 0.9) * 5;
        const rad = 6 + phase * 18;
        const alpha = pulse * 0.52 * Math.sin(phase * Math.PI) * (1 - phase * 0.25);
        return (
          <mesh key={`exsmoke-${i}`} position={[ex, ey, ez]} renderOrder={1002}>
            <sphereGeometry args={[rad, 16, 12]} />
            <meshStandardMaterial
              color={phase < 0.2 ? "#F2C68D" : phase < 0.45 ? "#CFD5DF" : "#9BA4B2"}
              roughness={0.95}
              metalness={0}
              transparent
              opacity={alpha}
              depthWrite={false}
            />
          </mesh>
        );
      })}
    </group>
  );
};

function engineCameraMove(camera?: string): CutawayMove {
  switch (camera) {
    case "low-angle-push": return "hero";
    case "orbit-right":
    case "orbit-left": return "orbit";
    case "close-up-push":
    case "dolly-in": return "push";
    case "pull-back-reveal":
    case "dolly-out": return "reveal";
    default: return "steady";
  }
}

export function useEngineSubject(machine: MachineSpec & { data: MachineData }, look: Look, camera?: string, sceneId?: string): Subject<number> {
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
  const move = engineCameraMove(camera);
  const bikeMode: "hero" | "fade" | "none" = sceneId === "s1" ? "hero" : sceneId === "b1" ? "fade" : "none";
  const showMuffler = sceneId === "b5";
  return {
    stageStyle: "workshop",
    ...(bikeMode === "hero" ? {
      shot: (part?: string) => (part
        ? { min: [-120, -105, -60] as [number, number, number], max: [260, 125, 60] as [number, number, number] }
        : { min: [-485, -244, -145] as [number, number, number], max: [565, 355, 145] as [number, number, number] }),
    } : {}),
    flight: {
      lensDeg: 26,
      at: t => cutawayFlight(move, t),
      shake: (tSec, durationSec) => {
        const deg = ((crankAngleAt(motion(durationSec), tSec) % 720) + 720) % 720;
        // Subtle tactile camera jolt right on ignition & peak cylinder pressure (0..45° after TDC)
        if (deg < 45 || deg > 712) {
          const strength = camera === "close-up-push" ? 0.22 : 0.08;
          return jolt(tSec, strength);
        }
        return [0, 0];
      },
    },
    // The cylinder lies level and points right, intake on top.
    stageFrame: "lying",
    extents: bikeMode === "hero"
      ? { min: [-485, -244, -145], max: [565, 355, 145] }
      : showMuffler
        ? { min: [-145, -86, -45], max: [e.to, e.half, 30] }
        : { min: [e.from, -e.half, -45], max: [e.to, e.half, 30] },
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
      const pct = view.scenePct ?? 0.5;
      const bikeOpacity = bikeMode === "hero" ? 1 : bikeMode === "fade" ? Math.max(0, 0.58 * (1 - pct / 0.65)) : 0;
      const bikeCutOpen = bikeMode === "hero" ? Math.min(1, Math.max(0.15, (pct - 0.1) / 0.35)) : 1;
      return (
        <>
          {bikeOpacity > 0.01 && <MotorcycleShell angle={angle} opacity={bikeOpacity} cutOpen={bikeCutOpen} />}
          {showMuffler && <ExhaustMuffler data={data} angle={angle} />}
          <Engine {...parts} data={data} pose={enginePose(d, angle)} angle={angle} />
          {(machine.flow || view.heated) && view.exploded === 0 && (
            <Gas data={data} angle={angle} look={look} flow={machine.flow} heat={view.heated} cut={view.cutPlane("cylinder-block")} />
          )}
        </>
      );
    },
  };
}
