import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const NE_ADMIN1_URL =
  "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson";

const NE_LAKES_URL =
  "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_lakes.geojson";

const OUT_PATH = resolve("assets/maps/admin1-10m.json");
const LAKES_OUT_PATH = resolve("assets/maps/lakes-10m.json");
const SIMPLIFY_TOL_DEG = 0.012;
/** Lakes are shown close up (city-scale maps), so they keep more detail than province borders. */
const LAKES_TOL_DEG = 0.003;

type Pt = [number, number];
type Ring = Pt[];
type Polygon = Ring[];

interface RawFeature {
  properties?: Record<string, unknown>;
  geometry?: {
    type?: string;
    coordinates?: unknown;
  };
}

function perpDist(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  if (dx === 0 && dy === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy);
  const clamped = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - (a[0] + clamped * dx), p[1] - (a[1] + clamped * dy));
}

function douglasPeucker(pts: Pt[], tol: number): Pt[] {
  if (pts.length <= 2) return pts;
  let maxD = 0;
  let maxIdx = 0;
  const last = pts.length - 1;
  for (let i = 1; i < last; i++) {
    const d = perpDist(pts[i]!, pts[0]!, pts[last]!);
    if (d > maxD) {
      maxD = d;
      maxIdx = i;
    }
  }
  if (maxD > tol) {
    const left = douglasPeucker(pts.slice(0, maxIdx + 1), tol);
    const right = douglasPeucker(pts.slice(maxIdx), tol);
    return [...left.slice(0, -1), ...right];
  }
  return [pts[0]!, pts[last]!];
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function simplifyRing(raw: unknown, tol: number): Ring | null {
  if (!Array.isArray(raw) || raw.length < 4) return null;
  const pts: Pt[] = raw
    .filter((p): p is [number, number] => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]))
    .map(([lon, lat]) => [lon, lat]);
  if (pts.length < 4) return null;
  // Closed ring: simplify open path from 0..n-2 then close back to start
  const open = pts.slice(0, -1);
  const simp = douglasPeucker(open, tol).map(([x, y]): Pt => [round3(x), round3(y)]);
  // Deduplicate adjacent identical rounded points
  const dedup: Pt[] = [];
  for (const pt of simp) {
    const prev = dedup[dedup.length - 1];
    if (!prev || prev[0] !== pt[0] || prev[1] !== pt[1]) dedup.push(pt);
  }
  if (dedup.length < 3) return null;
  const first = dedup[0]!;
  const last = dedup[dedup.length - 1]!;
  if (first[0] !== last[0] || first[1] !== last[1]) dedup.push([first[0], first[1]]);
  return dedup.length >= 4 ? dedup : null;
}

function extractPolygons(geom: RawFeature["geometry"], tol = SIMPLIFY_TOL_DEG): Polygon[] {
  if (!geom || !geom.coordinates) return [];
  const rawPolys =
    geom.type === "Polygon"
      ? [geom.coordinates]
      : geom.type === "MultiPolygon" && Array.isArray(geom.coordinates)
        ? geom.coordinates
        : [];
  const out: Polygon[] = [];
  for (const poly of rawPolys) {
    if (!Array.isArray(poly)) continue;
    const rings: Ring[] = [];
    for (const r of poly) {
      const sr = simplifyRing(r, tol);
      if (sr) rings.push(sr);
    }
    if (rings.length > 0) out.push(rings);
  }
  return out;
}

async function fetchLakes() {
  console.log(`Downloading Natural Earth 10m lakes from ${NE_LAKES_URL}...`);
  const res = await fetch(NE_LAKES_URL);
  if (!res.ok) throw new Error(`Failed to fetch Natural Earth lakes: ${res.status} ${res.statusText}`);
  const gj = (await res.json()) as { features?: RawFeature[] };
  const lakes = (gj.features ?? []).flatMap(f =>
    extractPolygons(f.geometry, LAKES_TOL_DEG).map(p => {
      const lons = p[0]!.map(pt => pt[0]);
      const lats = p[0]!.map(pt => pt[1]);
      return {
        n: String(f.properties?.name ?? "").trim(),
        /** Bounds: west, south, east, north. */
        b: [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)],
        p,
      };
    }),
  );
  mkdirSync(dirname(LAKES_OUT_PATH), { recursive: true });
  writeFileSync(LAKES_OUT_PATH, JSON.stringify({ version: 1, source: "Natural Earth 10m Lakes (Public Domain)", lakes }), "utf8");
  console.log(`Wrote ${lakes.length} lakes to ${LAKES_OUT_PATH}.`);
}

async function main() {
  await fetchLakes();
  if (process.argv.includes("--lakes")) return;
  console.log(`Downloading Natural Earth 10m Admin-1 from ${NE_ADMIN1_URL}...`);
  const res = await fetch(NE_ADMIN1_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch Natural Earth Admin-1: ${res.status} ${res.statusText}`);
  }
  const gj = (await res.json()) as { features?: RawFeature[] };
  const rawFeatures = gj.features ?? [];
  console.log(`Loaded ${rawFeatures.length} raw Admin-1 features. Simplifying (tol=${SIMPLIFY_TOL_DEG}°)...`);

  const features: {
    c: string;
    n: string;
    code: string;
    r: string;
    p: Polygon[];
  }[] = [];

  for (const f of rawFeatures) {
    const props = f.properties ?? {};
    const c = String(props.admin ?? "").trim();
    const n = String(props.name ?? "").trim();
    const code = String(props.iso_3166_2 ?? "").trim();
    const r = String(props.region ?? "").trim();
    if (!c || !n) continue;
    const p = extractPolygons(f.geometry);
    if (p.length === 0) continue;
    features.push({ c, n, code, r, p });
  }

  mkdirSync(dirname(OUT_PATH), { recursive: true });
  const payload = JSON.stringify({
    version: 1,
    source: "Natural Earth 10m Admin-1 States and Provinces (Public Domain)",
    features,
  });
  writeFileSync(OUT_PATH, payload, "utf8");
  const sizeMb = (Buffer.byteLength(payload, "utf8") / (1024 * 1024)).toFixed(2);
  console.log(`Wrote ${features.length} simplified Admin-1 features to ${OUT_PATH} (${sizeMb} MB).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
