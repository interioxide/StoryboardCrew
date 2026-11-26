/** Validate Blender Python scene paths and block unsafe shell/network primitives. */

export function validateBlenderPath(relPath: string): string | null {
  if (!relPath || relPath.startsWith("/") || relPath.includes("..") || relPath.includes("\\")) {
    return `invalid blender script path "${relPath}" (must be relative under scenes/)`;
  }
  if (!relPath.startsWith("scenes/") || !relPath.endsWith(".py")) {
    return `blender script path "${relPath}" must live under scenes/ and end with .py`;
  }
  return null;
}

const UNSAFE_PATTERNS: [RegExp, string][] = [
  [/\bsubprocess\b/, "subprocess is not allowed in Blender scene scripts"],
  [/\bos\.system\b/, "os.system is not allowed in Blender scene scripts"],
  [/\bos\.popen\b/, "os.popen is not allowed in Blender scene scripts"],
  [/\burllib\b|\brequests\b|\bhttp\.client\b|\bsocket\b/, "network modules are not allowed in Blender scene scripts"],
  [/\beval\s*\(|\bexec\s*\(/, "eval/exec is not allowed in Blender scene scripts"],
];

export function validateBlenderModule(source: string): string[] {
  const errs: string[] = [];
  if (!source.trim()) return ["Blender module script is empty"];
  for (const [re, msg] of UNSAFE_PATTERNS) {
    if (re.test(source)) errs.push(msg);
  }
  return errs;
}

export function validateBlenderScript(source: string): string[] {
  const errs: string[] = [];
  if (!source.trim()) return ["Blender scene script is empty"];
  for (const [re, msg] of UNSAFE_PATTERNS) {
    if (re.test(source)) errs.push(msg);
  }
  if (!/\brender_scene\b|\bbpy\.ops\.render\.render\b/.test(source)) {
    errs.push("Blender scene script must call studio.render_scene(...) or bpy.ops.render.render(...)");
  }
  if (!/\bstory\s*\(/.test(source)) {
    errs.push("Blender scene script must call studio.story(beat, shows=[...]) naming what the scene shows");
  }
  return errs;
}
