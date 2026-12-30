/**
 * npm run bench:look — renders the same scenes in the illustrated and the realistic look and compares the time per frame
 * (fails over 2×). The two are timed in turn, twice each, so drift in machine load cancels out. Offline.
 */
import { createFrameBench } from "../render/benchFrames.js";

const MAX_RATIO = 2;
const FIXTURES = ["realistic-look", "realistic-interiors", "realistic-vehicles", "realistic-ships", "realistic-cabins", "realistic-machines", "realistic-rest", "realistic-cosmos", "bench-set-pieces", "bench-model", "mech-turbofan"].map(f => `tests/fixtures/${f}`);

async function main(): Promise<number> {
  const time = await createFrameBench();
  let worst = 0;
  for (const f of FIXTURES) {
    const [drawn, real] = [[], []] as [number[], number[]];
    for (let i = 0; i < 2; i++) {
      drawn.push(await time(f, "illustrated"));
      real.push(await time(f, "realistic"));
    }
    const ratio = (real[0]! + real[1]!) / (drawn[0]! + drawn[1]!);
    worst = Math.max(worst, ratio);
    console.log(`bench: ${f} illustrated ${drawn.map(v => v.toFixed(0)).join(" / ")}, realistic ${real.map(v => v.toFixed(0)).join(" / ")} ms/frame, ${ratio.toFixed(2)}× (limit ${MAX_RATIO}×)`);
  }
  return worst <= MAX_RATIO ? 0 : 1;
}

main().then(code => process.exit(code), e => { console.error(e); process.exit(1); });
