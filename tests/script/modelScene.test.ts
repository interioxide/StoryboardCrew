import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { assemble, type Instance } from "../../remotion/lib/model/assemble.js";
import { modelAnnotations } from "../../remotion/lib/model/annotations.js";
import { poseOf } from "../../remotion/lib/model/pose.js";
import { instanceBounds, union } from "../../remotion/lib/model/view.js";
import { scaleNotes } from "../../remotion/lib/engineering/notes.js";
import { layoutLabels, overlaps } from "../../remotion/lib/engineering/labelLayout.js";
import { frameBox, type Vec3 } from "../../remotion/lib/engineering/lens.js";
import { EngineeringNotesSchema } from "../../src/config/engineeringNotes.js";
import { planModel } from "../../src/render/planModel.js";
import { readMachineSheet } from "../../src/script/engineeringChecks.js";
import { modelWarnings, readModelFile } from "../../src/script/modelChecks.js";
import { ScriptJsonSchema } from "../../src/script/scriptJson.js";
import { readFileSync } from "node:fs";

const DIR = "tests/fixtures/model-basic";
const script = ScriptJsonSchema.parse(JSON.parse(readFileSync(`${DIR}/script.json`, "utf8")));
const file = readModelFile(DIR).file!;
const sheet = readMachineSheet(DIR).sheet!;
const words = Array.from({ length: 20 }, (_, i) => ({ startMs: i * 300 }));
const plan = (i: number, view = script.scenes[i]!.scene3d!.model!) => planModel(view, file, sheet, words, 180, 30, false);

function annotate(spec: ReturnType<typeof plan>, minutes: number) {
  const assembly = assemble(spec.data!.model, spec.data!.values);
  const groups = new Map<string, Instance[]>(assembly.instances.map(i => [i.part, [i]]));
  const pose = (i: Instance) => poseOf(assembly.motion[i.id]!, [], { minutes, travel: 0, u: 0.5 }, { axis: i.context.axis, position: i.position });
  return { assembly, ...modelAnnotations(spec.data!.model, assembly, groups, 0, pose, pose) };
}

/** Screen pixels of a model point, from a fixed three-quarter view. */
function projector(spec: ReturnType<typeof plan>) {
  const scale = (spec.displayScale / 1000) * 1.6;
  const extent = annotate(spec, 0).assembly.instances.map(instanceBounds).reduce(union);
  const box = { min: extent.min.map(v => v * scale) as Vec3, max: extent.max.map(v => v * scale) as Vec3 };
  const view = frameBox(box, { fovDeg: 30, aspect: 9 / 16, azimuth: 16, elevation: 9, fill: [0.92, 0.55], centreY: 0.4 });
  const camera = new THREE.PerspectiveCamera(30, 9 / 16, 0.1, 1000);
  camera.position.set(...view.pos);
  camera.lookAt(...view.lookAt);
  camera.updateMatrixWorld();
  return (p: Vec3): [number, number] => {
    const q = new THREE.Vector3(p[0] * scale, p[1] * scale, p[2] * scale).project(camera);
    return [((q.x + 1) / 2) * 1080, ((1 - q.y) / 2) * 1920];
  };
}

describe("a planned model scene", () => {
  it("picks a readable size, speed and grid", () => {
    const spec = plan(0);
    expect(spec.displayScale).toBe(2);
    expect(spec.data!.slowdown).toBeCloseTo(72.5);
    expect(spec.data!.grid).toEqual({ mm: 200, label: "200 mm" });
    expect(spec.data!.texts.speed).toBe("Shaft speed: 1,450 rpm");
    expect(spec.data!.texts.caseWall).toBeUndefined();
  });

  it("words the notes in the channel's language", () => {
    const tagalog = EngineeringNotesSchema.parse(JSON.parse(readFileSync("channels/kahit-ano-tl/channel.json", "utf8")).engineeringNotes);
    const spec = planModel(script.scenes[3]!.scene3d!.model!, file, sheet, words, 180, 30, false, tagalog);
    expect(scaleNotes(spec.displayScale, undefined, spec.data!.notes)).toEqual(["2× ng tunay na laki"]);
    expect(spec.data!.processNotes).toEqual(["72.5× na pinabagal"]);
    expect(tagalog.illustrative).toBe("Paglalarawan lang");
  });

  it("places the labels of real model anchors without overlap", () => {
    for (const i of [0, 1]) {
      const spec = plan(i);
      const notes = annotate(spec, 0.01);
      const screen = projector(spec);
      const requests = spec.labels.map(l => ({ anchor: screen(notes.restAnchor(l.part)), w: 260, h: 56, from: l.atPct ?? 0, to: 1.01 }));
      expect(requests.length).toBeGreaterThan(1);
      const boxes = layoutLabels(requests, { x: 20, y: 360, w: 960, h: 900 }, []);
      boxes.forEach((a, m) => boxes.slice(m + 1).forEach(b => expect(overlaps(a, b)).toBe(false)));
    }
  });

  it("draws arrows for turning parts and dimensions for sized ones", () => {
    const notes = annotate(plan(0), 0.01);
    expect(notes.arrow("torque", "wheel")).toHaveLength(25);
    expect(notes.arrow("torque", "base")).toBeNull();
    expect(notes.arrow("force", "wheel")).toBeNull();
    const across = notes.dimension("caseDiameter")!;
    expect(Math.abs(across.points[1]![1] - across.points[0]![1])).toBeCloseTo(180);
  });
});

describe("still model scenes", () => {
  const still = { ...file, models: { demo: { ...file.models.demo!, drives: [] } } };
  const long = script.scenes[1]!;
  it("warns about a model too heavy to render, naming its most numerous parts", () => {
    const parts = file.models.demo!.parts.map(p => (p.id === "bolt" ? { ...p, repeat: 2000 } : p));
    const heavy = { ...file, models: { demo: { ...file.models.demo!, parts } } };
    expect(modelWarnings([long], { file: heavy }, 2.75)[0]).toContain("most numerous are bolt (2000)");
  });

  it("warns only when nothing but the camera moves", () => {
    expect(modelWarnings([long], { file }, 2.75)).toEqual([]);
    expect(modelWarnings([long], { file: still }, 2.75)[0]).toContain("nothing but the camera moves");
  });
});
