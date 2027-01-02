/**
 * npm run bench:engineering — renders the set-piece benchmark scene (the baseline), the engine, a 500-part model, the jet engine, the electric motor, a shaking tower, an erupting volcano and a sky of nine firework bursts in one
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
/** A model with 500 repeated parts, a cut and labels. */
const MODEL = "tests/fixtures/bench-model";
/** The heaviest ready-made model: rows of curved blades, cut open, with flow. */
const TURBOFAN = "tests/fixtures/mech-turbofan";
/** The heaviest electrical model: coils, magnets and field lines, with current and power moving. */
const MOTOR = "tests/fixtures/elec-motor";
/** The heaviest civil model: forty storeys whose solids are bent again for every frame of shaking. */
const TOWER = "tests/fixtures/civil-quake";
/** An erupting stratovolcano: the most moving pieces of any geology block. */
const VOLCANO = "tests/fixtures/geo-v-strato";
/** Nine firework bursts at once: over two thousand trails, their smoke and their light. */
const FIREWORKS = "tests/fixtures/bench-fireworks";

async function main(): Promise<number> {
  const time = await createFrameBench();
  const base: number[] = [];
  const eng: number[] = [];
  const model: number[] = [];
  const jet: number[] = [];
  const motor: number[] = [];
  const tower: number[] = [];
  const volcano: number[] = [];
  const fireworks: number[] = [];
  for (let i = 0; i < 2; i++) {
    base.push(await time(BASELINE));
    eng.push(await time(ENGINEERING));
    model.push(await time(MODEL));
    jet.push(await time(TURBOFAN));
    motor.push(await time(MOTOR));
    tower.push(await time(TOWER));
    volcano.push(await time(VOLCANO));
    fireworks.push(await time(FIREWORKS));
  }
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  const spread = Math.abs(base[0]! - base[1]!) / mean(base);
  const ratio = mean(eng) / mean(base);
  console.log(`bench: baseline ${base.map(v => v.toFixed(1)).join(" / ")} ms/frame (spread ${(spread * 100).toFixed(1)}%)`);
  console.log(`bench: engineering ${eng.map(v => v.toFixed(1)).join(" / ")} ms/frame`);
  console.log(`bench: ${ratio.toFixed(2)}× the baseline (limit ${MAX_RATIO}×)`);
  const modelRatio = mean(model) / mean(base);
  console.log(`bench: 500-part model ${model.map(v => v.toFixed(1)).join(" / ")} ms/frame`);
  console.log(`bench: ${modelRatio.toFixed(2)}× the baseline (limit ${MAX_RATIO}×)`);
  const jetRatio = mean(jet) / mean(base);
  console.log(`bench: jet engine ${jet.map(v => v.toFixed(1)).join(" / ")} ms/frame`);
  console.log(`bench: ${jetRatio.toFixed(2)}× the baseline (limit ${MAX_RATIO}×)`);
  const motorRatio = mean(motor) / mean(base);
  console.log(`bench: electric motor ${motor.map(v => v.toFixed(1)).join(" / ")} ms/frame`);
  console.log(`bench: ${motorRatio.toFixed(2)}× the baseline (limit ${MAX_RATIO}×)`);
  const towerRatio = mean(tower) / mean(base);
  console.log(`bench: shaking tower ${tower.map(v => v.toFixed(1)).join(" / ")} ms/frame`);
  console.log(`bench: ${towerRatio.toFixed(2)}× the baseline (limit ${MAX_RATIO}×)`);
  const volcanoRatio = mean(volcano) / mean(base);
  console.log(`bench: erupting volcano ${volcano.map(v => v.toFixed(1)).join(" / ")} ms/frame`);
  console.log(`bench: ${volcanoRatio.toFixed(2)}× the baseline (limit ${MAX_RATIO}×)`);
  const fireworksRatio = mean(fireworks) / mean(base);
  console.log(`bench: nine firework bursts ${fireworks.map(v => v.toFixed(1)).join(" / ")} ms/frame`);
  console.log(`bench: ${fireworksRatio.toFixed(2)}× the baseline (limit ${MAX_RATIO}×)`);
  if (spread > MAX_BASELINE_SPREAD) {
    console.error("bench: baseline runs differ by more than 10%; close other work and run again");
    return 1;
  }
  return Math.max(ratio, modelRatio, jetRatio, motorRatio, towerRatio, volcanoRatio, fireworksRatio) <= MAX_RATIO ? 0 : 1;
}

main().then(code => process.exit(code), e => { console.error(e); process.exit(1); });
