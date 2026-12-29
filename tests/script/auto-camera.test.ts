import { describe, expect, it, test } from "vitest";
import { readFileSync } from "node:fs";
import { resolveAutoCameras } from "../../src/script/autoCamera.js";
import { DRONE_CAMERAS, ORBIT_CAMERAS, WIDE_ORBITS } from "../../src/script/cameraRules.js";
import { sceneWarnings } from "../../src/script/checks.js";
import { ScriptJsonSchema, Shot3dSchema } from "../../src/script/scriptJson.js";
import { buildPlan } from "../../src/render/plan.js";
import { DEFAULT_STYLE } from "../../src/config/style.js";
import { alignWords } from "../../src/render/align.js";

type Raw = Record<string, unknown>;
const RULES = { max_move_kinds_per_video: 6, impact_moves: ["crash-zoom", "impact-shake", "whip-pan"] };
const base = (): Raw => JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
const who = (extra: Raw = {}): Raw => ({ id: "ana", role: "citizen", x: 0, z: 1, ...extra });
const PLAIN = { ground: { kind: "sand" } }, ROOM = { enclosure: { type: "room" } };

type SceneIn = { role?: string; s3?: Raw; cast?: Raw[] } & Raw;
const script = (scenes: SceneIn[], extra: Raw = {}) => {
  const { cutout: _c, geoMap: _g, ...shell } = (base().scenes as Raw[])[1]!;
  return {
    ...base(), ...extra,
    scenes: scenes.map(({ s3, cast, ...rest }, i) => ({ ...shell, id: `s${i + 1}`, role: "body", narration: "They stood there for a while and waited.", scene3d: { ...PLAIN, ...s3 }, characters: cast ?? [who()], ...rest })),
  };
};
const run = (scenes: SceneIn[], rules = RULES) => resolveAutoCameras(ScriptJsonSchema.parse(script(scenes)), rules);
const cams = (scenes: SceneIn[], rules = RULES) => run(scenes, rules).script.scenes.map(s => s.scene3d!.camera);

describe("schema", () => {
  it("treats a missing camera as auto, and keeps auto out of cuts", () => {
    const parse = (s3: Raw) => ScriptJsonSchema.parse(script([{ s3 }])).scenes[0]!.scene3d!.camera;
    expect(parse({})).toBe("auto");
    expect(parse({ camera: "auto" })).toBe("auto");
    expect(parse({ camera: "high-angle" })).toBe("high-angle");
    expect(Shot3dSchema.safeParse({ atPct: 0.5, camera: "auto" }).success).toBe(false);
  });
});

describe("story rules", () => {
  const cases: [string, SceneIn, string[]][] = [
    ["grief", { cast: [who({ expression: "sad" })], transition: "color_drain" }, ["close-up-push"]],
    ["fear", { cast: [who({ expression: "terrified" })] }, ["close-up-push"]],
    ["travel", { cast: [who({ x: -3, moveTo: [3, 1] })] }, ["side-track", "follow-actor"]],
    ["battle", { s3: { battlefield: {} } }, ["diagonal-sweep"]],
    ["crowd", { s3: { crowd: [{ pos: [0, -6], rows: 4, cols: 8 }] } }, ["drone-reveal"]],
    ["huge ship", { s3: { props: [{ type: "warship", x: 0, z: -9 }] } }, ["drone-reveal"]],
    ["triumph", { cast: [who({ action: "celebrate" })] }, ["low-angle-push"]],
    ["argument", { cast: [who({ x: -1.5, action: "argue" }), who({ id: "ben", x: 1.5 })] }, ["over-the-shoulder"]],
    ["face-off", { cast: [who({ x: -1.5, facing: "front-right" }), who({ id: "ben", x: 1.5, facing: "front-left" })] }, ["over-the-shoulder"]],
    ["dark", { s3: { lighting: "noir" } }, ["arc-push"]],
    ["nothing special", {}, ["dolly-arc-settle"]],
    ["hook", { role: "hook" }, ["close-up-push"]],
    ["outro", { role: "outro" }, ["dolly-out"]],
    ["hook with no one in it", { role: "hook", cast: [] }, ["low-angle-push"]],
  ];
  it.each(cases)("%s", (_name, scene, expected) => {
    const r = run([scene]);
    expect(expected).toContain(r.script.scenes[0]!.scene3d!.camera);
    expect(r.choices).toEqual([{ sceneId: "s1", camera: r.script.scenes[0]!.scene3d!.camera, reason: expect.stringMatching(/\w/) }]);
  });

  it("aims at the person speaking", () => {
    const s = run([{ cast: [who(), who({ id: "ben", x: 2.6, speaking: true, expression: "sad" })] }]).script.scenes[0]!.scene3d!;
    expect(s).toMatchObject({ camera: "close-up-push", followTarget: "ben" });
  });

  it("aims at a fighter on a battlefield, never at the empty ground between the armies", () => {
    const cast = [who({ x: -3, faction: "ally" }), who({ id: "ben", role: "soldier", x: 3, faction: "enemy" })];
    for (const s of run([{ s3: { battlefield: {} }, cast }, { s3: { battlefield: {} }, cast }, { s3: { battlefield: {} }, cast, continuesShot: true }]).script.scenes)
      expect(s.scene3d!.followTarget).toBe("ana");
  });

  it("reads the feeling a character carries over", () => {
    const r = cams([{ s3: { camera: "high-angle" }, cast: [who({ expression: "sad" })] }, { cast: [who({ continues: true })] }]);
    expect(r[1]).toBe("close-up-push");
  });
});

describe("what the script sets stays", () => {
  it("keeps an explicit plain push, shot size and target", () => {
    expect(cams([{ s3: { camera: "dolly-in" }, cast: [who({ expression: "sad" })] }])).toEqual(["dolly-in"]);
    const s = run([{ s3: { shot: "MS", followTarget: "ben" }, cast: [who({ expression: "sad" }), who({ id: "ben", x: 2.6, expression: "sad" })] }]).script.scenes[0]!.scene3d!;
    expect(s).toMatchObject({ shot: "MS", followTarget: "ben" });
    expect(s.camera).not.toBe("dolly-in");
  });

  it("returns a fully scripted video unchanged", () => {
    const parsed = ScriptJsonSchema.parse(script([{ s3: { camera: "orbit-left" } }, { s3: { camera: "static" } }]));
    expect(resolveAutoCameras(parsed, RULES)).toEqual({ script: parsed, choices: [] });
  });

  it("never re-aims a scripted cut that has no target of its own", () => {
    const cast = [who(), who({ id: "ben", x: 2.6, speaking: true, expression: "sad" })];
    const s = run([{ s3: { shots: [{ atPct: 0.5, camera: "two-shot" }] }, cast }]).script.scenes[0]!.scene3d!;
    expect(s.followTarget).toBeUndefined();
    expect(s.shots).toEqual([{ atPct: 0.5, camera: "two-shot" }]);
  });
});

describe("impact moves", () => {
  const blast = (extra: Raw = {}) => ({ vfx: [{ kind: "explosion", pos: [0, 0, -3], ...extra }] });
  it("uses one only when a blast opens the scene, once per video", () => {
    expect(cams([{ s3: blast({ atWord: 0 }) }])).toEqual(["impact-shake"]);
    expect(RULES.impact_moves).not.toContain(cams([{ s3: blast({ atWord: 5 }) }])[0]);
    const two = cams([{ s3: blast() }, {}, { s3: blast() }]);
    expect(two.filter(c => RULES.impact_moves.includes(c))).toHaveLength(1);
  });
  it("takes the allowed moves from the style bible", () => {
    expect(cams([{ s3: blast() }], { ...RULES, impact_moves: ["whip-pan"] })).toEqual(["whip-pan"]);
    expect(cams([{ s3: blast() }], { ...RULES, impact_moves: [] })).toEqual(["dolly-arc-settle"]);
  });
  it("is not used for anger, and validation accepts the automatic one but not a scripted one", () => {
    expect(RULES.impact_moves).not.toContain(cams([{ cast: [who({ expression: "angry" })] }])[0]);
    const warned = (s3: Raw) => sceneWarnings(script([{ s3 }])).filter(w => /kept for real impacts/.test(w)).length;
    expect(warned(blast())).toBe(0);
    expect(warned({ ...blast(), camera: "impact-shake" })).toBe(1);
  });
});

describe("variety", () => {
  it("doesn't repeat a move between similar neighbours", () => {
    const r = cams(Array.from({ length: 8 }, () => ({ cast: [who({ expression: "sad" })] })));
    r.slice(1).forEach((c, i) => expect(c).not.toBe(r[i]));
  });
  it("stays within the limit on different moves, counting scripted ones", () => {
    const r = cams([
      { s3: { camera: "high-angle" } }, { cast: [who({ expression: "sad" })] }, { s3: { lighting: "noir" } }, { s3: { battlefield: {} } }, {}, { s3: { camera: "two-shot" } },
    ], { ...RULES, max_move_kinds_per_video: 3 });
    expect(new Set(r).size).toBe(3);
  });
  it("passes the flat outdoor check, also next to scripted flat cameras", () => {
    const glad = { cast: [who({ action: "celebrate" })] };
    const r = cams([glad, { s3: { camera: "dolly-in" } }, { s3: { camera: "static" } }]);
    expect(r[0]).not.toBe("low-angle-push");
    const joined = cams([{ s3: { camera: "dolly-in" } }, { continuesShot: true }, { continuesShot: true }]);
    expect(joined).toEqual(["dolly-in", "dolly-in", "dolly-arc-settle"]);
  });
});

describe("suits the set", () => {
  it("stays off aerial and wide moves indoors", () => {
    for (const extra of [{}, { battlefield: {} }, { crowd: [{ pos: [0, -5], rows: 5, cols: 8 }] }, { lighting: "noir" }]) {
      const [c] = cams([{ s3: { ...ROOM, ...extra } }]);
      expect(DRONE_CAMERAS.has(c!) || WIDE_ORBITS.has(c!) || ["crane-up", "raking-bow", "diagonal-sweep"].includes(c!)).toBe(false);
    }
  });
  it("doesn't open the hook from the air", () => {
    expect(DRONE_CAMERAS.has(cams([{ role: "hook", s3: { battlefield: {} } }])[0]!)).toBe(false);
  });
  it("doesn't orbit people standing close together", () => {
    const [c] = cams([{ s3: { lighting: "noir" }, cast: [who(), who({ id: "ben", x: 1.5 })] }]);
    expect(ORBIT_CAMERAS.has(c!)).toBe(false);
  });
  it("adds no camera warnings to scenes with people side-on", () => {
    for (const cast of [[who({ x: -2, facing: "right", action: "argue" }), who({ id: "ben", x: 2, facing: "left" })], [who({ x: -3, moveTo: [3, 1], facing: "right" })], [who({ facing: "left" })]])
      for (const s3 of [{}, ROOM, { lighting: "noir" }])
        expect(sceneWarnings(script([{ s3, cast }])).filter(w => /camera angle|orbit|aerial|frames closely|sightline/.test(w))).toEqual([]);
  });
});

describe("unbroken shots and engineering views", () => {
  it("plays on with the last camera, on the same person", () => {
    const cast = [who(), who({ id: "ben", x: 2.6 })];
    const s = run([{ s3: { camera: "high-angle", shots: [{ atPct: 0.5, camera: "close-up-push", followTarget: "ben" }] }, cast }, { continuesShot: true, cast }]).script.scenes[1]!.scene3d!;
    expect(s).toMatchObject({ camera: "close-up-push", followTarget: "ben" });
  });
  it("uses a steady push when that camera can't play on", () => {
    expect(cams([{ s3: { camera: "drone-reveal" } }, { continuesShot: true }])[1]).toBe("dolly-in");
  });
  it("leaves machines and models on their default", () => {
    for (const f of ["geo-v-cutaway", "bench-engineering"]) {
      const raw = JSON.parse(readFileSync(`tests/fixtures/${f}/script.json`, "utf8"));
      const eng = raw.scenes.filter((s: { scene3d?: Raw }) => s.scene3d && (s.scene3d.machine || s.scene3d.model));
      expect(eng.length).toBeGreaterThan(0);
      eng.forEach((s: { scene3d: Raw }) => delete s.scene3d.camera);
      const r = resolveAutoCameras(ScriptJsonSchema.parse({ ...raw, metadata: raw.metadata ?? base().metadata }), RULES);
      for (const s of r.script.scenes) if (s.scene3d?.machine || s.scene3d?.model) expect(s.scene3d.camera).toBe("dolly-in");
      expect(r.choices.map(c => c.sceneId)).not.toContain(eng[0].id);
    }
  });
});

test("the example in the docs is a valid scene", () => {
  const doc = readFileSync("docs/SCRIPT_SYNTAX.md", "utf8").split("### Automatic camera")[1]!;
  const s3 = JSON.parse(`{${doc.match(/```json\n([\s\S]*?)```/)![1]!}}`).scene3d;
  expect(cams([{ s3, cast: [who({ expression: "sad" })] }])).toEqual(["close-up-push"]);
});

test("the plan opens on the chosen camera whatever the voice timing, and object close-ups start from it", () => {
  const { script: s, choices } = run([
    { cast: [who({ expression: "sad" })] },
    { narration: "He found the old drum there.", s3: { setPieces: [{ name: "war_drum", pos: [2, 0, -2], parts: [{ shape: "cylinder", size: [0.4, 0.6, 0.4], pos: [0, 0.5, 0], color: "#8E2F25" }] }] } },
  ]);
  for (const sec of [2, 6]) {
    const plan = buildPlan(s, DEFAULT_STYLE, s.scenes.map(x => ({ id: x.id, audioSeconds: sec, words: alignWords(x.narration, [], sec * 1000).words })), null);
    expect(plan.scenes.map(x => x.scene3d!.camera)).toEqual(choices.map(c => c.camera));
    expect(plan.scenes[1]!.scene3d!.shots!.map(x => x.camera)).toEqual([choices[1]!.camera, "prop-ecu"]);
    expect(JSON.stringify(plan)).not.toContain('"camera":"auto"');
  }
});
