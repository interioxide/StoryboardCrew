import React, { useMemo } from "react";
import * as THREE from "three";

export type Finish = { color: string; metalness: number; roughness: number; grain: number };

/** The cut in effect on a part: its plane, and how its cut face is hatched. */
export type Cut = { plane: THREE.Plane; face: string; hatch: string; angle: number; order: number };

let grainMap: THREE.DataTexture | null = null;
/** A small fixed speckle, so cast and machined surfaces reflect differently from polished ones. */
function grain(): THREE.DataTexture {
  if (grainMap) return grainMap;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const v = 128 + Math.round((((Math.sin(i * 12.9898) * 43758.5453) % 1) + 1) % 1 * 127);
    data.set([v, v, v, 255], i * 4);
  }
  grainMap = new THREE.DataTexture(data, size, size);
  grainMap.wrapS = grainMap.wrapT = THREE.RepeatWrapping;
  grainMap.repeat.set(3, 3);
  grainMap.needsUpdate = true;
  return grainMap;
}

function hatchTexture(face: string, hatch: string, angle: number): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = face;
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = hatch;
  g.lineWidth = 5;
  for (let x = -64; x <= 128; x += 32) {
    g.beginPath();
    g.moveTo(x, 64);
    g.lineTo(x + 64, 0);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  t.center.set(0.5, 0.5);
  t.rotation = angle;
  t.repeat.set(120, 120);
  return t;
}

const CAP_SIZE = 12;

/** One closed solid: surface, light ink edges and, when cut, a filled hatched face made with the stencil. */
export const Solid: React.FC<{
  geometry: THREE.BufferGeometry;
  finish: Finish;
  /** Edge colour; omitted for round parts whose edges would add nothing. */
  ink?: string;
  cut?: Cut | undefined;
  emissive?: string;
  /** 1 is solid; lower fades the surface to a see-through shell whose edges stay visible. */
  opacity?: number;
  /** An unlit colour that replaces the material, so it matches a legend exactly. */
  flat?: string | undefined;
  /** Draw the ink edges at full strength (the spotlit part). */
  strong?: boolean | undefined;
}> = ({ geometry, finish, ink, cut, emissive, opacity = 1, flat, strong }) => {
  const edges = useMemo(() => new THREE.EdgesGeometry(geometry, 32), [geometry]);
  const planes = useMemo(() => (cut ? [cut.plane] : null), [cut]);
  const hatched = useMemo(() => (cut ? hatchTexture(cut.face, cut.hatch, cut.angle) : null), [cut?.face, cut?.hatch, cut?.angle]);
  return (
    <>
      {/* A faded shell draws after what it encloses, writes no depth and casts no shadow. */}
      <mesh geometry={geometry} castShadow={opacity > 0.6} receiveShadow renderOrder={opacity < 1 ? 1002 : 1000}>
        {flat ? (
          <meshBasicMaterial
            // Fading changes the shader, so it needs a material of its own: every browser tab must draw it alike.
            key={opacity < 1 ? "flat-faded" : "flat"}
            color={flat}
            toneMapped={false}
            clippingPlanes={planes}
            transparent={opacity < 1}
            opacity={opacity}
            depthWrite={opacity >= 1}
          />
        ) : (
          <meshStandardMaterial
            key={opacity < 1 ? "faded" : "solid"}
            color={finish.color}
            metalness={finish.metalness}
            roughness={finish.roughness}
            bumpMap={finish.grain ? grain() : null}
            bumpScale={finish.grain * 0.6}
            emissive={emissive ?? "#000000"}
            clippingPlanes={planes}
            clipShadows
            transparent={opacity < 1}
            opacity={opacity}
            depthWrite={opacity >= 1}
          />
        )}
      </mesh>
      {ink && (
        <lineSegments geometry={edges} renderOrder={1001}>
          <lineBasicMaterial color={ink} transparent opacity={strong ? 1 : opacity < 1 ? 0.75 : 0.55} clippingPlanes={planes} />
        </lineSegments>
      )}
      {cut && hatched && opacity >= 1 && (
        <>
          {([[THREE.BackSide, THREE.IncrementWrapStencilOp], [THREE.FrontSide, THREE.DecrementWrapStencilOp]] as const).map(([side, op]) => (
            <mesh key={side} geometry={geometry} renderOrder={cut.order}>
              <meshBasicMaterial
                side={side}
                clippingPlanes={planes}
                colorWrite={false}
                depthWrite={false}
                depthTest={false}
                stencilWrite
                stencilFunc={THREE.AlwaysStencilFunc}
                stencilFail={op}
                stencilZFail={op}
                stencilZPass={op}
              />
            </mesh>
          ))}
        </>
      )}
    </>
  );
};

/** The face of one cut solid: drawn where its stencil passes left a mark. It lives outside the machine's transform. */
export const CapFace: React.FC<{ cut: Cut }> = ({ cut }) => {
  const map = useMemo(() => hatchTexture(cut.face, cut.hatch, cut.angle), [cut.face, cut.hatch, cut.angle]);
  // The plane keeps the side its normal points to; the face looks the other way, toward what was removed.
  const { normal, constant } = cut.plane;
  const facing = useMemo(
    () => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal.clone().negate()),
    [normal.x, normal.y, normal.z],
  );
  return (
    <mesh position={normal.clone().multiplyScalar(-constant)} quaternion={facing} renderOrder={cut.order + 0.5} onAfterRender={gl => gl.clearStencil()}>
      <planeGeometry args={[CAP_SIZE, CAP_SIZE]} />
      <meshBasicMaterial
        map={map}
        toneMapped={false}
        stencilWrite
        stencilRef={0}
        stencilFunc={THREE.NotEqualStencilFunc}
        stencilFail={THREE.ReplaceStencilOp}
        stencilZFail={THREE.ReplaceStencilOp}
        stencilZPass={THREE.ReplaceStencilOp}
      />
    </mesh>
  );
};
