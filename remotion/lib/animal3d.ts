import type { AnimalBehavior, AnimalSpec, AnimalSpecies } from "../../src/script/scriptJson.js";

export type AnimalArchetype = "bird" | "quadruped" | "aquatic";

export type AnimalPreset = {
  archetype: AnimalArchetype;
  color: string;
  secondaryColor: string;
  beakOrSnoutColor: string;
  defaultScale: number;
  cadenceHz: number;
  /** Bird wingspan ratio or quadruped body length/height feel. */
  wingspan?: number;
  earStyle?: "floppy" | "perked" | "rounded" | "broad";
  tailStyle?: "curly" | "bushy" | "long" | "stub";
  beakStyle?: "hooked" | "pointed" | "flat";
  snoutStyle?: "pig" | "canine" | "equine" | "bovine" | "trunk" | "feline";
  hasHornsOrAntlers?: "horns" | "antlers" | "tusks" | "mane";
  wingtipAccent?: boolean;
};

export const ANIMAL_PRESETS: Record<AnimalSpecies, AnimalPreset> = {
  // Birds
  vulture: {
    archetype: "bird",
    color: "#2C2420",
    secondaryColor: "#B83B36", // bare red turkey vulture head
    beakOrSnoutColor: "#E8DAC0",
    defaultScale: 1.15,
    cadenceHz: 1.35,
    wingspan: 2.35,
    beakStyle: "hooked",
  },
  "black-vulture": {
    archetype: "bird",
    color: "#1F2024",
    secondaryColor: "#4A4D54", // dark gray featherless head
    beakOrSnoutColor: "#C8C2B8",
    defaultScale: 1.05,
    cadenceHz: 1.65,
    wingspan: 2.05,
    beakStyle: "hooked",
    wingtipAccent: true, // pale silver-white primary wingtips
  },
  eagle: {
    archetype: "bird",
    color: "#4A3525",
    secondaryColor: "#F5F2EB", // white head & tail
    beakOrSnoutColor: "#E6A82E",
    defaultScale: 1.25,
    cadenceHz: 1.3,
    wingspan: 2.5,
    beakStyle: "hooked",
  },
  hawk: {
    archetype: "bird",
    color: "#6B4A32",
    secondaryColor: "#D8C5A8",
    beakOrSnoutColor: "#D99B26",
    defaultScale: 0.95,
    cadenceHz: 1.8,
    wingspan: 1.95,
    beakStyle: "hooked",
  },
  crow: {
    archetype: "bird",
    color: "#1E2026",
    secondaryColor: "#2C303A",
    beakOrSnoutColor: "#2B2D33",
    defaultScale: 0.72,
    cadenceHz: 2.4,
    wingspan: 1.55,
    beakStyle: "pointed",
  },
  pigeon: {
    archetype: "bird",
    color: "#7E8A96",
    secondaryColor: "#4E635E",
    beakOrSnoutColor: "#D6B29C",
    defaultScale: 0.58,
    cadenceHz: 3.1,
    wingspan: 1.3,
    beakStyle: "pointed",
  },
  owl: {
    archetype: "bird",
    color: "#7A5E45",
    secondaryColor: "#D8C7AF",
    beakOrSnoutColor: "#D99B26",
    defaultScale: 0.85,
    cadenceHz: 1.5,
    wingspan: 1.8,
    beakStyle: "hooked",
  },
  seagull: {
    archetype: "bird",
    color: "#F2F4F7",
    secondaryColor: "#64748B",
    beakOrSnoutColor: "#F59E0B",
    defaultScale: 0.78,
    cadenceHz: 2.1,
    wingspan: 1.85,
    beakStyle: "pointed",
    wingtipAccent: true,
  },

  // Quadrupeds
  pig: {
    archetype: "quadruped",
    color: "#E2A092",
    secondaryColor: "#F0B9AD",
    beakOrSnoutColor: "#C87A6D",
    defaultScale: 0.88,
    cadenceHz: 1.8,
    earStyle: "floppy",
    tailStyle: "curly",
    snoutStyle: "pig",
  },
  dog: {
    archetype: "quadruped",
    color: "#8C5A34",
    secondaryColor: "#D8BE98",
    beakOrSnoutColor: "#4A2E1A",
    defaultScale: 0.98,
    cadenceHz: 2.2,
    earStyle: "floppy",
    tailStyle: "bushy",
    snoutStyle: "canine",
  },
  wolf: {
    archetype: "quadruped",
    color: "#6B727A",
    secondaryColor: "#D6D9DC",
    beakOrSnoutColor: "#2C3036",
    defaultScale: 1.0,
    cadenceHz: 2.1,
    earStyle: "perked",
    tailStyle: "bushy",
    snoutStyle: "canine",
  },
  horse: {
    archetype: "quadruped",
    color: "#7A4B2A",
    secondaryColor: "#3D2516",
    beakOrSnoutColor: "#5C3820",
    defaultScale: 1.48,
    cadenceHz: 1.45,
    earStyle: "perked",
    tailStyle: "long",
    snoutStyle: "equine",
    hasHornsOrAntlers: "mane",
  },
  cow: {
    archetype: "quadruped",
    color: "#F2EFE9",
    secondaryColor: "#3B312B",
    beakOrSnoutColor: "#D9A49A",
    defaultScale: 1.38,
    cadenceHz: 1.15,
    earStyle: "broad",
    tailStyle: "long",
    snoutStyle: "bovine",
    hasHornsOrAntlers: "horns",
  },
  sheep: {
    archetype: "quadruped",
    color: "#F3EFE6",
    secondaryColor: "#403A36",
    beakOrSnoutColor: "#36302C",
    defaultScale: 0.92,
    cadenceHz: 1.7,
    earStyle: "floppy",
    tailStyle: "stub",
    snoutStyle: "bovine",
  },
  bear: {
    archetype: "quadruped",
    color: "#5A3D28",
    secondaryColor: "#876348",
    beakOrSnoutColor: "#3A2618",
    defaultScale: 1.42,
    cadenceHz: 1.1,
    earStyle: "rounded",
    tailStyle: "stub",
    snoutStyle: "canine",
  },
  deer: {
    archetype: "quadruped",
    color: "#A47249",
    secondaryColor: "#E8DCC8",
    beakOrSnoutColor: "#4A3424",
    defaultScale: 1.25,
    cadenceHz: 1.85,
    earStyle: "perked",
    tailStyle: "stub",
    snoutStyle: "equine",
    hasHornsOrAntlers: "antlers",
  },
  cat: {
    archetype: "quadruped",
    color: "#D98A42",
    secondaryColor: "#F6E8D5",
    beakOrSnoutColor: "#E39B9B",
    defaultScale: 0.56,
    cadenceHz: 2.5,
    earStyle: "perked",
    tailStyle: "long",
    snoutStyle: "feline",
  },
  lion: {
    archetype: "quadruped",
    color: "#C9964A",
    secondaryColor: "#6B411E",
    beakOrSnoutColor: "#8C5D2E",
    defaultScale: 1.32,
    cadenceHz: 1.45,
    earStyle: "rounded",
    tailStyle: "long",
    snoutStyle: "feline",
    hasHornsOrAntlers: "mane",
  },
  elephant: {
    archetype: "quadruped",
    color: "#787D84",
    secondaryColor: "#5C6168",
    beakOrSnoutColor: "#6E737A",
    defaultScale: 1.85,
    cadenceHz: 0.85,
    earStyle: "broad",
    tailStyle: "long",
    snoutStyle: "trunk",
    hasHornsOrAntlers: "tusks",
  },

  // Aquatic
  fish: {
    archetype: "aquatic",
    color: "#3B82F6",
    secondaryColor: "#93C5FD",
    beakOrSnoutColor: "#2563EB",
    defaultScale: 0.65,
    cadenceHz: 2.8,
  },
  shark: {
    archetype: "aquatic",
    color: "#64748B",
    secondaryColor: "#E2E8F0",
    beakOrSnoutColor: "#475569",
    defaultScale: 1.55,
    cadenceHz: 1.4,
  },
  whale: {
    archetype: "aquatic",
    color: "#334155",
    secondaryColor: "#CBD5E1",
    beakOrSnoutColor: "#1E293B",
    defaultScale: 2.4,
    cadenceHz: 0.75,
  },
  dolphin: {
    archetype: "aquatic",
    color: "#607B94",
    secondaryColor: "#E2EBF2",
    beakOrSnoutColor: "#4C667E",
    defaultScale: 1.25,
    cadenceHz: 1.75,
  },
};

export type AnimalKinematicState = {
  x: number;
  y: number;
  z: number;
  pitch: number;
  yaw: number;
  roll: number;
  behavior: AnimalBehavior;
  /** 0..1 eye openness (periodic natural blink). */
  eyeScaleY: number;
  /** Subtle chest breathing multiplier (1 ± 0.03). */
  breathScaleY: number;
  // Bird joints
  wingInnerRot: number;
  wingOuterRot: number;
  tailPitch: number;
  birdHeadPitch: number;
  // Quadruped joints
  legFL: number;
  legFR: number;
  legRL: number;
  legRR: number;
  neckPitch: number;
  headNod: number;
  earFlop: number;
  tailWag: number;
  torsoPitch: number;
  // Aquatic joints
  spineWave1: number;
  spineWave2: number;
  caudalYaw: number;
  finFlutter: number;
};

export type FlockMemberSeed = {
  index: number;
  offsetPos: [number, number, number];
  scaleMult: number;
  phaseOffset: number;
  rotYOffset: number;
};

/** Deterministically expands a single AnimalSpec into 1..10 organically staggered flock/herd members. */
export function expandAnimalFlock(spec: AnimalSpec): FlockMemberSeed[] {
  const count = Math.max(1, Math.min(10, spec.flockCount ?? 1));
  if (count === 1) {
    return [{ index: 0, offsetPos: [0, 0, 0], scaleMult: 1, phaseOffset: 0, rotYOffset: 0 }];
  }
  const spread = spec.flockSpread ?? 1.8;
  const archetype = ANIMAL_PRESETS[spec.species].archetype;
  const out: FlockMemberSeed[] = [];
  for (let i = 0; i < count; i++) {
    if (i === 0) {
      out.push({ index: 0, offsetPos: [0, 0, 0], scaleMult: 1.05, phaseOffset: 0, rotYOffset: 0 });
      continue;
    }
    const angle = i * 2.3999632; // golden angle in radians
    const r = spread * Math.sqrt(i / count);
    const ox = Math.cos(angle) * r;
    const oz = Math.sin(angle) * r * 0.85;
    const oy = archetype === "bird" ? ((i % 3) - 1) * 0.42 : archetype === "aquatic" ? ((i % 3) - 1) * 0.3 : 0;
    const scaleMult = 0.86 + ((i * 37) % 100) / 100 * 0.26; // 0.86..1.12
    const phaseOffset = i * 1.6180339;
    const rotYOffset = ((i % 5) - 2) * 0.14;
    out.push({ index: i, offsetPos: [ox, oy, oz], scaleMult, phaseOffset, rotYOffset });
  }
  return out;
}

/** Asymmetric bird wingbeat: fast, flat power downstroke (~38%) -> wrist-folded slower recovery upstroke (~62%). */
export function asymmetricWingCycle(cycle01: number): { inner: number; outer: number; liftY: number } {
  const u = ((cycle01 % 1) + 1) % 1;
  if (u < 0.38) {
    // Power downstroke: smooth snap from +0.62 rad down to -0.52 rad
    const p = u / 0.38;
    const ease = 0.5 - 0.5 * Math.cos(p * Math.PI);
    const inner = 0.62 - ease * 1.14;
    const outer = 0.12 - ease * 0.18; // wing stays extended and flat to catch air
    const liftY = Math.sin(p * Math.PI) * 0.12;
    return { inner, outer, liftY };
  }
  // Recovery upstroke: slower lift from -0.52 rad back to +0.62 rad with wrist folding inward
  const p = (u - 0.38) / 0.62;
  const ease = 0.5 - 0.5 * Math.cos(p * Math.PI);
  const inner = -0.52 + ease * 1.14;
  const outer = -0.06 - Math.sin(p * Math.PI) * 0.52; // natural wrist bend on upstroke
  const liftY = -Math.sin(p * Math.PI) * 0.05;
  return { inner, outer, liftY };
}

/** Resolves the active behavior (applying any timed reactions) and elapsed seconds since it started. */
function resolveAnimalBehavior(
  spec: AnimalSpec,
  pct: number,
  sceneDurSec: number,
): { behavior: AnimalBehavior; elapsedSec: number } {
  let behavior: AnimalBehavior = spec.behavior;
  let startPct = 0;
  if (spec.reactions && spec.reactions.length > 0) {
    const sorted = [...spec.reactions]
      .map(r => ({ ...r, atPct: r.atPct ?? 0 }))
      .sort((a, b) => a.atPct - b.atPct);
    for (const r of sorted) {
      if (pct >= r.atPct) {
        behavior = r.behavior;
        startPct = r.atPct;
      }
    }
  }
  return { behavior, elapsedSec: Math.max(0, (pct - startPct) * sceneDurSec) };
}

/** Deterministic evaluation of one animal's 3D position, orientation, and articulated joint angles. */
export function evaluateAnimal3d(
  spec: AnimalSpec,
  frame: number,
  durationFrames: number,
  fps: number,
  memberOffset?: FlockMemberSeed,
): AnimalKinematicState {
  const preset = ANIMAL_PRESETS[spec.species];
  const pct = durationFrames <= 1 ? 0 : Math.max(0, Math.min(1, frame / (durationFrames - 1)));
  const tSec = frame / Math.max(1, fps);
  const sceneDurSec = Math.max(0.5, durationFrames / Math.max(1, fps));
  const speed = spec.speed ?? 1;
  const phase = (spec.phase ?? 0) + (memberOffset?.phaseOffset ?? 0);
  const [ox, oy, oz] = memberOffset?.offsetPos ?? [0, 0, 0];

  const { behavior, elapsedSec } = resolveAnimalBehavior(spec, pct, sceneDurSec);

  let x = spec.pos[0] + ox;
  let y = spec.pos[1] + oy;
  let z = spec.pos[2] + oz;
  let pitch = 0;
  let yaw = (spec.rotY ?? 0) + (memberOffset?.rotYOffset ?? 0);
  let roll = 0;

  // Natural periodic eye blink (~every 3.6s, brief 0.14s close); softly closed during lie_rest
  const blinkCycle = ((tSec + phase * 0.7) % 3.6) / 3.6;
  const eyeScaleY =
    behavior === "lie_rest"
      ? 0.12
      : blinkCycle > 0.94
        ? Math.max(0.08, Math.abs((blinkCycle - 0.97) / 0.03))
        : 1;
  const breathScaleY = 1 + Math.sin(tSec * 2.4 + phase) * 0.028;

  // Defaults
  let wingInnerRot = 0.18;
  let wingOuterRot = 0.08;
  let tailPitch = 0;
  let birdHeadPitch = 0;

  let legFL = 0;
  let legFR = 0;
  let legRL = 0;
  let legRR = 0;
  let neckPitch = 0;
  let headNod = 0;
  let earFlop = Math.sin(tSec * 1.8 + phase) * 0.05;
  let tailWag = Math.sin(tSec * 3.2 + phase) * 0.18;
  let torsoPitch = 0;

  let spineWave1 = 0;
  let spineWave2 = 0;
  let caudalYaw = 0;
  let finFlutter = 0;

  const hz = preset.cadenceHz * speed;

  if (preset.archetype === "bird") {
    if (behavior === "soar_circle") {
      const r = spec.orbitRadius ?? 1.8;
      const ang = tSec * 0.65 * speed + phase;
      x = spec.pos[0] + ox * 0.5 + Math.cos(ang) * r;
      z = spec.pos[2] + oz * 0.5 + Math.sin(ang) * r * 0.68;
      // Tangent direction of travel
      const dx = -Math.sin(ang) * r;
      const dz = Math.cos(ang) * r * 0.68;
      yaw = Math.atan2(dx, dz);
      // Natural banking into turn + gentle pitch so underside/wingspan reads clearly from camera
      roll = -0.34;
      pitch = 0.24 + Math.sin(tSec * 1.1 + phase) * 0.08;
      // Mostly dihedral glide with a periodic gentle 2-flap thermal boost
      const thermalWave = Math.sin(tSec * 0.85 + phase);
      if (thermalWave > 0.45) {
        const w = asymmetricWingCycle(tSec * hz * 0.8 + phase);
        wingInnerRot = w.inner * 0.75 + 0.12;
        wingOuterRot = w.outer * 0.75;
        y += w.liftY + Math.sin(ang * 2) * 0.18;
      } else {
        wingInnerRot = 0.24 + Math.sin(tSec * 1.4 + phase) * 0.05; // classic V-dihedral soar
        wingOuterRot = 0.08 + Math.sin(tSec * 1.4 + phase - 0.5) * 0.04;
        y += Math.sin(ang * 2) * 0.18;
      }
      tailPitch = -0.08 + Math.sin(tSec * 1.6 + phase) * 0.05;
    } else if (behavior === "flap_fly") {
      const w = asymmetricWingCycle(tSec * hz + phase);
      wingInnerRot = w.inner;
      wingOuterRot = w.outer;
      y += w.liftY;
      x += Math.sin(yaw) * tSec * 1.35 * speed;
      z += Math.cos(yaw) * tSec * 1.35 * speed;
      pitch = 0.18 + Math.sin(tSec * hz * Math.PI * 2 + phase) * 0.06;
      roll = Math.sin(tSec * 1.3 + phase) * 0.16;
    } else if (behavior === "glide") {
      wingInnerRot = 0.22 + Math.sin(tSec * 1.2 + phase) * 0.04;
      wingOuterRot = 0.06;
      pitch = 0.22;
      roll = Math.sin(tSec * 0.9 + phase) * 0.18;
      y += Math.sin(tSec * 1.1 + phase) * 0.14;
      x += Math.sin(yaw) * tSec * 0.9 * speed;
      z += Math.cos(yaw) * tSec * 0.9 * speed;
    } else if (behavior === "dive") {
      wingInnerRot = -0.35;
      wingOuterRot = -0.75; // swept-back dive tuck
      pitch = 0.65;
      y -= Math.min(2.6, elapsedSec * 1.6 * speed);
      x += Math.sin(yaw) * elapsedSec * 1.2 * speed;
      z += Math.cos(yaw) * elapsedSec * 1.2 * speed;
    } else if (behavior === "startle_burst") {
      // 0..0.16s anticipation wing-tuck, then rapid panic flaps + upward jolt + head jerk
      if (elapsedSec < 0.16) {
        const a = elapsedSec / 0.16;
        wingInnerRot = 0.22 - a * 0.58;
        wingOuterRot = -a * 0.6;
        birdHeadPitch = -a * 0.35;
        pitch = 0.15 - a * 0.2;
      } else {
        const w = asymmetricWingCycle((elapsedSec - 0.16) * hz * 1.9 + phase);
        wingInnerRot = w.inner * 1.18;
        wingOuterRot = w.outer * 1.15;
        const jolt = Math.exp(-(elapsedSec - 0.16) * 2.2) * 0.42;
        y += jolt + w.liftY * 1.4;
        pitch = 0.36 + Math.sin(elapsedSec * 9 + phase) * 0.14;
        roll = Math.sin(elapsedSec * 5.5 + phase) * 0.32;
        birdHeadPitch = 0.32 + Math.sin(elapsedSec * 11) * 0.16;
        tailPitch = 0.28;
      }
    } else if (behavior === "perch_idle" || behavior === "peck") {
      wingInnerRot = -1.18; // folded cleanly at sides
      wingOuterRot = -0.45;
      pitch = -0.15;
      birdHeadPitch = behavior === "peck" ? Math.max(0, Math.sin(tSec * 4.2 + phase)) * 0.65 : Math.sin(tSec * 1.5 + phase) * 0.1;
    }
  } else if (preset.archetype === "quadruped") {
    if (behavior === "sniff_eat") {
      neckPitch = 0.68 + Math.sin(tSec * 3.8 * speed + phase) * 0.16;
      headNod = Math.sin(tSec * 7.6 * speed + phase) * 0.12;
      earFlop = Math.sin(tSec * 3.8 * speed + phase - 0.45) * 0.24; // 2-frame follow-through lag
      tailWag = Math.sin(tSec * 8.5 * speed + phase) * 0.48;
      // Subtle weight-shift step
      legFL = Math.sin(tSec * 1.4 + phase) * 0.08;
      legFR = -legFL;
    } else if (behavior === "walk") {
      const cyc = tSec * hz * Math.PI * 2 + phase;
      legFL = Math.sin(cyc) * 0.42;
      legRR = Math.sin(cyc + Math.PI * 0.5) * 0.42;
      legFR = Math.sin(cyc + Math.PI) * 0.42;
      legRL = Math.sin(cyc + Math.PI * 1.5) * 0.42;
      y += Math.abs(Math.sin(cyc)) * 0.05;
      headNod = Math.sin(cyc * 2) * 0.07;
      earFlop = Math.sin(cyc * 2 - 0.4) * 0.12;
      tailWag = Math.sin(cyc) * 0.22;
      x += Math.sin(yaw) * tSec * 0.85 * speed;
      z += Math.cos(yaw) * tSec * 0.85 * speed;
    } else if (behavior === "trot") {
      const cyc = tSec * hz * 1.55 * Math.PI * 2 + phase;
      legFL = Math.sin(cyc) * 0.62;
      legRR = Math.sin(cyc) * 0.62;
      legFR = -Math.sin(cyc) * 0.62;
      legRL = -Math.sin(cyc) * 0.62;
      y += Math.abs(Math.sin(cyc)) * 0.11;
      headNod = Math.sin(cyc * 2) * 0.1;
      earFlop = Math.sin(cyc * 2 - 0.45) * 0.22;
      tailWag = Math.sin(cyc * 1.5) * 0.28;
      x += Math.sin(yaw) * tSec * 1.55 * speed;
      z += Math.cos(yaw) * tSec * 1.55 * speed;
    } else if (behavior === "gallop" || behavior === "flee") {
      const cyc = tSec * hz * 2.1 * Math.PI * 2 + phase;
      legFL = Math.sin(cyc) * 0.82;
      legFR = Math.sin(cyc + 0.45) * 0.82;
      legRL = Math.sin(cyc + Math.PI) * 0.85;
      legRR = Math.sin(cyc + Math.PI + 0.45) * 0.85;
      torsoPitch = Math.sin(cyc) * 0.16;
      y += Math.max(0, Math.sin(cyc + 0.4)) * 0.22;
      earFlop = -0.25 + Math.sin(cyc - 0.4) * 0.18;
      tailWag = Math.sin(cyc) * 0.35;
      x += Math.sin(yaw) * tSec * 2.4 * speed;
      z += Math.cos(yaw) * tSec * 2.4 * speed;
    } else if (behavior === "sit_pant") {
      torsoPitch = -0.28;
      legRL = 0.85;
      legRR = 0.85;
      neckPitch = -0.15;
      headNod = Math.sin(tSec * 5.2 + phase) * 0.06;
      tailWag = Math.sin(tSec * 6.5 + phase) * 0.45;
    } else if (behavior === "bark_howl") {
      neckPitch = -0.45 + Math.sin(tSec * 4.5 + phase) * 0.12;
      headNod = -0.2 + Math.sin(tSec * 9 + phase) * 0.1;
      earFlop = 0.15;
      tailWag = Math.sin(tSec * 6 + phase) * 0.35;
    } else if (behavior === "rear_up") {
      const lift = Math.min(1, elapsedSec / 0.35);
      torsoPitch = -lift * 0.68;
      legFL = -lift * 0.75 + Math.sin(tSec * 7) * 0.18;
      legFR = -lift * 0.62 - Math.sin(tSec * 7) * 0.18;
      neckPitch = lift * 0.22;
      y += lift * 0.18;
    } else if (behavior === "leap") {
      // Heroic mid-air forward leap along a bounded parabolic arc (never runs off-screen)
      const u = Math.min(1, elapsedSec * 0.95 * speed);
      const arc = 4 * u * (1 - u);
      y += arc * 0.52;
      torsoPitch = -(1 - 2 * u) * 0.36;
      legFL = -0.95 - arc * 0.22;
      legFR = -0.82 - arc * 0.22;
      legRL = 0.85 + arc * 0.2;
      legRR = 0.78 + arc * 0.2;
      neckPitch = -0.18 + u * 0.25;
      earFlop = -0.28;
      tailWag = Math.sin(tSec * 9 + phase) * 0.14;
      x += Math.sin(yaw) * u * 0.95;
      z += Math.cos(yaw) * u * 0.95;
    } else if (behavior === "lie_rest") {
      // Peaceful resting / anesthetized posture: legs folded, head relaxed, eyes softly closed
      torsoPitch = 0.04;
      legFL = -1.28;
      legFR = -1.2;
      legRL = 1.25;
      legRR = 1.25;
      neckPitch = 0.22 + Math.sin(tSec * 1.1 + phase) * 0.03;
      headNod = 0.08;
      earFlop = 0.14;
      tailWag = Math.sin(tSec * 1.2 + phase) * 0.04;
    } else {
      // idle_breathe
      neckPitch = Math.sin(tSec * 1.1 + phase) * 0.08;
      headNod = Math.sin(tSec * 0.8 + phase) * 0.05;
      earFlop = Math.sin(tSec * 2.2 + phase) * 0.09;
      tailWag = Math.sin(tSec * 3.4 + phase) * 0.28;
    }
  } else {
    // Aquatic: traveling sinusoidal spine wave
    const swimFreq = (behavior === "dart" ? hz * 2.2 : hz) * Math.PI * 2;
    spineWave1 = Math.sin(tSec * swimFreq + phase) * 0.18;
    spineWave2 = Math.sin(tSec * swimFreq + phase - 1.05) * 0.28;
    caudalYaw = Math.sin(tSec * swimFreq + phase - 2.1) * 0.46;
    finFlutter = Math.sin(tSec * swimFreq * 0.5 + phase) * 0.22;

    if (behavior === "school_circle") {
      const r = spec.orbitRadius ?? 1.6;
      const ang = tSec * 0.75 * speed + phase;
      x = spec.pos[0] + ox * 0.4 + Math.cos(ang) * r;
      z = spec.pos[2] + oz * 0.4 + Math.sin(ang) * r * 0.75;
      yaw = Math.atan2(-Math.sin(ang) * r, Math.cos(ang) * r * 0.75);
      roll = -0.18;
      y += Math.sin(ang * 2) * 0.12;
    } else if (behavior === "breach_jump") {
      const u = (elapsedSec * 0.55 * speed) % 1;
      const arc = 4 * u * (1 - u); // 0 -> 1 -> 0
      y = spec.pos[1] + oy - 0.5 + arc * 2.4;
      pitch = -(1 - 2 * u) * 0.85; // nose up on ascent, nose down on re-entry
      x += Math.sin(yaw) * elapsedSec * 1.2 * speed;
      z += Math.cos(yaw) * elapsedSec * 1.2 * speed;
    } else {
      const v = behavior === "dart" ? 2.1 : 0.95;
      x += Math.sin(yaw) * tSec * v * speed;
      z += Math.cos(yaw) * tSec * v * speed;
      y += Math.sin(tSec * 1.8 + phase) * 0.09;
    }
  }

  return {
    x,
    y,
    z,
    pitch,
    yaw,
    roll,
    behavior,
    eyeScaleY,
    breathScaleY,
    wingInnerRot,
    wingOuterRot,
    tailPitch,
    birdHeadPitch,
    legFL,
    legFR,
    legRL,
    legRR,
    neckPitch,
    headNod,
    earFlop,
    tailWag,
    torsoPitch,
    spineWave1,
    spineWave2,
    caudalYaw,
    finFlutter,
  };
}

/**
 * Prevents ground animals (quadrupeds / perched birds) from penetrating character legs.
 * Checks both the animal's body center and forward snout/head point against each character's [x, z]
 * footprint and pushes the animal cleanly outside the clearance radius along XZ.
 */
export function avoidCharacterCollisions(
  kin: AnimalKinematicState,
  species: AnimalSpecies,
  scale: number,
  characterFootprints: ReadonlyArray<readonly [number, number]>,
): AnimalKinematicState {
  if (characterFootprints.length === 0) return kin;
  const preset = ANIMAL_PRESETS[species];
  // Flying birds well above ground or swimming aquatic creatures do not collide with standing legs
  if (preset.archetype === "aquatic" || kin.y > 1.2) return kin;

  const sc = Math.max(0.2, scale);
  const bodyClearance = 0.78 + 0.32 * sc;
  const headReach = 0.72 * sc;
  const headClearance = 0.62 + 0.22 * sc;

  let x = kin.x;
  let z = kin.z;

  for (let pass = 0; pass < 2; pass++) {
    for (const [cx, cz] of characterFootprints) {
      // 1. Check body center clearance
      let dx = x - cx;
      let dz = z - cz;
      let dist = Math.hypot(dx, dz);
      if (dist < bodyClearance) {
        if (dist < 1e-4) {
          dx = x >= 0 ? 1 : -1;
          dz = -0.5;
          dist = Math.hypot(dx, dz);
        }
        const push = bodyClearance - dist;
        x += (dx / dist) * push;
        z += (dz / dist) * push;
      }

      // 2. Check forward snout/head tip clearance so an inward-facing head never pokes into a leg
      const hx = x + Math.sin(kin.yaw) * headReach;
      const hz = z + Math.cos(kin.yaw) * headReach;
      const hdx = hx - cx;
      const hdz = hz - cz;
      const hdist = Math.hypot(hdx, hdz);
      if (hdist < headClearance) {
        const push = headClearance - hdist;
        if (hdist > 1e-4) {
          x += (hdx / hdist) * push;
          z += (hdz / hdist) * push;
        } else {
          x -= Math.sin(kin.yaw) * push;
          z -= Math.cos(kin.yaw) * push;
        }
      }
    }
  }

  return x === kin.x && z === kin.z ? kin : { ...kin, x, z };
}

/** Ground-level solid 3D obstacle AABB used to prevent animals from clipping into furniture/props. */
export interface SolidObstacleBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

const ENCLOSING_OR_FLAT_SETPIECE_RE =
  /(cage|pen|corral|gallows|scaffold|dais|platform|stage|sidewalk|curb|road|bridge|deck|rug|carpet|floor|mural|banner|flag)/i;

/** Computes world-space ground obstacle AABBs for solid setPieces (excluding cages/platforms/flat rugs/wall banners). */
export function extractSolidSetPieceBoxes(
  setPieces: ReadonlyArray<{
    name: string;
    pos: readonly [number, number, number];
    rotY?: number;
    scale?: number;
    parts: ReadonlyArray<{
      pos: readonly [number, number, number];
      size: readonly [number, number, number];
      mirrorX?: boolean;
      repeat?: { count: number; step: readonly [number, number, number] };
    }>;
  }>,
): SolidObstacleBox[] {
  const boxes: SolidObstacleBox[] = [];
  for (const sp of setPieces) {
    if (ENCLOSING_OR_FLAT_SETPIECE_RE.test(sp.name) || sp.parts.length === 0) continue;
    const sc = sp.scale ?? 1;
    const ry = sp.rotY ?? 0;
    const cos = Math.cos(ry);
    const sin = Math.sin(ry);
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const pt of sp.parts) {
      const count = pt.repeat?.count ?? 1;
      const step = pt.repeat?.step ?? [0, 0, 0];
      const mirrors = pt.mirrorX ? [1, -1] : [1];
      const hx = Math.abs(pt.size[0]) * 0.5 * sc;
      const hy = Math.abs(pt.size[1]) * 0.5 * sc;
      const hz = Math.abs(pt.size[2]) * 0.5 * sc;
      const rx = hx * Math.abs(cos) + hz * Math.abs(sin);
      const rz = hx * Math.abs(sin) + hz * Math.abs(cos);
      for (const mx of mirrors) {
        for (let k = 0; k < count; k++) {
          const lx = (pt.pos[0] + step[0] * k) * mx * sc;
          const ly = (pt.pos[1] + step[1] * k) * sc;
          const lz = (pt.pos[2] + step[2] * k) * sc;
          const wx = sp.pos[0] + lx * cos + lz * sin;
          const wy = sp.pos[1] + ly;
          const wz = sp.pos[2] - lx * sin + lz * cos;
          if (wx - rx < minX) minX = wx - rx;
          if (wx + rx > maxX) maxX = wx + rx;
          if (wz - rz < minZ) minZ = wz - rz;
          if (wz + rz > maxZ) maxZ = wz + rz;
          if (wy - hy < minY) minY = wy - hy;
          if (wy + hy > maxY) maxY = wy + hy;
        }
      }
    }
    if (minX < maxX && minZ < maxZ && maxY > 0.14) {
      boxes.push({ minX, maxX, minZ, maxZ, minY, maxY });
    }
  }
  return boxes;
}

/**
 * Prevents ground animals (quadrupeds / perched birds) from clipping their body or snout into
 * solid 3D setPieces (cradles, desks, carts, tables, walls). Automatically pushes the animal
 * cleanly outside the obstacle AABB along the shortest separation axis.
 */
export function avoidObstacleCollisions(
  kin: AnimalKinematicState,
  species: AnimalSpecies,
  scale: number,
  obstacles: ReadonlyArray<SolidObstacleBox>,
): AnimalKinematicState {
  if (obstacles.length === 0) return kin;
  const preset = ANIMAL_PRESETS[species];
  if (preset.archetype === "aquatic" || kin.y > 1.2) return kin;

  const sc = Math.max(0.2, scale);
  const bodyR = 0.34 * sc;
  const headReach = 0.86 * sc;
  const headR = 0.16 * sc;
  const fx = Math.sin(kin.yaw);
  const fz = Math.cos(kin.yaw);

  let x = kin.x;
  let z = kin.z;

  const pushCircleOutOfBox = (px: number, pz: number, r: number, b: SolidObstacleBox): [number, number] => {
    const cx = Math.max(b.minX, Math.min(px, b.maxX));
    const cz = Math.max(b.minZ, Math.min(pz, b.maxZ));
    const dx = px - cx;
    const dz = pz - cz;
    const dist = Math.hypot(dx, dz);
    if (dist < 1e-5) {
      // Point is strictly inside box — push out along the shortest axis to nearest face + r
      const toLeft = px - b.minX;
      const toRight = b.maxX - px;
      const toBack = pz - b.minZ;
      const toFront = b.maxZ - pz;
      const m = Math.min(toLeft, toRight, toBack, toFront);
      if (m === toLeft) return [-(toLeft + r), 0];
      if (m === toRight) return [toRight + r, 0];
      if (m === toBack) return [0, -(toBack + r)];
      return [0, toFront + r];
    }
    if (dist < r) {
      const push = r - dist;
      return [(dx / dist) * push, (dz / dist) * push];
    }
    return [0, 0];
  };

  for (let pass = 0; pass < 3; pass++) {
    for (const b of obstacles) {
      // Skip obstacles strictly below the animal (animal standing on top) or hanging high overhead
      if (kin.y >= b.maxY - 0.12 || b.minY >= kin.y + 1.15 * sc) continue;
      // 1. Body center clearance
      const [bx, bz] = pushCircleOutOfBox(x, z, bodyR, b);
      x += bx;
      z += bz;
      // 2. Forward snout/head clearance
      const [hx, hz] = pushCircleOutOfBox(x + fx * headReach, z + fz * headReach, headR, b);
      x += hx;
      z += hz;
    }
  }

  return x === kin.x && z === kin.z ? kin : { ...kin, x, z };
}


/** Specialized equine gait kinematics for `EquineRig` and mounted cavalry riders. */
export type EquineGaitKinematics = {
  legFL: number;
  legFR: number;
  legRL: number;
  legRR: number;
  torsoPitch: number;
  neckPitch: number;
  headNod: number;
  tailSway: number;
  bounceY: number;
};

/**
 * Deterministic asymmetric equine gait solver (stand / trot / gallop).
 * Gallop uses authentic 3-beat lead/trail phase offsets (hind-left -> hind-right + fore-left -> fore-right -> suspension)
 * so horses rock and bound naturally instead of marching symmetrically like dogs.
 */
export function equineGaitKinematics(
  behavior: "stand" | "walk" | "trot" | "gallop" | string,
  tSec: number,
  phaseOffset = 0,
): EquineGaitKinematics {
  if (behavior === "gallop") {
    const ph = tSec * 10.5 + phaseOffset;
    const stride = 0.68;
    return {
      legFL: Math.sin(ph) * stride,
      legFR: Math.sin(ph + 0.55) * stride,
      legRL: Math.sin(ph + Math.PI) * stride * 0.95,
      legRR: Math.sin(ph + Math.PI + 0.5) * stride * 0.95,
      torsoPitch: Math.cos(ph) * 0.11,
      neckPitch: -0.06 + Math.sin(ph - 0.4) * 0.14,
      headNod: Math.cos(ph - 0.3) * 0.1,
      tailSway: Math.sin(ph * 0.7) * 0.22,
      bounceY: Math.max(0, Math.sin(ph * 2 - 0.4)) * 0.09,
    };
  }
  if (behavior === "walk" || behavior === "trot") {
    const hz = behavior === "trot" ? 7.2 : 4.4;
    const amp = behavior === "trot" ? 0.44 : 0.28;
    const ph = tSec * hz + phaseOffset;
    return {
      legFL: Math.sin(ph) * amp,
      legFR: -Math.sin(ph) * amp,
      legRL: -Math.sin(ph) * amp,
      legRR: Math.sin(ph) * amp,
      torsoPitch: Math.cos(ph * 2) * 0.03,
      neckPitch: Math.sin(ph * 2) * 0.05,
      headNod: Math.cos(ph * 2) * 0.04,
      tailSway: Math.sin(ph * 0.8) * 0.12,
      bounceY: Math.abs(Math.sin(ph)) * (behavior === "trot" ? 0.045 : 0.02),
    };
  }
  const ph = tSec * 1.4 + phaseOffset;
  return {
    legFL: 0,
    legFR: 0,
    legRL: 0,
    legRR: 0,
    torsoPitch: 0,
    neckPitch: Math.sin(ph) * 0.04,
    headNod: Math.cos(ph * 0.8) * 0.035,
    tailSway: Math.sin(ph * 1.3) * 0.1,
    bounceY: 0,
  };
}

/** Saddle seat height in unscaled `EquineRig` local units (top of saddle above hooves at y = 0). */
export const EQUINE_SADDLE_Y = 0.86;

export type MountRiderTransform = {
  /** World Y offset to seat the 2D character's hips cleanly in the saddle. */
  riderOffsetY: number;
  /** Synchronized forward/back pitch (rad) matching horse gallop rock. */
  riderPitchZ: number;
  /** Y-axis yaw for the 3D horse matching the rider's facing direction (+X right -> +PI/2, -X left -> -PI/2). */
  horseYaw: number;
};

/** Computes exact rider elevation, pitch coupling, and horse yaw for a mounted 2D character. */
export function mountRiderTransform(
  horseScale: number,
  gait: Pick<EquineGaitKinematics, "bounceY" | "torsoPitch">,
  facingDir: -1 | 1,
): MountRiderTransform {
  const saddleWorldY = EQUINE_SADDLE_Y * horseScale + gait.bounceY * horseScale;
  const riderOffsetY = Math.max(0.15, saddleWorldY - 0.68);
  const riderPitchZ = -facingDir * gait.torsoPitch * 0.65;
  const horseYaw = facingDir >= 0 ? Math.PI / 2 : -Math.PI / 2;
  return { riderOffsetY, riderPitchZ, horseYaw };
}

/**
 * Picks the best matching skeletal animation clip name in Quaternius's animated horse GLB
 * for a given behavior/gait string.
 */
export function selectHorseClipName(behavior: string | undefined, availableNames: string[]): string | null {
  if (availableNames.length === 0) return null;
  const b = (behavior ?? "idle").toLowerCase();
  let preferred: string[];
  if (b === "gallop" || b === "run" || b === "charge" || b === "cavalry_charge" || b === "flee" || b === "sprint") {
    preferred = ["Gallop", "AnimalArmature|Gallop", "Run", "AnimalArmature|Run"];
  } else if (b === "trot" || b === "walk" || b === "pace" || b === "patrol" || b === "prowl") {
    preferred = ["Walk", "AnimalArmature|Walk"];
  } else if (b === "graze" || b === "eat") {
    preferred = ["Eating", "AnimalArmature|Eating"];
  } else if (b === "jump") {
    preferred = ["Gallop_Jump", "AnimalArmature|Gallop_Jump"];
  } else {
    preferred = ["Idle", "AnimalArmature|Idle", "Idle_2"];
  }
  for (const name of preferred) {
    if (availableNames.includes(name)) return name;
  }
  for (const name of preferred) {
    const lower = name.toLowerCase();
    const hit = availableNames.find(n => n.toLowerCase().endsWith(lower));
    if (hit) return hit;
  }
  return availableNames[0] ?? null;
}
