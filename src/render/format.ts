/** The only place the Short's frame size and rate are defined. */
export const FORMAT = { width: 1080, height: 1920, fps: 30 } as const;
export const MAX_FRAMES = 60 * FORMAT.fps;
/** The plan fits to 59.5 s so the encoded audio (AAC adds a few ms) can't push the file over 60 s. */
export const FIT_FRAMES = MAX_FRAMES - FORMAT.fps / 2;
