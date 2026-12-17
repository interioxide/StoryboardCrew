/**
 * How a limb's centreline is drawn. "two-bone" (default) bends through the elbow/knee;
 * "continuous" draws one smooth ink stroke from root to hand that sags downward by `sag`
 * (actor-local units, clamped to [0, ¼ of the limb length]) instead of kinking at the joint.
 */
export type InkPath = {
  mode: "two-bone" | "continuous";
  sag?: number;
  /** 0..1 blend from the jointed curve (0) to the continuous stroke (1); default 1. Lets arms ease into the curve. */
  mix?: number;
};

/** Midpoint sag actually used for a continuous ink path: clamped to [0, 0.25 × total limb length]. */
export function clampInkSag(sag: number | undefined, upperLen: number, lowerLen: number): number {
  return Math.max(0, Math.min(0.25 * (upperLen + lowerLen), sag ?? 0));
}

/**
 * Rubber-hose limb centreline: a quadratic Bézier from the root (shoulder/hip) to the end effector
 * (hand/foot), using the elbow/knee from two-bone forward kinematics as the control point
 * (or, with a continuous ink path, the sagging root→hand midpoint).
 * Angles follow the rig: 0 hangs straight down (-y); positive rotates counter-clockwise.
 */
export function hoseLimbPoints(
  root: [number, number],
  upperRot: number,
  lowerRot: number,
  upperLen: number,
  lowerLen: number,
  segments = 12,
  inkPath?: InkPath,
): [number, number][] {
  const knee: [number, number] = [root[0] + upperLen * Math.sin(upperRot), root[1] - upperLen * Math.cos(upperRot)];
  const a = upperRot + lowerRot;
  const end: [number, number] = [knee[0] + lowerLen * Math.sin(a), knee[1] - lowerLen * Math.cos(a)];
  // In a quadratic Bézier the curve's midpoint sits halfway between the chord midpoint and the
  // control point, so the control point drops 2 × sag to make the stroke sag by exactly `sag`.
  const mix = inkPath?.mode === "continuous" ? Math.max(0, Math.min(1, inkPath.mix ?? 1)) : 0;
  const sagged: [number, number] = [(root[0] + end[0]) / 2, (root[1] + end[1]) / 2 - 2 * clampInkSag(inkPath?.sag, upperLen, lowerLen)];
  const elbow: [number, number] = mix > 0 ? [knee[0] + (sagged[0] - knee[0]) * mix, knee[1] + (sagged[1] - knee[1]) * mix] : knee;
  const pts: [number, number][] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const u = 1 - t;
    pts.push([
      u * u * root[0] + 2 * u * t * elbow[0] + t * t * end[0],
      u * u * root[1] + 2 * u * t * elbow[1] + t * t * end[1],
    ]);
  }
  pts[0] = [root[0], root[1]];
  pts[segments] = end;
  return pts;
}

export type RibbonWidth = number | readonly [number, number, number];

/** Samples proximal-to-distal ribbon half-width at normalized position t in [0, 1] along a smooth anatomical taper curve. */
export function sampleRibbonHalfWidth(width: RibbonWidth, t: number): number {
  if (typeof width === "number") return width / 2;
  const [w0, w1, w2] = width;
  const u = Math.max(0, Math.min(1, t));
  if (u <= 0.5) {
    const s = u * 2;
    const smooth = s * s * (3 - 2 * s);
    return (w0 + (w1 - w0) * smooth) / 2;
  }
  const s = (u - 0.5) * 2;
  const smooth = s * s * (3 - 2 * s);
  return (w1 + (w2 - w1) * smooth) / 2;
}

/** Closed outline of a constant or tapered-width ribbon around a centreline, with round end caps. */
export function ribbonOutline(pts: [number, number][], width: RibbonWidth, capSegments = 6): [number, number][] {
  const n = pts.length;
  const normals = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)]!;
    const b = pts[Math.min(n - 1, i + 1)]!;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    return [-dy / len, dx / len] as [number, number];
  });
  const halfWidths = pts.map((_, i) => sampleRibbonHalfWidth(width, n > 1 ? i / (n - 1) : 0));
  const left = pts.map((p, i) => [p[0] + normals[i]![0] * halfWidths[i]!, p[1] + normals[i]![1] * halfWidths[i]!] as [number, number]);
  const right = pts.map((p, i) => [p[0] - normals[i]![0] * halfWidths[i]!, p[1] - normals[i]![1] * halfWidths[i]!] as [number, number]);
  const cap = (c: [number, number], nrm: [number, number], h: number, from: 1 | -1): [number, number][] => {
    const start = Math.atan2(nrm[1] * from, nrm[0] * from);
    const out: [number, number][] = [];
    for (let i = 1; i < capSegments; i++) {
      const ang = start - (Math.PI * i) / capSegments;
      out.push([c[0] + Math.cos(ang) * h, c[1] + Math.sin(ang) * h]);
    }
    return out;
  };
  return [
    ...left,
    ...cap(pts[n - 1]!, normals[n - 1]!, halfWidths[n - 1]!, 1),
    ...right.reverse(),
    ...cap(pts[0]!, normals[0]!, halfWidths[0]!, -1),
  ];
}
