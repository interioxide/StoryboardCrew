/** The only place the Short's frame size and rate are defined. */
export const FORMAT = { width: 1080, height: 1920, fps: 30 } as const;
export const MAX_FRAMES = 60 * FORMAT.fps;
