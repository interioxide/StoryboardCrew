import { resolveAutoCameras } from "../src/script/autoCamera.js";
import { type Camera3d, Scene3dSchema, ScriptJsonSchema, type ScriptJson } from "../src/script/scriptJson.js";

/** Parses a script and settles its cameras, as every command does before planning. */
export const parseScript = (raw: unknown): ScriptJson => resolveAutoCameras(ScriptJsonSchema.parse(raw)).script;

/** Parses one scene on its own; without a camera it gets the plain push. */
export const parseScene3d = (raw: unknown) => {
  const s = Scene3dSchema.parse(raw);
  return { ...s, camera: (s.camera === "auto" ? "dolly-in" : s.camera) as Camera3d };
};
