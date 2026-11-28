import { dirname } from "node:path";
import { loadChannelBundle, resolveChannelId } from "../config/channels.js";
import { runCommand } from "../render/ffmpeg.js";
import { runQaGate } from "../qa/validate.js";

const target = process.argv[2];
if (!target) {
  console.error("Usage: npm run qa -- videos/<channel>/<slug> | videos/<channel>/<slug>/<file>.mp4");
  process.exit(3);
}

try {
  const id = resolveChannelId(target.endsWith(".mp4") ? dirname(target) : target);
  console.log(`channel: ${id}`);
  const { styleBible } = loadChannelBundle(id);
  const { report, reportPaths } = await runQaGate(runCommand, target, styleBible);
  for (const c of report.checks) {
    console.log(`[${c.status}] ${c.category} / ${c.name}: ${c.detail}`);
  }
  console.log(`\nQA ${report.passed ? "PASSED" : "FAILED"} — reports written to: ${reportPaths.join(", ")}`);
  process.exit(report.passed ? 0 : 1);
} catch (e) {
  console.error(`QA ERROR: ${(e as Error).message}`);
  process.exit(1);
}
