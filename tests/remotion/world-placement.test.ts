import { describe, expect, test } from "vitest";
import {
  animalDomain,
  deckHeightAt,
  dressingDomain,
  isZInWater,
  propDomain,
  ROOM_WALL_BOUNDS,
  snapWallDressingPos,
  validateWorldPlacement,
  WATER_LAYOUT_METRICS,
  worldZonesFor,
} from "../../remotion/lib/worldPlacement.js";
import { withResolvedDressing } from "../../remotion/lib/stageCast.js";
import type { CharacterSpec, Scene3dSpec } from "../../src/script/scriptJson.js";

function baseScene(overrides: Partial<Scene3dSpec> = {}): Scene3dSpec {
  return {
    lighting: "day",
    camera: "dolly-in",
    shot: "MS",
    props: [],
    setPieces: [],
    ...overrides,
  } as Scene3dSpec;
}

describe("worldPlacement — spatial zones, domains, and validation", () => {
  test("classifies props, dressing, and animals into real-world domains", () => {
    expect(propDomain("ship")).toBe("water-surface");
    expect(propDomain("fishing-boat")).toBe("water-surface");
    expect(propDomain("warship")).toBe("water-surface");
    expect(propDomain("submarine")).toBe("underwater");
    expect(propDomain("coral-reef")).toBe("underwater");
    expect(propDomain("planet")).toBe("space");
    expect(propDomain("airplane")).toBe("airborne");
    expect(propDomain("bus")).toBe("land-vehicle");
    expect(propDomain("house")).toBe("outdoor-land");
    expect(propDomain("island")).toBe("island");
    expect(propDomain("model", "water-surface")).toBe("water-surface");

    expect(dressingDomain("poster")).toBe("wall-mounted");
    expect(dressingDomain("car")).toBe("land-vehicle");
    expect(dressingDomain("sofa")).toBe("indoor-floor");
    expect(dressingDomain("streetlight")).toBe("outdoor-land");

    expect(animalDomain("shark")).toBe("underwater");
    expect(animalDomain("horse")).toBe("land-actor");
    expect(animalDomain("eagle")).toBe("airborne");
  });

  test("rejects ships with no water or on the land side of a shoreline", () => {
    const noWater = baseScene({
      ground: { kind: "grass", road: false },
      props: [{ type: "ship", x: 0, z: 0, scale: 1 }],
    });
    expect(validateWorldPlacement("s1", noWater).errors[0]).toMatch(/has no water/i);

    const beachedHorizon = baseScene({
      water: { layout: "horizon", waveAmp: 0.05 },
      props: [{ type: "fishing-boat", x: 0, z: 0, scale: 1 }],
    });
    expect(validateWorldPlacement("s2", beachedHorizon).errors[0]).toMatch(/on land/i);

    const validHorizon = baseScene({
      water: { layout: "horizon", waveAmp: 0.05 },
      props: [{ type: "ship", x: 0, z: -10, scale: 1 }],
    });
    expect(validateWorldPlacement("s3", validHorizon).errors).toEqual([]);
  });

  test("rejects land objects and unsupported characters in water, but allows sailors on ship decks", () => {
    const carInSea = baseScene({
      water: { layout: "full", waveAmp: 0.05 },
      dressing: [{ kind: "car", pos: [0, 0, 0] }],
    });
    expect(validateWorldPlacement("s4", carInSea).errors[0]).toMatch(/inside the water zone/i);

    const sailor = { role: "soldier", prop: "none", position: "center", action: "binoculars", expression: "neutral", x: 0, z: 0 } as CharacterSpec;
    const drowning = baseScene({ water: { layout: "full", waveAmp: 0.05 } });
    expect(validateWorldPlacement("s5", drowning, [sailor]).errors[0]).toMatch(/standing on water/i);

    const aboardShip = baseScene({
      water: { layout: "full", waveAmp: 0.05 },
      props: [{ type: "ship", x: 0, z: 0, scale: 1 }],
    });
    expect(validateWorldPlacement("s6", aboardShip, [sailor]).errors).toEqual([]);
    const zones = worldZonesFor(aboardShip);
    expect(zones.waterY).toBe(WATER_LAYOUT_METRICS.full.waterY);
    expect(deckHeightAt(zones, 0, 0)).toBeGreaterThan(0);
  });

  test("rejects habitat mismatches for underwater, space, airborne, and wall-mounted objects", () => {
    const sharkOnLand = baseScene({
      ground: { kind: "grass", road: false },
      animals: [{ species: "shark", pos: [0, 0, 0], behavior: "swim_cruise" }],
    });
    expect(validateWorldPlacement("s7", sharkOnLand).errors[0]).toMatch(/aquatic animal/i);

    const floatingPoster = baseScene({
      ground: { kind: "grass", road: false },
      dressing: [{ kind: "poster", pos: [0, 2, -5] }],
    });
    expect(validateWorldPlacement("s8", floatingPoster).errors[0]).toMatch(/wall-mounted/i);

    const planeIndoors = baseScene({
      enclosure: { type: "room", archStyle: "none", windows: "none", ceiling: "flat" },
      props: [{ type: "airplane", x: 0, z: 0, scale: 1 }],
    });
    expect(validateWorldPlacement("s9", planeIndoors).errors[0]).toMatch(/airborne/i);
  });

  test("supports explicit placement: 'free' escape hatch and snaps indoor wall dressing", () => {
    const surrealShip = baseScene({
      ground: { kind: "sand", road: false },
      props: [{ type: "ship", x: 0, z: 0, scale: 1, placement: "free" } as never],
    });
    expect(validateWorldPlacement("s10", surrealShip).errors).toEqual([]);

    const snapped = snapWallDressingPos([1, 2.2, -7.8], true);
    expect(snapped[2]).toBeCloseTo(ROOM_WALL_BOUNDS.backZ + 0.06, 4);
    expect(snapWallDressingPos([1, 2.2, -7.8], false)).toEqual([1, 2.2, -7.8]);
  });

  test("withResolvedDressing grounds watercraft to waterline, elevates sailors onto decks, and snaps indoor wall frames", () => {
    const sailor = { role: "soldier", prop: "none", position: "center", action: "binoculars", expression: "neutral", x: 0, z: 0 } as CharacterSpec;
    const seaScene = baseScene({
      water: { layout: "full", waveAmp: 0.05 },
      ground: { kind: "none", road: false },
      props: [{ type: "ship", x: 0, z: 0, scale: 1 }],
    });
    const res = withResolvedDressing(seaScene, [sailor]);
    expect(res.scene3d.props[0]!.y).toBe(WATER_LAYOUT_METRICS.full.waterY);
    expect(res.characters[0]!.y).toBeGreaterThan(0);

    const roomScene = baseScene({
      enclosure: { type: "room", archStyle: "none", windows: "none", ceiling: "flat" },
      dressing: [{ kind: "poster", pos: [0, 2.4, -7.7] }],
    });
    const roomRes = withResolvedDressing(roomScene, []);
    expect(roomRes.scene3d.dressing![0]!.pos[2]).toBeCloseTo(ROOM_WALL_BOUNDS.backZ + 0.06, 4);
  });

  test("interpolates sloped ship gangplanks and grounds hollow boat-hull cockpits", () => {
    const boardingScene = baseScene({
      water: { layout: "full", waveAmp: 0.05 },
      props: [{ type: "ship", x: 0, y: 0, z: 0, scale: 1, boarding: "gangplank", boardingSide: "starboard" }],
      setPieces: [
        {
          name: "visayan_boloto",
          pos: [4, -0.55, 0],
          parts: [{ shape: "boat-hull", hullStyle: "dugout", size: [3.0, 0.45, 0.72], pos: [0, 0, 0], color: "#7A5033" }],
        },
      ] as never,
    });
    const zones = worldZonesFor(boardingScene);
    const yNearHull = deckHeightAt(zones, 0.2, 2.7);
    const yMidRamp = deckHeightAt(zones, 0.2, 4.6);
    const yNearShore = deckHeightAt(zones, 0.2, 6.4);
    expect(yNearHull).toBeGreaterThan(yMidRamp);
    expect(yMidRamp).toBeGreaterThan(yNearShore);
    expect(yNearShore).toBeLessThan(0.25);

    const paddler = { role: "citizen", prop: "none", position: "center", action: "row", expression: "neutral", x: 4, z: 0 } as CharacterSpec;
    expect(validateWorldPlacement("s11", boardingScene, [paddler]).errors).toEqual([]);
  });

  test("rejects trees and foliage setPieces in water or on the shoreline margin", () => {
    expect(isZInWater("full", 0)).toBe(true);
    expect(isZInWater("horizon", -9.6, 0.5)).toBe(true);
    expect(isZInWater("horizon", -7.8, 0.5)).toBe(true);
    expect(isZInWater("horizon", -5.8, 0.5)).toBe(false);
    expect(isZInWater("ocean-front", 4.3, 0.5)).toBe(true);
    expect(isZInWater("ocean-front", 3.5, 0.5)).toBe(false);

    const treeInWater = baseScene({
      water: { layout: "horizon", waveAmp: 0.05 },
      props: [{ type: "tree", x: -3, z: -9.0, scale: 1 }],
      setPieces: [
        {
          name: "coastal_palm_cluster",
          pos: [3, 0, -7.8],
          parts: [{ shape: "cone", size: [0.5, 1, 0.5], pos: [0, 0.5, 0], color: "#2F7D42" }],
        },
      ] as never,
    });
    const res = validateWorldPlacement("s12", treeInWater, []);
    expect(res.errors.some(e => e.includes('land prop "tree"'))).toBe(true);
    expect(res.errors.some(e => e.includes('tree/foliage setPiece "coastal_palm_cluster"'))).toBe(true);

    const treeOnLand = baseScene({
      water: { layout: "horizon", waveAmp: 0.05 },
      props: [{ type: "tree", x: -3, z: -4.0, scale: 1 }],
    });
    expect(validateWorldPlacement("s13", treeOnLand, []).errors).toEqual([]);
  });
});
