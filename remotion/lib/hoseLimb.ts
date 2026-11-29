/**
 * Rubber-hose limb centreline: a quadratic Bézier from the root (shoulder/hip) to the end effector
 * (hand/foot), using the elbow/knee from two-bone forward kinematics as the control point.
 * Angles follow the rig: 0 hangs straight down (-y); positive rotates counter-clockwise.
 */
export function hoseLimbPoints(
  root: [number, number],
  upperRot: number,
  lowerRot: number,
  upperLen: number,
  lowerLen: number,
  segments = 12,
): [number, number][] {
  const elbow: [number, number] = [root[0] + upperLen * Math.sin(upperRot), root[1] - upperLen * Math.cos(upperRot)];
  const a = upperRot + lowerRot;
  const end: [number, number] = [elbow[0] + lowerLen * Math.sin(a), elbow[1] - lowerLen * Math.cos(a)];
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

/** Closed outline of a constant-width ribbon around a centreline, with round end caps. */
export function ribbonOutline(pts: [number, number][], width: number, capSegments = 6): [number, number][] {
  const h = width / 2;
  const n = pts.length;
  const normals = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)]!;
    const b = pts[Math.min(n - 1, i + 1)]!;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    return [-dy / len, dx / len] as [number, number];
  });
  const left = pts.map((p, i) => [p[0] + normals[i]![0] * h, p[1] + normals[i]![1] * h] as [number, number]);
  const right = pts.map((p, i) => [p[0] - normals[i]![0] * h, p[1] - normals[i]![1] * h] as [number, number]);
  const cap = (c: [number, number], nrm: [number, number], from: 1 | -1): [number, number][] => {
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
    ...cap(pts[n - 1]!, normals[n - 1]!, 1),
    ...right.reverse(),
    ...cap(pts[0]!, normals[0]!, -1),
  ];
}
