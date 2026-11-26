import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { resolveBlenderBin } from "../render/blender.js";
import { runCommand, type Run } from "../render/ffmpeg.js";

export type ModelCatalogEntry = {
  id: string;
  file: string;
  kind: "character" | "prop";
  defaultHeight: number;
  actions: string[];
};

const MODELS_DIR = resolve("assets/blender/models");
const EXTS = new Set([".glb", ".gltf", ".fbx"]);

const INSPECT_PY = `
import bpy, json, os, sys
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
path = argv[0]
bpy.ops.wm.read_factory_settings(use_empty=True)
ext = os.path.splitext(path)[1].lower()
if ext in (".glb", ".gltf"):
    bpy.ops.import_scene.gltf(filepath=path)
elif ext == ".fbx":
    bpy.ops.import_scene.fbx(filepath=path)
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
z_min, z_max = 1e9, -1e9
has_armature = False
for o in bpy.data.objects:
    if o.type == "ARMATURE":
        has_armature = True
    if o.type == "MESH":
        ev = o.evaluated_get(dg)
        for c in ev.bound_box:
            w = ev.matrix_world @ Vector(c)
            z_min = min(z_min, w.z)
            z_max = max(z_max, w.z)
height = round(max(0.1, z_max - z_min), 3) if z_max > z_min else 1.7
actions = sorted({a.name for a in bpy.data.actions})
print("CATALOG_JSON:" + json.dumps({"kind": "character" if has_armature else "prop", "defaultHeight": height, "actions": actions}))
`;

export function toModelId(filename: string): string {
  return basename(filename, extname(filename))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function buildModelCatalog(
  modelsDir = MODELS_DIR,
  run: Run = runCommand,
  blenderBin = resolveBlenderBin(),
): Promise<{ models: ModelCatalogEntry[] }> {
  mkdirSync(modelsDir, { recursive: true });
  const files = readdirSync(modelsDir)
    .filter(f => EXTS.has(extname(f).toLowerCase()))
    .sort();
  const models: ModelCatalogEntry[] = [];
  for (const file of files) {
    const full = join(modelsDir, file);
    const res = await run(blenderBin, [
      "--background", "--factory-startup", "--python-exit-code", "1",
      "--python-expr", INSPECT_PY, "--", full,
    ]);
    let kind: "character" | "prop" = "prop";
    let defaultHeight = 1.7;
    let actions: string[] = [];
    const line = (res.stdout ?? "").split("\n").find(l => l.startsWith("CATALOG_JSON:"));
    if (res.code === 0 && line) {
      const parsed = JSON.parse(line.slice("CATALOG_JSON:".length)) as Partial<ModelCatalogEntry>;
      if (parsed.kind === "character" || parsed.kind === "prop") kind = parsed.kind;
      if (typeof parsed.defaultHeight === "number" && parsed.defaultHeight > 0) defaultHeight = parsed.defaultHeight;
      if (Array.isArray(parsed.actions)) actions = parsed.actions.filter((a): a is string => typeof a === "string");
    }
    models.push({ id: toModelId(file), file, kind, defaultHeight, actions });
  }
  const catalog = { models };
  writeFileSync(join(modelsDir, "catalog.json"), JSON.stringify(catalog, null, 2) + "\n");
  return catalog;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  if (!existsSync(MODELS_DIR)) mkdirSync(MODELS_DIR, { recursive: true });
  buildModelCatalog().then(cat => {
    console.log(`catalog: ${cat.models.length} model(s) indexed in assets/blender/models/catalog.json`);
    for (const m of cat.models) {
      console.log(`  - ${m.id} (${m.kind}, ${m.defaultHeight}m, actions: ${m.actions.join(", ") || "none"})`);
    }
  });
}
