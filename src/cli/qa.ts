import { loadStyleBible } from "../config/styleBible.js";
import { runCommand } from "../render/ffmpeg.js";
import { runQaGate } from "../qa/validate.js";

const target = process.argv[2];
if (!target) {
  console.error("Usage: npm run qa -- videos/<slug> | videos/<slug>/<file>.mp4");
  process.exit(3);
}

try {
  const styleBible = loadStyleBible("channels/wizzy-en/style_bible.yaml");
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
