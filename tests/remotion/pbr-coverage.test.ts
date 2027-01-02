import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, test } from "vitest";

const THREE_DIR = join(process.cwd(), "remotion/three");

/** Files intentionally allowed to instantiate <meshToonMaterial> directly (shared shader/fallback/VFX layers). */
const ALLOW_TOON = new Set([
  "materials.tsx",
  "Water3D.tsx",
  "Crowd3D.tsx",
  "Vfx3D.tsx",
]);

function collectTsx(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...collectTsx(full));
    } else if (entry.endsWith(".tsx")) {
      out.push(full);
    }
  }
  return out;
}

describe("modular 3D PBR material coverage", () => {
  test("no modular 3D object component hardcodes raw <meshToonMaterial> outside the allowlist", () => {
    const offenders: string[] = [];
    for (const file of collectTsx(THREE_DIR)) {
      const rel = relative(THREE_DIR, file).replace(/\\/g, "/");
      if (ALLOW_TOON.has(rel)) continue;
      const src = readFileSync(file, "utf8");
      if (/<meshToonMaterial\b/.test(src)) {
        offenders.push(`remotion/three/${rel}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
