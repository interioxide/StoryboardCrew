/** SVG draw-on and shape-morph primitives for infographic templates (frame-driven, deterministic). */
import React, { useMemo } from "react";
import { evolvePath } from "@remotion/paths";
import { interpolate as flubberInterpolate } from "flubber";

/** A path that draws on from its start as `progress` goes 0 -> 1. */
export const DrawPath: React.FC<{ d: string; progress: number } & React.SVGProps<SVGPathElement>> = ({ d, progress, ...rest }) => {
  const p = Math.max(0, Math.min(1, progress));
  if (!d || p <= 0) return null;
  const { strokeDasharray, strokeDashoffset } = evolvePath(p, d);
  return <path d={d} strokeDasharray={strokeDasharray} strokeDashoffset={strokeDashoffset} fill="none" {...rest} />;
};

/** Morphs one closed SVG shape into another as `progress` goes 0 -> 1 (interpolator built once per pair). */
export const MorphPath: React.FC<{ from: string; to: string; progress: number } & React.SVGProps<SVGPathElement>> = ({ from, to, progress, ...rest }) => {
  const interp = useMemo(() => flubberInterpolate(from, to, { maxSegmentLength: 6 }), [from, to]);
  const p = Math.max(0, Math.min(1, progress));
  return <path d={p <= 0 ? from : p >= 1 ? to : interp(p)} {...rest} />;
};

/** A cross (X) and a check mark as closed shapes in a 100×100 box, for myth -> fact morphs. */
export const CROSS_SHAPE = "M22,10 L50,38 L78,10 L90,22 L62,50 L90,78 L78,90 L50,62 L22,90 L10,78 L38,50 L10,22 Z";
export const CHECK_SHAPE = "M8,52 L22,38 L40,56 L78,16 L92,30 L40,84 Z";
