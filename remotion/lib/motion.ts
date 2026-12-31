// No imports: tested from tests/ and used by the Remotion components.

const FIRST_BLINK = 40;
const BLINK_FRAMES = 4;
const interval = (k: number) => 75 + ((k * 37) % 46); // 2.5–4 s at 30 fps

/** Deterministic blinking: 4-frame blinks every 2.5–4 s. */
export function isBlinking(frame: number): boolean {
  if (frame < FIRST_BLINK) return false;
  let start = FIRST_BLINK;
  for (let k = 0; start <= frame; k++) {
    if (frame < start + BLINK_FRAMES) return true;
    start += interval(k);
  }
  return false;
}

export function isTalking(msInScene: number, words: { text?: string; startMs: number; endMs: number }[]): boolean {
  return words.some(w => msInScene >= w.startMs && msInScene <= w.endMs);
}

/** 0 (closed) … 1 (open): a gentle open/close about 4 times a second while talking, between 30 % and 70 % open. */
export function mouthOpen(frame: number, talking: boolean): number {
  if (!talking) return 0;
  return 0.5 - 0.2 * Math.cos((frame * 2 * Math.PI * 4) / 30);
}

const RAMP = 6;

/** Volume of a background sound: `base`, or `under` of it (40 %) while speaking, with 6-frame linear ramps. */
export function duckedVolume(frame: number, base: number, speaking: [number, number][], under = 0.4): number {
  let duck = 0;
  for (const [s, e] of speaking) {
    let w = 0;
    if (frame >= s && frame <= e) w = 1;
    else if (frame < s && frame > s - RAMP) w = 1 - (s - frame) / RAMP;
    else if (frame > e && frame < e + RAMP) w = 1 - (frame - e) / RAMP;
    duck = Math.max(duck, w);
  }
  return base * (1 - (1 - under) * duck);
}

/** Props for the looping music track: ducking follows the video's frame, not the loop's. */
export function musicVolumeProps(base: number, speaking: [number, number][]) {
  return {
    loop: true as const,
    loopVolumeCurveBehavior: "extend" as const,
    volume: (frame: number) => duckedVolume(frame, base, speaking),
  };
}

/** The mouth for a scene frame: from the voice's loudness when available, else the word-timing rhythm. */
export function mouthAt(mouth: number[], sceneFrame: number, globalFrame: number, talking: boolean): number {
  if (mouth.length) return mouth[sceneFrame] ?? 0;
  return mouthOpen(globalFrame, talking);
}
