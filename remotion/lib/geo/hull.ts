import * as THREE from "three";

export const HULL_STYLES = [
  "skiff",
  "dugout",
  "sampan",
  "galleon",
  "junk",
  "cargo",
  "warship",
] as const;

export type HullStyle = (typeof HULL_STYLES)[number];

export type HullOptions = {
  style: HullStyle;
  length: number;
  height: number;
  beam: number;
  /** Override hollow cockpit vs decked hull (defaults per style). */
  hollow?: boolean;
};

type HullPreset = {
  defaultHollow: boolean;
  /** Normalized walkable floor/deck height (fraction of total height). */
  floorFrac: number;
  /** Gunwale rim thickness as a fraction of full beam (clamped to >= 0.06 world units). */
  wallFrac: number;
  /** Number of longitudinal stations (stern -> bow). */
  stationsU: number;
  /** Number of transverse curve segments from keel to gunwale. */
  profileSegs: number;
  /** Half-beam fraction [0..1] along u in [0..1] (0 = stern, 1 = bow). */
  beamAt: (u: number) => number;
  /** Gunwale sheer elevation fraction [0..1] along u. */
  sheerAt: (u: number) => number;
  /** Keel rocker elevation fraction [0..0.5] along u (0 at midship). */
  keelAt: (u: number) => number;
  /** Cross-section profile from keel (s=0) to gunwale (s=1), returning [zMult, yFrac]. */
  sectionAt: (u: number, s: number) => [number, number];
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

const HULL_PRESETS: Record<HullStyle, HullPreset> = {
  skiff: {
    defaultHollow: true,
    floorFrac: 0.333, // 0.16 at height 0.48
    wallFrac: 0.085,
    stationsU: 22,
    profileSegs: 8,
    beamAt: (u) => {
      // Double-ended rowboat with slightly fuller forward belly
      const s = Math.sin(u * Math.PI);
      return Math.pow(Math.max(0, s), 0.66) * (0.96 + 0.06 * Math.sin(u * Math.PI * 1.1));
    },
    sheerAt: (u) => {
      // Classic graceful U-sheer rising toward bow and stern
      const d = (u - 0.48) * 2;
      return 0.72 + 0.28 * Math.min(1, d * d) * (u > 0.5 ? 1.0 : 0.88);
    },
    keelAt: (u) => {
      const d = (u - 0.5) * 2;
      return 0.22 * Math.pow(Math.abs(d), 2.8);
    },
    sectionAt: (u, s) => {
      const flare = 0.08 * smoothstep(0.65, 1.0, u) * s * s;
      const zMult = Math.pow(Math.sin(s * Math.PI * 0.5), 0.72) + flare;
      const yFrac = 1 - Math.pow(Math.cos(s * Math.PI * 0.5), 1.18);
      return [zMult, yFrac];
    },
  },

  dugout: {
    defaultHollow: true,
    floorFrac: 0.28,
    wallFrac: 0.095,
    stationsU: 22,
    profileSegs: 7,
    beamAt: (u) => Math.pow(Math.max(0, Math.sin(u * Math.PI)), 0.76),
    sheerAt: (u) => {
      const d = (u - 0.5) * 2;
      return 0.62 + 0.38 * Math.pow(Math.abs(d), 2.2);
    },
    keelAt: (u) => {
      const d = (u - 0.5) * 2;
      return 0.34 * Math.pow(Math.abs(d), 2.5);
    },
    sectionAt: (_u, s) => {
      const zMult = Math.pow(Math.sin(s * Math.PI * 0.5), 0.65);
      const yFrac = 1 - Math.cos(s * Math.PI * 0.5);
      return [zMult, yFrac];
    },
  },

  sampan: {
    defaultHollow: true,
    floorFrac: 0.321, // 0.18 at height 0.56
    wallFrac: 0.085,
    stationsU: 22,
    profileSegs: 8,
    beamAt: (u) => {
      // Narrow raked stern (0.28) swelling to wide midship and sweeping to a sharp upturned bow
      const bowTaper = 1 - smoothstep(0.55, 1.0, u);
      const sternTaper = 0.28 + 0.72 * smoothstep(0.0, 0.38, u);
      return Math.min(sternTaper, Math.pow(Math.max(0, bowTaper), 0.62) * 1.05);
    },
    sheerAt: (u) => {
      const sternRise = 0.24 * Math.pow(Math.max(0, 1 - u / 0.4), 2);
      const bowRise = 0.38 * Math.pow(Math.max(0, (u - 0.52) / 0.48), 2.1);
      return Math.min(1, 0.62 + sternRise + bowRise);
    },
    keelAt: (u) => {
      const sternRocker = 0.18 * Math.pow(Math.max(0, 1 - u / 0.32), 2.2);
      const bowRocker = 0.36 * Math.pow(Math.max(0, (u - 0.58) / 0.42), 2.4);
      return sternRocker + bowRocker;
    },
    sectionAt: (u, s) => {
      const bowV = smoothstep(0.65, 1.0, u);
      const zMult = Math.pow(Math.sin(s * Math.PI * 0.5), 0.62 + 0.28 * bowV);
      const yFrac = 1 - Math.pow(Math.cos(s * Math.PI * 0.5), 1.15);
      return [zMult, yFrac];
    },
  },

  galleon: {
    defaultHollow: false,
    floorFrac: 0.492, // 0.96 at height 1.95 (aligns with DECK_SPECS.ship)
    wallFrac: 0.075,
    stationsU: 24,
    profileSegs: 9,
    beamAt: (u) => {
      // Rounded stern tuck (0.50 at u=0), full midship belly around u=0.45, crisp pointed beakhead bow at u=1
      if (u < 0.42) {
        return 0.5 + 0.5 * smoothstep(0.0, 0.42, u);
      }
      const t = (u - 0.42) / 0.58;
      return Math.pow(Math.max(0, 1 - t * t), 0.72);
    },
    sheerAt: (u) => {
      // Towering multi-tiered sterncastle (Castillo de Popa) -> wide waist -> raised forecastle
      const stern = 0.42 * (1 - smoothstep(0.14, 0.34, u));
      const fore = 0.12 * smoothstep(0.68, 0.88, u);
      return Math.min(1, 0.58 + stern + fore);
    },
    keelAt: (u) => {
      const sternTuck = 0.16 * Math.pow(Math.max(0, 1 - u / 0.22), 2.2);
      const bowStem = 0.44 * Math.pow(Math.max(0, (u - 0.72) / 0.28), 2.3);
      return sternTuck + bowStem;
    },
    sectionAt: (u, s) => {
      // Classic 16th-century tumblehome: rounded lower belly curving inward toward upper bulwark
      const belly = Math.sin(s * Math.PI * 0.5);
      const tumble = s > 0.52 ? -0.16 * Math.pow((s - 0.52) / 0.48, 1.5) * (1 - smoothstep(0.75, 1.0, u)) : 0;
      const zMult = Math.max(0.02, Math.pow(belly, 0.58) * 1.04 + tumble);
      const yFrac = 1 - Math.pow(Math.cos(s * Math.PI * 0.5), 1.25);
      return [zMult, yFrac];
    },
  },

  junk: {
    defaultHollow: false,
    floorFrac: 0.54,
    wallFrac: 0.08,
    stationsU: 22,
    profileSegs: 8,
    beamAt: (u) => {
      // Traditional Southeast Asian / Chinese trading junk: high wide stern, full waist, bluff tapered bow
      if (u < 0.35) return 0.68 + 0.32 * smoothstep(0.0, 0.35, u);
      if (u < 0.68) return 1.0;
      return 0.24 + 0.76 * (1 - smoothstep(0.68, 1.0, u));
    },
    sheerAt: (u) => {
      const stern = 0.38 * (1 - smoothstep(0.08, 0.38, u));
      const bow = 0.22 * smoothstep(0.68, 1.0, u);
      return Math.min(1, 0.62 + stern + bow);
    },
    keelAt: (u) => {
      const stern = 0.16 * Math.pow(Math.max(0, 1 - u / 0.24), 2);
      const bow = 0.26 * Math.pow(Math.max(0, (u - 0.72) / 0.28), 2.1);
      return stern + bow;
    },
    sectionAt: (_u, s) => {
      // Slightly flared flat-bottomed chine typical of Asian trading junks
      const zMult = s < 0.25 ? (s / 0.25) * 0.65 : 0.65 + 0.35 * ((s - 0.25) / 0.75);
      const yFrac = s < 0.2 ? (s / 0.2) * 0.08 : 0.08 + 0.92 * ((s - 0.2) / 0.8);
      return [zMult, yFrac];
    },
  },

  cargo: {
    defaultHollow: false,
    floorFrac: 0.88,
    wallFrac: 0.06,
    stationsU: 24,
    profileSegs: 8,
    beamAt: (u) => {
      // Parallel midbody cargo ship with rounded transom stern and sharp curved bow
      if (u < 0.16) return 0.72 + 0.28 * smoothstep(0.0, 0.16, u);
      if (u < 0.70) return 1.0;
      const t = (u - 0.70) / 0.30;
      return Math.pow(Math.max(0, 1 - t * t), 0.78);
    },
    sheerAt: (u) => {
      const fore = 0.18 * smoothstep(0.74, 0.96, u);
      const aft = 0.06 * (1 - smoothstep(0.0, 0.16, u));
      return Math.min(1, 0.82 + fore + aft);
    },
    keelAt: (u) => {
      // Flat keel with slight bow forefoot rise and stern skeg
      const stern = 0.12 * Math.pow(Math.max(0, 1 - u / 0.14), 2.2);
      const bow = 0.14 * Math.pow(Math.max(0, (u - 0.82) / 0.18), 2.4);
      return stern + bow;
    },
    sectionAt: (u, s) => {
      // Flat bottom + rounded bilge turn + vertical sides with bow flare
      const bowFlare = 0.14 * smoothstep(0.72, 1.0, u) * s * s;
      const zMult = (s < 0.35 ? Math.pow(Math.sin((s / 0.35) * Math.PI * 0.5), 0.55) : 1.0) + bowFlare;
      const yFrac = s < 0.35 ? (1 - Math.cos((s / 0.35) * Math.PI * 0.5)) * 0.28 : 0.28 + 0.72 * ((s - 0.35) / 0.65);
      return [zMult, yFrac];
    },
  },

  warship: {
    defaultHollow: false,
    floorFrac: 0.88,
    wallFrac: 0.06,
    stationsU: 24,
    profileSegs: 8,
    beamAt: (u) => {
      // Sleek destroyer hull: tapered transom stern, full midship, razor-sharp clipper bow
      if (u < 0.28) return 0.62 + 0.38 * smoothstep(0.0, 0.28, u);
      const t = (u - 0.28) / 0.72;
      return Math.pow(Math.max(0, 1 - Math.pow(t, 1.65)), 0.74);
    },
    sheerAt: (u) => 0.78 + 0.22 * smoothstep(0.55, 1.0, u),
    keelAt: (u) => {
      const stern = 0.1 * Math.pow(Math.max(0, 1 - u / 0.16), 2);
      const bow = 0.18 * Math.pow(Math.max(0, (u - 0.78) / 0.22), 2.4);
      return stern + bow;
    },
    sectionAt: (u, s) => {
      // Deep V-hull with flared bow and subtle modern naval tumblehome aft
      const bowZone = smoothstep(0.58, 1.0, u);
      const flare = 0.16 * bowZone * s * s;
      const stealthTumble = -0.08 * (1 - bowZone) * Math.max(0, (s - 0.5) / 0.5);
      const zMult = Math.max(0.02, Math.pow(s, 0.65) + flare + stealthTumble);
      const yFrac = Math.pow(s, 0.92);
      return [zMult, yFrac];
    },
  },
};

/** Returns the walkable interior floor / waist deck elevation `y` (from keel `y = 0`) for a hull style and height. */
export function hullDeckY(style: HullStyle, height: number): number {
  const preset = HULL_PRESETS[style] ?? HULL_PRESETS.skiff;
  return preset.floorFrac * Math.max(0.05, height);
}

/** Samples the outer half-beam (`+Z` distance from centerline) at longitudinal coordinate `x ∈ [-length/2, +length/2]` and normalized height `s ∈ [0, 1]` (default `0.7` = upper hull). */
export function sampleHullBeam(style: HullStyle, length: number, beam: number, x: number, s = 0.7): number {
  const preset = HULL_PRESETS[style] ?? HULL_PRESETS.skiff;
  const u = clamp01(x / Math.max(0.05, length) + 0.5);
  const [zMult] = preset.sectionAt(u, clamp01(s));
  return Math.max(0, (beam * 0.5) * preset.beamAt(u) * zMult);
}

/** A point on the hull's right side: `u` from stern to bow, `s` from keel to gunwale, both 0 to 1. The same shape as `buildBoatHullGeometry`, at any fineness. */
export function hullPoint(style: HullStyle, length: number, height: number, beam: number, u: number, s: number): [number, number, number] {
  const preset = HULL_PRESETS[style] ?? HULL_PRESETS.skiff;
  const [across, up] = preset.sectionAt(u, s);
  const keel = preset.keelAt(u) * height;
  const sheer = Math.max(keel + height * 0.08, preset.sheerAt(u) * height);
  return [(u - 0.5) * length, keel + (sheer - keel) * up, Math.max(0, beam * 0.5 * preset.beamAt(u) * across)];
}

/** Samples the gunwale sheer height `y` (from keel `y = 0`) at longitudinal coordinate `x ∈ [-length/2, +length/2]`. */
export function sampleHullSheer(style: HullStyle, length: number, height: number, x: number): number {
  const preset = HULL_PRESETS[style] ?? HULL_PRESETS.skiff;
  const u = clamp01(x / Math.max(0.05, length) + 0.5);
  return preset.sheerAt(u) * Math.max(0.05, height);
}

/**
 * Builds a deterministic, watertight, outward-wound 3D multi-station lofted boat or ship hull.
 * Grounded with keel bottom at `y = 0`, centered in `X` (`-L/2..+L/2`) and `Z` (`-B/2..+B/2`).
 */
export function buildBoatHullGeometry(opts: HullOptions): THREE.BufferGeometry {
  const preset = HULL_PRESETS[opts.style] ?? HULL_PRESETS.skiff;
  const L = Math.max(0.1, opts.length);
  const H = Math.max(0.05, opts.height);
  const B = Math.max(0.08, opts.beam);
  const halfL = L * 0.5;
  const halfB = B * 0.5;
  const hollow = opts.hollow ?? preset.defaultHollow;
  const nu = preset.stationsU;
  const ns = preset.profileSegs;
  const wallT = Math.max(0.06, B * preset.wallFrac);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pushVert = (x: number, y: number, z: number, u: number, v: number): number => {
    const idx = positions.length / 3;
    positions.push(x, y, z);
    uvs.push(u, v);
    return idx;
  };

  // Pre-compute station samples (starboard outer profile, gunwale inner lip, interior floor edge)
  type Station = {
    u: number;
    x: number;
    keelY: number;
    sheerY: number;
    floorY: number;
    outer: [number, number][]; // [z >= 0, y] for j = 0..ns
    innerGunwaleZ: number;
    floorEdgeZ: number;
  };

  const stations: Station[] = [];
  for (let i = 0; i <= nu; i++) {
    const u = i / nu;
    const x = -halfL + u * L;
    const beamF = preset.beamAt(u);
    const keelY = preset.keelAt(u) * H;
    const sheerY = Math.max(keelY + H * 0.08, preset.sheerAt(u) * H);
    const floorY = Math.max(keelY + H * 0.04, Math.min(sheerY - H * 0.04, preset.floorFrac * H));

    const outer: [number, number][] = [];
    for (let j = 0; j <= ns; j++) {
      const s = j / ns;
      const [zMult, yFrac] = preset.sectionAt(u, s);
      const z = Math.max(0, halfB * beamF * zMult);
      const y = keelY + (sheerY - keelY) * yFrac;
      outer.push([z, y]);
    }
    const topZ = outer[ns]![0];
    // Taper wall thickness smoothly to 0 near pointed stem/stern so inner wall never crosses centerline
    const localWall = Math.min(wallT, topZ * 0.85);
    const innerGunwaleZ = Math.max(0, topZ - localWall);
    const floorEdgeZ = Math.max(0, innerGunwaleZ * 0.72);
    stations.push({ u, x, keelY, sheerY, floorY, outer, innerGunwaleZ, floorEdgeZ });
  }

  /** Helper to emit a stitched strip grid of size (nu+1) x (cols) with specified winding. */
  const addGridStrip = (
    cols: number,
    sampleFn: (st: Station, j: number) => [number, number, number, number, number],
    flipWinding: boolean,
  ) => {
    const base = positions.length / 3;
    for (let i = 0; i <= nu; i++) {
      const st = stations[i]!;
      for (let j = 0; j < cols; j++) {
        const [x, y, z, uvU, uvV] = sampleFn(st, j);
        pushVert(x, y, z, uvU, uvV);
      }
    }
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < cols - 1; j++) {
        const a = base + i * cols + j;
        const b = base + (i + 1) * cols + j;
        const c = base + (i + 1) * cols + (j + 1);
        const d = base + i * cols + (j + 1);
        if (!flipWinding) {
          indices.push(a, b, d, b, c, d);
        } else {
          indices.push(a, d, b, b, d, c);
        }
      }
    }
  };

  // 1. Starboard outer hull skin (z >= 0, u increases +X, j increases keel -> gunwale: normal +Z / outward)
  addGridStrip(
    ns + 1,
    (st, j) => {
      const [z, y] = st.outer[j]!;
      return [st.x, y, z, st.u * 2, j / ns];
    },
    false,
  );

  // 2. Port outer hull skin (z <= 0, mirrored: flip winding so normal points -Z / outward)
  addGridStrip(
    ns + 1,
    (st, j) => {
      const [z, y] = st.outer[j]!;
      return [st.x, y, -z, st.u * 2, j / ns];
    },
    true,
  );

  if (hollow) {
    // 3. Gunwale top cap rim (starboard & port, normal +Y)
    // Starboard: j=0 outer (+Z), j=1 inner (smaller +Z). (b-a)=(+X), (d-a)=(-Z), (+X)x(-Z)=+Y -> flipWinding=false
    addGridStrip(
      2,
      (st, j) => {
        const z = j === 0 ? st.outer[ns]![0] : st.innerGunwaleZ;
        return [st.x, st.sheerY, z, st.u * 2, j * 0.15];
      },
      false,
    );
    // Port: j=0 outer (-Z), j=1 inner (less negative Z -> +Z direction). (+X)x(+Z)=-Y -> flipWinding=true gives +Y
    addGridStrip(
      2,
      (st, j) => {
        const z = j === 0 ? -st.outer[ns]![0] : -st.innerGunwaleZ;
        return [st.x, st.sheerY, z, st.u * 2, j * 0.15];
      },
      true,
    );

    // 4. Inner cockpit wall lining (gunwale -> floorEdge)
    // Starboard inner wall: j=0 gunwale (sheerY, innerGunwaleZ) -> j=2 floorEdge (floorY, floorEdgeZ).
    // (b-a)=(+X), (d-a)=(-Y,-Z). (+X)x(-Y) = -Z (inward toward cockpit center) -> flipWinding=false
    const innerSteps = 3;
    addGridStrip(
      innerSteps,
      (st, j) => {
        const t = j / (innerSteps - 1);
        const z = st.innerGunwaleZ + (st.floorEdgeZ - st.innerGunwaleZ) * Math.pow(t, 1.3);
        const y = st.sheerY + (st.floorY - st.sheerY) * t;
        return [st.x, y, z, st.u * 2, t * 0.5];
      },
      false,
    );
    // Port inner wall: mirrored in Z -> flipWinding=true so normal points +Z (inward toward cockpit center)
    addGridStrip(
      innerSteps,
      (st, j) => {
        const t = j / (innerSteps - 1);
        const z = -(st.innerGunwaleZ + (st.floorEdgeZ - st.innerGunwaleZ) * Math.pow(t, 1.3));
        const y = st.sheerY + (st.floorY - st.sheerY) * t;
        return [st.x, y, z, st.u * 2, t * 0.5];
      },
      true,
    );

    // 5. Recessed interior cockpit floor (port floorEdge -> starboard floorEdge, normal +Y)
    // j=0 (-floorEdgeZ), j=1 (0), j=2 (+floorEdgeZ). (b-a)=(+X), (d-a)=(+Z), (+X)x(+Z)=-Y -> flipWinding=true gives +Y
    addGridStrip(
      3,
      (st, j) => {
        const z = j === 0 ? -st.floorEdgeZ : j === 1 ? 0 : st.floorEdgeZ;
        return [st.x, st.floorY, z, st.u * 2, j * 0.5];
      },
      true,
    );
  } else {
    // Decked ship hull: gunwale cap + slight recessed walkable deck across the beam
    // Starboard sheer cap (outer -> inner)
    addGridStrip(
      2,
      (st, j) => {
        const z = j === 0 ? st.outer[ns]![0] : st.innerGunwaleZ;
        return [st.x, st.sheerY, z, st.u * 2, j * 0.15];
      },
      false,
    );
    // Port sheer cap
    addGridStrip(
      2,
      (st, j) => {
        const z = j === 0 ? -st.outer[ns]![0] : -st.innerGunwaleZ;
        return [st.x, st.sheerY, z, st.u * 2, j * 0.15];
      },
      true,
    );
    // Inner bulwark lip dropping from sheerY to local deck elevation
    const deckYFor = (st: Station) => {
      // For galleon, keep waist deck flat at floorY and step up cleanly at forecastle/sterncastle
      if (opts.style === "galleon") {
        const waistEnd = st.u < 0.30 || st.u > 0.74;
        return waistEnd ? Math.max(st.floorY, st.sheerY - H * 0.08) : st.floorY;
      }
      return Math.min(st.sheerY - H * 0.05, Math.max(st.floorY, st.sheerY - H * 0.12));
    };
    addGridStrip(
      2,
      (st, j) => {
        const y = j === 0 ? st.sheerY : deckYFor(st);
        return [st.x, y, st.innerGunwaleZ, st.u * 2, j * 0.2];
      },
      false,
    );
    addGridStrip(
      2,
      (st, j) => {
        const y = j === 0 ? st.sheerY : deckYFor(st);
        return [st.x, y, -st.innerGunwaleZ, st.u * 2, j * 0.2];
      },
      true,
    );
    // Walkable deck surface (-innerGunwaleZ -> 0 -> +innerGunwaleZ, normal +Y)
    addGridStrip(
      3,
      (st, j) => {
        const z = j === 0 ? -st.innerGunwaleZ : j === 1 ? 0 : st.innerGunwaleZ;
        return [st.x, deckYFor(st), z, st.u * 2, j * 0.5];
      },
      true,
    );
  }

  // 6. Transom end caps (when stern u=0 or bow u=1 has non-zero beam width)
  const addTransomCap = (st: Station, isBow: boolean) => {
    const maxZ = st.outer[ns]![0];
    if (maxZ < 0.015) return;
    // Center point of transom face
    const cy = (st.keelY + st.sheerY) * 0.5;
    const centerIdx = pushVert(st.x, cy, 0, 0.5, 0.5);
    // Build ring around transom perimeter: keel -> starboard up -> port down -> keel
    const ring: number[] = [];
    for (let j = 0; j <= ns; j++) {
      const [z, y] = st.outer[j]!;
      ring.push(pushVert(st.x, y, z, 0.5 + (z / Math.max(0.01, halfB)) * 0.5, (y - st.keelY) / Math.max(0.01, st.sheerY - st.keelY)));
    }
    for (let j = ns; j >= 0; j--) {
      const [z, y] = st.outer[j]!;
      ring.push(pushVert(st.x, y, -z, 0.5 - (z / Math.max(0.01, halfB)) * 0.5, (y - st.keelY) / Math.max(0.01, st.sheerY - st.keelY)));
    }
    for (let k = 0; k < ring.length - 1; k++) {
      const r0 = ring[k]!;
      const r1 = ring[k + 1]!;
      // Looking from +X (bow): starboard (+Z) to top (+Y) goes counter-clockwise -> normal +X when (center, r1, r0)
      if (isBow) {
        indices.push(centerIdx, r1, r0);
      } else {
        indices.push(centerIdx, r0, r1);
      }
    }
  };

  addTransomCap(stations[0]!, false);
  addTransomCap(stations[nu]!, true);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

const hullGeoCache = new Map<string, THREE.BufferGeometry>();

/** Cached multi-station 3D boat/ship hull geometry (zero per-frame allocations). */
export function getBoatHullGeometry(opts: HullOptions): THREE.BufferGeometry {
  const hollow = opts.hollow ?? (HULL_PRESETS[opts.style] ?? HULL_PRESETS.skiff).defaultHollow;
  const key = `${opts.style}:${opts.length.toFixed(2)}:${opts.height.toFixed(2)}:${opts.beam.toFixed(2)}:${hollow ? 1 : 0}`;
  let cached = hullGeoCache.get(key);
  if (!cached) {
    cached = buildBoatHullGeometry({ ...opts, hollow });
    hullGeoCache.set(key, cached);
  }
  return cached;
}
