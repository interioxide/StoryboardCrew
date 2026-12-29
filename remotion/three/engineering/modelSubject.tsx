/** A model from model.json as a subject of the engineering stage: any part, from its kind's shapes and motion. */
import React, { useMemo } from "react";
import * as THREE from "three";
import { assemble, sizeOf, type Assembly, type Instance } from "../../lib/model/assemble";
import { electricalAngle, phaseCurrents, PHASES } from "../../lib/model/electric";
import { partKind } from "../../lib/model/registry";
import { CellMarkers } from "./CellMarkers";
import { CurrentMarkers } from "./CurrentMarkers";
import { ForceArrows, Run, type ForceMark } from "./ForceArrows";
import { hasStructure, structureAt, type Structure } from "../../lib/model/structure";
import { sway } from "../../lib/model/sway";
import { gravityCheck, levelAfter } from "../../lib/model/dam";
import { damSection, sectionClear, sectionDimension, sectionShot, sectionSpot, type SectionItem, type SectionSpot } from "../../lib/model/damSection";
import { DamSection } from "./DamSection";
import { pierDimension, pierFigures, pierSection, pierShot, pierSpot, type PierItem, type PierSpot } from "../../lib/model/pierSection";
import { cutawayFlight, jolt, pierShake } from "../../lib/model/cutawayCamera";
import { PierSection } from "./PierSection";
import { VolcanoView } from "./VolcanoView";
import { volcanoFigures, volcanoSection, type VolcanoEvent } from "../../lib/model/volcanoSection";
import { volcanoCamera, type VolcanoShot } from "../../lib/model/volcanoCamera";
import { FireworksView, type SkyBurst } from "./FireworksView";
import { fireworksCamera, fireworksFigures, fireworksSite, flightOf, fuseAt, labelPoint, launchClock, shellAt, startOfEvent, type FireworkRole, type FireworkShot, type FireworkSpot } from "../../lib/model/fireworksSite";
import { boreAt, borePoint } from "../../lib/model/tbm";
import { arrival, drifted, slipDirection, slipped, faultX, type Rock } from "../../lib/model/terrain";
import { stratumOutline } from "../../lib/model/terrainParts";
import { Lines, patternPoints, Wave } from "./TerrainMarks";
import { SEGMENTS } from "../../lib/model/tbmParts";
import { archAt } from "../../lib/model/damParts";
import { Sea } from "./TsunamiMarks";
import { Slab } from "./WaterMarks";
import { collapsed, eroded, undercut, wedge, type Cave } from "../../lib/model/water";
import { capOutline, fallOutline, riverOutline, stations } from "../../lib/model/waterParts";
import { coastOf } from "../../lib/model/tsunamiParts";
import { crestAt, depthAt, shoaled, waveSpeed } from "../../lib/model/tsunami";
import { COLUMN_SHOWN, Eruption } from "./EruptionMarks";
import { layerProfile } from "../../lib/model/volcanoParts";
import { coneHeight, styleFor, type Form, type Hazard } from "../../lib/model/volcano";
import { Arrow, ReservoirWater, Stream } from "./DamMarks";
import { streamMarkers } from "../../lib/model/turbines";
import { modelAnnotations } from "../../lib/model/annotations";
import { explodeOffsetOf, explodeSteps } from "../../lib/model/explode";
import { poseOf, type Authored, type Pose } from "../../lib/model/pose";
import { add, length, scale as times, sub, unit, type Vec } from "../../lib/model/registry";
import { instanceBounds, union, type Bounds } from "../../lib/model/view";
import { heatColor } from "../../lib/engineering/heat";
import { ENGINEERING_FINISHES } from "../../lib/materials";
import type { EngineeringMaterial } from "../../lib/engineering/parts";
import type { ModelSpec } from "../../../src/script/scriptJson";
import { blendAt, turnsAt } from "../../lib/model/selection";
import { INK_FROM, partGeometry } from "./modelGeometry";
import { Solid, type Finish, type SolidTextureKind } from "./Solid";

function damTextureKind(material: string): SolidTextureKind | undefined {
  if (material === "concrete") return "stone";
  if (material === "rock" || material === "soil" || material === "clay") return "rock";
  if (material === "cast-iron" || material === "reinforcing-steel") return "metal";
  if (material === "brick") return "brick";
  if (material === "timber") return "wood";
  if (material === "plaster") return "plaster";
  return undefined;
}
import type { Look, PartLooks, PictureFrame, Subject } from "./subject";

const INK = "#1D1D1F";
/** Seconds motion takes to come to rest before a hold. */
const SETTLE_S = 0.6;
const FLOW_MARKERS = 6;

/** Where the scene is in its motion. */
const ROCK_KINDS = ["volcano-layer", "volcano-skin", "volcano-ground", "magma-chamber", "conduit", "eruption-volume", "river-land", "waterfall", "cap-rock", "cave"];
const HAZARD_NOTES = { lava: "lavaFlow", ash: "ashFall", pyroclastic: "hotFlow", mudflow: "mudFlow" } as const;

export type ModelPose = {
  minutes: number; travel: number; u: number; tSec: number;
  /** The scene's length in seconds. */
  durationSec?: number;
  /** When the seafloor lifts, seconds into the scene. */
  tsunamiAtS?: number;
  /** When the eruption begins, seconds into the scene. */
  eruptAtS?: number;
  /** When the waves leave, seconds into the scene. */
  wavesAtS?: number;
  /** Tunnelling cycles gone by. */
  cycles?: number;
  /** When a gate opens, seconds into the scene. */
  gatesAtS?: number;
  /** Seconds since the ground began to shake. */
  shakeS?: number;
  /** When each gear change starts, and how long one takes, in minutes of turning. */
  marks?: number[]; change?: number;
};

/** How long one gear change takes on screen. */
const CHANGE_S = 1.2;
/** A brake moves its pads first, then its disc loses speed. Seconds on screen. */
const PRESS_S = 0.5;
const SLOW_S = 2;
/** How long air in the line holds the pads back. */
const AIR_WAIT_S = 0.4;

/** Copies drawn as one because they look and move alike. `name` is how the script's cuts and labels reach them. */
type Batch = { key: string; name: string; instances: Instance[]; geometry: THREE.BufferGeometry; ink: boolean };

/** Stretches every length up the screen, for a scene that says its heights are exaggerated. */
function raised(i: Instance, k: number): Instance {
  const up = ([x, y, z]: Vec): Vec => [x, y * k, z];
  const shapes = i.kind.shapes;
  return {
    ...i,
    position: up(i.position),
    context: { ...i.context, ...(i.context.ends ? { ends: [up(i.context.ends[0]), up(i.context.ends[1])] } : {}) },
    kind: {
      ...i.kind,
      shapes: c => shapes(c).map(s => (s.type === "box"
        ? { ...s, at: up(s.at), half: up(s.half) }
        : { ...s, at: up(s.at), half: s.half * (1 + (k - 1) * Math.abs(s.axis[1])) })),
    },
  };
}

/** The assembly as this scene shows it, with any declared exaggeration applied. */
function shownAssembly(spec: ModelSpec & { data: NonNullable<ModelSpec["data"]> }): Assembly {
  const assembly = assemble(spec.data.model, spec.data.values);
  const ex = spec.exaggerate;
  if (!ex) return assembly;
  if (ex.of === "height") {
    const motion = Object.fromEntries(Object.entries(assembly.motion).map(([id, m]) =>
      [id, { ...m, pivot: [m.pivot[0], m.pivot[1] * ex.times, m.pivot[2]] as Vec }]));
    return { ...assembly, motion, instances: assembly.instances.map(i => raised(i, ex.times)) };
  }
  // Bending is drawn by the structure itself; only sway and movement stretch travel.
  if (ex.of === "bending") return assembly;
  const motion = Object.fromEntries(Object.entries(assembly.motion).map(([id, m]) => [id, { ...m, slide: times(m.slide, ex.times) }]));
  return { ...assembly, motion };
}

export function useModelSubject(spec: ModelSpec & { data: NonNullable<ModelSpec["data"]> }, look: Look): Subject<ModelPose> {
  const { data } = spec;
  const assembly = useMemo(() => shownAssembly(spec), [data, spec.exaggerate?.of, spec.exaggerate?.times]);
  const byId = useMemo(() => new Map(assembly.instances.map(i => [i.id, i])), [assembly]);
  const specOf = useMemo(() => new Map(data.model.parts.map(p => [p.id, p])), [data]);
  // Worked out only for a scene that comes apart: it compares every part with every other.
  const steps = useMemo(() => (spec.explode ? explodeSteps(assembly) : {}), [assembly, Boolean(spec.explode)]);

  // Every name a script may use, part or single copy, with the copies it covers.
  const groups = useMemo(() => {
    const out = new Map<string, Instance[]>();
    for (const i of assembly.instances) {
      out.set(i.part, [...(out.get(i.part) ?? []), i]);
      if (i.id !== i.part) out.set(i.id, [i]);
    }
    return out;
  }, [assembly]);
  const bounds = useMemo(() => Object.fromEntries([...groups].map(([name, list]) => {
    const b = list.map(instanceBounds).reduce(union);
    return [name, new THREE.Box3(new THREE.Vector3(...b.min), new THREE.Vector3(...b.max))];
  })), [groups]);

  const authored: Authored[] = data.model.motions.map(m => ({
    part: m.part, action: m.action, full: sizeOf(m.value, data.values), keys: m.keys,
  }));
  const authoredOf = (part: string) => authored.filter(a => a.part === part);
  // Gear changes: the clutch opens, the collar slides in the middle half, then the clutch closes.
  const chosen = data.selections;
  type Choice = (typeof chosen)[number];
  const changesOf = (at: ModelPose, id: string, of: "speed" | "shift", pick: (s: Choice) => number) => {
    const second = (at.change ?? 0) / CHANGE_S;
    return (at.marks ?? []).map((mark, k) => {
      const [was, next] = [chosen[k]!, chosen[k + 1]!];
      const to = pick(next);
      // A brake going on or off: the pedal and pads move, then the disc's speed follows.
      if (Boolean(was.pressed) !== Boolean(next.pressed)) {
        const wait = next.late?.includes(id) ? AIR_WAIT_S : 0;
        return of === "shift"
          ? { at: mark + wait * second, to, length: PRESS_S * second }
          : { at: mark + (PRESS_S + (next.late ? AIR_WAIT_S : 0)) * second, to, length: SLOW_S * second };
      }
      return { at: mark + (at.change ?? 0) / 4, to };
    });
  };
  const poseFor = (i: Instance, at: ModelPose): Pose => {
    const motion = assembly.motion[i.id]!;
    const turned = chosen.length ? {
      spin: turnsAt(chosen[0]!.rpm[i.id]!, changesOf(at, i.id, "speed", s => s.rpm[i.id]!), half(at), at.minutes),
      orbit: turnsAt(chosen[0]!.orbit[i.id]!, changesOf(at, i.id, "speed", s => s.orbit[i.id]!), half(at), at.minutes),
    } : undefined;
    const pose = poseOf(motion, authoredOf(i.part), at, { axis: i.context.axis, position: i.position }, turned);
    if (!chosen.some(s => s.shift[i.id])) return pose;
    const slid = ([0, 1, 2] as const).map(k =>
      blendAt(chosen[0]!.shift[i.id]?.[k] ?? 0, changesOf(at, i.id, "shift", s => s.shift[i.id]?.[k] ?? 0), half(at), at.minutes)) as Vec;
    return { ...pose, shift: add(pose.shift, slid) };
  };
  const half = (at: ModelPose) => (at.change ?? 0) / 2;
  /** How far the clutch is open, 0 to 1. */
  const clutchOpen = (at: ModelPose) => {
    const quarter = (at.change ?? 0) / 4;
    const ease = (x: number) => Math.min(1, Math.max(0, x)) ** 2 * (3 - 2 * Math.min(1, Math.max(0, x)));
    return Math.max(0, ...(at.marks ?? []).map(mark => ease((at.minutes - mark) / quarter) - ease((at.minutes - mark - 3 * quarter) / quarter)));
  };
  // The plates that move apart while the clutch is open, and which way.
  const plates = new Map(data.model.connect.flatMap(c => (c.kind === "clutch" && c.options?.plate
    ? [[c.options.plate, c.options.away === "+" ? 1 : -1] as const] : [])));

  // Copies a script singles out are drawn on their own, as is everything when the view comes apart.
  const singled = new Set([
    ...(spec.cut?.parts ?? []), ...(spec.seeThrough?.parts ?? []), ...spec.labels.map(l => l.part), ...spec.arrows.map(a => a.part),
  ].filter(name => name.includes("[")));
  const structural = useMemo(() => hasStructure(assembly), [assembly]);
  // The step of the build-up that puts each part up, when there is one.
  const named = (list: ModelSpec["build"] | undefined, i: Instance) => list?.findIndex(b => b.parts.includes(i.id) || b.parts.includes(i.part)) ?? -1;
  const stepOf = (i: Instance) => named(spec.build, i);
  const peelOf = (i: Instance) => named(spec.peel, i);
  // A layer keeps its own colour and, on a moving side, its own shape.
  const isStratum = (i: Instance) => i.kind === partKind("stratum");
  const isRock = (i: Instance) => isStratum(i) || Boolean(i.context.options.rock) || i.kind.material === "rock";
  // A part reshaped frame by frame is drawn on its own, not merged with others like it.
  const ownDraw = (part: string) => {
    const t = data.model.tbm;
    const b = data.model.terrain?.boundary;
    return b && [...b.left, ...b.right, ...b.between].includes(part) || data.model.terrain?.layers.some(l => l.parts.includes(part)) || data.model.terrain?.fault?.moving.includes(part) || (t && (part === t.ahead || part === t.jacks || part === t.lining || t.machine.includes(part))) || part === data.model.dam?.water || ROCK_KINDS.includes(data.model.parts.find(p => p.id === part)?.kind ?? "") ? part : "";
  };
  const beamKind = partKind("beam");
  const loaded = (i: Instance) => i.kind === beamKind || i.kind === partKind("hanger");
  // The whole shaking is worked out once; each frame reads its own step.
  const shaken = useMemo(() => {
    const s = data.model.sway;
    if (!s || !spec.shake) return null;
    const v = (id: string) => data.values[id]!;
    const response = sway({
      storeys: v(s.storeys), period: v(s.period), damping: v(s.damping), floorMass: v(s.floorMass),
      ground: { period: v(s.ground.period), movement: v(s.ground.movement) / 1000 },
      damperMass: spec.shake.damper ? v(s.damper!.mass) : undefined,
      isolatorPeriod: spec.shake.isolated ? v(s.isolator!.period) : undefined,
    }, 60);
    const above = assembly.instances.filter(i => !s.base.includes(i.part) && i.part !== s.isolator?.part && i.part !== s.damper?.part);
    return { response, base: Math.min(...above.map(i => instanceBounds(i).min[1])), storey: v(s.storeyHeight), spec: s };
  }, [assembly, spec.shake?.damper, spec.shake?.isolated, data]);
  // Stage units per real millimetre, to judge how large a part is drawn.
  const unitsPerMm = (spec.displayScale / 1000) * 1.6;
  const batches = useMemo(() => {
    const grouped = new Map<string, { name: string; instances: Instance[] }>();
    for (const i of assembly.instances) {
      if (i.kind.ghost) continue;
      const m = assembly.motion[i.id]!;
      const alone = singled.has(i.id) || Boolean(spec.explode) || (Boolean(spec.forces || spec.exaggerate?.of === "bending") && loaded(i));
      const moving = m.rpm || m.orbit || length(m.slide) ? JSON.stringify([m.rpm, m.axis, m.pivot, m.slide, m.orbit]) : "still";
      const key = `${i.part}|${i.material}|${moving}|${alone ? i.id : ""}|${stepOf(i)},${peelOf(i)},${ownDraw(i.part)}|${chosen.map(s => `${s.rpm[i.id]},${s.orbit[i.id]}`).join()}`;
      const group = grouped.get(key) ?? { name: alone ? i.id : i.part, instances: [] };
      group.instances.push(i);
      grouped.set(key, group);
    }
    return [...grouped].map(([key, g]): Batch => {
      const b = instanceBounds(g.instances[0]!);
      // The middle of its three sizes: a long thin rod is as fine as it is thick.
      const across = [0, 1, 2].map(k => b.max[k]! - b.min[k]!).sort((x, y) => x - y)[1]!;
      return { key, ...g, geometry: partGeometry(g.instances, unitsPerMm), ink: (across / 2) * unitsPerMm >= INK_FROM };
    });
  }, [assembly, unitsPerMm, [...singled].join(), Boolean(spec.explode), Boolean(spec.forces), spec.exaggerate?.of]);
  const cuttable = useMemo(() => batches.map(b => ({
    key: b.key,
    part: spec.cut?.parts.includes(b.name) ? b.name : b.instances[0]!.part,
  })), [batches, spec.cut?.parts.join()]);

  const extent: Bounds = useMemo(() => assembly.instances.map(instanceBounds).reduce(union), [assembly]);
  const rpms = Object.values(assembly.motion).some(m => m.rpm || m.orbit || length(m.slide)) || authored.length > 0
    || chosen.some(s => Object.values(s.rpm).some(Boolean));

  const motion = (durationSec: number) => {
    const startS = (spec.motion.atPct ?? 0) * durationSec;
    const holdS = spec.motion.holdAtPct === undefined ? undefined : spec.motion.holdAtPct * durationSec;
    return { startS, holdS };
  };
  /** Seconds of movement shown by `tSec`: it eases to rest just before a hold rather than stopping dead. */
  const moved = (tSec: number, durationSec: number) => {
    const { startS, holdS } = motion(durationSec);
    const u = Math.max(0, tSec - startS);
    if (holdS === undefined) return u;
    const h = Math.max(0, holdS - startS);
    const ramp = Math.min(SETTLE_S, h);
    if (u <= h - ramp) return u;
    const x = Math.min(ramp, u - (h - ramp));
    return h - ramp + (ramp ? x - (x * x) / (2 * ramp) : 0);
  };

  const generating = (at: { minutes: number; marks?: number[]; change?: number }) =>
    Boolean(chosen.length && chosen[(at.marks ?? []).filter(mark => at.minutes >= mark + (at.change ?? 0) / 2).length]!.braking);
  // The part that carries the field: its drawn lines where the model has them, else the rotor's magnets.
  const fieldPart = assembly.instances.find(i => i.kind === partKind("field-lines")) ?? assembly.instances.find(i => i.kind === partKind("rotor-magnets"));
  /** How strongly each phase carries current now, 0 to 1. */
  const phaseGlow = (i: Instance, at: Parameters<typeof poseFor>[1]) => {
    if (!fieldPart || i.kind !== partKind("winding")) return null;
    const angle = electricalAngle(poseFor(fieldPart, at).angle, i.context.values.poles!, generating(at));
    return Math.abs(phaseCurrents(angle)[PHASES.indexOf((i.context.options.phase ?? "a") as (typeof PHASES)[number])]!);
  };

  const offsetOf = (name: string, amount: number, only?: readonly string[]): Vec => {
    const first = groups.get(name)?.[0];
    return first ? explodeOffsetOf(steps, first.id, amount, only) : [0, 0, 0];
  };

  // A wide machine fills a tall picture's width long before its height: seen from higher and closer.
  const [wide, high] = [0, 1].map(k => extent.max[k]! - extent.min[k]!) as [number, number];
  // A structure carries more notes, so it stands lower, clear of them.
  // An eruption rises above the ground and carries many notes: the volcano stands low in the picture.
  const portraitView = data.model.volcano && spec.erupt ? { fill: 0.86, elevation: 14, centreY: 0.5 }
    // A coast carries a long column of readouts above it.
    : data.model.tsunami ? { fill: 1, elevation: 16, centreY: 0.57 }
    : data.model.dam ? { fill: 0.96, elevation: 7, centreY: 0.46 }
    : wide > high * 1.2 ? { fill: 1, elevation: 22, centreY: structural ? 0.5 : 0.41 }
    // Something far taller than wide stands below the notes, not behind them.
    : high > wide * 2 ? { fill: 0.92, elevation: 12, centreY: 0.52 } : undefined;

  /** How long has gone by and how far the water has cut in it, at the sheet's rate. */
  const erodeNotes = (at: ModelPose): string[] => {
    const { atPct, years: all } = spec.erode!;
    const years = all * Math.min(1, Math.max(0, (at.u - atPct!) / Math.max(1e-3, 0.92 - atPct!)));
    const span = all >= 1e6 ? data.notes.millionYears.replace("{n}", (years / 1e6).toFixed(1)) : data.notes.years.replace("{n}", Math.round(years).toLocaleString("en-US"));
    const metres = (rate: string) => Math.round(data.values[rate]! * years * 31_557_600).toLocaleString("en-US");
    const cut = data.model.waterfall ? data.notes.fallMoved.replace("{n}", metres(data.model.waterfall.rate))
      : data.notes.cutDown.replace("{n}", metres(data.model.river!.rate));
    return [span, cut];
  };

  /** What is drawn taller than it is, and how fast and high the wave bound for the shore is now. */
  const tsunamiNotes = (at: ModelPose): string[] => {
    const t = data.model.tsunami!;
    const values = assembly.instances.find(i => i.part === t.seabed)!.context.values;
    const coast = coastOf(values);
    const whole = (n: number) => Math.round(n).toLocaleString("en-US");
    const out = [data.notes.depthTall.replace("{n}", whole(values.tall!)), data.notes.waveTall.replace("{n}", whole(data.values[t.waveTall]!))];
    const seconds = spec.tsunami ? (at.tSec - (at.tsunamiAtS ?? 0)) * spec.tsunami.minutesPerSecond! * 60 : -1;
    if (seconds < 0) return out;
    const depth = depthAt(coast, crestAt(coast, data.values[t.source]!, 1, seconds));
    // Depths are in millimetres here, and the speed is worked out in metres.
    const metres = depth / 1000;
    return [
      ...out,
      data.notes.minutesOn.replace("{n}", whole(seconds / 60)),
      data.notes.seaDepth.replace("{n}", whole(metres)),
      data.notes.waveSpeed.replace("{n}", whole(waveSpeed(metres) * 3.6)),
      data.notes.waveHigh.replace("{n}", (shoaled(data.values[t.height]!, coast.deep, depth) / 1000).toFixed(1)),
    ];
  };

  /** The column's real height, said when it bursts and is drawn shorter than it is. */
  const columnNote = (): string[] => {
    const v = data.model.volcano;
    const layer = v && assembly.instances.find(i => i.part === v.surface)!.context;
    if (!v || !layer || (spec.erupt!.style ?? styleFor(data.values[v.silica]!, data.values[v.gas]!)) !== "explode") return [];
    const height = data.values[v.column]!;
    const km = Number((height / 1e6).toPrecision(2)).toString();
    return [(height > layer.values.radius! * COLUMN_SHOWN ? data.notes.columnShortened : data.notes.columnHeight).replace("{n}", km)];
  };

  /** How long has gone by and how far the plates have moved in it, at the sheet's speed. */
  const driftNotes = (at: ModelPose): string[] => {
    const speed = data.values[data.model.terrain!.boundary!.speed]!;
    const done = Math.min(1, Math.max(0, (at.u - spec.drift!.atPct!) / Math.max(1e-3, 0.95 - spec.drift!.atPct!)));
    const years = spec.drift!.years * done;
    const span = spec.drift!.years >= 1e6 ? data.notes.millionYears.replace("{n}", (years / 1e6).toFixed(1)) : data.notes.years.replace("{n}", Math.round(years).toLocaleString("en-US"));
    return [span, data.notes.plateMoved.replace("{n}", Math.round((speed * years * 31_557_600) / 1000).toLocaleString("en-US"))];
  };

  /** The rocks in a layered block, surface first. One rock alone needs no key. */
  const rocks = [...new Set(assembly.instances.filter(isStratum).map(i => i.context.options.rock as Rock))].reverse()
    .map(rock => ({ rock, name: data.notes[`rock${rock[0]!.toUpperCase()}${rock.slice(1)}` as `rock${Capitalize<Rock>}`] }));

  /** The legend, the clock and each wave's computed arrival, once it has arrived. */
  const waveNotes = (at: ModelPose): string[] => {
    const w = data.model.terrain?.waves;
    if (!w || !spec.waves) return [];
    const place = (part: string) => assembly.instances.find(i => i.part === part)!.context.values;
    const [f, s] = [place(w.focus), place(w.station)];
    const metres = Math.hypot(s.x! - f.x!, s.y! - f.y!, s.z! - f.z!) / 1000;
    const t = Math.max(0, at.tSec - (at.wavesAtS ?? 0)) * spec.waves.secondsPerSecond!;
    const one = (speed: number, text: string) => {
      const due = arrival(metres, speed);
      return t >= due ? [text.replace("{n}", due.toFixed(0))] : [];
    };
    return [data.notes.afterQuake.replace("{n}", t.toFixed(0)), ...one(data.values[w.pSpeed]!, data.notes.pArrived), ...one(data.values[w.sSpeed]!, data.notes.sArrived)];
  };

  /** How far something has come in since its word, over `seconds`; it goes out again at its end. */
  const cameIn = (t: { atPct?: number | undefined; untilPct?: number | undefined } | undefined, tSec: number, durationSec: number, seconds: number, leaving = 0.4) => {
    if (!t) return 0;
    const clamp = (n: number) => Math.min(1, Math.max(0, n));
    // What is there from the first frame does not grow in.
    const come = t.atPct ? clamp((tSec - t.atPct * durationSec) / seconds) : 1;
    return come * (t.untilPct === undefined ? 1 : 1 - clamp((tSec - t.untilPct * durationSec) / leaving));
  };
  // A gravity dam cut open is drawn as one picture of its own, in metres from the foot of its wet face.
  const cutOpen = spec.section && data.model.dam?.type === "gravity" ? (() => {
    const d = data.model.dam!;
    const box = (part: string | undefined) => instanceBounds(assembly.instances.find(i => i.part === part)!);
    const size = (part: string | undefined, axis: 0 | 1 | 2) => (box(part).max[axis]! - box(part).min[axis]!) / 1000;
    const metres = (id: string) => data.values[id]! / 1000;
    const plan = damSection({
      base: metres(d.base), crest: metres(d.crest), sill: metres(d.sill), top: metres(d.flow!.top), depth: metres(d.depth), width: metres(d.width),
      gate: { height: size(d.gate, 1), length: size(d.gate, 2) }, house: { length: size(d.outlet, 0), height: size(d.outlet, 1) },
    }, spec.section!.through!);
    const wall = box(d.body);
    const zero: Vec = [wall.min[0]!, wall.min[1]!, wall.max[2]!];
    const place = ([x, y, z]: readonly [number, number, number]): Vec => [zero[0] + x * 1000, zero[1] + y * 1000, zero[2] + z * 1000];
    /** The water's depth now; with no gate to open, filling starts at the water's own word. */
    const levelAt = (tSec: number, durationSec: number) => {
      const w = spec.water;
      const start = plan.depth * (w?.depthShare ?? 1);
      if (!w) return start;
      const from = (w.atPct ?? 0) * durationSec;
      const real = w.hoursPerSecond! * 3600;
      return levelAfter({
        depth: start, height: plan.top, sill: plan.sill, area: data.values[d.flow!.area]!, inflow: data.values[d.flow!.inflow]!,
        gateFlow: data.values[d.flow!.gates]!, turbineFlow: data.values[d.flow!.turbines]!,
      }, Math.max(0, w.gates ? tSec : tSec - from) * real, w.gates ? from * real : null, w.turbines!);
    };
    const shows = (item: SectionItem) => spec.section!.show.find(s => s.item === item);
    return { plan, place, levelAt, shows, dam: d };
  })() : null;

  // A pier being built in a river is one picture too, in metres from the river bed at the pier's middle.
  const works = spec.works && data.model.pier ? (() => {
    const ids = data.model.pier!;
    const plan = pierSection(pierFigures(k => data.values[ids[k]]!));
    const place = ([x, y, z]: readonly [number, number, number]): Vec => [x * 1000, y * 1000, z * 1000];
    const measured = { [ids.depth]: "depth", [ids.pileLength]: "length", [ids.pileDiameter]: "diameter", [ids.seal]: "seal" } as Record<string, "depth" | "length" | "diameter" | "seal">;
    return { plan, place, measured };
  })() : null;

  const workDone = (item: PierItem, seconds: number, tSec: number, T: number) => {
    const step = spec.works!.show.find(w => w.item === item);
    if (!step) return 0;
    const come = cameIn({ atPct: step.atPct }, tSec, T, seconds);
    const stay = step.untilPct === undefined ? 1 : cameIn({ untilPct: step.untilPct }, tSec, T, 1, item === "sheets" || item === "barge" ? 1 : 0.4);
    // Nothing of a step shows before its word, unless an earlier scene began it.
    return ((step.from ?? 0) + ((step.to ?? 1) - (step.from ?? 0)) * come) * stay;
  };

  // A stratovolcano in its landscape is one picture too, in metres from the plain at its middle.
  const wild = useMemo(() => {
    if (!spec.volcano || !data.model.volcano) return null;
    const figures = volcanoFigures(assembly.instances, data.values[data.model.volcano.column]!);
    return "missing" in figures ? null : volcanoSection(figures);
  }, [Boolean(spec.volcano), assembly, data]);
  const happening = (item: VolcanoEvent, seconds: number, tSec: number, T: number) => cameIn(spec.volcano!.show.find(e => e.item === item), tSec, T, seconds, item === "open" ? 0.01 : 0.4);
  /** Seconds since an event's word; one with no timing began long before the scene. */
  const sinceEvent = (item: VolcanoEvent, tSec: number, T: number) => {
    const e = spec.volcano!.show.find(s => s.item === item);
    return !e ? -1 : e.atPct ? tSec - e.atPct * T : tSec + 30;
  };
  /** Share of its full height the mountain has reached. */
  const grownAt = (tSec: number, T: number) => {
    const e = spec.volcano!.show.find(s => s.item === "grow");
    if (!e) return 1;
    const [a, b] = [e.atPct ?? 0, e.untilPct ?? 0.94];
    const u = Math.min(1, Math.max(0, (tSec / T - a) / Math.max(1e-3, b - a)));
    return 0.14 + 0.86 * u * (1.35 - 0.35 * u);
  };

  // An aerial shell at its launch site, in metres from the foot of its mortar.
  const pyro = useMemo(() => {
    const f = data.model.fireworks;
    if (!spec.fireworks || !f) return null;
    const figures = fireworksFigures(assembly.instances, f, data.values[f.height]!, data.values[f.width]!);
    return "missing" in figures ? null : fireworksSite(figures);
  }, [Boolean(spec.fireworks), assembly, data]);
  /** Everything about the shell and the sky at a moment. */
  const pyroAt = (tSec: number, T: number) => {
    const { show, pattern, colours, bursts, shots } = spec.fireworks!;
    const flight = flightOf(show!, T, shots as FireworkShot[]);
    const [H, W] = [pyro!.height, pyro!.width];
    const sky: SkyBurst[] = [
      ...(flight.burst !== undefined ? [{ at: [0, H, 0] as [number, number, number], pattern: pattern!, colours: colours!, half: W / 2, tilt: 0, age: tSec - flight.burst }] : []),
      ...bursts!.map(b => ({ at: [b.at![0] * W, H + b.at![1] * W, -W * 0.1] as [number, number, number], pattern: b.pattern!, colours: b.colours!, half: (W / 2) * b.size!, tilt: b.tilt!, age: tSec - (b.atPct === undefined ? -0.4 : b.atPct * T) })),
    ];
    return { flight, sky, shell: shellAt(pyro!, flight, tSec), left: flight.aloft || (flight.lift !== undefined && tSec >= flight.lift), gone: flight.burst !== undefined && tSec >= flight.burst };
  };

  return {
    ...(pyro ? {
      camera: (tSec: number, T: number, frame: PictureFrame) => {
        const seen = fireworksCamera(pyro, spec.fireworks!.shots as FireworkShot[], { fovDeg: 27, ...frame }, tSec / T, pyroAt(tSec, T).shell);
        const off = Math.hypot(...seen.pos.map((v, n) => v - seen.lookAt[n]!));
        const mm = (p: readonly number[]): Vec => [p[0]! * 1000, p[1]! * 1000, p[2]! * 1000];
        return { pos: mm(seen.pos), lookAt: mm(seen.lookAt), roll: seen.roll, fovDeg: 27, near: Math.min(1, off * 0.04) * 1000, far: 12e6 };
      },
    } : {}),
    ...(wild ? {
      camera: (tSec: number, T: number, frame: PictureFrame) => {
        const seen = volcanoCamera(wild, spec.volcano!.shots as VolcanoShot[], { fovDeg: 27, ...frame }, tSec / T, { open: happening("open", 1.3, tSec, T) });
        const off = Math.hypot(...seen.pos.map((v, n) => v - seen.lookAt[n]!));
        // A blast is felt, then dies away.
        const blast = sinceEvent("erupt", tSec, T);
        const [sx, sy] = blast >= 0 && blast < 20 ? jolt(tSec, 0.16 * Math.exp(-blast * 1.3)) : [0, 0];
        const mm = (p: readonly number[], x = 0, y = 0): Vec => [(p[0]! + x) * 1000, (p[1]! + y) * 1000, p[2]! * 1000];
        return { pos: mm(seen.pos), lookAt: mm(seen.lookAt, off * sx * 0.0175, off * sy * 0.0175), roll: seen.roll, fovDeg: 27, near: Math.min(20, off * 0.02) * 1000, far: 160e6 };
      },
    } : {}),
    stageStyle: wild || pyro || cutOpen || works ? "section" : data.model.dam ? "valley" : "studio",
    ...(cutOpen ? {
      shot: (part?: string) => { const b = sectionShot(cutOpen.plan, part); return { min: cutOpen.place(b.min), max: cutOpen.place(b.max) }; },
      gloom: (at: ModelPose) => cameIn(cutOpen.shows("storm"), at.tSec, at.durationSec ?? 1, 0.9),
      flight: {
        lensDeg: 27, at: (t: number) => cutawayFlight(spec.section!.move ?? "steady", t),
        // Water pouring over the wall or through a gate is felt.
        shake: (tSec: number, T: number) => jolt(tSec, 0.05 * cameIn(cutOpen.shows("overtop"), tSec, T, 0.8)
          + (spec.water?.gates ? 0.04 * cameIn({ atPct: spec.water.atPct ?? 0 }, tSec, T, 1.5) : 0)),
      },
    } : {}),
    ...(works ? { shot: (part?: string) => { const b = pierShot(works.plan, part); return { min: works.place(b.min), max: works.place(b.max) }; },
      flight: {
        lensDeg: 27, at: (t: number) => cutawayFlight(spec.works!.move ?? "steady", t),
        shake: (tSec: number, T: number) => pierShake(tSec, item => workDone(item, 2.4, tSec, T)),
      },
    } : {}),
    portraitView: works ? { fill: 1, elevation: 3.4, centreY: 0.42 } : cutOpen ? { fill: 0.96, elevation: 5, centreY: 0.39 } : portraitView,
    stageFrame: "upright",
    extents: { min: extent.min, max: extent.max },
    gridMm: data.grid.mm,
    gridLabel: assembly.instances.some(i => i.kind.symbolic || i.kind.microscopic) ? "" : data.grid.label,
    // Labels keep off the concrete, not off the whole picture.
    bounds: cutOpen ? (() => {
      const keep = sectionClear(cutOpen.plan, spec.zoom?.part);
      const box = new THREE.Box3(new THREE.Vector3(...cutOpen.place(keep.min)), new THREE.Vector3(...cutOpen.place(keep.max)));
      return Object.fromEntries(Object.keys(bounds).map(name => [name, box]));
    })() : works ? (() => {
      const { wall, tip, deckTop } = works.plan;
      const box = new THREE.Box3(new THREE.Vector3(...works.place([-wall, tip, 0])), new THREE.Vector3(...works.place([wall, deckTop, 0])));
      return Object.fromEntries(Object.keys(bounds).map(name => [name, box]));
    })() : bounds,
    guideParts: assembly.instances.map(i => i.id),
    cuttable,
    hatchAngle: part => (data.model.parts.findIndex(p => part === p.id || part.startsWith(`${p.id}[`)) % 2 ? Math.PI / 2 : 0),
    poseAt: (tSec, durationSec) => {
      const { startS, holdS } = motion(durationSec);
      const endS = holdS ?? durationSec;
      // Held from the very start means it has not travelled at all.
      const slide = holdS !== undefined && holdS <= startS ? 0 : Math.min(1, Math.max(0, (tSec - startS) / Math.max(1e-6, endS - startS)));
      const inMinutes = (t: number) => moved(t, durationSec) / 60 / data.slowdown;
      return {
        ...(chosen.length > 1 ? { marks: chosen.slice(1).map(c => inMinutes(c.atPct * durationSec)), change: CHANGE_S / 60 / data.slowdown } : {}),
        minutes: inMinutes(tSec),
        travel: slide * slide * (3 - 2 * slide),
        u: Math.min(1, Math.max(0, tSec / Math.max(1e-6, durationSec))),
        tSec,
        durationSec,
        ...(spec.bore ? { cycles: spec.bore.from! + Math.max(0, tSec - (spec.bore.atPct ?? 0) * durationSec) / spec.bore.cycleS! } : {}),
        ...(spec.tsunami ? { tsunamiAtS: spec.tsunami.atPct! * durationSec } : {}),
        ...(spec.erupt ? { eruptAtS: spec.erupt.atPct! * durationSec } : {}),
        ...(spec.waves ? { wavesAtS: (spec.waves.atPct ?? 0) * durationSec } : {}),
        ...(spec.water?.gates ? { gatesAtS: (spec.water.atPct ?? 0) * durationSec } : {}),
        ...(spec.shake ? { shakeS: tSec - (spec.shake.atPct ?? 0) * durationSec + (spec.shake.fromS ?? 0) } : {}),
      };
    },
    settledAtS: durationSec => (rpms ? motion(durationSec).holdS ?? durationSec : 0),
    explodeOffset: (part, amount, only) => offsetOf(part, amount, only),
    movedBy: (part, at) => {
      const first = groups.get(part)?.[0];
      return first ? times(assembly.motion[first.id]!.slide, at.travel) : [0, 0, 0];
    },
    heatLevel: part => specOf.get(part.replace(/\[\d+\]$/, ""))?.heat ?? 0,
    finishOf: part => ENGINEERING_FINISHES[(groups.get(part)?.[0]?.material ?? "") as EngineeringMaterial] ?? ENGINEERING_FINISHES["forged-steel"],
    annotations: at => ({
      ...modelAnnotations(data.model, assembly, groups, at.travel, i => poseFor(i, at), i => poseFor(i, { minutes: 0, travel: 0, u: 0.5, tSec: at.tSec }), generating(at)),
      ...(cutOpen ? (() => {
        const spots: Record<string, SectionSpot> = { [cutOpen.dam.water]: "water", [cutOpen.dam.body]: "body", [cutOpen.dam.gate!]: "gate", [cutOpen.dam.outlet!]: "generator" };
        const level = cutOpen.levelAt(at.tSec, at.durationSec ?? 1);
        const rest = cutOpen.levelAt((at.durationSec ?? 1) / 2, at.durationSec ?? 1);
        const at_ = (part: string, spot: string | undefined, depth: number) => cutOpen.place(sectionSpot(cutOpen.plan, (spot ?? spots[part] ?? "bedrock") as SectionSpot, depth));
        const measured: Record<string, "base" | "crest" | "depth"> = { [cutOpen.dam.base]: "base", [cutOpen.dam.crest]: "crest", [cutOpen.dam.depth]: "depth" };
        return {
          anchor: (part: string, spot?: string) => at_(part, spot, level),
          restAnchor: (part: string, spot?: string) => at_(part, spot, rest),
          dimension: (value: string) => (measured[value] ? { kind: "linear" as const, points: sectionDimension(cutOpen.plan, measured[value]!).map(cutOpen.place) } : null),
        };
      })() : {}),
      ...(works ? (() => {
        const anchor = (_: string, spot?: string) => works.place(pierSpot(works.plan, (spot ?? "pier") as PierSpot));
        return {
          anchor, restAnchor: anchor,
          dimension: (value: string) => (works.measured[value] ? { kind: "linear" as const, points: pierDimension(works.plan, works.measured[value]!).map(works.place) } : null),
        };
      })() : {}),
      ...(pyro ? (() => {
        const T = at.durationSec ?? 1;
        const { shell } = pyroAt(at.tSec, T);
        const opens = startOfEvent(spec.fireworks!.show!, "open", T);
        const roles = data.model.fireworks! as unknown as Record<FireworkRole, string>;
        const mm = (p: readonly number[]): Vec => [p[0]! * 1000, p[1]! * 1000, p[2]! * 1000];
        const anchor = (part: string, spot?: string) => {
          const role = (["tube", "casing", "lift", "fuse", "charge", "stars"] as const).find(r => roles[r] === part) ?? "casing";
          return mm(labelPoint(pyro, (spot as FireworkSpot | undefined) ?? role, shell, spec.fireworks!.colours!.length, opens !== undefined && at.tSec > opens, spec.fireworks!.pattern!));
        };
        // Boxes stand clear of the shell, not of the whole launch site.
        const keep = (_: string, spot?: string) => {
          const across = pyro.pellet * (spec.fireworks!.colours!.length * 1.75 + 1.5);
          const [c, half] = spot?.startsWith("star") ? [[pyro.crate[0], pyro.crate[1] + pyro.pellet * 2.2, pyro.crate[2]], [across, pyro.pellet * 3]] as const : [shell, [pyro.R, pyro.R]] as const;
          return [-1, 1].flatMap(x => [-1, 1].map(y => mm([c[0]! + x * half[0]!, c[1]! + y * half[1]!, c[2]!])));
        };
        return { anchor, restAnchor: anchor, keep };
      })() : {}),
      ...(rocks.length > 1 ? { rocks } : {}),
      notes: [...new Set([
        // Slowing and air are not computed.
        ...(chosen.some(s => s.pressed) || data.illustrativeSizes || chosen.some(s => Object.values(s.cells ?? {}).some(c => c.failing)) || assembly.instances.some(i => i.kind === partKind("field-lines")) || data.model.motions.some(x => x.keys[0]!.at <= at.u) || spec.flow || (spec.heat && at.u >= (spec.heat.atPct ?? 0))
          ? [data.notes.illustrative] : []),
        ...(data.typicalValues ? [data.notes.typicalValues] : []),
        ...(assembly.instances.some(i => i.context.values.drawn! < i.context.values.turns!) ? [data.notes.simplifiedWinding] : []),
        ...(assembly.instances.some(i => i.kind.symbolic && !i.kind.values?.voltage) ? [data.notes.notToScale] : []),
        // Drawn against its real gate length.
        ...assembly.instances.filter(i => i.kind.microscopic).map(i => data.notes.scale.replace("{n}", Number(((i.context.size.width! * 0.4) / i.context.values.gate!).toPrecision(2)).toLocaleString("en-US"))),
        ...(structural || spec.shake || spec.pressure ? [data.notes.simplifiedForces] : []),
        ...(assembly.instances.some(i => i.kind === partKind("main-cable")) ? [data.notes.thickened] : []),
        ...(spec.water || spec.bore ? [data.notes.timeSpedUp] : []),
        ...(spec.quake || spec.erupt || data.model.tsunami ? [data.notes.illustrative] : []),
        ...(data.model.tsunami ? tsunamiNotes(at) : []),
        ...(spec.dissolve || spec.collapse ? [data.notes.illustrative] : []),
        ...(spec.erode ? [data.notes.illustrative, ...erodeNotes(at)] : []),
        ...(spec.erupt && at.u >= spec.erupt.atPct! ? columnNote() : []),
        ...(spec.erupt && at.u >= spec.erupt.atPct! ? spec.erupt.hazards!.map(h => data.notes[HAZARD_NOTES[h as Hazard]]) : []),
        ...(data.model.terrain?.boundary ? [data.notes.thickerLayers] : []),
        ...(spec.drift && data.model.terrain?.boundary ? driftNotes(at) : []),
        ...(spec.place ? [data.notes.place.replace("{name}", spec.place.name).replace("{n}", Number(((extent.max[0] - extent.min[0]) / 1e6).toPrecision(2)).toString())] : []),
        ...(spec.waves ? waveNotes(at) : []),
        ...(spec.forces && at.u >= (spec.forces.atPct ?? 0) ? [data.notes.forceColours] : []),
        ...data.processNotes,
      ])],
    }),
    render: (looks: PartLooks, at, view) => {
      if (cutOpen) {
        const T = at.durationSec ?? 1;
        const { plan, shows } = cutOpen;
        const started = (item: SectionItem, seconds: number) => cameIn(shows(item), at.tSec, T, seconds);
        const raise = spec.build.find(b => b.parts.includes(cutOpen.dam.body));
        return (
          <group position={cutOpen.place([0, 0, 0])} scale={1000}>
            <DamSection
              plan={plan} look={look} tSec={at.tSec} level={cutOpen.levelAt(at.tSec, T)}
              built={raise ? cameIn(raise, at.tSec, T, 1.1) : 1}
              gate={spec.water?.gates ? cameIn(spec.water, at.tSec, T, 0.7) : 0}
              push={spec.pressure ? cameIn(spec.pressure, at.tSec, T, 1.2) : 0}
              shown={started}
            />
          </group>
        );
      }
      if (wild) {
        const T = at.durationSec ?? 1;
        return (
          <group scale={1000}>
            <VolcanoView
              plan={wild} tSec={at.tSec} lens={{ fovDeg: 27, ...view.frame }} light={spec.volcano!.light ?? "day"} shots={spec.volcano!.shots as VolcanoShot[]} grown={grownAt(at.tSec, T)}
              shown={(item, seconds) => happening(item, seconds, at.tSec, T)} since={item => sinceEvent(item, at.tSec, T)}
            />
          </group>
        );
      }
      if (pyro) {
        const T = at.durationSec ?? 1;
        const since = (item: "glow" | "bleach", tSec: number) => tSec - (startOfEvent(spec.fireworks!.show!, item, T) ?? Infinity);
        // The camera's own clock: a climbing shell would slip out of a close shot by the difference of a frame.
        const tSec = (view.scenePct ?? at.u) * T;
        const now = pyroAt(tSec, T);
        const seen = fireworksCamera(pyro, spec.fireworks!.shots as FireworkShot[], { fovDeg: 27, ...view.frame }, tSec / T, now.shell);
        const opens = startOfEvent(spec.fireworks!.show!, "open", T);
        return (
          <group scale={1000}>
            <FireworksView
              plan={pyro} tSec={tSec} pattern={spec.fireworks!.pattern!} colours={spec.fireworks!.colours!} bursts={now.sky}
              shell={now.shell} left={now.left} gone={now.gone} eye={seen.pos} launch={launchClock(now.flight, tSec)} fuse={fuseAt(spec.fireworks!.show!, now.flight, T, tSec)}
              was={now.left && !now.gone ? ago => shellAt(pyro, now.flight, tSec - ago) : null} glow={since("glow", tSec)} bleach={since("bleach", tSec)}
              off={Math.hypot(...seen.pos.map((v, n) => v - seen.lookAt[n]!))} opened={opens === undefined ? undefined : tSec - opens}
            />
          </group>
        );
      }
      if (works) {
        const T = at.durationSec ?? 1;
        const started = (item: PierItem, seconds: number) => workDone(item, seconds, at.tSec, T);
        return <group position={works.place([0, 0, 0])} scale={1000}><PierSection plan={works.plan} look={look} tSec={at.tSec} shown={started} /></group>;
      }
      const bending = spec.exaggerate?.of === "bending" ? spec.exaggerate.times : 0;
      const coloured = Boolean(spec.forces) && at.u >= (spec.forces!.atPct ?? 0);
      const forces: Structure | null = structural && (coloured || bending)
        ? structureAt(assembly, i => assembly.motion[i.id]!.slide[0] * at.travel) : null;
      /** How far a point of the structure has moved as drawn. */
      const bent = ([x, y]: Vec): Vec => {
        if (!bending || !forces) return [0, 0, 0];
        let best: { d: number; move: [number, number] } | null = null;
        for (const points of Object.values(forces.shape)) {
          for (const p of points) {
            const d = Math.hypot(p.at[0] - x, p.at[1] - y);
            if (!best || d < best.d) best = { d, move: p.move };
          }
        }
        return best ? [best.move[0] * bending, best.move[1] * bending, 0] : [0, 0, 0];
      };
      const step = shaken ? Math.min(shaken.response.ground.length - 1, Math.max(0, Math.round((at.shakeS ?? 0) / shaken.response.stepS))) : 0;
      const larger = spec.exaggerate?.of === "sway" ? spec.exaggerate.times : 1;
      /** How far sideways a point at height \`y\` has moved, in millimetres. */
      const swayAt = (y: number) => {
        const floors = shaken!.response.floors[step]!;
        const level = Math.min(floors.length - 1, Math.max(0, (y - shaken!.base) / shaken!.storey));
        const n = Math.floor(level);
        return (shaken!.response.ground[step]! + floors[n]! + ((floors[n + 1] ?? floors[n]!) - floors[n]!) * (level - n)) * 1000 * larger;
      };
      /** A part's solid bent to the shaking, or as it was. */
      /** `raised` is how far the solid has been carried up since it was built, as a lift car is. */
      const swayed = (part: string, geometry: THREE.BufferGeometry, raised: number) => {
        if (!shaken) return geometry;
        const ground = shaken.response.ground[step]! * 1000 * larger;
        // Like its real bumpers, the drawn damper stops short of the walls however far the sway is enlarged.
        const damped = () => {
          const box = instanceBounds(assembly.instances.find(i => i.part === part)!);
          const room = (box.max[0] - box.min[0]) * 1.5;
          const centre = swayAt((box.min[1] + box.max[1]) / 2);
          const free = ground + shaken.response.damper![step]! * 1000 * larger - centre;
          return centre + Math.max(-room, Math.min(room, free));
        };
        const rigid = shaken.spec.base.includes(part) ? () => ground
          : part === shaken.spec.damper?.part && shaken.response.damper ? damped
          : swayAt;
        const bentGeometry = geometry.clone();
        const points = bentGeometry.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i < points.count; i++) points.setX(i, points.getX(i) + rigid(points.getY(i) + raised));
        return bentGeometry;
      };
      // The reservoir: its level now, and whether a gate is passing water.
      const dam = data.model.dam;
      const figure = (id: string) => data.values[id]!;
      const water = spec.water;
      const perSecond = (water?.hoursPerSecond ?? 0) * 3600;
      const openAtS = at.gatesAtS ?? null;
      const startDepth = dam ? figure(dam.depth) * (water?.depthShare ?? 1) : 0;
      const level = !dam ? 0 : water && dam.flow
        ? levelAfter({
          depth: startDepth / 1000, height: figure(dam.flow.top) / 1000, sill: figure(dam.sill) / 1000,
          area: figure(dam.flow.area), inflow: figure(dam.flow.inflow), gateFlow: figure(dam.flow.gates), turbineFlow: figure(dam.flow.turbines),
        }, at.tSec * perSecond, openAtS === null ? null : openAtS * perSecond, water.turbines) * 1000
        : startDepth;
      const gateOpen = openAtS !== null && at.tSec >= openAtS && dam ? Math.min(1, (at.tSec - openAtS) / 0.5) : 0;
      /** The reservoir drawn to its level, its bed staying put. */
      const filled = (part: string, geometry: THREE.BufferGeometry) => {
        if (part !== dam?.water) return geometry;
        const full = geometry.clone();
        full.computeBoundingBox();
        const bed = full.boundingBox!.min.y;
        const depth = full.boundingBox!.max.y - bed;
        const k = level / depth;
        const run = assembly.instances.find(i => i.part === part)!.context.size.run ?? 0;
        const left = full.boundingBox!.min.x;
        const points = full.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i < points.count; i++) {
          // A sloping face stays on the dam: the water's top edge moves along it as the level changes.
          if (run && points.getY(i) > bed + depth / 2 && points.getX(i) > left + 1) points.setX(i, points.getX(i) - run * (1 - k));
          points.setY(i, bed + (points.getY(i) - bed) * k);
        }
        return full;
      };
      const partBox = (name: string | undefined) => {
        const i = assembly.instances.find(x => x.part === name);
        return i ? instanceBounds(i) : null;
      };
      // The boring machine: how far it has come, and how much of the next ring stands.
      const tbm = data.model.tbm;
      const bore = tbm && spec.bore ? boreAt(at.cycles ?? 0) : null;
      const ringWidth = tbm ? data.values[tbm.ringWidth]! : 0;
      const bored = (part: string, geometry: THREE.BufferGeometry) => {
        if (!tbm) return geometry;
        const state = bore ?? boreAt(0);
        const role = part === tbm.ahead ? "ahead" : part === tbm.jacks ? "jacks" : tbm.head.includes(part) ? "head" : tbm.machine.includes(part) ? "machine" : null;
        if (part !== tbm.lining && !(bore && role)) return geometry;
        const moved = geometry.clone();
        const points = moved.getAttribute("position") as THREE.BufferAttribute;
        const instance = assembly.instances.find(i => i.part === part)!;
        const bounds = instanceBounds(instance);
        if (part === tbm.lining) {
          // Rings not built yet are folded away, segment by segment from the floor up.
          const done = instance.context.values.rings! + state.rings;
          const per = points.count / ((instance.context.values.rings! + instance.context.values.spare!) * SEGMENTS);
          for (let i = 0; i < points.count; i++) {
            if (Math.floor(i / per) >= Math.floor(done * SEGMENTS + 1e-6)) points.setXYZ(i, bounds.min[0], instance.position[1], instance.position[2]);
          }
          return moved;
        }
        const extent = { min: bounds.min[0], max: bounds.max[0], axis: [instance.position[1], instance.position[2]] as [number, number] };
        const turn = bore!.cutting ? (at.cycles ?? 0) * Math.PI * 6 : 0;
        for (let i = 0; i < points.count; i++) {
          points.setXYZ(i, ...borePoint(role!, [points.getX(i), points.getY(i), points.getZ(i)], extent, state, ringWidth, turn));
        }
        return moved;
      };
      // The fault: how far the ground is strained now, and whether it has broken.
      const terrain = data.model.terrain;
      const fault = terrain?.fault;
      const strain = !spec.quake ? 0 : Math.min(1, Math.max(0, (at.u - spec.quake.strainAt!) / Math.max(1e-3, spec.quake.breakAt! - spec.quake.strainAt!)));
      // The break takes a few frames.
      const broken = !spec.quake ? 0 : Math.min(1, Math.max(0, (at.u - spec.quake.breakAt!) / 0.03));
      const enlarged = spec.exaggerate?.of === "slip" ? spec.exaggerate.times : 1;
      /** How a point of the moving side has moved. */
      const faulted = (part: string, [x, y, z]: Vec): Vec => {
        if (!fault?.moving.includes(part) || (!strain && !broken)) return [x, y, z];
        const dip = data.values[fault.dip]!;
        const slip = data.values[fault.slip]! * enlarged;
        const distance = faultX(y, data.values[fault.at]!, dip) - x;
        const far = slipped(distance, slip, strain, broken, reachX / 6);
        const way = slipDirection(fault.kind, dip);
        return [x + way[0] * far, y + way[1] * far, z + way[2] * far];
      };
      const reachX = extent.max[0] - extent.min[0];
      // The plates: how far the two sides have moved apart or together, at the sheet's speed.
      const boundary = terrain?.boundary;
      const drift = boundary && spec.drift ? Math.min(1, Math.max(0, (at.u - spec.drift.atPct!) / Math.max(1e-3, 0.95 - spec.drift.atPct!))) : 0;
      // Speed is in metres a second; the block is in millimetres.
      const travelled = boundary && spec.drift ? data.values[boundary.speed]! * spec.drift.years * 31_557_600 * 1000 * drift : 0;
      const sideOf = (part: string) => (boundary?.left.includes(part) ? "left" : boundary?.right.includes(part) ? "right" : boundary?.between.includes(part) ? "new" : null);
      // Colliding crust thickens upward from its own underside, so that nothing is left hollow below it.
      const crustBase = boundary ? Math.min(...assembly.instances.filter(i => sideOf(i.part)).map(i => i.context.values.bottom!)) : 0;
      const drifting = (part: string, p: Vec): Vec => {
        const side = sideOf(part);
        return side ? drifted(boundary!.kind, side, p, travelled, reachX / 3, crustBase) : p;
      };
      // Running water: how far the story has got, and what each part's points do by then.
      const partValues = (id: string) => assembly.instances.find(i => i.part === id)!.context;
      const since = (from: number | undefined) => (from === undefined ? 0 : Math.min(1, Math.max(0, (at.u - from) / Math.max(1e-3, 0.92 - from))));
      const worn = since(spec.erode?.atPct);
      const years = (spec.erode?.years ?? 0) * worn;
      // Rates are metres a second and models are millimetres.
      const worked = (rate: string) => data.values[rate]! * years * 31_557_600 * 1000;
      const river = data.model.river && (() => {
        const before = stations(partValues(data.model.river!.land).values);
        const spacing = before[1]![0] - before[0]![0];
        const after = eroded(before.map(p => p[1]), data.model.river!.hardness.map(h => data.values[h]!), spacing, worked(data.model.river!.rate));
        const height = (list: number[], x: number) => {
          const u = Math.min(4.999, Math.max(0, (x - before[0]![0]) / spacing));
          const i = Math.floor(u);
          return list[i]! + (list[i + 1]! - list[i]!) * (u - i);
        };
        const lower = (x: number) => height(after.heights, x) - height(before.map(p => p[1]), x);
        return { before, after, spacing, lower };
      })();
      const fall = data.model.waterfall && (() => {
        const c = partValues(data.model.waterfall!.fall);
        const v = c.values;
        const retreat = Math.min(worked(data.model.waterfall!.rate), (v.lip! - v.from!) * 0.6);
        return { v, cap: c.size.cap!, depth: c.size.depth!, retreat, scoop: undercut(v.height!, v.capHardness!, v.underHardness!) };
      })();
      const karst = data.model.karst && (() => {
        const c = partValues(data.model.karst!.cave);
        const cave: Cave = { x: c.values.x!, y: c.values.y!, width: c.size.width!, height: c.size.height! };
        const grown = spec.dissolve ? 0.2 + 0.8 * since(spec.dissolve.atPct) : 1;
        // The roof gives way in a few frames.
        const fallen = spec.collapse ? Math.min(1, Math.max(0, (at.u - spec.collapse.atPct!) / 0.08)) : 0;
        return { cave, grown, fallen };
      })();
      const watered = (part: string, [x, y, z]: Vec): Vec => {
        if (river && part === data.model.river!.land) return [x, y > partValues(part).values.base! + 1 ? y + river.lower(x) : y, z];
        if (fall && (part === data.model.waterfall!.fall || part === data.model.waterfall!.cap)) {
          return [x >= fall.v.lip! - fall.scoop - 1 && x <= fall.v.lip! + 1 ? x - fall.retreat : x, y, z];
        }
        if (karst && data.model.karst!.layers.includes(part)) return [x, collapsed(karst.cave, x, y, karst.fallen), z];
        if (karst && part === data.model.karst!.cave) {
          const { cave, grown, fallen } = karst;
          const [gx, gy] = [cave.x + (x - cave.x) * grown, cave.y + (y - cave.y) * grown];
          const floor = cave.y - cave.height / 2;
          return [gx, floor + (gy - floor) * (1 - 0.92 * fallen), z];
        }
        return [x, y, z];
      };
      const reshapes = (part: string) => Boolean((river && part === data.model.river!.land)
        || (fall && (part === data.model.waterfall!.fall || part === data.model.waterfall!.cap))
        || (karst && (part === data.model.karst!.cave || data.model.karst!.layers.includes(part))));
      const moveFault = (part: string, geometry: THREE.BufferGeometry) => {
        // An outline that changes shape is built again: bending the old mesh would fold its faces over one another.
        if (reshapes(part) && part !== data.model.karst?.cave) {
          const c = partValues(part);
          const kind = data.model.parts.find(p => p.id === part)!.kind;
          const outline = kind === "river-land" ? riverOutline(c) : kind === "waterfall" ? fallOutline(c) : kind === "cap-rock" ? capOutline(c) : stratumOutline(c);
          const depth = c.size.depth!;
          const face = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(...(watered(part, [x, y, 0]).slice(0, 2) as [number, number]))));
          return new THREE.ExtrudeGeometry(face, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
        }
        if (reshapes(part)) {
          const moved = geometry.clone();
          const points = moved.getAttribute("position") as THREE.BufferAttribute;
          for (let i = 0; i < points.count; i++) points.setXYZ(i, ...watered(part, [points.getX(i), points.getY(i), points.getZ(i)]));
          moved.computeVertexNormals();
          return moved;
        }
        if (travelled && sideOf(part)) {
          const moved = geometry.clone();
          const points = moved.getAttribute("position") as THREE.BufferAttribute;
          for (let i = 0; i < points.count; i++) points.setXYZ(i, ...drifting(part, [points.getX(i), points.getY(i), points.getZ(i)]));
          moved.computeVertexNormals();
          return moved;
        }
        if (!fault?.moving.includes(part) || (!strain && !broken)) return geometry;
        const moved = geometry.clone();
        const points = moved.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i < points.count; i++) points.setXYZ(i, ...faulted(part, [points.getX(i), points.getY(i), points.getZ(i)]));
        moved.computeVertexNormals();
        return moved;
      };
      const forceColor = (id: string) => (forces!.force[id]! > 0 ? look.force_pull : look.force_push);
      const marks: ForceMark[] = !coloured || !forces || view.exploded ? [] : assembly.instances.flatMap((i): ForceMark[] => {
        // Only the near side, so that the arrows stay readable.
        if (!forces.strength[i.id] || (i.context.ends ? i.context.ends[0][2] : i.position[2]) < -1) return [];
        const pull = forces.force[i.id]! > 0;
        const mark = (u: string, where: Vec, along: Vec) => ({ key: `${i.id}-${u}`, at: add(where, bent(where)), along, pull });
        if (i.context.ends) {
          const [a, b] = i.context.ends;
          const on = (u: number): Vec => (i.kind.along ? i.kind.along(i.context, u) : add(a, times(sub(b, a), u)));
          // Hangers get arrows only beside the vehicle; their colour says the rest.
          if (i.kind === partKind("hanger")) return forces.strength[i.id]! > 0.85 && Number(/\[(\d+)\]/.exec(i.id)?.[1] ?? 0) % 2 === 0 ? [mark("h", on(0.5), sub(b, a))] : [];
          if (i.kind === partKind("main-cable")) return [0.3].map(u => mark(String(u), on(u), sub(on(u + 0.02), on(u - 0.02))));
          return [mark("m", on(0.5), sub(b, a))];
        }
        const high = (i.context.size.height ?? 0);
        if (i.kind === partKind("bridge-tower")) {
          const z = (i.context.size.width ?? 0) / 2;
          return [0.2].map(u => mark(String(u), add(i.position, [0, high * u, z]), [0, 1, 0]));
        }
        if (i.kind === partKind("anchorage")) return [mark("a", add(i.position, [0, high * 0.8, (i.context.size.width ?? 0) / 2]), [1, 0, 0])];
        return [];
      });
      const reach = Math.max(...[0, 1, 2].map(k => extent.max[k]! - extent.min[k]!));
      const built = (i: Instance) => {
        const step = stepOf(i);
        return step < 0 ? 1 : (at.u - (spec.build![step]!.atPct ?? 0));
      };
      return (
      <>
        {batches.map(batch => {
          const first = batch.instances[0]!;
          // Bearings and the damper are only there in the views that have them.
          if (first.part === data.model.sway?.isolator?.part && !spec.shake?.isolated) return null;
          if (first.part === data.model.sway?.damper?.part && spec.shake && !spec.shake.damper) return null;
          const since = built(first);
          if (since < 0) return null;
          // A layer taken off comes forward and is gone.
          const off = peelOf(first) < 0 ? -1 : at.u - (spec.peel![peelOf(first)]!.atPct ?? 0);
          if (off >= 0.06 || (peelOf(first) >= 0 && !spec.peel![peelOf(first)]!.atPct)) return null;
          // A part bent out of shape is drawn along its new line instead.
          if (bending && first.kind === beamKind) return null;
          const p = poseFor(first, at);
          const pulled = (plates.get(first.part) ?? 0) * clutchOpen(at) * (instanceBounds(first).max[0]! - instanceBounds(first).min[0]!) * 1.5;
          // A part just put up settles into place.
          const settle = stepOf(first) < 0 ? 0 : Math.max(0, 1 - since * 25) * reach * 0.04;
          const lifted = first.part === dam?.gate && gateOpen > 0 ? gateOpen * (partBox(dam.gate)!.max[1] - partBox(dam.gate)!.min[1]) : 0;
          const shift = add(add(looks.shiftOf(batch.name), [pulled, settle + lifted, off > 0 ? (off / 0.06) * reach * 0.12 : 0]), bent(first.position));
          // Which parts carry the drive right now: the selection changes half way through a shift.
          const path = chosen.length ? chosen[(at.marks ?? []).filter(mark => at.minutes >= mark + (at.change ?? 0) / 2).length]!.path : [];
          const idle = path.length > 0 && !path.includes(first.part) && !path.includes(first.id);
          const axis = new THREE.Vector3(...p.axis).normalize();
          let base: Finish = looks.finishOf(batch.name);
          const paint = first.kind.tint?.(first.context.options);
          if (paint) base = { ...base, color: look[paint] };
          const role = first.context.options.role as "live" | "neutral" | "earth" | undefined;
          const insulation = first.context.options.insulation && role ? data.wiring?.[role] : undefined;
          if (insulation) base = { ...base, color: look[`insulation_${insulation.replace("-", "_")}` as "insulation_brown"] };
          if (coloured && forces?.strength[first.id]) {
            base = { ...base, metalness: base.metalness * 0.3, color: `#${new THREE.Color(base.color).lerp(new THREE.Color(forceColor(first.id)), forces.strength[first.id]!).getHexString()}` };
          }
          const glow = phaseGlow(first, at);
          if (glow !== null) base = { ...base, color: `#${new THREE.Color(base.color).lerp(new THREE.Color(look.current_marker), glow).getHexString()}`, metalness: base.metalness * (1 - glow * 0.7) };
          // Fluid under pressure shows in its line.
          if (first.context.ends && chosen.some(s => s.pressed)) {
            const on = blendAt(chosen[0]!.pressed ? 1 : 0, changesOf(at, first.id, "shift", s => (s.pressed ? 1 : 0)), half(at), at.minutes);
            base = { ...base, color: `#${new THREE.Color(base.color).lerp(new THREE.Color(look.intake_flow), on).getHexString()}`, metalness: base.metalness * (1 - on) };
          }
          const lit = (spec.highlight ?? []).filter(h => at.u >= (h.atPct ?? 0)).at(-1)?.parts;
          const unlit = Boolean(lit) && !lit!.includes(first.part) && !lit!.includes(first.id);
          const dim = Math.max(looks.dimOf(batch.name), idle ? 0.6 : 0, unlit ? (dam ? 0.35 : 0.75) : 0);
          const spotted = looks.spot === batch.name || looks.spot === first.part;
          const fade = spotted ? 0 : dim;
          const fadeTarget = dam ? "#7A8C9E" : looks.backdrop;
          const finish = fade
            ? { ...base, color: `#${new THREE.Color(base.color).lerp(new THREE.Color(fadeTarget), fade).getHexString()}`, metalness: base.metalness * (1 - fade) }
            : base;
          const partGeo = moveFault(first.part, bored(first.part, filled(first.part, swayed(first.part, batch.geometry, shift[1]!))));
          const isDamWater = Boolean(dam && first.part === dam.water && view.exploded === 0 && !looks.heatOf(batch.name) && !looks.cutOf(batch.key));
          return (
            // Carried parts go round their carrier on top of their own spin.
            <group key={batch.key} position={p.orbit?.pivot ?? [0, 0, 0]} quaternion={p.orbit ? new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...p.orbit.axis), p.orbit.angle) : new THREE.Quaternion()}>
              <group position={times(p.orbit?.pivot ?? [0, 0, 0], -1)}>
                <group position={add(add(p.pivot, p.shift), shift)} quaternion={new THREE.Quaternion().setFromAxisAngle(axis, p.angle)}>
                  <group position={times(p.pivot, -1)}>
                    {isDamWater ? (
                      <ReservoirWater geometry={partGeo} pool={partBox(dam!.water)!} level={level} tSec={at.tSec} fade={fade} />
                    ) : (
                      <Solid
                        geometry={partGeo}
                        finish={isRock(first) ? { ...finish, color: look[`rock_${(first.context.options.rock ?? "magma") as Rock}`] } : finish}
                        flat={looks.heatOf(batch.name)}
                        strong={spotted}
                        cut={looks.cutOf(batch.key)}
                        textureKind={dam ? damTextureKind(first.material) : undefined}
                        {...(batch.ink && !shaken && !tbm && !terrain && !isRock(first) && !reshapes(first.part) ? { ink: INK } : {})}
                        opacity={looks.opacityOf(batch.name) < 1 ? looks.opacityOf(batch.name) : looks.opacityOf(first.part)}
                      />
                    )}
                  </group>
                </group>
              </group>
            </group>
          );
        })}
        {(at.marks ?? []).length + 1 === chosen.length && chosen[(at.marks ?? []).filter(mark => at.minutes >= mark).length]?.late
          && assembly.instances.filter(i => i.context.ends).flatMap(i => {
            const [from, to] = i.context.ends!;
            const size = (i.context.size.diameter ?? 6) * 0.55;
            return [0.2, 0.45, 0.7].map(u => (
              <mesh key={`${i.id}-air-${u}`} position={add(from, times(sub(to, from), u))} renderOrder={1003}>
                <sphereGeometry args={[size, 16, 12]} />
                <meshBasicMaterial color="#FFFFFF" toneMapped={false} depthTest={false} />
              </mesh>
            ));
          })}
        {bending > 0 && assembly.instances.filter(i => i.kind === beamKind && built(i) >= 0).flatMap(i => {
          const points = (forces?.shape[i.id] ?? []).map((p): Vec => [p.at[0] + p.move[0] * bending, p.at[1] + p.move[1] * bending, i.context.ends![0][2]]);
          const color = coloured && forces?.strength[i.id] ? forceColor(i.id) : looks.finishOf(i.part).color;
          return points.slice(1).map((to, n) => <Run key={`${i.id}-bent-${n}`} from={points[n]!} to={to} radius={i.context.size.depth! / 2} color={color} />);
        })}
        {dam && view.exploded === 0 && (() => {
          const body = partBox(dam.body)!;
          const pool = partBox(dam.water)!;
          const bed = pool.min[1];
          // An arch is cut through its crown, in the middle of the valley.
          const front = (dam.type === "arch" ? (body.min[2] + body.max[2]) / 2 : body.max[2]) + reach / 200;
          const wet = dam.type === "arch" ? body.min[0] : pool.max[0];
          const thick = reach / 400;
          const showing = spec.pressure && at.u >= (spec.pressure.atPct ?? 0);
          const push = look.force_push;
          const deepest = figure(dam.depth);
          const longest = dam.type === "arch" ? figure(dam.base) * 2.5 : figure(dam.sill) * 0.5;
          /** Where the water meets the dam at a height above the bed. */
          const faceAt = (y: number) => dam.type === "embankment"
            ? body.min[0] + (y * (figure(dam.base) - figure(dam.crest))) / 2 / figure(dam.sill) : wet;
          const out: React.ReactElement[] = [];
          // Animated upward arrows when the reservoir water level is actively rising.
          const isRising = Boolean(water && !water.turbines && !(dam.gate && gateOpen > 0) && level > startDepth + 500);
          if (isRising) {
            const riseSpan = Math.max(level * 0.28, deepest * 0.24);
            const bob = ((at.tSec * 0.85) % 1) * riseSpan * 0.4;
            const poolW = pool.max[0] - pool.min[0];
            for (const frac of [0.24, 0.52, 0.8]) {
              const ax = pool.min[0] + poolW * frac;
              const y0 = bed + level - riseSpan * 0.42 + bob;
              const y1 = y0 + riseSpan * 1.1;
              out.push(<Arrow key={`rise-${frac}`} from={[ax, y0, front]} to={[ax, y1, front]} radius={thick * 1.65} color="#FFE85C" />);
            }
          }
          if (showing) {
            // Each arrow's length is the pressure at its depth.
            for (let n = 1; n <= 6; n++) {
              const depth = (level * (n - 0.5)) / 6;
              out.push(<Arrow key={`p${n}`} from={[faceAt(level - depth) - (longest * depth) / deepest, bed + level - depth, front]} to={[faceAt(level - depth), bed + level - depth, front]} radius={thick} color={push} />);
            }
            const foot = partBox(dam.body)!;
            if (dam.type === "gravity") {
              const check = gravityCheck({
                base: figure(dam.base) / 1000, crest: figure(dam.crest) / 1000, height: figure(dam.sill) / 1000,
                depth: level / 1000, width: figure(dam.width) / 1000, weight: dam.weight ? figure(dam.weight) : undefined,
              });
              // Drawn to the same scale as the push, which is what the triangle of arrows adds up to.
              const x = foot.min[0] + (foot.max[0] - foot.min[0]) * 0.33;
              const long = Math.min(figure(dam.sill) * 0.9, ((longest * level) / deepest / 2) * (check.weight / Math.max(1, check.push)));
              out.push(<Arrow key="weight" from={[x, bed + long, front]} to={[x, bed, front]} radius={thick * 2} color={push} />);
              // Upward uplift pressure arrows under the dam foundation when focusing on bedrock seepage.
              const focusRock = spec.zoom?.part === "rock" || (spec.highlight ?? []).some(h => h.parts.includes("rock"));
              if (focusRock) {
                const footW = foot.max[0] - foot.min[0];
                for (let u = 0; u < 4; u++) {
                  const share = 0.12 + u * 0.24;
                  const ux = foot.min[0] + footW * share;
                  const uLen = longest * 0.62 * (1 - share * 0.85);
                  out.push(<Arrow key={`uplift-${u}`} from={[ux, bed - uLen * 0.45, front]} to={[ux, bed + uLen * 0.55, front]} radius={thick * 1.15} color="#FF9F1C" />);
                }
              }
            }
            if (dam.type === "arch") {
              const i = assembly.instances.find(x => x.part === dam.body)!;
              const [span, rise, t] = [i.context.size.span!, i.context.size.rise!, i.context.size.thickness!];
              for (const side of [-1, 1]) {
                for (const share of [0.15, 0.45, 0.75]) {
                  const point = (u: number): Vec => {
                    const [x, z] = archAt(span, rise, side * u);
                    return [i.position[0] + x + t / 2, body.max[1] + thick * 3, i.position[2] + z];
                  };
                  out.push(<Arrow key={`a${side}${share}`} from={point(share)} to={point(share + 0.24)} radius={thick * 1.3} color={push} />);
                }
              }
            }
          }
          const blue = looks.finishOf(dam.water).color;
          if (dam.gate && gateOpen > 0 && level >= figure(dam.sill) - 2000) {
            const sill: Vec = [body.min[0], bed + figure(dam.sill), front];
            out.push(<Stream key="spill" tSec={at.tSec} color={blue} radius={thick * 2.4 * gateOpen}
              path={[sill, [body.min[0] + figure(dam.crest), sill[1], front], [body.max[0], bed, front]]} />);
          }
          const outlet = partBox(dam.outlet);
          if (outlet && water?.turbines && level > 0) {
            const y = outlet.min[1] + (outlet.max[1] - outlet.min[1]) * 0.25;
            out.push(<Stream key="tail" tSec={at.tSec} color={blue} radius={thick * 2.0}
              path={[[outlet.max[0], y, front], [outlet.max[0] + reach * 0.1, bed, front]]} />);
          }
          return out;
        })()}
        {tbm && bore?.cutting && view.exploded === 0 && (() => {
          // Soil on its way out: up the screw and back along the belt.
          const screw = assembly.instances.find(i => i.part === tbm.screw)!;
          const gone = bore.advance * ringWidth;
          const [l, r] = [screw.context.size.length!, screw.context.size.rise!];
          const low = add(screw.position, [l / 2 + gone, -r / 2, screw.context.size.diameter! * 0.7]);
          const high = add(low, [-l, r, 0]);
          return <Stream tSec={at.tSec} color={ENGINEERING_FINISHES.soil.color} radius={screw.context.size.diameter! * 0.3} path={[low, high, add(high, [-l, 0, 0])]} />;
        })()}
        {terrain && view.exploded === 0 && assembly.instances.filter(isStratum).map(i => {
          if (peelOf(i) >= 0 && at.u >= (spec.peel![peelOf(i)]!.atPct ?? 0)) return null;
          const z = i.context.size.depth! / 2 + reach / 1500;
          const points = patternPoints(stratumOutline(i.context), i.context.options.rock as Rock, reach / 55)
            .map(([x, y]) => watered(i.part, drifting(i.part, faulted(i.part, [x, y, z]))));
          return <Lines key={`rock-${i.id}`} points={points} color={look.rock_pattern} />;
        })}
        {view.exploded === 0 && assembly.instances.filter(i => i.kind === partKind("volcano-layer")).map(i => {
          const z = reach / 1500;
          const profile = layerProfile(i.context);
          const points = [1, -1].flatMap(side => patternPoints(profile.map(([x, y]) => [x * side, y]), i.context.options.rock as Rock, reach / 70))
            .map(([x, y]): Vec => [x, y, z]);
          return <Lines key={`rock-${i.id}`} points={points} color={look.rock_pattern} />;
        })}
        {data.model.volcano && spec.erupt && at.u >= spec.erupt.atPct! && (() => {
          const v = data.model.volcano!;
          const layer = assembly.instances.find(i => i.part === v.surface)!.context;
          const { radius, crater, top } = layer.values as Record<string, number>;
          const height = (r: number) => coneHeight(layer.options.form as Form, r, radius!, crater!, top!);
          return (
            <Eruption
              style={spec.erupt.style ?? styleFor(data.values[v.silica]!, data.values[v.gas]!)}
              hazards={spec.erupt.hazards! as Hazard[]}
              column={data.values[v.column]!}
              radius={radius!}
              crater={crater!}
              height={height}
              since={at.tSec - (at.eruptAtS ?? 0)}
              colors={{ lava: look.rock_magma, ash: look.rock_ash, mud: look.rock_soil }}
            />
          );
        })()}
        {river && view.exploded === 0 && (() => {
          const depth = partValues(data.model.river!.land).size.depth!;
          const film = reach / 90;
          const tops = river.before.map(([x], i): [number, number] => [x, river.after.heights[i]!]);
          // What the river has carried off settles where it slows, at the mouth.
          const [x4, x5] = [tops[4]![0], tops[5]![0]];
          const piled = wedge(river.after.removed, river.spacing);
          return (
            <>
              {piled > 0 && <Slab outline={[[x4, tops[4]![1]], [x5, tops[5]![1]], [x5, tops[5]![1] + piled]]} depth={depth * 0.96} color={look.rock_sediment} />}
              <Slab outline={[...tops, ...[...tops].reverse().map(([x, y]): [number, number] => [x, y + film + (x >= x5 ? piled : 0)])]} depth={depth * 0.4} z={depth * 0.32} color={look.sea} />
              <Stream path={tops.map(([x, y]): Vec => [x, y + film + (x >= x5 ? piled : 0), depth * 0.53])} radius={film * 0.45} color={look.sea} tSec={at.tSec} />
            </>
          );
        })()}
        {fall && view.exploded === 0 && (() => {
          const { v, depth, retreat } = fall;
          const lip = v.lip! - retreat;
          const film = v.height! / 16;
          const path: Vec[] = [[v.from!, v.height! + film / 2, depth * 0.52], [lip, v.height! + film / 2, depth * 0.52], [lip + film * 1.5, film, depth * 0.52], [v.to!, film / 2, depth * 0.52]];
          // Blocks of the cap that have broken off lie below the fall.
          const blocks = Math.round((retreat / (v.lip! - v.from!)) * 24);
          return (
            <>
              <Stream path={path} radius={film * 0.6} color={look.sea} tSec={at.tSec} />
              {Array.from({ length: blocks }, (_, k) => (
                <mesh key={k} position={[lip + film * 3 + (k % 6) * film * 1.6, film * (0.7 + Math.floor(k / 6) * 1.1), depth * 0.3]} rotation={[0, 0, k * 1.3]}>
                  <boxGeometry args={[film * 1.3, film, film * 1.6]} />
                  <meshStandardMaterial color={look[`rock_${partValues(data.model.waterfall!.cap).options.rock as Rock}`]} roughness={0.9} />
                </mesh>
              ))}
            </>
          );
        })()}
        {karst && data.model.karst!.table && view.exploded === 0 && (() => {
          const layer = partValues(data.model.karst!.layers[0]!);
          const [from, to] = [layer.values.from!, layer.values.to!];
          const [left, right] = data.model.karst!.table!.map(n => data.values[n]!) as [number, number];
          const front = layer.size.depth! / 2 + reach / 300;
          const thick = reach / 250;
          const y = (u: number) => left + (right - left) * u;
          const x = (u: number) => from + (to - from) * u;
          return (
            <>
              <Slab outline={[[from, left], [to, right], [to, right + thick], [from, left + thick]]} depth={thick} z={front} color={look.sea} />
              {[0.12, 0.72].map(u => {
                // Groundwater goes from where the table is high to where it is low.
                const [a, b] = left >= right ? [u, u + 0.16] : [u + 0.16, u];
                return <Arrow key={u} from={[x(a), y(a) - thick * 3, front]} to={[x(b), y(b) - thick * 3, front]} radius={thick * 0.6} color={look.sea} />;
              })}
            </>
          );
        })()}
        {data.model.tsunami && view.exploded === 0 && (() => {
          const t = data.model.tsunami!;
          const part = assembly.instances.find(i => i.part === t.seabed)!.context;
          return (
            <Sea
              coast={coastOf(part.values)} tall={part.values.tall!} waveTall={data.values[t.waveTall]!} source={data.values[t.source]!}
              height={data.values[t.height]!} seconds={spec.tsunami ? (at.tSec - (at.tsunamiAtS ?? 0)) * spec.tsunami.minutesPerSecond! * 60 : -1}
              depth={part.size.depth! * 0.96} color={look.sea} rock={look.rock_shale}
            />
          );
        })()}
        {boundary && view.exploded === 0 && (() => {
          // Arrows show which way each plate goes; on a sinking plate, pale bands ride down with its rock.
          const front = extent.max[2] + reach / 300;
          const top = extent.max[1] + reach / 30;
          const long = reachX / 7;
          const out: React.ReactElement[] = [];
          const way = boundary.kind === "apart" ? [-1, 1] : boundary.kind === "collide" ? [1, -1] : [1, -0.4];
          [-1, 1].forEach((side, n) => {
            const mid = side * reachX / 4;
            if (boundary.kind === "sink" && side === 1) return;
            const dir = way[n]!;
            out.push(<Arrow key={`plate${n}`} from={[mid - (dir * long) / 2, top, front]} to={[mid + (dir * long) / 2, top, front]} radius={reach / 300} color={look.dimension_line} />);
          });
          const slab = boundary.slab;
          if (slab) {
            const part = assembly.instances.find(i => i.part === slab.part)!;
            const [bottom, thick] = [part.context.values.bottom!, part.context.size.thickness!];
            const trench = data.values[slab.trench]!;
            const slope = Math.tan((data.values[slab.dive]! * Math.PI) / 180);
            const spacing = reachX / 10;
            const phase = travelled % spacing;
            for (let x = extent.min[0] + phase + spacing / 4; x < extent.max[0]; x += spacing) {
              const y = bottom + thick / 2 - Math.max(0, x - trench) * slope;
              if (y - thick / 2 < part.context.values.floor!) break;
              const tilt = x > trench ? -Math.atan(slope) : 0;
              out.push(
                <mesh key={`band${x}`} position={[x, y, part.context.size.depth! / 2 + reach / 400]} rotation={[0, 0, tilt]} renderOrder={1002}>
                  <boxGeometry args={[reachX / 120, thick * 0.75, reach / 500]} />
                  <meshBasicMaterial color="#FFFFFF" toneMapped={false} />
                </mesh>,
              );
            }
          }
          return out;
        })()}
        {terrain?.waves && spec.waves && view.exploded === 0 && (() => {
          const w = terrain.waves!;
          const focus = assembly.instances.find(i => i.part === w.focus)!;
          const centre: Vec = [focus.context.values.x!, focus.context.values.y!, focus.context.values.z!];
          const layer = assembly.instances.find(isStratum)!;
          const front = layer.context.size.depth! / 2 + reach / 700;
          const box = { min: [extent.min[0], extent.min[1]], max: [extent.max[0], extent.max[1]] };
          // Seconds of the quake since it broke.
          const t = Math.max(0, at.tSec - (at.wavesAtS ?? 0)) * spec.waves!.secondsPerSecond!;
          return (["pSpeed", "sSpeed"] as const).map((key, n) => (
            <Wave key={key} centre={[centre[0], centre[1], front]} radius={data.values[w[key]]! * 1000 * t} thick={reach / (n ? 160 : 230)} color={n ? look.wave_s : look.wave_p} box={box} />
          ));
        })()}
        {/* Smaller in a close-up, so that they do not fill the picture. */}
        <ForceArrows marks={marks} size={Math.min(reach / 260, spec.zoom && groups.get(spec.zoom.part) ? Math.max(...bounds[spec.zoom.part]!.getSize(new THREE.Vector3()).toArray()) / 14 : reach)} color={INK} />
        {view.exploded === 0 && <CurrentMarkers assembly={assembly} chosen={chosen} at={at} color={look.current_marker} electron={look.charge_negative} glow={look.wire_earth} through={!assembly.instances.some(i => i.kind === partKind("house-wall"))} />}
        {view.exploded === 0 && <CellMarkers assembly={assembly} chosen={chosen} at={at} ion={look.charge_positive} heat={look.wire_live} />}
        {spec.flow && view.exploded === 0 && assembly.instances.filter(i => i.kind.ghost && i.context.ends).flatMap(i => {
          const [from, to] = i.context.ends!;
          const way = sub(to, from);
          const long = length(way);
          if (!long) return [];
          const spin = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...way).normalize());
          const ring = i.context.size.diameter! / 2;
          const count = streamMarkers(i.context.values.weight!);
          // Sized against the whole model, so that the markers read on a large machine as on a small one.
          const size = Math.max(...[0, 1, 2].map(k => extent.max[k]! - extent.min[k]!)) / 140;
          const color = { air: look.intake_flow, hot: look.force_arrow, steam: "#6FA8E8", power: look.current_marker }[(i.context.options.gas ?? "air") as "air" | "hot" | "steam" | "power"];
          // Spread round the ring and along the way.
          return Array.from({ length: count }, (_, n) => {
            // Power runs back the way it came while the machine generates.
            const back = i.context.options.gas === "power" && generating(at);
            const u = (((n * 0.618 + at.tSec * (back ? -0.2 : 0.2)) % 1) + 1) % 1;
            const a = ((n + 0.5) / count) * Math.PI * 2;
            const off: Vec = Math.abs(way[0]) >= Math.abs(way[1]) ? [0, ring * Math.sin(a), ring * Math.cos(a)] : [ring * Math.sin(a), 0, ring * Math.cos(a)];
            return (
              <mesh key={`${i.id}-${n}`} position={add(add(from, times(way, u)), off)} quaternion={spin} renderOrder={1003}>
                <coneGeometry args={[size, size * 2.4, 10]} />
                <meshBasicMaterial color={color} toneMapped={false} depthTest={false} />
              </mesh>
            );
          });
        })}
        {spec.flow && view.exploded === 0 && assembly.instances.filter(i => i.context.ends && !i.kind.ghost && !i.context.options.role).flatMap(i => {
          const [from, to] = i.context.ends!;
          const way = sub(to, from);
          const long = length(way);
          if (!long) return [];
          const size = (i.context.size.diameter ?? long / 20) * 0.45;
          const spin = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...way).normalize());
          // Drawn over the pipe: what is inside it is what the scene is pointing at.
          return Array.from({ length: FLOW_MARKERS }, (_, n) => {
            const u = (n / FLOW_MARKERS + at.tSec * 0.25) % 1;
            return (
              <mesh key={`${i.id}-${n}`} position={add(from, times(way, u))} quaternion={spin} renderOrder={1003}>
                <coneGeometry args={[size, size * 2.2, 12]} />
                <meshBasicMaterial color={look.intake_flow} toneMapped={false} depthTest={false} />
              </mesh>
            );
          });
        })}
      </>
      );
    },
  };
}
