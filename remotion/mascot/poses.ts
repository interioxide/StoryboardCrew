// No imports: shared by src/ (render checks) and remotion/ (drawing).
export const DRAWABLE_POSES = ["idle", "talking", "pointing", "surprised"] as const;
export type DrawablePose = (typeof DRAWABLE_POSES)[number];
