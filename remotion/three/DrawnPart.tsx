import React, { useMemo } from "react";
import * as THREE from "three";
import type { SurfaceMaterialKind } from "../lib/materials";
import { drawn, INK_WIDTH, inkShell, NIGHT_LIFT, type Surface } from "../lib/objects/drawing";
import { INK } from "../lib/ink3d";
import { SurfaceMaterial } from "./materials";
import { useRenderStyle } from "./RenderStyleContext";
import { surfaceTexture } from "./surfaceTextures";

/** Where a hand-built part sits in its set piece, for shading and the width of its ink edge. */
export type PartContext = { toObject: THREE.Matrix4; neighbours: THREE.Box3[]; height: number; scale: number; night?: boolean; key: string };

const cache = new Map<string, { geo: THREE.BufferGeometry; ink: THREE.BufferGeometry }[]>();

/** One part of a hand-built set piece, drawn by the same rules as a library object. */
export const DrawnPart: React.FC<{
  geometries: THREE.BufferGeometry[];
  /** Everything that decides the part's shape, so it is only drawn once. */
  shapeKey: string;
  surface: Surface;
  kind: SurfaceMaterialKind;
  color: string;
  finish?: React.ComponentProps<typeof SurfaceMaterial>["finish"];
  emissive?: string;
  emissiveIntensity?: number;
  outline: boolean;
  context: PartContext;
}> = ({ geometries, shapeKey, surface, kind, color, finish, emissive, emissiveIntensity, outline, context }) => {
  const { inkOutlines } = useRenderStyle();
  const { toObject, neighbours, height, scale, night } = context;
  // Keyed by value: the context objects are new on every frame, the shapes they describe are not.
  const key = `${shapeKey}|${surface}|${context.key}`;
  const built = useMemo(() => {
    let hit = cache.get(key);
    if (!hit) {
      hit = geometries.map(g => {
        g.computeBoundingBox();
        const size = g.boundingBox!.getSize(new THREE.Vector3());
        // Thin parts get a thinner edge so the ink never swallows them.
        const width = Math.min(INK_WIDTH / scale, Math.max(0.003, Math.min(size.x, size.y, size.z) * 0.2));
        return { geo: drawn(g, surface, height, { toObject, neighbours }), ink: inkShell(g, width) };
      });
      cache.set(key, hit);
    }
    return hit;
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const map = surfaceTexture(surface, color);
  const lift = !emissive && night;
  return (
    <>
      {built.map((b, i) => (
        <React.Fragment key={i}>
          <mesh geometry={b.geo} castShadow receiveShadow userData={{ ink: false }}>
            <SurfaceMaterial
              key={lift ? "night" : "day"}
              kind={kind}
              color={color}
              finish={finish}
              map={map}
              vertexColors
              aoVertexColors
              {...(emissive ? { emissive, emissiveIntensity } : lift ? { emissive: "#FFFFFF", emissiveMap: map, emissiveIntensity: NIGHT_LIFT } : {})}
            />
          </mesh>
          {outline && inkOutlines !== "off" && (
            <mesh geometry={b.ink} userData={{ ink: false }}>
              <meshBasicMaterial color={INK} side={THREE.BackSide} />
            </mesh>
          )}
        </React.Fragment>
      ))}
    </>
  );
};
