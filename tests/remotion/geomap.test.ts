import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  GEO_MAP_THEMES,
  boxesOverlap,
  buildProjectedRoute,
  collectPinObstacleBoxes,
  computeRouteDistanceKm,
  computeScaleBar,
  evaluateGeoMapTimeline,
  evaluateYearTicker,
  formatDistanceKm,
  geoRouteArcRad,
  interpolateMapCamera,
  isCountryHighlighted,
  isGeoPointVisibleOnGlobe,
  kmToGeoDegrees,
  layoutPinLabels,
  normalizeGeoPolygonRing,
  normalizeGeoRoutes,
  placeNonOverlappingLabel,
  resolveCountryHighlight,
  sampleGreatCircleRoute,
  sampleMultiWaypointRoute,
  sampleSmoothedRouteGeo,
  shouldFollowRoute,
  showPlaceholderMap,
} from "../../remotion/lib/geoMap.js";
import { lakesInView } from "../../remotion/lib/geoLakes.js";
import { WORLD_OCEANS, WORLD_RIVERS } from "../../remotion/lib/geoPhysical.js";
import { MARITIME_EDGES, MARITIME_NODES, isPointOnLand, routeShipOverOcean, segmentCrossesLand } from "../../remotion/lib/geoMaritime.js";
import { unknownHighlightCountries } from "../../src/script/geoCountries.js";
import { GeoMapSpecSchema } from "../../src/script/scriptJson.js";
import { checkScriptJson } from "../../src/script/checks.js";
import { shotJoinErrors } from "../../src/script/carryOver.js";
import { parseScriptMd } from "../../src/script/scriptMd.js";
import { loadChannel } from "../../src/config/channel.js";
import { loadTemplates } from "../../src/config/templates.js";
import { DEFAULT_STYLE } from "../../src/config/style.js";
import { buildPlan } from "../../src/render/plan.js";
import type { SceneAudio } from "../../src/render/types.js";
import { parseScript } from "../scriptHelpers.js";

test("interpolateMapCamera flies smoothly from start to destination and holds in staticMode", () => {
  const spec = {
    from: { lat: 20, lon: 0, zoom: 1.5 },
    to: { lat: 41.9, lon: 12.5, zoom: 6 },
  };
  const start = interpolateMapCamera(spec, 0, false);
  const mid = interpolateMapCamera(spec, 0.36, false);
  const end = interpolateMapCamera(spec, 1, false);
  const stat = interpolateMapCamera(spec, 0, true);

  expect(start.zoom).toBeCloseTo(1.5, 2);
  expect(mid.zoom).toBeGreaterThan(start.zoom);
  expect(mid.zoom).toBeLessThan(end.zoom);
  expect(end.lat).toBeCloseTo(41.9, 1);
  expect(end.lon).toBeCloseTo(12.5, 1);
  expect(stat).toEqual({ lat: 41.9, lon: 12.5, zoom: 6 });
});

test("isCountryHighlighted matches country names, numeric IDs, and common aliases", () => {
  expect(isCountryHighlighted("Italy", "380", ["Italy"])).toBe(true);
  expect(isCountryHighlighted("United States of America", "840", ["USA"])).toBe(true);
  expect(isCountryHighlighted("United Kingdom", "826", ["UK"])).toBe(true);
  expect(isCountryHighlighted("Japan", "392", ["392"])).toBe(true);
  expect(isCountryHighlighted("France", "250", ["Italy", "Japan"])).toBe(false);
});

test("sampleGreatCircleRoute returns curved points connecting origin to destination", () => {
  const pts = sampleGreatCircleRoute(-0.1278, 51.5074, 139.6503, 35.6762, 24);
  expect(pts).toHaveLength(25);
  expect(pts[0]![0]).toBeCloseTo(-0.1278, 2);
  expect(pts[0]![1]).toBeCloseTo(51.5074, 2);
  expect(pts.at(-1)![0]).toBeCloseTo(139.6503, 2);
  expect(pts.at(-1)![1]).toBeCloseTo(35.6762, 2);
});

test("unknownHighlightCountries finds Singapore (needs 50m borders) and reports only names that match no country", () => {
  expect(unknownHighlightCountries(["Singapore", "Philippines", "Atlantis"])).toEqual(["Atlantis"]);
  expect(unknownHighlightCountries(["USA", "UK", "392"])).toEqual([]);
});

test("host_plus_map hides its placeholder landmass when the scene has a real geoMap", () => {
  expect(showPlaceholderMap({ geoMap: { to: { lat: 1, lon: 1 } } })).toBe(false);
  expect(showPlaceholderMap({})).toBe(true);
});

test("interpolateMapCamera auto-zooms in when two pins are geographically nearby", () => {
  const nearby = {
    from: { lat: 41.775, lon: 12.265, zoom: 11 },
    to: { lat: 41.84, lon: 12.38, zoom: 16 },
    pins: [
      { label: "Porto", lat: 41.775, lon: 12.265 },
      { label: "Rome", lat: 41.902, lon: 12.496 },
    ],
  };
  const end = interpolateMapCamera(nearby, 1, true);
  expect(end.zoom).toBeGreaterThan(150);
  expect(end.lat).toBeCloseTo((41.775 + 41.902) / 2, 3);
  expect(end.lon).toBeCloseTo((12.265 + 12.496) / 2, 3);

  // Far-apart pins keep the authored zoom without over-zooming
  const far = {
    to: { lat: 48, lon: 10, zoom: 4 },
    pins: [
      { label: "London", lat: 51.5, lon: -0.12 },
      { label: "Rome", lat: 41.9, lon: 12.5 },
    ],
  };
  expect(interpolateMapCamera(far, 1, true).zoom).toBeCloseTo(4, 2);
});

test("buildProjectedRoute hides route before start, splits antimeridian jumps, and computes tangent + midpoint", () => {
  const pts: [number, number][] = [
    [100, 300],
    [300, 300],
    [500, 300],
  ];
  expect(buildProjectedRoute(pts, 0, 1080)).toEqual({
    pathD: "",
    head: null,
    headAngleDeg: 0,
    midpoint: null,
  });

  const half = buildProjectedRoute(pts, 0.5, 1080);
  expect(half.pathD).toContain("M100.0,300.0");
  expect(half.head?.[0]).toBeCloseTo(300, 1);
  expect(half.headAngleDeg).toBeCloseTo(0, 1);
  expect(half.midpoint).toEqual([300, 300]);

  // Antimeridian jump (> 50% viewport width) starts a fresh M subpath instead of drawing a line across the screen
  const wrapped: [number, number][] = [
    [980, 400],
    [1040, 400],
    [40, 400],
    [100, 400],
  ];
  const fullWrap = buildProjectedRoute(wrapped, 1, 1080);
  expect(fullWrap.pathD).toContain("M40.0,400.0");
  expect(fullWrap.pathD).not.toContain("L40.0,400.0");
});

test("evaluateGeoMapTimeline syncs pins, zones, and route to camera arrival", () => {
  const start = evaluateGeoMapTimeline(0, 150, 10, true, false);
  expect(start.routeProgress).toBe(0);
  expect(start.routeLabelProgress).toBe(0);
  expect(start.zoneReveal).toBe(0);
  expect(start.pinStartFrame(0)).toBeGreaterThanOrEqual(50);

  const late = evaluateGeoMapTimeline(0.85, 150, 10, true, false);
  expect(late.highlightReveal).toBeCloseTo(1, 2);
  expect(late.routeProgress).toBeCloseTo(1, 2);
  expect(late.routeLabelProgress).toBeCloseTo(1, 2);
  expect(late.zoneReveal).toBeCloseTo(1, 2);

  const stat = evaluateGeoMapTimeline(0, 1, 0, true, true);
  expect(stat.routeProgress).toBe(1);
  expect(stat.routeLabelProgress).toBe(1);
  expect(stat.zoneReveal).toBe(1);
});

test("layoutPinLabels clamps labels inside viewport edges and resolves multi-pin collisions in 9:16 and 16:9", () => {
  const edge = layoutPinLabels([{ px: 20, py: 500, label: "San Francisco" }], 1080, 1920);
  const leftEdge = 20 + edge[0]!.labelOffsetX - edge[0]!.labelWidth / 2;
  expect(leftEdge).toBeGreaterThanOrEqual(24);

  // 3 clustered pins in 16:9 should not stack on identical Y
  const cluster = layoutPinLabels(
    [
      { px: 960, py: 420, label: "City A" },
      { px: 970, py: 430, label: "City B" },
      { px: 980, py: 440, label: "City C" },
    ],
    1920,
    1080,
  );
  const tops = cluster.map((c, i) => [420, 430, 440][i]! + c.labelRectY);
  expect(new Set(tops.map(Math.round)).size).toBe(3);
  for (const t of tops) {
    expect(t).toBeGreaterThanOrEqual(96);
    expect(t + 46).toBeLessThanOrEqual(1080 * 0.76 + 1);
  }
});

test("isCountryHighlighted supports expanded aliases and GeoMapSpecSchema accepts optional zones", () => {
  expect(isCountryHighlighted("United Arab Emirates", "784", ["UAE"])).toBe(true);
  expect(isCountryHighlighted("Russia", "643", ["Russian Federation"])).toBe(true);
  expect(isCountryHighlighted("Myanmar", "104", ["Burma"])).toBe(true);
  expect(kmToGeoDegrees(111.32)).toBeCloseTo(1, 2);

  const parsed = GeoMapSpecSchema.parse({
    to: { lat: 10.3, lon: 123.9, zoom: 7 },
    zones: [{ lat: 10.3, lon: 123.9, radiusKm: 150, label: "150 km quake zone" }],
    route: { fromLat: 14.6, fromLon: 121.0, toLat: 10.3, toLon: 123.9, label: "570 km" },
  });
  expect(parsed.zones).toHaveLength(1);
  expect(parsed.route?.label).toBe("570 km");
});

test("layoutPinLabels marks off-screen pins invisible instead of clamping labels onto unrelated countries", () => {
  const res = layoutPinLabels(
    [
      { px: 420, py: 520, label: "The Hague" },
      { px: 2150, py: 1180, label: "Maynila" },
    ],
    1080,
    1920,
  );
  expect(res[0]!.visible).toBe(true);
  expect(res[1]!.visible).toBe(false);
  // Off-screen pin must not be pulled inward by viewport clamping
  expect(res[1]!.labelOffsetX).toBe(0);
});

test("resolveMapDestination auto-fits long-haul intercontinental routes so both pins stay on-screen", () => {
  const spec = {
    from: { lat: 14.5995, lon: 120.9842, zoom: 1.6 },
    to: { lat: 52.0705, lon: 4.3007, zoom: 3.0 },
    pins: [
      { label: "Maynila", lat: 14.5995, lon: 120.9842 },
      { label: "The Hague · Nov 2026", lat: 52.0705, lon: 4.3007 },
    ],
    route: {
      fromLat: 14.5995,
      fromLon: 120.9842,
      toLat: 52.0705,
      toLon: 4.3007,
      label: "Maynila → The Hague · Nov 2026",
    },
  };
  const end = interpolateMapCamera(spec, 1, true, { width: 1080, height: 1920 });
  // Must zoom out from 3.0 and center between Manila (121°E) and The Hague (4.3°E)
  expect(end.zoom).toBeLessThan(2.0);
  expect(end.zoom).toBeGreaterThan(1.0);
  expect(end.lon).toBeGreaterThan(50);
  expect(end.lon).toBeLessThan(75);
});

test("GeoMapSpecSchema parses factions, territories, multi-waypoint routes, atWord, and sfx flag", () => {
  const parsed = GeoMapSpecSchema.parse({
    to: { lat: 41.9, lon: 12.5, zoom: 4 },
    factions: [
      { countries: ["Italy", "France"], color: "#E4573D", label: "Roman", spread: "sequential", atWord: 2 },
      { countries: ["Tunisia"], color: "#2AB3AC", label: "Carthage", atWord: 5 },
    ],
    territories: [
      {
        points: [[10, 40], [18, 40], [18, 46], [10, 46]],
        color: "#F5B73B",
        borderColor: "#1D1D1F",
        label: "Republic Core",
        atWord: 1,
      },
    ],
    pins: [{ label: "Rome", lat: 41.9, lon: 12.5, atWord: 3 }],
    zones: [{ lat: 41.9, lon: 12.5, radiusKm: 120, label: "Frontline", atWord: 4 }],
    routes: [
      {
        waypoints: [[12.5, 41.9], [14.2, 40.8], [10.18, 36.8]],
        color: "#FFE14D",
        label: "Mediterranean Crossing",
        marker: "ship",
        atWord: 6,
      },
    ],
    sfx: false,
  });

  expect(parsed.factions).toHaveLength(2);
  expect(parsed.factions?.[0]?.spread).toBe("sequential");
  expect(parsed.territories).toHaveLength(1);
  expect(parsed.routes?.[0]?.marker).toBe("ship");
  expect(parsed.pins?.[0]?.atWord).toBe(3);
  expect(parsed.zones?.[0]?.atWord).toBe(4);
  expect(parsed.sfx).toBe(false);

  // Degenerate territory (< 3 points) and route (< 2 waypoints) fail schema parsing
  expect(() =>
    GeoMapSpecSchema.parse({
      to: { lat: 0, lon: 0 },
      territories: [{ points: [[0, 0], [1, 1]], color: "#FF0000" }],
    }),
  ).toThrow();
  expect(() =>
    GeoMapSpecSchema.parse({
      to: { lat: 0, lon: 0 },
      routes: [{ waypoints: [[0, 0]] }],
    }),
  ).toThrow();
});

test("checkScriptJson rejects unknown faction countries and degenerate territory polygons", () => {
  const channel = loadChannel("channels/wizzy-en/channel.json");
  const templates = loadTemplates();
  const baseScript = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  baseScript.scenes[0].geoMap = {
    to: { lat: 41.9, lon: 12.5, zoom: 4 },
    factions: [{ countries: ["Italy", "Atlantis"], color: "#E4573D" }],
    territories: [{ points: [[10, 40], [10, 40], [11, 41]], color: "#F5B73B" }],
  };

  const scriptMd = { ...parseScriptMd(readFileSync("tests/fixtures/video-ok/script.md", "utf8")), status: "approved" as const };
  const errs = checkScriptJson(baseScript, { channel, templates, scriptMd });
  expect(errs.some(e => e.includes('geoMap faction[0] country "Atlantis" not found'))).toBe(true);
  expect(errs.some(e => e.includes("geoMap territory[0] must have at least 3 distinct vertices"))).toBe(true);
});

test("normalizeGeoRoutes merges legacy route with routes and sampleMultiWaypointRoute chains segments", () => {
  const routes = normalizeGeoRoutes({
    to: { lat: 35, lon: 15, zoom: 4 },
    route: { fromLon: 12.5, fromLat: 41.9, toLon: 23.7, toLat: 37.9, label: "Legacy" },
    routes: [
      { waypoints: [[0, 51], [10, 45], [20, 40]], marker: "ship", color: "#2AB3AC" },
    ],
  });
  expect(routes).toHaveLength(2);
  expect(routes[0]!.marker).toBe("arrow");
  expect(routes[0]!.waypoints).toEqual([[12.5, 41.9], [23.7, 37.9]]);
  expect(routes[1]!.marker).toBe("ship");

  const pts = sampleMultiWaypointRoute([[0, 51], [10, 45], [20, 40]], 10);
  // 2 segments * 10 + 1 deduplicated junction = 21 points
  expect(pts).toHaveLength(21);
  expect(pts[0]![0]).toBeCloseTo(0, 2);
  expect(pts[10]![0]).toBeCloseTo(10, 2);
  expect(pts[20]![0]).toBeCloseTo(20, 2);
});

test("normalizeGeoPolygonRing auto-closes and fixes inverted winding using spherical area", () => {
  // Small box around Italy in both CW and CCW winding
  const cw: [number, number][] = [[10, 40], [10, 46], [18, 46], [18, 40]];
  const ccw: [number, number][] = [[10, 40], [18, 40], [18, 46], [10, 46]];
  const r1 = normalizeGeoPolygonRing(cw);
  const r2 = normalizeGeoPolygonRing(ccw);
  expect(r1).toHaveLength(5);
  expect(r1[0]).toEqual(r1[4]);
  expect(r2).toHaveLength(5);
  expect(r2[0]).toEqual(r2[4]);
  // One of cw/ccw had area > 2π and was flipped; both normalized rings now match identically
  expect(r1).toEqual(r2);
});

test("resolveCountryHighlight prioritizes factions with sequential order and falls back to highlightCountries", () => {
  const theme = GEO_MAP_THEMES["vice-twilight"];
  const spec = {
    highlightCountries: ["Japan"],
    factions: [
      { countries: ["Italy", "France", "Spain"], color: "#E4573D", spread: "sequential" as const },
      { countries: ["Germany"], color: "#2AB3AC" },
    ],
  };
  const fr = resolveCountryHighlight("France", "250", spec, theme);
  expect(fr).toMatchObject({ color: "#E4573D", factionIndex: 0, orderIndex: 1, orderTotal: 3, spread: "sequential" });

  const de = resolveCountryHighlight("Germany", "276", spec, theme);
  expect(de).toMatchObject({ color: "#2AB3AC", factionIndex: 1, orderIndex: 0, orderTotal: 1, spread: "simultaneous" });

  const jp = resolveCountryHighlight("Japan", "392", spec, theme);
  expect(jp).toMatchObject({ color: theme.highlight, factionIndex: null });

  expect(resolveCountryHighlight("Brazil", "076", spec, theme)).toBeNull();
});

test("evaluateGeoMapTimeline honors PlannedGeoMapTiming and sequential faction spread", () => {
  const timing = {
    pins: [45, null],
    zones: [60],
    routes: [30],
    factions: [10],
    territories: [20],
  };
  // At frame 25 (duration 101 => progress = 0.25)
  const early = evaluateGeoMapTimeline(0.25, 101, 0, false, false, timing);
  expect(early.pinStartFrame(0)).toBe(45);
  expect(early.routeProgressAt(0)).toBe(0);
  expect(early.zoneRevealAt(0)).toBe(0);
  expect(early.territoryRevealAt(0)).toBeGreaterThan(0);

  // Sequential faction starting at frame 10: country 0 starts at 10, country 2 starts later
  const seq0 = early.factionRevealAt(0, 0, 3, "sequential");
  const seq2 = early.factionRevealAt(0, 2, 3, "sequential");
  expect(seq0).toBeGreaterThan(seq2);

  // At frame 70 (progress = 0.70): route & zone have started
  const later = evaluateGeoMapTimeline(0.7, 101, 0, false, false, timing);
  expect(later.routeProgressAt(0)).toBeGreaterThan(0.5);
  expect(later.zoneRevealAt(0)).toBeGreaterThan(0);
});

test("resolveMapDestination auto-fits multi-waypoint routes and territories", () => {
  const end = interpolateMapCamera(
    {
      to: { lat: 41.9, lon: 12.5, zoom: 8 },
      routes: [
        { waypoints: [[-0.12, 51.5], [12.5, 41.9], [31.2, 30.0]] },
      ],
    },
    1,
    true,
    { width: 1080, height: 1920 },
  );
  // Must zoom out from 8 to fit London -> Rome -> Cairo
  expect(end.zoom).toBeLessThan(6);
});

test("buildPlan resolves geoMap atWord triggers into geoMapTiming and emits coalesced map SFX", () => {
  const raw = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  delete raw.scenes[0].scene3d;
  raw.scenes[0].geoMap = {
    from: { lat: 20, lon: 0, zoom: 1.4 },
    to: { lat: 41.9, lon: 12.5, zoom: 5 },
    factions: [{ countries: ["Italy"], color: "#E4573D", atWord: 1 }],
    territories: [{ points: [[10, 40], [18, 40], [18, 46], [10, 46]], color: "#F5B73B", atWord: 2 }],
    pins: [
      { label: "Rome", lat: 41.9, lon: 12.5, atWord: 3 },
      { label: "Naples", lat: 40.85, lon: 14.26 },
    ],
    zones: [{ lat: 41.9, lon: 12.5, radiusKm: 100, atWord: 4 }],
    routes: [{ waypoints: [[12.5, 41.9], [14.26, 40.85]], marker: "ship", atWord: 2 }],
  };
  const script = parseScript(raw);
  const audio: SceneAudio[] = script.scenes.map((sc, idx) => ({
    id: sc.id,
    audioSeconds: 4,
    words:
      idx === 0
        ? [
            { text: "One", startMs: 0, endMs: 400 },
            { text: "two", startMs: 500, endMs: 900 },
            { text: "three", startMs: 1000, endMs: 1400 },
            { text: "four", startMs: 1500, endMs: 1900 },
            { text: "five", startMs: 2000, endMs: 2400 },
          ]
        : [{ text: "Word", startMs: 0, endMs: 500 }],
  }));

  const plan = buildPlan(script, DEFAULT_STYLE, audio, null);
  const s0 = plan.scenes[0]!;
  expect(s0.geoMapTiming).toEqual({
    pins: [45, null],
    zones: [60],
    routes: [30],
    factions: [15],
    territories: [30],
  });

  // Scene 0 SFX should include fly-in glide_whoosh, pin pop near frame 45, route quill_scratch near frame 30, zone message_ping near frame 60
  const s0Sfx = plan.sfx.filter(e => e.frame < s0.durationFrames);
  expect(s0Sfx.some(e => e.name === "glide_whoosh")).toBe(true);
  expect(s0Sfx.some(e => e.name === "pop" && Math.abs(e.frame - 45) <= 4)).toBe(true);
  expect(s0Sfx.some(e => e.name === "quill_scratch" && Math.abs(e.frame - 30) <= 4)).toBe(true);
  expect(s0Sfx.some(e => e.name === "message_ping" && Math.abs(e.frame - 60) <= 4)).toBe(true);

  // Setting sfx: false suppresses automatic map SFX
  raw.scenes[0].geoMap.sfx = false;
  const silentPlan = buildPlan(parseScript(raw), DEFAULT_STYLE, audio, null);
  const silentS0Sfx = silentPlan.sfx.filter(e => e.frame < silentPlan.scenes[0]!.durationFrames);
  expect(silentS0Sfx.some(e => e.name === "glide_whoosh")).toBe(false);
  expect(silentS0Sfx.some(e => e.name === "quill_scratch")).toBe(false);
  expect(silentS0Sfx.some(e => e.name === "message_ping")).toBe(false);
});

test("GeoMapSpecSchema v2 parses projection, pitch/bearing, detail, physical layers, widgets, hostOverlay, flag, and showDistance", () => {
  const parsed = GeoMapSpecSchema.parse({
    projection: "globe",
    detail: "high",
    showOceans: true,
    showRivers: true,
    from: { lat: 20, lon: 0, zoom: 1.2, pitch: 0, bearing: 0 },
    to: { lat: 41.9, lon: 12.5, zoom: 4, pitch: 28, bearing: -12 },
    pins: [{ label: "Manila", lat: 14.6, lon: 121.0, flag: "PH" }],
    routes: [{ waypoints: [[121, 14.6], [103.8, 1.35]], showDistance: true, marker: "ship" }],
    widgets: { legend: true, scaleBar: true, yearTicker: { from: 1521, to: 1898, era: "CE" } },
    hostOverlay: { corner: "bottom-left", size: "sm" },
  });
  expect(parsed.projection).toBe("globe");
  expect(parsed.detail).toBe("high");
  expect(parsed.to.pitch).toBe(28);
  expect(parsed.to.bearing).toBe(-12);
  expect(parsed.pins?.[0]?.flag).toBe("PH");
  expect(parsed.routes?.[0]?.showDistance).toBe(true);
  expect(parsed.widgets?.yearTicker?.to).toBe(1898);
  expect(parsed.hostOverlay?.corner).toBe("bottom-left");

  expect(() => GeoMapSpecSchema.parse({ to: { lat: 0, lon: 0, pitch: 65 } })).toThrow();
  expect(() => GeoMapSpecSchema.parse({ to: { lat: 0, lon: 0, bearing: 90 } })).toThrow();
});

test("shotJoinErrors allows continuesShot between matching geoMap scenes and rejects mismatches", () => {
  const mkScene = (id: string, geoMap: any, continuesShot?: boolean) => ({
    id,
    role: "body" as const,
    narration: "Map scene.",
    template: "host_plus_map",
    pose: "neutral",
    onScreenText: [],
    templateProps: {},
    geoMap,
    ...(continuesShot ? { continuesShot } : {}),
  });
  const ok = shotJoinErrors([
    mkScene("s1", { projection: "mercator", theme: "vice-twilight", to: { lat: 40, lon: 10, zoom: 4 } }),
    mkScene("s2", { projection: "mercator", theme: "vice-twilight", to: { lat: 35, lon: 25, zoom: 6 } }, true),
  ]);
  expect(ok).toEqual([]);

  const mismatch = shotJoinErrors([
    mkScene("s1", { projection: "mercator", theme: "vice-twilight", to: { lat: 40, lon: 10, zoom: 4 } }),
    mkScene("s2", { projection: "globe", theme: "vice-twilight", to: { lat: 35, lon: 25, zoom: 6 } }, true),
  ]);
  expect(mismatch.some(e => e.includes("continuesShot geoMap must match"))).toBe(true);
});

test("interpolateMapCamera interpolates pitch/bearing and continues seamlessly from joinFrom", () => {
  const s1 = {
    from: { lat: 20, lon: 0, zoom: 1.4, pitch: 0, bearing: 0 },
    to: { lat: 41.9, lon: 12.5, zoom: 4.5, pitch: 24, bearing: -10 },
  };
  const s1End = interpolateMapCamera(s1, 1, false);
  expect(s1End.pitch).toBeCloseTo(24, 1);
  expect(s1End.bearing).toBeCloseTo(-10, 1);

  const s2 = {
    to: { lat: 37.9, lon: 23.7, zoom: 6, pitch: 32, bearing: 8 },
  };
  const s2Start = interpolateMapCamera(s2, 0, false, undefined, s1);
  expect(s2Start.lon).toBeCloseTo(s1End.lon, 3);
  expect(s2Start.lat).toBeCloseTo(s1End.lat, 3);
  expect(s2Start.zoom).toBeCloseTo(s1End.zoom, 3);
  expect(s2Start.pitch).toBeCloseTo(24, 1);
  expect(s2Start.bearing).toBeCloseTo(-10, 1);
});

test("globe visibility, route distance, scale bar, year ticker, and physical geography data work accurately", () => {
  // Centered on Europe (10°E, 48°N): Rome is visible, Sydney is on the back hemisphere
  expect(isGeoPointVisibleOnGlobe(12.5, 41.9, 10, 48)).toBe(true);
  expect(isGeoPointVisibleOnGlobe(151.2, -33.8, 10, 48)).toBe(false);

  // Manila -> Cebu is ~570 km
  const km = computeRouteDistanceKm([[120.98, 14.6], [123.88, 10.31]]);
  expect(km).toBeGreaterThan(530);
  expect(km).toBeLessThan(610);
  expect(formatDistanceKm(km)).toMatch(/^\d+ km$/);

  const sb = computeScaleBar(14.6, 260 * 5, 150);
  expect(sb.km).toBeGreaterThan(0);
  expect(sb.widthPx).toBeGreaterThanOrEqual(48);
  expect(sb.label).toContain("km");

  expect(evaluateYearTicker({ from: 1939, to: 1945 }, 0)).toBe("1939");
  expect(evaluateYearTicker({ from: 1939, to: 1945 }, 1)).toBe("1945");
  expect(evaluateYearTicker({ from: 49, to: 44, era: "BCE" }, 0)).toBe("49 BCE");

  for (const o of WORLD_OCEANS) {
    expect(o.lon).toBeGreaterThanOrEqual(-180);
    expect(o.lon).toBeLessThanOrEqual(180);
    expect(o.lat).toBeGreaterThanOrEqual(-90);
    expect(o.lat).toBeLessThanOrEqual(90);
  }
  for (const r of WORLD_RIVERS) {
    expect(r.points.length).toBeGreaterThanOrEqual(3);
    for (const [lon, lat] of r.points) {
      expect(lon).toBeGreaterThanOrEqual(-180);
      expect(lon).toBeLessThanOrEqual(180);
      expect(lat).toBeGreaterThanOrEqual(-90);
      expect(lat).toBeLessThanOrEqual(90);
    }
  }
});

test("collectPinObstacleBoxes and placeNonOverlappingLabel keep zone/route/country labels clear of pins", () => {
  const pins = [{ px: 760, py: 900, label: "Korea" }];
  const layouts = layoutPinLabels(pins, 1080, 1920);
  const obstacles = collectPinObstacleBoxes(pins, layouts);
  // Emits both teardrop body and label pill for each visible pin
  expect(obstacles).toHaveLength(2);

  // Zone anchored right above Seoul (like 38th parallel) must not collide with the Korea pin body or pill
  const placed = placeNonOverlappingLabel(760, 860, 240, 36, obstacles, 1080, 1920, false);
  expect(placed).not.toBeNull();
  for (const obs of obstacles) {
    expect(boxesOverlap(placed!.box, obs, 4)).toBe(false);
  }
  // Country label sitting right behind the pin label pill is detected as overlapping
  const pill = obstacles[1]!;
  const countryBox = { minX: pill.minX - 20, minY: pill.minY + 4, maxX: pill.maxX + 20, maxY: pill.maxY - 4 };
  expect(boxesOverlap(countryBox, pill, 10)).toBe(true);
});

test("smooth route-following camera tracks distant/multi-hemisphere routes across antimeridian and honors opt-out", () => {
  const circumnavSpec = GeoMapSpecSchema.parse({
    projection: "globe",
    from: { lat: 2.2, lon: 102.25, zoom: 1.8 },
    to: { lat: 9.91, lon: 125.07, zoom: 1.65 },
    routes: [
      {
        waypoints: [
          [102.25, 2.19],   // Malacca
          [18.42, -33.92],  // Cape of Good Hope
          [-5.98, 37.39],   // Seville / Europa
          [-70.9, -53.2],   // Strait of Magellan
          [-150.0, -10.0],  // Mid-Pacific (crosses antimeridian to Philippines)
          [125.07, 9.91],   // Limasawa / Asya
        ],
        marker: "ship",
      },
    ],
  });

  // Auto-activates because cumulative spherical arc >> 60°
  expect(geoRouteArcRad(circumnavSpec.routes![0]!.waypoints)).toBeGreaterThan(Math.PI);
  expect(shouldFollowRoute(circumnavSpec)).toBe(true);

  // Mid-route camera rotates into Europe/Atlantic hemisphere instead of staying stuck in Southeast Asia
  const midCam = interpolateMapCamera(circumnavSpec, 0.5, false, { width: 1080, height: 1920 }, undefined, 0.42);
  expect(isGeoPointVisibleOnGlobe(-5.98, 37.39, midCam.lon, midCam.lat)).toBe(true);

  // Smooth non-jerky angular steps across the entire journey including Pacific antimeridian (±180°) crossing
  let prev = sampleSmoothedRouteGeo(circumnavSpec.routes![0]!.waypoints, 0);
  expect(prev[0]).toBeCloseTo(102.25, 2);
  expect(prev[1]).toBeCloseTo(2.19, 2);
  for (let i = 1; i <= 40; i++) {
    const curr = sampleSmoothedRouteGeo(circumnavSpec.routes![0]!.waypoints, i / 40);
    expect(Number.isFinite(curr[0])).toBe(true);
    expect(Number.isFinite(curr[1])).toBe(true);
    // Max spherical step per 2.5% increment stays bounded (no 180°/360° jump at antimeridian)
    const stepDeg = Math.hypot(
      ((curr[0] - prev[0] + 540) % 360) - 180,
      curr[1] - prev[1],
    );
    expect(stepDeg).toBeLessThan(28);
    prev = curr;
  }
  expect(prev[0]).toBeCloseTo(125.07, 2);
  expect(prev[1]).toBeCloseTo(9.91, 2);

  // Opt-out (followRoute: false) and short local routes preserve direct from -> to behavior
  expect(shouldFollowRoute({ ...circumnavSpec, followRoute: false })).toBe(false);
  const shortLocal = GeoMapSpecSchema.parse({
    projection: "globe",
    from: { lat: 14.5, lon: 121.0, zoom: 3 },
    to: { lat: 10.3, lon: 123.9, zoom: 5 },
    routes: [{ waypoints: [[121.0, 14.5], [123.9, 10.3]] }],
  });
  expect(shouldFollowRoute(shortLocal)).toBe(false);

  // Back-hemisphere null gaps in buildProjectedRoute must emit pen-up M (never a glitchy chord across the globe)
  const gapped = buildProjectedRoute([[100, 400], [160, 420], null, null, [920, 430], [960, 410]], 1, 1080);
  expect(gapped.pathD.match(/\bM/g)?.length).toBe(2);
  expect(gapped.head).toEqual([960, 410]);

  // Route-following timeline stretches smoothly across ~80% of the scene (not compressed into 34%)
  const tlFollow = evaluateGeoMapTimeline(0.5, 101, 0, true, false, undefined, true);
  expect(tlFollow.routeProgressAt(0)).toBeGreaterThan(0.45);
  expect(tlFollow.routeProgressAt(0)).toBeLessThan(0.85);
});

test("world-atlas country features get 100% unique index-prefixed React keys (prevents globe DOM orphaning)", () => {
  const topo = JSON.parse(readFileSync("node_modules/world-atlas/countries-50m.json", "utf8"));
  const geoms = topo.objects.countries.geometries as Array<{ id?: string | number }>;
  const keys = geoms.map((g, idx) => `${idx}-${String(g.id ?? "x")}`);
  expect(new Set(keys).size).toBe(geoms.length);
});

test("maritime ocean routing keeps ship routes in open water and never cuts across continents", () => {
  // Every canonical sea-lane node and edge must stay over water
  for (const [id, [lon, lat]] of Object.entries(MARITIME_NODES)) {
    expect(isPointOnLand(lon, lat), `MARITIME_NODES.${id} should be over water`).toBe(false);
  }
  for (const [u, v] of MARITIME_EDGES) {
    expect(segmentCrossesLand(MARITIME_NODES[u]!, MARITIME_NODES[v]!), `edge ${u} -> ${v} crosses land`).toBe(false);
  }

  // A sparse ship route cutting across Africa & South America automatically detours over open oceans
  const sparse: [number, number][] = [
    [102.25, 2.19],   // Malacca
    [18.42, -33.92],  // Cape of Good Hope
    [-5.98, 37.39],   // Seville
    [-70.9, -53.2],   // Strait of Magellan
    [125.07, 9.91],   // Limasawa / Philippines
  ];
  const oceanRoute = routeShipOverOcean(sparse);
  expect(oceanRoute.length).toBeGreaterThan(sparse.length);
  // None of the interior sea-lane legs between ocean nodes cross continental land
  for (let i = 1; i + 1 < oceanRoute.length - 1; i++) {
    expect(segmentCrossesLand(oceanRoute[i]!, oceanRoute[i + 1]!), `ocean leg ${i} crosses land`).toBe(false);
  }

  // Non-ship routes (e.g. plane) remain direct great-circle arcs
  const planeSpec = GeoMapSpecSchema.parse({
    to: { lat: 37.39, lon: -5.98, zoom: 2 },
    routes: [{ waypoints: [[18.42, -33.92], [-5.98, 37.39]], marker: "plane" }],
  });
  expect(normalizeGeoRoutes(planeSpec)[0]!.waypoints).toHaveLength(2);
});

test("every geoMap theme resolves to a full globe3d palette, and paper-atlas keeps its own colours", async () => {
  const { resolveGlobePalette, parseMapColor } = await import("../../remotion/lib/geoMap.js");
  const keys = ["paperLand", "shelfShallow", "shelfDeep", "reliefLight", "reliefShadow", "rim"] as const;
  for (const [name, theme] of Object.entries(GEO_MAP_THEMES)) {
    const p = resolveGlobePalette(theme);
    for (const k of keys) {
      expect(typeof p[k], `${name}.${k}`).toBe("string");
      expect(parseMapColor(p[k]), `${name}.${k} parses`).not.toEqual([128, 128, 128]);
    }
    // relief light is brighter than relief shadow on every theme
    const lum = (c: string) => parseMapColor(c).reduce((a, b) => a + b, 0);
    expect(lum(p.reliefLight)).toBeGreaterThan(lum(p.reliefShadow));
  }
  const paper = resolveGlobePalette(GEO_MAP_THEMES["paper-atlas"]);
  expect(paper.paperLand).toBe(GEO_MAP_THEMES["paper-atlas"].paperLand);
  // derived land is lifted clear of the derived shelf colour on every older theme
  for (const name of ["vice-twilight", "satellite-dark", "editorial-parchment"] as const) {
    const p = resolveGlobePalette(GEO_MAP_THEMES[name]);
    const lum = (c: string) => parseMapColor(c).reduce((a, b) => a + b, 0);
    expect(Math.abs(lum(p.paperLand) - lum(p.shelfShallow)), name).toBeGreaterThan(60);
  }
});

test("a fixed line keeps its marker and line style, and plain labels appear on their planned frame", () => {
  const spec = GeoMapSpecSchema.parse({
    to: { lat: 14.5, lon: 121.05, zoom: 180 },
    routes: [{ waypoints: [[121.2, 15], [121.05, 14.2]], marker: "none", line: "solid" }],
    labels: [{ text: "Marikina", lat: 14.63, lon: 121.1, anchor: "start" }],
  });
  expect(normalizeGeoRoutes(spec)[0]).toMatchObject({ marker: "none", line: "solid" });

  const timing = { pins: [], zones: [], routes: [null], factions: [], territories: [], labels: [50] };
  const at = (frame: number) => evaluateGeoMapTimeline(frame / 99, 100, 0, true, false, timing).labelRevealAt(0);
  expect(at(50)).toBe(0);
  expect(at(53)).toBeGreaterThan(0.5);
  expect(at(56)).toBe(1);
});

test("lakesInView finds Laguna de Bay on a Metro Manila view and drops lakes that are off screen or specks", () => {
  const view = (scale: number) => ([lon, lat]: [number, number]): [number, number] => [540 + (lon - 121.05) * scale, 845 - (lat - 14.5) * scale];
  const near = lakesInView(view(1200), 1080, 1920).map(l => l.n);
  expect(near).toContain("Laguna de Bay");
  expect(near).not.toContain("Lake Superior");
  expect(lakesInView(view(5), 1080, 1920).map(l => l.n)).not.toContain("Laguna de Bay");
  expect(lakesInView(() => null, 1080, 1920)).toEqual([]);
});
