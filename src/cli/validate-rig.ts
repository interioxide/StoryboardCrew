import { validatePresets } from "../rig/validate.js";

const rigPath = process.argv[2] ?? "config/rig.json";
const errs = validatePresets("config/expressions.yaml", "config/poses.yaml", rigPath);
if (errs.length) {
  for (const e of errs) console.error(`RIG ERROR: ${e}`);
  process.exit(1);
}
console.log(`OK (${rigPath}, config/expressions.yaml, config/poses.yaml)`);
