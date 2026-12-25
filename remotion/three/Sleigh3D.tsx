/** A scrolled wooden sleigh pulled by a harnessed team of reindeer, facing +X. */
import React, { useMemo } from "react";
import * as THREE from "three";
import { Inked } from "./Inked";
import { SurfaceMaterial } from "./materials";
import { MAX_REINDEER, rigCentreX, taperedTube, teamPositions, type V3 } from "../lib/sleighGeometry";

const COAT = "#8A5A36";
const COAT_DARK = "#5E3B24";
const CREAM = "#E9DCC3";
const ANTLER = "#D9C196";
const HOOF = "#2A1E17";
const LEATHER = "#7A1F1B";
const GOLD = "#D9A93C";
const NOSE = "#241712";

type Kind = "fur" | "wood" | "metal" | "fabric";

const Tube: React.FC<{ pts: V3[]; radii: number[]; color: string; kind?: Kind; segments?: number; position?: V3 }> = ({ pts, radii, color, kind = "fur", segments, position }) => {
  const geo = useMemo(() => taperedTube(pts, radii, segments), [JSON.stringify(pts), JSON.stringify(radii), segments]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <mesh geometry={geo} position={position} castShadow>
      <SurfaceMaterial kind={kind} color={color} />
    </mesh>
  );
};

const Ball: React.FC<{ at: V3; r: number; color: string; kind?: Kind; scale?: V3 }> = ({ at, r, color, kind = "fur", scale }) => (
  <mesh position={at} scale={scale} castShadow>
    <sphereGeometry args={[r, 12, 10]} />
    <SurfaceMaterial kind={kind} color={color} />
  </mesh>
);

/** One branched antler (main beam plus tines), on the side `s` of the head. */
const Antler: React.FC<{ s: 1 | -1 }> = ({ s }) => (
  <group>
    <Tube color={ANTLER} kind="wood" pts={[[0, 0, s * 0.05], [-0.08, 0.14, s * 0.12], [-0.12, 0.3, s * 0.19], [-0.02, 0.44, s * 0.22], [0.1, 0.5, s * 0.2]]} radii={[0.028, 0.024, 0.02, 0.015, 0.006]} />
    <Tube color={ANTLER} kind="wood" segments={10} pts={[[-0.02, 0.07, s * 0.08], [0.09, 0.14, s * 0.1], [0.16, 0.2, s * 0.09]]} radii={[0.018, 0.012, 0.004]} />
    <Tube color={ANTLER} kind="wood" segments={10} pts={[[-0.12, 0.29, s * 0.19], [-0.23, 0.38, s * 0.22], [-0.25, 0.48, s * 0.21]]} radii={[0.017, 0.012, 0.004]} />
    <Tube color={ANTLER} kind="wood" segments={10} pts={[[-0.05, 0.4, s * 0.21], [-0.04, 0.5, s * 0.25], [-0.07, 0.58, s * 0.26]]} radii={[0.014, 0.01, 0.004]} />
  </group>
);

/** A jointed leg hanging from a hip at the origin: muscled upper leg, knee, slim shin and split hoof. */
const Leg: React.FC<{ hind: boolean; swing: number; fold: number }> = ({ hind, swing, fold }) => {
  const knee: V3 = hind ? [-0.08, -0.26, 0] : [0.02, -0.26, 0];
  return (
    <group rotation={[0, 0, swing]}>
      <Inked thickness={0.012}>
        <Tube color={COAT} segments={12} pts={[[0, 0.04, 0], [hind ? -0.02 : 0.02, -0.12, 0], knee]} radii={[hind ? 0.085 : 0.07, 0.05, 0.032]} />
        <group position={knee} rotation={[0, 0, hind ? fold : -fold]}>
          <Tube color={COAT_DARK} segments={10} pts={[[0, 0, 0], [hind ? 0.04 : 0, -0.13, 0], [hind ? 0.07 : 0.01, -0.25, 0]]} radii={[0.033, 0.022, 0.025]} />
          <Tube color={HOOF} segments={6} pts={[[hind ? 0.07 : 0.01, -0.245, 0], [hind ? 0.105 : 0.045, -0.305, 0]]} radii={[0.028, 0.042]} />
        </group>
      </Inked>
    </group>
  );
};

const Reindeer: React.FC<{ phase: number; t: number; flying: boolean }> = ({ phase, t, flying }) => {
  const run = t * Math.PI * 2 * 1.6 + phase;
  const swing = (lag: number) => (flying ? Math.sin(run + lag) * 0.55 : 0);
  const fold = (lag: number) => (flying ? Math.max(0, Math.cos(run + lag)) * 0.9 : 0);
  const bob = flying ? Math.sin(run) * 0.045 : Math.sin(run * 0.25) * 0.006;
  return (
    <group position={[0, bob, 0]} rotation={[0, 0, flying ? Math.sin(run + 0.6) * 0.05 : 0]}>
      <Inked thickness={0.018}>
        {/* Body: round haunch, waist and deep chest in one surface */}
        <Tube color={COAT} segments={28} pts={[[-0.45, 0.66, 0], [-0.3, 0.68, 0], [-0.02, 0.63, 0], [0.24, 0.65, 0], [0.4, 0.68, 0]]} radii={[0.07, 0.19, 0.155, 0.2, 0.09]} />
        {/* Neck, rising from the chest */}
        <Tube color={COAT} segments={14} pts={[[0.24, 0.68, 0], [0.42, 0.86, 0], [0.5, 1.03, 0]]} radii={[0.15, 0.085, 0.07]} />
        {/* Shaggy pale ruff under the neck */}
        <Tube color={CREAM} segments={14} pts={[[0.31, 0.58, 0], [0.44, 0.72, 0], [0.53, 0.94, 0]]} radii={[0.09, 0.08, 0.035]} />
        {/* Head and long muzzle */}
        <Tube color={COAT} segments={18} pts={[[0.43, 1.07, 0], [0.54, 1.08, 0], [0.66, 1.02, 0], [0.76, 0.97, 0]]} radii={[0.06, 0.105, 0.064, 0.048]} />
        <Ball at={[0.765, 0.968, 0]} r={0.052} color={CREAM} />
        <Ball at={[0.805, 0.975, 0]} r={0.027} color={NOSE} />
        {/* Ears */}
        {([-1, 1] as const).map(s => (
          <Tube key={s} color={COAT} segments={8} pts={[[0.48, 1.13, s * 0.07], [0.43, 1.19, s * 0.14], [0.37, 1.21, s * 0.18]]} radii={[0.025, 0.036, 0.004]} />
        ))}
        {/* Tail and pale rump */}
        <Ball at={[-0.4, 0.66, 0]} r={0.1} color={CREAM} scale={[0.7, 1.15, 1.25]} />
        <Tube color={CREAM} segments={8} pts={[[-0.43, 0.73, 0], [-0.52, 0.77, 0], [-0.57, 0.72, 0]]} radii={[0.05, 0.045, 0.008]} />
      </Inked>
      {([-1, 1] as const).map(s => (
        <React.Fragment key={s}>
          <Ball at={[0.6, 1.095, s * 0.082]} r={0.021} color={NOSE} kind="metal" />
          <Ball at={[0.612, 1.104, s * 0.1]} r={0.006} color="#FFFFFF" />
          <group position={[0.49, 1.14, 0]}>
            <Inked thickness={0.009}><Antler s={s} /></Inked>
          </group>
        </React.Fragment>
      ))}
      {([-1, 1] as const).flatMap(s => [
        <group key={`f${s}`} position={[0.24, 0.58, s * 0.11]}>
          <Leg hind={false} swing={swing(s * 0.35)} fold={fold(s * 0.35)} />
        </group>,
        <group key={`h${s}`} position={[-0.29, 0.6, s * 0.12]}>
          <Leg hind swing={swing(Math.PI * 0.75 + s * 0.35)} fold={fold(Math.PI * 0.75 + s * 0.35)} />
        </group>,
      ])}
      {/* Collar with bells, and a saddle strap */}
      <group position={[0.38, 0.8, 0]} rotation={[0, 0, -0.75]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1, 1.05, 1]}>
          <torusGeometry args={[0.122, 0.022, 8, 24]} />
          <SurfaceMaterial kind="fabric" color={LEATHER} />
        </mesh>
      </group>
      {[-0.07, 0, 0.07].map(z => <Ball key={z} at={[0.47, 0.71, z]} r={0.026} color={GOLD} kind="metal" />)}
      <mesh position={[0.02, 0.645, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.162, 0.018, 8, 24]} />
        <SurfaceMaterial kind="fabric" color={LEATHER} />
      </mesh>
    </group>
  );
};

/** Side profile of the sleigh body: a tall scrolled back, a dipped side and a curled front. */
function sleighProfile(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.72, 0.42);
  s.bezierCurveTo(-1.02, 0.55, -1.0, 0.98, -1.16, 1.16);
  s.bezierCurveTo(-1.3, 1.32, -1.46, 1.14, -1.34, 1.06);
  s.bezierCurveTo(-1.26, 1.3, -0.98, 1.36, -0.82, 1.18);
  s.bezierCurveTo(-0.6, 0.94, -0.52, 0.78, -0.1, 0.76);
  s.bezierCurveTo(0.34, 0.74, 0.52, 0.82, 0.7, 1.0);
  s.bezierCurveTo(0.86, 1.14, 1.08, 1.02, 0.98, 0.9);
  s.bezierCurveTo(0.9, 0.82, 0.84, 0.92, 0.9, 0.95);
  s.bezierCurveTo(1.0, 0.62, 0.82, 0.42, 0.56, 0.38);
  s.bezierCurveTo(0.14, 0.32, -0.38, 0.32, -0.72, 0.42);
  return s;
}

const Gift: React.FC<{ at: V3; size: number; color: string; ribbon: string; tilt: number }> = ({ at, size, color, ribbon, tilt }) => (
  <group position={at} rotation={[0, tilt, tilt * 0.5]}>
    <Inked thickness={0.012}>
      <mesh castShadow><boxGeometry args={[size, size, size]} /><SurfaceMaterial kind="fabric" color={color} /></mesh>
    </Inked>
    <mesh><boxGeometry args={[size * 1.04, size * 1.04, size * 0.18]} /><SurfaceMaterial kind="fabric" color={ribbon} /></mesh>
    <mesh><boxGeometry args={[size * 0.18, size * 1.04, size * 1.04]} /><SurfaceMaterial kind="fabric" color={ribbon} /></mesh>
    {([-1, 1] as const).map(s => (
      <mesh key={s} position={[s * size * 0.14, size * 0.57, 0]} rotation={[Math.PI / 2.4, 0, s * 0.5]}>
        <torusGeometry args={[size * 0.14, size * 0.04, 6, 14]} />
        <SurfaceMaterial kind="fabric" color={ribbon} />
      </mesh>
    ))}
  </group>
);

const Sleigh: React.FC<{ color: string }> = ({ color }) => {
  const shape = useMemo(sleighProfile, []);
  const hollowTrim = useMemo<V3[]>(() => shape.getPoints(10).map(p => [p.x, p.y, 0]), [shape]);
  return (
    <group>
      <Inked thickness={0.026}>
        <mesh position={[0, 0, -0.36]} castShadow receiveShadow>
          <extrudeGeometry args={[shape, { depth: 0.72, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.035, bevelSegments: 3, curveSegments: 20 }]} />
          <SurfaceMaterial kind="wood" color={color} proceduralMaps={false} />
        </mesh>
      </Inked>
      {([-1, 1] as const).map(s => (
        <group key={s} position={[0, 0, s * 0.425]}>
          {/* Gold rim round the side panel */}
          <Tube color={GOLD} kind="metal" segments={140} pts={hollowTrim} radii={[0.022, 0.022]} />
          {/* Painted scrollwork */}
          <Tube color={GOLD} kind="metal" pts={[[-0.62, 0.56, 0], [-0.3, 0.66, 0], [0.12, 0.6, 0], [0.42, 0.5, 0], [0.6, 0.62, 0], [0.48, 0.7, 0], [0.42, 0.62, 0]]} radii={[0.006, 0.018, 0.016, 0.02, 0.014, 0.01, 0.006]} />
          <Tube color={GOLD} kind="metal" pts={[[-0.62, 0.56, 0], [-0.82, 0.68, 0], [-0.82, 0.86, 0], [-0.68, 0.86, 0], [-0.7, 0.76, 0]]} radii={[0.012, 0.018, 0.014, 0.01, 0.005]} />
          {/* Runner with a curled toe, on curved struts */}
          <Inked thickness={0.012}>
            <Tube color={GOLD} kind="metal" segments={90} pts={[[-1.2, 0.16, -s * 0.04], [-0.9, 0.04, -s * 0.04], [0.1, 0.035, -s * 0.04], [0.85, 0.07, -s * 0.04], [1.22, 0.3, -s * 0.04], [1.22, 0.56, -s * 0.04], [1.02, 0.6, -s * 0.04], [0.98, 0.45, -s * 0.04], [1.09, 0.41, -s * 0.04]]} radii={[0.02, 0.04, 0.042, 0.04, 0.034, 0.028, 0.022, 0.018, 0.014]} />
            <Tube color={COAT_DARK} kind="wood" segments={12} pts={[[-0.62, 0.4, -s * 0.09], [-0.74, 0.22, -s * 0.06], [-0.66, 0.05, -s * 0.04]]} radii={[0.03, 0.022, 0.03]} />
            <Tube color={COAT_DARK} kind="wood" segments={12} pts={[[0.45, 0.39, -s * 0.09], [0.6, 0.23, -s * 0.06], [0.54, 0.05, -s * 0.04]]} radii={[0.03, 0.022, 0.03]} />
          </Inked>
        </group>
      ))}
      {/* Bulging toy sack, tied at the neck, and wrapped gifts */}
      <Inked thickness={0.02}>
        <Tube color="#8C6A43" kind="fabric" segments={22} pts={[[-0.5, 0.62, 0], [-0.54, 0.98, 0], [-0.6, 1.24, 0], [-0.66, 1.36, 0], [-0.75, 1.47, 0]]} radii={[0.16, 0.34, 0.2, 0.055, 0.14]} />
      </Inked>
      <mesh position={[-0.66, 1.36, 0]} rotation={[Math.PI / 2, 0.5, 0]}>
        <torusGeometry args={[0.064, 0.018, 8, 18]} />
        <SurfaceMaterial kind="fabric" color={GOLD} />
      </mesh>
      <Gift at={[-0.14, 0.94, 0.16]} size={0.27} color="#1F6B45" ribbon={GOLD} tilt={0.3} />
      <Gift at={[-0.2, 0.98, -0.2]} size={0.3} color="#2C5C9E" ribbon={CREAM} tilt={-0.25} />
      <Gift at={[0.14, 0.89, -0.02]} size={0.2} color="#C8322F" ribbon={CREAM} tilt={0.55} />
    </group>
  );
};

/** Reins and traces: a sagging line down each side of the team, from the sleigh to every collar. */
const Reins: React.FC<{ team: V3[] }> = ({ team }) => (
  <>
    {([1, -1] as const).map(side => {
      const row = team.filter(p => Math.sign(p[2]) === side);
      if (!row.length) return null;
      const pts: V3[] = [[0.9, 0.93, side * 0.3]];
      let last = 0.9;
      for (const [x, y, z] of row) {
        pts.push([(last + x + 0.38) / 2, y + 0.66, z + side * 0.14], [x + 0.38, y + 0.8, z + side * 0.13]);
        last = x + 0.38;
      }
      return <Tube key={side} color={LEATHER} kind="fabric" segments={row.length * 20} pts={pts} radii={[0.015, 0.015]} />;
    })}
  </>
);

export const ReindeerSleigh3D: React.FC<{ color?: string; count?: number; frame: number; fps: number; flying: boolean }> = ({ color = "#A8201C", count = MAX_REINDEER, frame, fps, flying }) => {
  const team = teamPositions(count);
  const t = frame / Math.max(1, fps);
  return (
    <group position={[-rigCentreX(team.length), 0, 0]}>
      <Sleigh color={color} />
      <Reins team={team} />
      {team.map((p, i) => (
        <group key={i} position={p}>
          <Reindeer t={t} flying={flying} phase={-Math.floor(i / 2) * 0.9 + (i % 2) * 0.5} />
        </group>
      ))}
    </group>
  );
};
