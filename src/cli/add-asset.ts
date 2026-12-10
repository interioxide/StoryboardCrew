import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { basename, join } from "node:path";
import { appendLicenseEntry } from "../assets/licenses.js";
import { validatePresets } from "../rig/validate.js";

const VALID_CATEGORIES = new Set(["characters", "hands", "props", "models", "backgrounds", "fx", "icons", "sfx", "music"]);
const SAFE_NAME_RE = /^[a-z0-9][a-z0-9._-]*\.[a-z0-9]+$/i;

function argVal(argv: string[], flag: string): string | undefined {
  const i = argv.indexOf(flag);
  return i >= 0 ? argv[i + 1] : undefined;
}

const srcPath = process.argv[2];
const category = argVal(process.argv, "--category") ?? "props";
const era = argVal(process.argv, "--era");
const license = argVal(process.argv, "--license");
const sourceUrl = argVal(process.argv, "--source");
const attribution = argVal(process.argv, "--attribution") ?? "";

if (!srcPath || !license || !sourceUrl || !VALID_CATEGORIES.has(category)) {
  console.error(
    "Usage: npm run add-asset -- <src-file> --category <characters|hands|props|models|backgrounds|fx|icons|sfx|music> [--era <era>] --license <SPDX> --source <url> [--attribution <text>]",
  );
  process.exit(3);
}
if (!existsSync(srcPath)) {
  console.error(`Source file not found: ${srcPath}`);
  process.exit(1);
}
const fileName = basename(srcPath);
if (!SAFE_NAME_RE.test(fileName)) {
  console.error(`Invalid asset filename "${fileName}": use lowercase letters, digits, underscores, hyphens, and extension.`);
  process.exit(1);
}

const destDir = era ? join("assets", category, era) : join("assets", category);
mkdirSync(destDir, { recursive: true });
const destPath = join(destDir, fileName);
if (srcPath !== destPath) copyFileSync(srcPath, destPath);

appendLicenseEntry({
  file: destPath.replace(/\\/g, "/"),
  source_url: sourceUrl,
  license,
  attribution: attribution || `${fileName} (${license})`,
});

if (category === "characters" || category === "hands") {
  const rigErrs = validatePresets();
  if (rigErrs.length) {
    for (const e of rigErrs) console.error(`RIG WARNING: ${e}`);
    process.exit(1);
  }
}

console.log(`Added ${destPath} and recorded license (${license}) in assets/LICENSES.csv`);
