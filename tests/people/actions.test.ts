import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { GESTURE_KINDS } from "../../remotion/lib/gestures.js";
import { bone } from "../../remotion/lib/people/rig.js";
import { withinLimits } from "../../remotion/lib/people/stance.js";
import { EXPRESSIONS, faceWith, movements } from "../../remotion/lib/people/face.js";
import { moodOf, signsOf, sweatAt, tearsAt, type CharacterFx } from "../../remotion/lib/people/effects.js";
import { ActorActionSchema, ActorExpressionSchema, CharacterFxSchema, type ActorAction } from "../../src/script/scriptJson.js";
import { ACTIONS, bodied, faults, poseRig, stanceOf } from "./contact.js";
import { headOf } from "../../remotion/lib/people/stage.js";
import { model } from "./shared.js";

const MAN = bodied("man", {}), BODIES = [MAN, bodied("stocky woman", { gender: "female", build: "stocky", height: 1.55 }), bodied("child", { gender: "male", age: "child", height: 1.2 })];
const TIMES = [0.15, 0.5, 0.9, 1.4, 2.2];
const at = (a: ActorAction, e: number, b = MAN) => poseRig(b.rig, stanceOf(b, a, e));

/** What a script can ask for and 3D people have no performance for. */
const missing = (acts: object, faces: object) => [
  ...ActorActionSchema.options.filter(a => !(a in acts)).map(a => `action ${a}`), ...GESTURE_KINDS.filter(g => !(g in acts)).map(g => `gesture ${g}`), ...ActorExpressionSchema.options.filter(e => !(e in faces)).map(e => `expression ${e}`),
  ...CharacterFxSchema.options.filter(f => f !== "tears" && f !== "sweat_drop" && !signsOf(f as CharacterFx, 0.4, { top: 0.13, wide: 0.1 }, [[0.03, 0]]).length && !Object.values(moodOf(f, 1)).some(v => typeof v === "number" && v > 0)).map(f => `effect ${f}`),
];

describe("3D acting", () => {
  it("covers every action, gesture, expression and effect that a script can name", () => {
    expect(missing(ACTIONS, EXPRESSIONS)).toEqual([]);
  });
  it("names whatever is taken away", () => {
    const { wave, ...acts } = ACTIONS, { happy, ...faces } = EXPRESSIONS; void wave; void happy;
    expect(missing(acts, faces)).toEqual(["action wave", "gesture wave", "expression happy"].filter(m => m !== "gesture wave" || GESTURE_KINDS.includes("wave" as never)));
  });
  it("gives every action a performance of its own", () => {
    const names = ActorActionSchema.options, joints = ["head", "wrist.R", "wrist.L", "finger3-3.R", "finger3-3.L", "lowerarm01.R", "lowerarm01.L", "lowerleg01.R", "lowerleg01.L", "spine01"].map(bone);
    const looks = names.map(a => TIMES.flatMap(e => { const p = at(a, e), h = bone("head"); return [...joints.map(j => p.at[j]!), new THREE.Vector3(0.2, 0, 0).applyQuaternion(p.turn[h]!).add(p.at[h]!)]; })), same: string[] = [];
    const kit = (a: ActorAction) => JSON.stringify([(ACTIONS[a].props ?? []).map(p => p.kind), ACTIONS[a].face ?? ""]);
    for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) if (kit(names[i]!) === kit(names[j]!) && Math.max(...looks[i]!.map((p, k) => p.distanceTo(looks[j]![k]!))) < 0.03) same.push(`${names[i]} = ${names[j]}`);
    // Older names for the same thing.
    expect(same).toEqual(["pointing = point_object", "presenting = present", "celebrating = celebrate", "thinking = think_chin", "holding = hold_prop"]);
  });
  it("keeps hands out of bodies and feet out of the ground, for three builds", () => {
    const bad: string[] = [];
    for (const b of BODIES) for (const a of ActorActionSchema.options) for (const e of TIMES) for (const f of faults(b, at(a, e, b))) if (f.by > 0.055) bad.push(`${b.name} ${a} ${e}: ${f.what} ${(f.by * 100).toFixed(1)} cm`);
    expect(bad).toEqual([]);
  }, 60_000);
  it("keeps every joint within what a body can do", () => {
    for (const a of ActorActionSchema.options) for (const e of TIMES) {
      const s = stanceOf(MAN, a, e), l = withinLimits(s);
      for (const n of ["chest", "head"] as const) l[n].forEach((v, i) => expect(Math.abs(v - s[n][i]!), `${a} ${n} ${e}`).toBeLessThan(0.35));
      const p = poseRig(MAN.rig, s); MAN.rig.parent.forEach((q, i) => { if (q >= 0) expect(Math.abs(p.at[i]!.distanceTo(p.at[q]!) - MAN.rig.head[i]!.distanceTo(MAN.rig.head[q]!)), `${a} ${model.meta.bones[i]!.name}`).toBeLessThan(0.004); });
    }
  }, 60_000);
  it("never jumps from one frame to the next", () => {
    // Fingertips at 12 metres a second; twice what a wave needs. Blows and throws are quicker, as they are in life.
    const quick = new Set(["sword_swing", "throw", "hammer_forge", "punch"]);
    const bad: string[] = [];
    for (const a of ActorActionSchema.options) { let last: THREE.Vector3[] | undefined; for (let f = 0; f < 75; f++) { const p = at(a, f / 30).at; const far = last ? Math.max(...p.map((v, i) => v.distanceTo(last![i]!))) : 0; if (far > (quick.has(a) ? 0.55 : 0.4)) { bad.push(`${a} frame ${f}: ${far.toFixed(2)} m`); break; } last = p; } }
    expect(bad).toEqual([]);
  }, 60_000);
  it("sits on the seat, and lies on the bed, without floating or sinking", () => {
    for (const b of BODIES) {
      for (const a of ActorActionSchema.options.filter(n => ACTIONS[n].family === "seated" && !/squat|kneel|floor|kamayan|pray|meditat|crouch|plant|crawl/.test(n))) {
        const s = stanceOf(b, a, 1.2, false, { seat: 0.6 }), hip = poseRig(b.rig, s).at[bone("upperleg01.R")]!.y; if (hip < 0.3) continue;
        expect(Math.abs(hip - 0.6), `${b.name} ${a}`).toBeLessThan(0.05);
      }
      for (const a of ["lying", "sleeping"] as const) { const p = poseRig(b.rig, stanceOf(b, a, 1.5)), low = Math.min(...["upperleg01.R", "spine03", "head", "foot.R", "foot.L"].map(n => p.at[bone(n)]!.y)); expect(low, `${b.name} ${a}`).toBeGreaterThan(0.03); expect(Math.max(...["upperleg01.R", "lowerleg01.R", "foot.R"].map(n => p.at[bone(n)]!.y)), `${b.name} ${a}`).toBeLessThan(0.24); }
    }
  });
});

it("tells the camera where the head is, in every action", () => {
  const off: string[] = [];
  for (const a of Object.keys(ACTIONS) as ActorAction[]) if (!/seated|resting/.test(ACTIONS[a].family) && a !== "tumble") for (const e of [0.2, 0.5, 0.8, 1.2, 2, 3]) { const h = at(a, e).at[bone("head")]!, [x, y] = headOf(a, e), by = Math.hypot(h.x - x, h.y + 0.06 - y); if (by > 0.42) off.push(`${a} ${e}: ${by.toFixed(2)}`); }
  expect(off).toEqual([]);
});

describe("signs of feeling", () => {
  const eyes = [[-0.032, 0], [0.032, 0]] as const, room = { side: 0.32, top: 0.34 }, crowns = { bare: { top: 0.13, wide: 0.09 }, hat: { top: 0.2, wide: 0.24 } };
  for (const [name, crown] of Object.entries(crowns)) it(`stay in the picture, nearer than the head, and clear of the face: ${name}`, () => {
    for (const fx of CharacterFxSchema.options) for (const t of [0.4, 1, 2.3]) for (const s of signsOf(fx, t, crown, eyes, room)) {
      const [x, y, near] = s.at, [w, h] = [s.size[0] / 2, s.size[1] / 2]; if (fx === "eye_glint" || fx === "rage_glow" || fx === "steam_ears") continue;
      expect(near, fx).toBeGreaterThan(crown.wide); expect(Math.abs(x) + w, fx).toBeLessThan(room.side + 0.03); expect(y + h, fx).toBeLessThan(room.top + 0.001);
      const overFace = Math.abs(x) - w * 0.7 < 0.05 && y - h * 0.7 < 0.04 && y + h * 0.7 > -0.1; expect(overFace, `${fx} ${t} covers the face`).toBe(false);
    }
  });
  it("change the skin or draw a sign, for every effect but tears and sweat, which lie on it", () => { for (const fx of CharacterFxSchema.options) if (!/tears|sweat/.test(fx)) expect(signsOf(fx, 1, crowns.bare, eyes, room).length + Number(JSON.stringify(moodOf(fx, 1)) !== JSON.stringify(moodOf(undefined, 1))), fx).toBeGreaterThan(0); });
});

describe("tears", () => {
  it("swell on the lid, run down a wet cheek and never climb, one cheek after the other", () => {
    expect(tearsAt(0)).toEqual({ red: 0, cheeks: [{ film: 0, drops: [[0, 0], [0, 0]] }, { film: 0, drops: [[0, 0], [0, 0]] }] });
    let last = tearsAt(0);
    for (let f = 1; f < 300; f++) {
      const now = tearsAt(f / 30); expect(now.red).toBeGreaterThanOrEqual(last.red);
      now.cheeks.forEach((c, i) => {
        const was = last.cheeks[i]!; expect(c.film).toBeGreaterThanOrEqual(was.film); expect(c.film).toBeLessThanOrEqual(1);
        c.drops.forEach(([at, size], d) => { const [wasAt, wasSize] = was.drops[d]!; expect(at).toBeLessThanOrEqual(c.film + 1e-9); if (at < wasAt) expect(wasSize, "a tear goes only when it has faded").toBeLessThan(0.1); else expect(at - wasAt).toBeLessThan(0.08); expect(size).toBeLessThanOrEqual(1); });
      });
      last = now;
    }
    expect(tearsAt(0.5).cheeks[1].drops[0]![1]).toBe(0); expect(last.red).toBe(1);
  });
});

describe("sweat", () => {
  it("comes out in beads first, then runs from one temple and later the other", () => {
    expect(sweatAt(0).beads).toBe(0); const soon = sweatAt(0.45); expect(soon.beads).toBeGreaterThan(0.1); expect(soon.temples[0].drops[0]![1]).toBe(0);
    const some = sweatAt(1.2); expect(some.temples[0].drops[0]![1]).toBeGreaterThan(0.5); expect(some.temples[1].drops[0]![1]).toBe(0); expect(sweatAt(9)).toMatchObject({ beads: 1, temples: [{ film: 1 }, { film: 1 }] });
  });
});

describe("expressions", () => {
  it("are made of movements that the model has, within limits, and are all different", () => {
    const seen = new Map<string, string>();
    for (const name of ActorExpressionSchema.options) {
      const m = movements(EXPRESSIONS[name]);
      for (const [k, v] of Object.entries(m)) { expect(model.meta.shapes[`moves/asian/${k}`], `${name}: ${k}`).toBeDefined(); expect(Math.abs(v), `${name}: ${k}`).toBeLessThanOrEqual(1.2); }
      const key = JSON.stringify(Object.entries(m).map(([k, v]) => [k, Math.round(v * 20)]).sort()); expect(seen.get(key), name).toBeUndefined(); seen.set(key, name);
    }
  });
  it("blink fully from any expression, and shut eyes do not close further", () => {
    for (const name of ActorExpressionSchema.options) for (const [k, v] of Object.entries(movements(faceWith(EXPRESSIONS[name], 1)))) expect(Math.abs(v), `${name}: ${k}`).toBeLessThanOrEqual(1.25);
    const shut = movements(faceWith(EXPRESSIONS.eyes_closed, 0)), more = movements(faceWith(EXPRESSIONS.eyes_closed, 1));
    for (const k of Object.keys(shut).filter(n => /eye/.test(n) && /clos/.test(n))) expect(more[k]).toBeCloseTo(shut[k]!, 1);
  });
});
