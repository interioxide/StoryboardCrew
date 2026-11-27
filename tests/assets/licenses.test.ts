import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, expect } from "vitest";
import { appendLicenseEntry, checkAssetsLicensed, formatAttributionBlock, loadLicenseLedger } from "../../src/assets/licenses.js";

test("loads assets/LICENSES.csv and validates licensed assets + wildcard SFX", () => {
  const ledger = loadLicenseLedger("assets/LICENSES.csv");
  expect(ledger.length).toBeGreaterThanOrEqual(4);
  expect(checkAssetsLicensed(["config/rig.json", ".cache/sfx/pop.wav"], ledger)).toEqual([]);
  const missing = checkAssetsLicensed(["assets/props/roman_coin.png"], ledger);
  expect(missing[0]).toMatch(/missing from assets\/LICENSES\.csv/);
});

test("appendLicenseEntry writes and formatAttributionBlock generates clean credits", () => {
  const dir = mkdtempSync(join(tmpdir(), "lic-"));
  const csv = join(dir, "LICENSES.csv");
  appendLicenseEntry(
    { file: "assets/music/theme.mp3", source_url: "https://example.org/theme", license: "CC-BY-4.0", attribution: "Roman Pulse by Studio" },
    csv,
  );
  const ledger = loadLicenseLedger(csv);
  expect(checkAssetsLicensed(["assets/music/theme.mp3"], ledger)).toEqual([]);
  const block = formatAttributionBlock(["assets/music/theme.mp3"], ledger);
  expect(block).toContain("Attributions:");
  expect(block).toContain("Roman Pulse by Studio (CC-BY-4.0)");
});
