import React, { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { SetPieceObjectName } from "../../src/script/setPieceObjects";
import { drawn, INK_WIDTH, inkShell, NIGHT_LIFT, type Surface } from "../lib/objects/drawing";
import { INK } from "../lib/ink3d";
import { buildObject, type ObjectOptions } from "../lib/objects/recipes";
import { useRenderStyle } from "./RenderStyleContext";
import { surfaceTexture } from "./surfaceTextures";

const FINISH: Record<Surface, { roughness: number; metalness: number }> = {
  wood: { roughness: 0.62, metalness: 0 }, stone: { roughness: 0.92, metalness: 0 }, weave: { roughness: 0.95, metalness: 0 },
  clay: { roughness: 0.55, metalness: 0 }, metal: { roughness: 0.38, metalness: 0.7 }, plaster: { roughness: 0.9, metalness: 0 },
  tile: { roughness: 0.7, metalness: 0 }, cloth: { roughness: 0.85, metalness: 0 }, glow: { roughness: 0.6, metalness: 0 },
  plain: { roughness: 0.6, metalness: 0 },
};

type Group = { surface: Surface; color: string; geo: THREE.BufferGeometry };
type Built = { groups: Group[]; ink: THREE.BufferGeometry };
const cache = new Map<string, Built>();

/** Parts of one object merged by surface and colour, so each is a single draw. */
function build(name: SetPieceObjectName, o: ObjectOptions, inkWidth: number): Built {
  const key = JSON.stringify([name, o, inkWidth]);
  let built = cache.get(key);
  if (!built) {
    const byLook = new Map<string, { surface: Surface; color: string; geos: THREE.BufferGeometry[] }>();
    const shells: THREE.BufferGeometry[] = [];
    for (const p of buildObject(name, o)) {
      shells.push(inkShell(p.geo, inkWidth));
      const look = `${p.surface}:${p.color}`;
      const entry = byLook.get(look) ?? byLook.set(look, { surface: p.surface, color: p.color, geos: [] }).get(look)!;
      entry.geos.push(drawn(p.geo, p.surface, o.size[1]));
    }
    built = {
      groups: [...byLook.values()].map(g => ({ surface: g.surface, color: g.color, geo: mergeGeometries(g.geos)! })),
      ink: mergeGeometries(shells)!,
    };
    cache.set(key, built);
  }
  return built;
}

/** A library object standing on y = 0, with its textures, shading and ink edge. */
export const LibraryObject3D: React.FC<{ name: SetPieceObjectName; scale?: number; night?: boolean } & ObjectOptions> = ({ name, scale = 1, night, ...o }) => {
  const { inkOutlines } = useRenderStyle();
  // The edge keeps one width on screen however much the piece is scaled.
  const inkWidth = INK_WIDTH / scale;
  const built = useMemo(() => build(name, o, inkWidth), [name, inkWidth, JSON.stringify(o)]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <group>
      {built.groups.map((g, i) => {
        const map = surfaceTexture(g.surface, g.color);
        const lift = g.surface === "glow" ? 0.85 : night ? NIGHT_LIFT : 0;
        return (
          <mesh key={i} geometry={g.geo} castShadow={g.surface !== "glow"} receiveShadow userData={{ ink: false }}>
            {/* Keyed on the lift so the shader is rebuilt when the emissive map comes or goes. */}
            <meshStandardMaterial
              key={lift}
              map={map}
              vertexColors
              {...FINISH[g.surface]}
              {...(lift ? { emissive: "#FFFFFF", emissiveMap: map, emissiveIntensity: lift } : {})}
            />
          </mesh>
        );
      })}
      {inkOutlines !== "off" && (
        <mesh geometry={built.ink} userData={{ ink: false }}>
          <meshBasicMaterial color={INK} side={THREE.BackSide} />
        </mesh>
      )}
    </group>
  );
};
