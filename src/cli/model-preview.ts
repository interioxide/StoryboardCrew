/**
 * npm run model-preview -- <video folder | ready-made name> [--model <name>] [--out <dir>]
 * A contact sheet of one model from several sides, then with its part names, cut open and taken apart, before any
 * script scene exists. Prints what validation would reject. Offline.
 */
import { copyFileSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { partKind } from "../../remotion/lib/model/registry.js";
import { runCommand } from "../render/ffmpeg.js";
import { readMachineSheet } from "../script/engineeringChecks.js";
import { modelErrors, readModelFile } from "../script/modelChecks.js";
import { readReadyMade, readyMadeNames } from "../script/modelLibrary.js";
import { ModelViewSchema } from "../script/scriptJson.js";
import { main as checkScenes } from "./check-scenes.js";

const USAGE = "Usage: npm run model-preview -- <video folder | ready-made name> [--model <name>] [--out <dir>]";
/** Parts named per view: more would cover the model. */
const NAMES_PER_VIEW = 4;

/** The views of one model: four sides, every part named, then a cut and an exploded view. */
export function previewViews(name: string, parts: string[], sectioned: string[] = parts) {
  const named = Array.from({ length: Math.ceil(parts.length / NAMES_PER_VIEW) }, (_, i) => parts.slice(i * NAMES_PER_VIEW, (i + 1) * NAMES_PER_VIEW));
  return [
    ...[-60, -20, 25, 70].map(azimuth => ({ name, azimuth })),
    ...named.map(ids => ({ name, labels: ids.map(id => ({ part: id, text: id, atPct: 0 })) })),
    { name, cut: { parts: sectioned, atPct: 0 } },
    // Held still: a turning model cannot come apart.
    { name, explode: { parts, atPct: 0 }, motion: { holdAtPct: 0 } },
  ];
}

function previewScript(views: object[]) {
  const line = "Model preview.";
  return {
    version: 1, slug: "model-preview", topic: "Model preview", format: "short-9x16", targetDurationSeconds: 60,
    presentation: "cinematic", voice: "am_fenrir", hook: { text: line, measuredSeconds: 1 }, narrationSeconds: views.length * 4,
    metadata: { title: "Model preview", description: "Model preview", hashtags: ["#shorts"], thumbnailText: "Preview", heroSceneId: "v1" },
    scenes: views.map((model, i) => ({
      id: `v${i + 1}`, role: i ? "body" : "hook", narration: line, template: "full_cutaway", pose: "surprised",
      templateProps: { label: "Model", title: "Preview" }, onScreenText: ["Model"], characters: [], sources: [],
      scene3d: { enclosure: { type: "engineering" }, lighting: "day", model },
    })),
  };
}

export async function main(argv: string[]): Promise<number> {
  const valueOf = (flag: string) => (argv.includes(flag) ? argv[argv.indexOf(flag) + 1] : undefined);
  const target = argv.find((a, i) => !a.startsWith("--") && !argv[i - 1]?.startsWith("--"));
  if (!target) { console.error(USAGE); return 3; }

  const dir = mkdtempSync(join(tmpdir(), "model-preview-"));
  if (readyMadeNames().includes(target)) {
    writeFileSync(join(dir, "model.json"), JSON.stringify({ version: 1, models: { [target]: { use: target } } }));
    writeFileSync(join(dir, "machine-sheet.json"), JSON.stringify(readReadyMade(target).example));
  } else {
    if (!existsSync(join(target, "model.json"))) { console.error(`${target}: no model.json, and not a ready-made model (${readyMadeNames().join(", ")})`); return 3; }
    for (const f of ["model.json", "machine-sheet.json"]) if (existsSync(join(target, f))) copyFileSync(join(target, f), join(dir, f));
  }

  const read = readModelFile(dir);
  const name = valueOf("--model") ?? Object.keys(read.file?.models ?? {})[0];
  const model = name ? read.file?.models[name] : undefined;
  if (!name || !model) { console.error(read.error ?? `there is no model "${name}" (there are: ${Object.keys(read.file?.models ?? {}).join(", ")})`); return 1; }

  // Rods and bolts are left whole by section drawings.
  const sectioned = model.parts.filter(p => !partKind(p.kind)?.whole).map(p => p.id);
  const views = previewViews(name, model.parts.map(p => p.id), sectioned.length ? sectioned : model.parts.map(p => p.id));
  const sheet = readMachineSheet(dir);
  // Sourcing is judged on the video, not here: every listed source counts as read.
  const research = existsSync(join(dir, "machine-sheet.json")) ? readFileSync(join(dir, "machine-sheet.json"), "utf8") : "";
  const errors = modelErrors([{ id: "preview", scene3d: { model: ModelViewSchema.parse({ name }) } }], read, sheet, research);
  for (const e of errors) console.log(`error: ${e}`);

  const out = resolve(valueOf("--out") ?? join(dir, "out"));
  writeFileSync(join(dir, "script.json"), JSON.stringify(previewScript(views)));
  const code = await checkScenes([join(dir, "script.json"), "--sheet", "--frames", "0.6", "--out", out], {
    run: runCommand, log: s => console.log(s), err: s => console.error(s),
  }).catch((e: Error) => { console.error(`${basename(target)}: cannot be drawn: ${e.message}`); return 1; });
  return errors.length ? 1 : code;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main(process.argv.slice(2)).then(code => process.exit(code));
}
