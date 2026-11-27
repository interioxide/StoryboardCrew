import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

let loadedDefault = false;

/**
 * Loads KEY=VALUE pairs from a `.env` file into `process.env` without overwriting
 * variables already set in the shell environment. Zero external dependencies.
 */
export function loadDotEnv(filePath?: string): Record<string, string> {
  const isDefault = filePath === undefined;
  if (isDefault && loadedDefault) return {};
  if (isDefault) loadedDefault = true;

  const target = resolve(filePath ?? ".env");
  if (!existsSync(target)) return {};

  const loaded: Record<string, string> = {};
  const text = readFileSync(target, "utf8");
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const cleaned = line.startsWith("export ") ? line.slice(7).trim() : line;
    const eq = cleaned.indexOf("=");
    if (eq <= 0) continue;
    const key = cleaned.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let val = cleaned.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    } else {
      const hash = val.indexOf(" #");
      if (hash !== -1) val = val.slice(0, hash).trim();
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
      loaded[key] = val;
    }
  }
  return loaded;
}
