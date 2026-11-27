import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";

export type LicenseEntry = {
  file: string;
  source_url: string;
  license: string;
  attribution: string;
};

const HEADER = "file,source_url,license,attribution";

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

const csvCell = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

export function loadLicenseLedger(path = "assets/LICENSES.csv"): LicenseEntry[] {
  if (!existsSync(path)) return [];
  const lines = readFileSync(path, "utf8").split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length <= 1) return [];
  return lines.slice(1).map(l => {
    const [file = "", source_url = "", license = "", attribution = ""] = parseCsvLine(l);
    return { file, source_url, license, attribution };
  }).filter(e => Boolean(e.file));
}

function matchesEntry(assetPath: string, entryFile: string): boolean {
  const normA = assetPath.replace(/\\/g, "/");
  const normE = entryFile.replace(/\\/g, "/");
  if (normE === normA) return true;
  if (normE.endsWith("/*")) return normA.startsWith(normE.slice(0, -1));
  return false;
}

/** Verifies every referenced asset path has a license entry with non-empty license & source_url. */
export function checkAssetsLicensed(assetPaths: string[], ledger: LicenseEntry[]): string[] {
  const errs: string[] = [];
  for (const p of assetPaths) {
    const entry = ledger.find(e => matchesEntry(p, e.file));
    if (!entry) {
      errs.push(`asset "${p}" is missing from assets/LICENSES.csv`);
    } else if (!entry.license || !entry.source_url) {
      errs.push(`asset "${p}" in assets/LICENSES.csv must have both license and source_url`);
    }
  }
  return errs;
}

/** Auto-generates the video description attribution block from used assets in the ledger. */
export function formatAttributionBlock(assetPaths: string[], ledger: LicenseEntry[]): string {
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const p of assetPaths) {
    const entry = ledger.find(e => matchesEntry(p, e.file));
    if (!entry) continue;
    const key = `${entry.license}|${entry.attribution}|${entry.source_url}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const label = entry.attribution || entry.file;
    lines.push(`- ${label} (${entry.license}) — ${entry.source_url}`);
  }
  return lines.length ? `Attributions:\n${lines.join("\n")}` : "";
}

/** Appends a validated asset entry to assets/LICENSES.csv. */
export function appendLicenseEntry(entry: LicenseEntry, path = "assets/LICENSES.csv"): void {
  if (!entry.file || !entry.license || !entry.source_url) {
    throw new Error("License entry requires file, license, and source_url");
  }
  if (!existsSync(path)) {
    writeFileSync(path, `${HEADER}\n`);
  }
  const existing = loadLicenseLedger(path);
  if (existing.some(e => e.file === entry.file)) return;
  const row = [entry.file, entry.source_url, entry.license, entry.attribution || entry.file].map(csvCell).join(",");
  appendFileSync(path, `${row}\n`);
}
