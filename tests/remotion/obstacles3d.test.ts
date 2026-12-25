import { describe, expect, it } from "vitest";
import { collectSceneObstacles, isPointColliding, resolveCharacterObstacles, CHARACTER_OBSTACLE_RADIUS } from "../../remotion/lib/obstacles3d.js";
import { withResolvedDressing, stageCast } from "../../remotion/lib/stageCast.js";
import type { Actor3dState } from "../../remotion/lib/actor3d.js";
import type { PlannedCharacter } from "../../src/script/carryOver.js";
import type { Scene3dSpec } from "../../src/script/scriptJson.js";

function makeActor(x: number, z: number, overrides: Partial<Actor3dState> = {}): Actor3dState {
  return {
    x,
    y: 0,
    z,
    moveMode: "stand",
    stridePhase: 0,
    facing: "right",
    expression: "neutral",
    prevExpression: "neutral",
    expressionBlend: 1,
    turn: 0,
    actionT: 1,
    actionElapsedSec: 0,
    action: "standing",
    prevAction: "standing",
    actionBlend: 1,
    fx: undefined,
    ...overrides,
  };
}

function makeScene(partial: Partial<Scene3dSpec>): Scene3dSpec {
  return {
    era: "modern",
    lighting: "day",
    ground: { kind: "asphalt", color: "#585D63", accent: "#3F444A", road: true },
    water: { layout: "none" },
    enclosure: { type: "open", archStyle: "none", windows: "none", ceiling: "none" },
    backdrop: "skyline",
    weather: "none",
    camera: "static",
    shot: "MS",
    ...partial,
  } as Scene3dSpec;
}

describe("3D character-vs-object collision avoidance (obstacles3d)", () => {
  it("pushes a character standing inside a jeepney prop cleanly outside its footprint", () => {
    const scene = makeScene({
      props: [{ type: "jeepney", x: 2.0, z: -2.0, rotY: 0, scale: 1.0 }],
    });
    const obstacles = collectSceneObstacles(scene);
    expect(obstacles).toHaveLength(1);

    // Character placed right inside the jeepney hood
    const [resolved] = resolveCharacterObstacles([makeActor(2.6, -1.8)], obstacles);
    const ob = obstacles[0]!;
    const dx = Math.abs(resolved!.x - ob.cx);
    const dz = Math.abs(resolved!.z - ob.cz);
    expect(dx >= ob.hx + CHARACTER_OBSTACLE_RADIUS || dz >= ob.hz + CHARACTER_OBSTACLE_RADIUS).toBe(true);
    // Prefers foreground (+Z) push so character stays visible in front of the vehicle
    expect(resolved!.z).toBeGreaterThan(ob.cz + ob.hz);
  });

  it("pushes a character out of a rotated setPiece counter while ignoring overhead roofs", () => {
    const scene = makeScene({
      setPieces: [
        {
          name: "market-stall",
          pos: [0, 0, 0],
          rotY: Math.PI / 4,
          parts: [
            { shape: "box", size: [2.2, 0.9, 1.0], pos: [0, 0.45, 0], color: "#8B5E3C" },
            // Overhead roof at y = 2.4 must NOT block standing characters beneath/beside it
            { shape: "box", size: [3.2, 0.2, 2.2], pos: [0, 2.4, 0], color: "#2A9D8F" },
          ],
        },
      ],
    });
    const obstacles = collectSceneObstacles(scene);
    // Only the counter part is collected; the roof is skipped
    expect(obstacles).toHaveLength(1);

    const [resolved] = resolveCharacterObstacles([makeActor(0.1, 0.1)], obstacles);
    // Verify in obstacle local frame that character is strictly outside
    const ob = obstacles[0]!;
    const c = Math.cos(-ob.rotY);
    const s = Math.sin(-ob.rotY);
    const lx = (resolved!.x - ob.cx) * c + (resolved!.z - ob.cz) * s;
    const lz = -(resolved!.x - ob.cx) * s + (resolved!.z - ob.cz) * c;
    expect(Math.abs(lx) >= ob.hx + CHARACTER_OBSTACLE_RADIUS || Math.abs(lz) >= ob.hz + CHARACTER_OBSTACLE_RADIUS).toBe(true);
  });

  it("ignores non-blocking props (flag, rice-paddy) and carried characters", () => {
    const scene = makeScene({
      props: [
        { type: "flag", flag: "philippines", x: 0, z: 0, scale: 1 },
        { type: "rice-paddy", x: 0, z: 0, scale: 1 },
        { type: "desk", x: 3, z: 0, scale: 1 },
      ],
    });
    const obstacles = collectSceneObstacles(scene);
    expect(obstacles).toHaveLength(1);
    expect(obstacles[0]!.name).toBe("desk");

    // Standing on flag/rice-paddy is untouched; carried actor inside desk is untouched
    const [a1, a2] = resolveCharacterObstacles(
      [makeActor(0, 0), makeActor(3, 0, { action: "carried" })],
      obstacles,
    );
    expect(a1!.x).toBe(0);
    expect(a1!.z).toBe(0);
    expect(a2!.x).toBe(3);
    expect(a2!.z).toBe(0);
  });

  it("escapes when pinched in a narrow gap between two obstacles (e.g. jeepney + trash-can)", () => {
    const scene = makeScene({
      props: [{ type: "jeepney", x: 1.6, z: -4.6, rotY: -1.48, scale: 1.15 }],
      dressing: [{ kind: "trash-can", pos: [3.9, 0, -2.5], scale: 1 }],
    });
    const obstacles = collectSceneObstacles(scene, 0, { "trash-can": [0.7, 0.9, 0.7] });
    const [resolved] = resolveCharacterObstacles([makeActor(2.95, -2.4)], obstacles);
    expect(isPointColliding(resolved!.x, resolved!.z, obstacles)).toBe(false);
    // Should step forward (+Z) out of the narrow alley rather than staying trapped inside the jeepney
    expect(resolved!.z).toBeGreaterThan(-2.0);
  });

  it("keeps seated characters on their chair and tucked up to their desk (never pushed behind the chair)", () => {
    const scene = makeScene({
      setPieces: [
        {
          name: "office_desk",
          pos: [0.05, 0, 0.42],
          parts: [
            { shape: "rounded-box", size: [2.2, 0.09, 0.86], pos: [0, 0.78, 0], color: "#7A4E32" },
            { shape: "box", size: [0.42, 0.74, 0.8], pos: [0.82, 0.37, 0], mirrorX: true, color: "#694128" },
          ],
        },
      ],
      dressing: [{ kind: "chair", pos: [-0.22, 0, -0.36], scale: 1 }],
    });
    const obstacles = collectSceneObstacles(scene, 0, { chair: [0.8, 1.4, 0.8] });
    const [seated] = resolveCharacterObstacles([makeActor(-0.22, -0.15, { action: "sit_type" })], obstacles);
    expect(seated!.x).toBeCloseTo(-0.22, 5);
    expect(seated!.z).toBeCloseTo(-0.15, 5);
  });

  it("ignores flat floor rugs and tabletop dressing so seated characters stay squarely on their chair", () => {
    const scene = makeScene({
      dressing: [
        { kind: "chair", pos: [0, 0, -0.65], scale: 1 },
        { kind: "rug", pos: [0, 0.01, 0.4], scale: 1 },
        { kind: "lamp", pos: [-0.85, 0.82, 0.45], scale: 1 },
      ],
    });
    const obstacles = collectSceneObstacles(scene, 0, { chair: [0.8, 1.4, 0.8], rug: [3.0, 0.02, 2.0], lamp: [0.6, 0.7, 0.6] });
    expect(obstacles.some(o => o.name === "rug" || o.name === "lamp")).toBe(false);
    const [seated] = resolveCharacterObstacles([makeActor(0, -0.44, { action: "sit_idle" })], obstacles);
    expect(seated!.x).toBeCloseTo(0, 5);
    expect(seated!.z).toBeCloseTo(-0.44, 5);
  });
});

describe("walkable deck set pieces", () => {
  const scene = {
    environment: "outdoor",
    setPieces: [{
      name: "stone_jetty_pier",
      pos: [-0.45, 0, 1.65],
      parts: [
        { shape: "rounded-box", size: [2.2, 0.24, 2.4], pos: [0, 0.12, 0], color: "#8a7a66" },
        { shape: "cylinder", size: [0.14, 0.9, 0.14], pos: [-0.95, 0.38, -0.8], color: "#5a4a3a" },
      ],
    }],
  } as unknown as Scene3dSpec;

  it("keeps people standing on a pier deck where they are, but still treats its posts as solid", () => {
    const obstacles = collectSceneObstacles(scene, 0);
    expect(obstacles).toHaveLength(1);
    const [onDeck] = resolveCharacterObstacles([makeActor(0, 0.9)], obstacles);
    expect(onDeck!.x).toBeCloseTo(0, 5);
    expect(onDeck!.z).toBeCloseTo(0.9, 5);
  });
});

describe("GLB model & dressing collision avoidance", () => {
  it("collects GLB model props (sedan-car) and built-in car props while skipping walkable watercraft & small tabletop models", () => {
    const scene = makeScene({
      props: [
        { type: "model", model: "sedan-car", x: -2.3, z: -2.8, rotY: 0.4, scale: 1 },
        { type: "car", x: 3.5, z: -2.5, rotY: 0, scale: 1 },
        { type: "model", model: "sail-ship", x: 0, z: -12, scale: 1 },
        { type: "model", model: "modern-laptop", x: 0, y: 1.32, z: 0.5, scale: 1 },
      ],
    });
    const catalog = {
      "sedan-car": { targetHeightM: 1.55, footprint: [1.9, 4.4] as const },
      "sail-ship": { targetHeightM: 6.2, footprint: [3.2, 8.8] as const },
      "modern-laptop": { targetHeightM: 0.32, footprint: [0.45, 0.38] as const },
    };
    const obstacles = collectSceneObstacles(scene, 0, undefined, undefined, catalog);
    expect(obstacles.map(o => o.name)).toEqual(["model:sedan-car", "car"]);
    // Built-in car is rotated 90deg by Props3D so X is length (~4.48) and Z is width (~2.22)
    expect(obstacles[1]!.hx).toBeCloseTo(2.24, 2);
    expect(obstacles[1]!.hz).toBeCloseTo(1.11, 2);

    // Worker placed inside sedan-car (exact s4 regression case) is pushed cleanly outside
    const [worker] = resolveCharacterObstacles([makeActor(-2.35, -1.65)], obstacles);
    expect(isPointColliding(worker!.x, worker!.z, obstacles)).toBe(false);
  });

  it("pushes overlapping streetlight dressing clear of sedan-car in withResolvedDressing", () => {
    const scene = makeScene({
      props: [{ type: "model", model: "sedan-car", x: -2.3, z: -2.8, rotY: 0.4, scale: 1 }],
      dressing: [{ kind: "streetlight", pos: [-3, 0, -3.5], color: "#2C3038" }],
    });
    const catalog = { "sedan-car": { targetHeightM: 1.55, footprint: [1.9, 4.4] as const } };
    const { scene3d } = withResolvedDressing(scene, [], catalog);
    const pos = scene3d.dressing![0]!.pos;
    expect(pos[0]).not.toBeCloseTo(-3, 1);
    const obstacles = collectSceneObstacles({ ...scene3d, dressing: [] }, 0, undefined, undefined, catalog);
    expect(isPointColliding(pos[0], pos[2], obstacles, 0.2)).toBe(false);
  });

  it("keeps characters clear of obstacles even after meetPartners runs in stageCast", () => {
    const scene = makeScene({
      props: [{ type: "model", model: "sedan-car", x: 0, z: 0, rotY: 0, scale: 1 }],
    });
    const chars = [
      { id: "a", role: "citizen", action: "standing", x: 0.0, z: 2.9, facing: "left" },
      { id: "b", role: "citizen", action: "punch", x: 1.6, z: 2.1, facing: "left" },
    ] as unknown as PlannedCharacter[];
    const catalog = { "sedan-car": { targetHeightM: 1.55, footprint: [1.9, 4.4] as const } };
    const cast = stageCast(scene, chars, 30, 0.5, 90, 30, catalog);
    const obstacles = collectSceneObstacles(scene, 0, undefined, undefined, catalog);
    for (const st of cast) {
      expect(isPointColliding(st.x, st.z, obstacles, 0.24)).toBe(false);
    }
  });
});
