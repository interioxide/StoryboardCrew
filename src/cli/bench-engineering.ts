/**
 * npm run bench:engineering — renders the set-piece benchmark scene (the baseline) and the engineering scene in one
 * run and reports the time per frame of the second against the first (fails over 2×). Offline.
 *
 * The two are timed alternately, twice each, so drift in machine load cancels out. The run also fails when the two
 * baseline timings differ by more than 10%, because the ratio cannot be trusted then.
 */
import { createFrameBench } from "../render/benchFrames.js";

const MAX_RATIO = 2;
const MAX_BASELINE_SPREAD = 0.1;
const BASELINE = "tests/fixtures/bench-set-pieces";
const ENGINEERING = "tests/fixtures/bench-engineering";

async function main(): Promise<number> {
  const time = await createFrameBench();
  const base: number[] = [];
  const eng: number[] = [];
  for (let i = 0; i < 2; i++) {
    base.push(await time(BASELINE));
    eng.push(await time(ENGINEERING));
  }
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  const spread = Math.abs(base[0]! - base[1]!) / mean(base);
  const ratio = mean(eng) / mean(base);
  console.log(`bench: baseline ${base.map(v => v.toFixed(1)).join(" / ")} ms/frame (spread ${(spread * 100).toFixed(1)}%)`);
  console.log(`bench: engineering ${eng.map(v => v.toFixed(1)).join(" / ")} ms/frame`);
  console.log(`bench: ${ratio.toFixed(2)}× the baseline (limit ${MAX_RATIO}×)`);
  if (spread > MAX_BASELINE_SPREAD) {
    console.error("bench: baseline runs differ by more than 10%; close other work and run again");
    return 1;
  }
  return ratio <= MAX_RATIO ? 0 : 1;
}

main().then(code => process.exit(code), e => { console.error(e); process.exit(1); });
