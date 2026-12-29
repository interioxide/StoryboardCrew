/** Camera moves round a model on its stage. Every one keeps the whole model framed and its labels readable. Pure. */
/** The scene camera that asks for each move. */
export const STAGE_CAMERAS = {
  "orbit-right": "orbit", "orbit-left": "counter-orbit", "dolly-in": "push", "close-up-push": "push", "dolly-out": "reveal",
  "pull-back-reveal": "reveal", "crane-up": "rise", "high-angle": "descend", "low-angle-push": "hero",
} as const;
export type StageMove = (typeof STAGE_CAMERAS)[keyof typeof STAGE_CAMERAS];

/** The move a scene's camera asks for, or none: the stage then swings slowly. */
export const stageMove = (camera: string): StageMove | undefined => (STAGE_CAMERAS as Record<string, StageMove>)[camera];

/** Degrees added to the stage's own angle, how much of the frame is filled (1 at most), and lean. */
export type StageFlight = { azimuth: number; elevation: number; closer: number; roll: number };

const smooth = (n: number) => { const x = Math.min(1, Math.max(0, n)); return x * x * x * (x * (6 * x - 15) + 10); };
/** Mostly even, so the picture is never still at either end. */
const glide = (t: number) => t + (smooth(t) - t) * 0.6;
const from = (a: number, b: number, k: number) => a + (b - a) * k;

const FLIGHTS: Record<StageMove, (k: number) => StageFlight> = {
  orbit: k => ({ azimuth: from(-26, 20, k), elevation: from(7, 0, k), closer: from(0.9, 1, k), roll: from(-1.4, 0.4, k) }),
  "counter-orbit": k => ({ azimuth: from(22, -24, k), elevation: from(-2, 6, k), closer: from(0.9, 1, k), roll: from(1.4, -0.4, k) }),
  push: k => ({ azimuth: from(-13, 5, k), elevation: from(8, 0, k), closer: from(0.66, 1, k), roll: from(1.2, 0, k) }),
  reveal: k => ({ azimuth: from(-12, 14, k), elevation: from(-4, 9, k), closer: from(1, 0.78, k), roll: 0 }),
  rise: k => ({ azimuth: from(-15, 7, k), elevation: from(-7, 8, k), closer: from(0.9, 0.98, k), roll: from(-1.4, 0, k) }),
  descend: k => ({ azimuth: from(15, -6, k), elevation: from(24, 0, k), closer: from(0.76, 1, k), roll: from(1.6, 0, k) }),
  hero: k => ({ azimuth: from(18, -9, k), elevation: from(-8, -4, k), closer: from(0.82, 1, k), roll: from(1.8, -0.6, k) }),
};

/** `swing` below 1 keeps the camera nearer the front, for cut faces, flat drawings and long models, which read badly from the side. */
export function stageFlight(move: StageMove, t: number, swing = 1): StageFlight {
  const f = FLIGHTS[move](glide(Math.min(1, Math.max(0, t))));
  return { ...f, azimuth: f.azimuth * swing, elevation: f.elevation * swing };
}
