import React, { useMemo } from "react";
import * as THREE from "three";
import type { Prop3dSpec } from "../../src/script/scriptJson.js";
import { InkBox } from "./Environments";
import { Inked } from "./Inked";
import { toonGradient } from "./toon";

const DARK = "#1E293B";

/** Swept aircraft wing pair extruded as a real airfoil silhouette. */
function makeSweptWingGeo(span: number, rootChord: number, tipChord: number, sweep: number, thick = 0.08): THREE.ExtrudeGeometry {
  const hs = span / 2;
  const s = new THREE.Shape();
  s.moveTo(rootChord * 0.5, 0);
  s.lineTo(rootChord * 0.5 - sweep, hs);
  s.lineTo(rootChord * 0.5 - sweep - tipChord, hs);
  s.lineTo(-rootChord * 0.5, 0);
  s.lineTo(rootChord * 0.5 - sweep - tipChord, -hs);
  s.lineTo(rootChord * 0.5 - sweep, -hs);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/** Pointed naval destroyer hull extruded vertically. */
function makeWarshipHullGeo(len: number, beam: number, height: number): THREE.ExtrudeGeometry {
  const hl = len / 2;
  const hb = beam / 2;
  const s = new THREE.Shape();
  s.moveTo(-hl, -hb * 0.72);
  s.lineTo(hl * 0.28, -hb);
  s.lineTo(hl, 0);
  s.lineTo(hl * 0.28, hb);
  s.lineTo(-hl, hb * 0.72);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: height, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/** Sculpted Air/Space, Land Transport, History/Landmarks, and Military 3D props. */
export const ExtraProp3D: React.FC<{
  prop: Prop3dSpec;
  tSec: number;
}> = ({ prop, tSec }) => {
  const c = prop.color;

  const airlinerWingGeo = useMemo(() => (prop.type === "airplane" ? makeSweptWingGeo(4.4, 0.95, 0.36, 1.05, 0.08) : null), [prop.type]);
  const airlinerTailGeo = useMemo(() => (prop.type === "airplane" ? makeSweptWingGeo(1.6, 0.52, 0.22, 0.38, 0.06) : null), [prop.type]);
  const fighterWingGeo = useMemo(() => (prop.type === "fighter-jet" ? makeSweptWingGeo(3.2, 1.8, 0.28, 1.35, 0.06) : null), [prop.type]);
  const warshipHullGeo = useMemo(() => (prop.type === "warship" ? makeWarshipHullGeo(4.8, 1.08, 0.62) : null), [prop.type]);

  /* ─────────────────────────── AIR & SPACE ─────────────────────────── */
  if (prop.type === "airplane" && airlinerWingGeo && airlinerTailGeo) {
    return (
      <group>
        {/* Cylindrical fuselage + tapered nosecone & tailcone (facing +X) */}
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.36, 0.36, 3.6, 16]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color={c ?? "#F8FAFC"} />
        </mesh>
        <mesh position={[2.18, -0.02, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow>
          <coneGeometry args={[0.36, 0.78, 16]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color={c ?? "#F8FAFC"} />
        </mesh>
        <mesh position={[-2.18, 0.06, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <coneGeometry args={[0.36, 0.84, 16]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color={c ?? "#F8FAFC"} />
        </mesh>
        {/* Cockpit glass windshield */}
        <InkBox size={[0.36, 0.16, 0.44]} position={[1.82, 0.16, 0]} color="#0F172A" castShadow={false} />
        {/* Swept main wings + horizontal stabilizer */}
        <mesh geometry={airlinerWingGeo} position={[0.15, -0.1, 0]} castShadow>
          <meshToonMaterial gradientMap={toonGradient(3)} color="#E2E8F0" />
        </mesh>
        <mesh geometry={airlinerTailGeo} position={[-1.95, 0.08, 0]} castShadow>
          <meshToonMaterial gradientMap={toonGradient(3)} color="#E2E8F0" />
        </mesh>
        {/* Vertical tailfin */}
        <InkBox size={[0.85, 1.05, 0.08]} position={[-1.92, 0.65, 0]} rotation={[0, 0, 0.28]} color="#2563EB" />
        {/* Under-wing twin turbofan engines */}
        {[-1.05, 1.05].map((ez, i) => (
          <mesh key={i} position={[0.1, -0.32, ez]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.17, 0.15, 0.68, 12]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color="#475569" />
          </mesh>
        ))}
      </group>
    );
  }

  if (prop.type === "helicopter") {
    const rotorSpin = tSec * 22;
    return (
      <group>
        {/* Rounded cockpit cabin */}
        <mesh position={[0.35, 0.48, 0]} scale={[1.35, 0.92, 0.92]} castShadow>
          <sphereGeometry args={[0.65, 16, 12]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color={c ?? "#2563EB"} />
        </mesh>
        {/* Tinted wraparound cockpit canopy */}
        <mesh position={[0.82, 0.56, 0]} scale={[0.9, 0.72, 0.85]}>
          <sphereGeometry args={[0.48, 14, 10]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#38BDF8" />
        </mesh>
        {/* Tapered tail boom + vertical fin */}
        <mesh position={[-1.2, 0.62, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.14, 0.08, 2.0, 10]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color={c ?? "#2563EB"} />
        </mesh>
        <InkBox size={[0.42, 0.65, 0.08]} position={[-2.18, 0.84, 0]} rotation={[0, 0, 0.2]} color={c ?? "#2563EB"} />
        {/* Landing skids */}
        {[-0.48, 0.48].map((sz, i) => (
          <group key={i}>
            <InkBox size={[1.85, 0.07, 0.07]} position={[0.3, -0.18, sz]} color={DARK} />
            <InkBox size={[0.06, 0.34, 0.06]} position={[-0.1, 0.0, sz]} color={DARK} />
            <InkBox size={[0.06, 0.34, 0.06]} position={[0.72, 0.0, sz]} color={DARK} />
          </group>
        ))}
        {/* Spinning main rotor */}
        <group position={[0.25, 1.24, 0]} rotation={[0, rotorSpin, 0]}>
          <mesh position={[0, -0.1, 0]}>
            <cylinderGeometry args={[0.07, 0.09, 0.24, 8]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={DARK} />
          </mesh>
          <InkBox size={[3.6, 0.04, 0.14]} position={[0, 0, 0]} color={DARK} />
          <InkBox size={[0.14, 0.04, 3.6]} position={[0, 0, 0]} color={DARK} />
        </group>
        {/* Spinning tail rotor */}
        <group position={[-2.18, 0.86, 0.12]} rotation={[0, 0, rotorSpin * 1.6]}>
          <InkBox size={[0.68, 0.06, 0.04]} position={[0, 0, 0]} color={DARK} />
        </group>
      </group>
    );
  }

  if (prop.type === "satellite") {
    return (
      <group rotation={[0.18, tSec * 0.22, 0.08]}>
        {/* Gold thermal-foil main satellite bus */}
        <InkBox size={[0.92, 0.92, 0.92]} position={[0, 0, 0]} color={c ?? "#F59E0B"} />
        {/* Twin photovoltaic solar array wings */}
        {[-1.7, 1.7].map((sx, i) => (
          <group key={i} position={[sx, 0, 0]}>
            <InkBox size={[2.1, 0.05, 0.82]} position={[0, 0, 0]} color="#1D4ED8" />
            <InkBox size={[0.35, 0.06, 0.08]} position={[sx > 0 ? -1.15 : 1.15, 0, 0]} color="#94A3B8" />
          </group>
        ))}
        {/* High-gain parabolic dish antenna */}
        <mesh position={[0, -0.68, 0.15]} rotation={[0.45, 0, 0]}>
          <coneGeometry args={[0.46, 0.24, 16, 1, true]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#E2E8F0" side={THREE.DoubleSide} />
        </mesh>
      </group>
    );
  }

  /* ─────────────────────────── LAND TRANSPORT ─────────────────────────── */
  if (prop.type === "train") {
    return (
      <group>
        {/* Main passenger railcar body */}
        <InkBox size={[4.6, 1.38, 1.36]} position={[-0.2, 0.96, 0]} color={c ?? "#E2E8F0"} />
        {/* Aerodynamic nose cab */}
        <InkBox size={[0.92, 1.18, 1.32]} position={[2.42, 0.86, 0]} color={c ?? "#E2E8F0"} />
        <InkBox size={[0.52, 0.44, 1.24]} position={[2.68, 1.12, 0]} color="#0F172A" castShadow={false} />
        {/* Accent livery stripe + side passenger windows */}
        <InkBox size={[5.42, 0.2, 1.4]} position={[0.1, 0.65, 0]} color="#2563EB" castShadow={false} />
        {[-1.7, -0.9, -0.1, 0.7, 1.5].map((wx, i) => (
          <InkBox key={i} size={[0.54, 0.42, 1.4]} position={[wx, 1.16, 0]} color="#BAE6FD" castShadow={false} />
        ))}
        {/* Roof pantograph & bogie wheels */}
        <InkBox size={[0.85, 0.26, 0.62]} position={[-0.4, 1.78, 0]} color="#64748B" />
        {[-1.8, -1.1, 1.1, 1.8].map((wx, i) => (
          <group key={i}>
            <mesh position={[wx, 0.22, 0.66]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.22, 0.22, 0.12, 14]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={DARK} />
            </mesh>
            <mesh position={[wx, 0.22, -0.66]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.22, 0.22, 0.12, 14]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={DARK} />
            </mesh>
          </group>
        ))}
      </group>
    );
  }

  if (prop.type === "bus") {
    return (
      <group>
        <InkBox size={[4.2, 1.56, 1.48]} position={[0, 1.05, 0]} color={c ?? "#F59E0B"} />
        {/* Wraparound front windshield + destination sign */}
        <InkBox size={[0.1, 0.66, 1.32]} position={[2.08, 1.24, 0]} color="#0F172A" castShadow={false} />
        <InkBox size={[0.12, 0.2, 0.96]} position={[2.08, 1.66, 0]} color="#1E293B" castShadow={false} />
        {/* Side windows */}
        {[-1.35, -0.5, 0.35, 1.2].map((wx, i) => (
          <InkBox key={i} size={[0.68, 0.56, 1.52]} position={[wx, 1.28, 0]} color="#BAE6FD" castShadow={false} />
        ))}
        {/* Wheels */}
        {[[-1.25, 0.74], [1.25, 0.74], [-1.25, -0.74], [1.25, -0.74]].map(([wx, wz], i) => (
          <mesh key={i} position={[wx!, 0.32, wz!]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.32, 0.32, 0.2, 16]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={DARK} />
          </mesh>
        ))}
      </group>
    );
  }

  if (prop.type === "jeepney") {
    return (
      <group>
        {/* Elongated stainless/chrome front hood + bumper */}
        <InkBox size={[1.35, 0.74, 1.28]} position={[1.55, 0.74, 0]} color="#CBD5E1" />
        <InkBox size={[0.18, 0.24, 1.42]} position={[2.26, 0.44, 0]} color="#E2E8F0" />
        {/* Colorful main passenger cabin + festive side stripes */}
        <InkBox size={[2.75, 1.36, 1.42]} position={[-0.45, 1.06, 0]} color={c ?? "#DC2626"} />
        <InkBox size={[2.78, 0.2, 1.45]} position={[-0.45, 0.72, 0]} color="#FACC15" castShadow={false} />
        <InkBox size={[2.78, 0.14, 1.45]} position={[-0.45, 0.54, 0]} color="#2563EB" castShadow={false} />
        {/* Open-air side passenger windows + front windshield */}
        <InkBox size={[2.25, 0.48, 1.46]} position={[-0.5, 1.26, 0]} color="#0F172A" castShadow={false} />
        <InkBox size={[0.1, 0.46, 1.24]} position={[0.92, 1.28, 0]} color="#BAE6FD" castShadow={false} />
        {/* Chrome roof rack */}
        <InkBox size={[2.6, 0.08, 1.34]} position={[-0.45, 1.82, 0]} color="#E2E8F0" />
        {/* Wheels */}
        {[[-1.2, 0.72], [1.45, 0.72], [-1.2, -0.72], [1.45, -0.72]].map(([wx, wz], i) => (
          <mesh key={i} position={[wx!, 0.34, wz!]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.34, 0.34, 0.22, 16]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={DARK} />
          </mesh>
        ))}
      </group>
    );
  }

  /* ─────────────────────────── HISTORY & LANDMARKS ─────────────────────────── */
  if (prop.type === "castle") {
    const stone = c ?? "#B8AA96";
    const stoneDark = "#8B7D6B";
    const stoneTrim = "#CFC2AE";
    const spireBlue = "#243B5E";
    const flagWave = Math.sin(tSec * 4.5) * 0.08;
    const flamePulse = 1 + Math.sin(tSec * 7.2) * 0.09;
    return (
      <group>
        {/* Stepped stone foundation plinth */}
        <InkBox size={[4.6, 0.34, 3.6]} position={[0, 0.17, 0]} color={stoneDark} />

        {/* Main front curtain wall + horizontal stone cornice ledge */}
        <InkBox size={[3.4, 2.75, 2.6]} position={[0, 1.55, 0]} color={stone} />
        <InkBox size={[3.55, 0.18, 2.76]} position={[0, 2.92, 0]} color={stoneTrim} />

        {/* Front crenellated battlements (merlons) along top of curtain wall */}
        {([-1.1, -0.55, 0, 0.55, 1.1] as const).map((mx, i) => (
          <InkBox key={`m-${i}`} size={[0.34, 0.36, 0.32]} position={[mx, 3.18, 1.24]} color={stoneTrim} />
        ))}

        {/* Recessed stone gatehouse surround + arched timber doors + iron portcullis grate */}
        <InkBox size={[1.45, 1.72, 0.24]} position={[0, 1.02, 1.32]} color={stoneDark} />
        <InkBox size={[1.58, 0.2, 0.32]} position={[0, 1.94, 1.34]} color={stoneTrim} />
        <InkBox size={[1.04, 1.48, 0.16]} position={[0, 0.9, 1.4]} color="#4A2E1A" castShadow={false} />
        {/* Iron portcullis vertical & horizontal bars across upper doorway */}
        {([-0.34, 0, 0.34] as const).map((bx, i) => (
          <InkBox key={`pb-${i}`} size={[0.055, 1.44, 0.055]} position={[bx, 0.9, 1.5]} color="#1E293B" castShadow={false} />
        ))}
        <InkBox size={[1.02, 0.06, 0.06]} position={[0, 1.22, 1.5]} color="#1E293B" castShadow={false} />
        <InkBox size={[1.02, 0.06, 0.06]} position={[0, 0.65, 1.5]} color="#1E293B" castShadow={false} />

        {/* Twin warm glowing iron gate torches flanking the entrance */}
        {([-0.92, 0.92] as const).map((tx, i) => (
          <group key={`gt-${i}`} position={[tx, 1.42, 1.46]}>
            <InkBox size={[0.07, 0.32, 0.07]} position={[0, 0, 0]} color="#1E293B" castShadow={false} />
            <mesh position={[0, 0.22, 0.02]} scale={[flamePulse, flamePulse * 1.35, flamePulse]}>
              <sphereGeometry args={[0.09, 8, 8]} />
              <meshBasicMaterial color="#FFD86B" />
            </mesh>
          </group>
        ))}

        {/* Warm lit arched lancet windows on upper curtain wall */}
        {([-1.0, 1.0] as const).map((wx, i) => (
          <group key={`cw-${i}`} position={[wx, 2.34, 1.33]}>
            <InkBox size={[0.34, 0.52, 0.08]} position={[0, 0, 0]} color={stoneDark} castShadow={false} />
            <mesh position={[0, 0, 0.05]}>
              <planeGeometry args={[0.22, 0.38]} />
              <meshBasicMaterial color="#FFE49A" />
            </mesh>
          </group>
        ))}

        {/* Rising central high keep tower behind the curtain wall */}
        <group position={[0, 0, -0.35]}>
          <InkBox size={[1.9, 4.35, 1.65]} position={[0, 2.18, 0]} color={stone} />
          <InkBox size={[2.06, 0.2, 1.82]} position={[0, 4.38, 0]} color={stoneTrim} />
          {/* Keep crenellations */}
          {([-0.68, 0, 0.68] as const).map((kx, i) => (
            <InkBox key={`km-${i}`} size={[0.36, 0.34, 0.3]} position={[kx, 4.64, 0.78]} color={stoneTrim} />
          ))}
          {/* Twin glowing keep windows */}
          {([-0.42, 0.42] as const).map((kx, i) => (
            <group key={`kw-${i}`} position={[kx, 3.62, 0.85]}>
              <InkBox size={[0.32, 0.56, 0.08]} position={[0, 0, 0]} color={stoneDark} castShadow={false} />
              <mesh position={[0, 0, 0.05]}>
                <planeGeometry args={[0.2, 0.42]} />
                <meshBasicMaterial color="#FFE49A" />
              </mesh>
            </group>
          ))}
          {/* Tall peaked pyramidal roof + golden finial + waving crimson pennant */}
          <Inked thickness={0.04}>
            <mesh position={[0, 5.42, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
              <coneGeometry args={[1.48, 1.65, 4]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={spireBlue} />
            </mesh>
          </Inked>
          <InkBox size={[0.06, 0.78, 0.06]} position={[0, 6.55, 0]} color="#E6B84C" castShadow={false} />
          <InkBox size={[0.62, 0.28, 0.04]} position={[0.33, 6.76, flagWave]} color="#9E1B24" castShadow={false} />
        </group>

        {/* 4 inked corner cylindrical turrets with stone corbel collars, arrow-slit windows, conical spires & golden finials */}
        {[[-1.78, 1.32], [1.78, 1.32], [-1.78, -1.32], [1.78, -1.32]].map(([tx, tz], i) => (
          <group key={i} position={[tx!, 0, tz!]}>
            <Inked thickness={0.04}>
              <mesh position={[0, 1.95, 0]} castShadow>
                <cylinderGeometry args={[0.58, 0.66, 3.9, 12]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color={stone} />
              </mesh>
            </Inked>
            {/* Stone machicolation / corbel collar ring */}
            <Inked thickness={0.035}>
              <mesh position={[0, 3.88, 0]} castShadow>
                <cylinderGeometry args={[0.68, 0.62, 0.28, 12]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color={stoneTrim} />
              </mesh>
            </Inked>
            {/* Lit arrow-slit window on front-facing towers */}
            {tz! > 0 && (
              <group position={[0, 2.75, 0.6]}>
                <InkBox size={[0.24, 0.56, 0.06]} position={[0, 0, 0]} color={stoneDark} castShadow={false} />
                <mesh position={[0, 0, 0.04]}>
                  <planeGeometry args={[0.14, 0.42]} />
                  <meshBasicMaterial color="#FFE49A" />
                </mesh>
              </group>
            )}
            {/* Conical slate-blue spire + gold finial */}
            <Inked thickness={0.04}>
              <mesh position={[0, 4.68, 0]} castShadow>
                <coneGeometry args={[0.78, 1.38, 12]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color={spireBlue} />
              </mesh>
            </Inked>
            <InkBox size={[0.05, 0.52, 0.05]} position={[0, 5.55, 0]} color="#E6B84C" castShadow={false} />
            {tz! > 0 && (
              <InkBox size={[0.42, 0.2, 0.03]} position={[0.22, 5.68, -flagWave]} color="#C83E3B" castShadow={false} />
            )}
          </group>
        ))}
      </group>
    );
  }

  if (prop.type === "bridge") {
    const red = c ?? "#DC2626";
    return (
      <group>
        {/* Roadway deck */}
        <InkBox size={[8.6, 0.28, 1.35]} position={[0, 1.25, 0]} color="#475569" />
        {/* Twin suspension H-towers */}
        {[-2.2, 2.2].map((tx, i) => (
          <group key={i} position={[tx, 0, 0]}>
            <InkBox size={[0.32, 3.8, 0.28]} position={[0, 1.9, 0.62]} color={red} />
            <InkBox size={[0.32, 3.8, 0.28]} position={[0, 1.9, -0.62]} color={red} />
            <InkBox size={[0.26, 0.24, 1.36]} position={[0, 3.4, 0]} color={red} />
            <InkBox size={[0.26, 0.24, 1.36]} position={[0, 2.35, 0]} color={red} />
          </group>
        ))}
        {/* Suspension cable segments across center span */}
        {[-1.5, -0.75, 0, 0.75, 1.5].map((cx, i) => {
          const h = 1.6 + Math.pow(cx / 2.2, 2) * 1.95;
          return <InkBox key={i} size={[0.05, h - 1.25, 0.05]} position={[cx, 1.25 + (h - 1.25) / 2, 0.62]} color="#CBD5E1" />;
        })}
      </group>
    );
  }

  if (prop.type === "volcano") {
    return (
      <group>
        {/* Truncated volcanic mountain cone */}
        <mesh position={[0, 1.9, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.85, 3.4, 3.8, 14]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color={c ?? "#57534E"} />
        </mesh>
        {/* Glowing magma crater */}
        <mesh position={[0, 3.82, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.78, 14]} />
          <meshBasicMaterial color="#F97316" />
        </mesh>
        {/* Rising animated ash/smoke puffs */}
        {[0, 1, 2].map(i => {
          const u = ((i / 3) + tSec * 0.35) % 1;
          return (
            <mesh key={i} position={[Math.sin(i * 2 + tSec) * 0.25, 4.1 + u * 2.1, 0]}>
              <sphereGeometry args={[0.42 + u * 0.45, 10, 8]} />
              <meshBasicMaterial color="#94A3B8" transparent opacity={0.75 * (1 - u)} />
            </mesh>
          );
        })}
      </group>
    );
  }

  if (prop.type === "pyramid") {
    return (
      <group>
        <mesh position={[0, 1.75, 0]} rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow>
          <coneGeometry args={[3.2, 3.5, 4]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color={c ?? "#D6B272"} />
        </mesh>
        {/* Golden capstone */}
        <mesh position={[0, 3.22, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[0.56, 0.62, 4]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#FACC15" />
        </mesh>
      </group>
    );
  }

  /* ─────────────────────────── MILITARY & CONFLICT ─────────────────────────── */
  if (prop.type === "tank") {
    const olive = c ?? "#4D5D3B";
    return (
      <group>
        {/* Armored caterpillar tracks */}
        {[-0.78, 0.78].map((tz, i) => (
          <InkBox key={i} size={[2.95, 0.56, 0.42]} position={[0, 0.28, tz]} color="#1F2937" />
        ))}
        {/* Sloped armored hull */}
        <InkBox size={[2.75, 0.62, 1.42]} position={[0, 0.64, 0]} color={olive} />
        {/* Turret + long cannon barrel */}
        <InkBox size={[1.38, 0.52, 1.12]} position={[-0.1, 1.18, 0]} color={olive} />
        <mesh position={[1.35, 1.22, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.09, 0.11, 1.9, 10]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#364129" />
        </mesh>
      </group>
    );
  }

  if (prop.type === "fighter-jet" && fighterWingGeo) {
    const grey = c ?? "#64748B";
    return (
      <group>
        {/* Sleek supersonic fuselage + sharp nosecone */}
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.24, 0.28, 3.0, 12]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color={grey} />
        </mesh>
        <mesh position={[1.95, 0, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow>
          <coneGeometry args={[0.24, 0.92, 12]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#334155" />
        </mesh>
        {/* Bubble cockpit canopy */}
        <mesh position={[0.75, 0.22, 0]} scale={[1.5, 0.6, 0.65]}>
          <sphereGeometry args={[0.32, 12, 10]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#38BDF8" />
        </mesh>
        {/* Delta wings */}
        <mesh geometry={fighterWingGeo} position={[0.1, -0.02, 0]} castShadow>
          <meshToonMaterial gradientMap={toonGradient(3)} color={grey} />
        </mesh>
        {/* Twin canted vertical stabilizers */}
        {[-0.28, 0.28].map((fz, i) => (
          <InkBox key={i} size={[0.68, 0.62, 0.06]} position={[-1.2, 0.36, fz]} rotation={[fz > 0 ? 0.22 : -0.22, 0, 0.25]} color="#475569" />
        ))}
        {/* Glowing afterburner exhaust */}
        <mesh position={[-1.72, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <coneGeometry args={[0.18, 0.56, 10]} />
          <meshBasicMaterial color="#F97316" />
        </mesh>
      </group>
    );
  }

  if (prop.type === "warship" && warshipHullGeo) {
    const naval = c ?? "#64748B";
    return (
      <group>
        <mesh geometry={warshipHullGeo} position={[0, 0.0, 0]} castShadow receiveShadow>
          <meshToonMaterial gradientMap={toonGradient(3)} color={naval} />
        </mesh>
        {/* Tiered naval bridge & radar mast */}
        <InkBox size={[1.45, 0.72, 0.76]} position={[-0.25, 0.96, 0]} color="#94A3B8" />
        <InkBox size={[0.85, 0.52, 0.62]} position={[-0.15, 1.56, 0]} color="#CBD5E1" />
        <mesh position={[-0.15, 2.25, 0]}>
          <cylinderGeometry args={[0.04, 0.07, 0.95, 8]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#475569" />
        </mesh>
        {/* Forward naval deck gun turret */}
        <InkBox size={[0.52, 0.32, 0.44]} position={[1.18, 0.78, 0]} color="#475569" />
        <mesh position={[1.65, 0.84, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.04, 0.05, 0.72, 8]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color={DARK} />
        </mesh>
      </group>
    );
  }

  if (prop.type === "sarcophagus") {
    const stone = c ?? "#B8A88E";
    return (
      <group>
        {/* Stepped Roman/medieval travertine plinth */}
        <InkBox size={[2.35, 0.24, 1.25]} position={[0, 0.12, 0]} color="#8E7F6B" />
        {/* Carved stone tomb body */}
        <InkBox size={[2.05, 0.82, 0.98]} position={[0, 0.65, 0]} color={stone} />
        {/* Recessed front relief panel + medieval cross */}
        <InkBox size={[1.55, 0.46, 0.06]} position={[0, 0.65, 0.49]} color="#9E8F79" />
        <InkBox size={[0.1, 0.34, 0.08]} position={[0, 0.65, 0.51]} color="#D9C8A9" />
        <InkBox size={[0.24, 0.09, 0.08]} position={[0, 0.71, 0.51]} color="#D9C8A9" />
        {/* Heavy gabled stone slab lid */}
        <InkBox size={[2.2, 0.18, 1.1]} position={[0, 1.15, 0]} color="#C7B69B" />
        <InkBox size={[2.0, 0.14, 0.72]} position={[0, 1.3, 0]} color="#B8A88E" />
      </group>
    );
  }

  if (prop.type === "candelabra") {
    const brass = c ?? "#D4A438";
    const flamePulse = 1 + Math.sin(tSec * 6) * 0.08;
    return (
      <group>
        {/* Weighted brass base + fluted shaft */}
        <mesh position={[0, 0.1, 0]} castShadow>
          <cylinderGeometry args={[0.18, 0.36, 0.2, 10]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#9C7422" />
        </mesh>
        <mesh position={[0, 1.05, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.09, 1.8, 10]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color={brass} />
        </mesh>
        {/* Horizontal branch bar */}
        <InkBox size={[0.92, 0.07, 0.07]} position={[0, 1.88, 0]} color={brass} />
        {/* 3 beeswax candles + glowing flames */}
        {([-0.42, 0, 0.42] as const).map((cx, i) => {
          const cy = i === 1 ? 2.12 : 2.02;
          const h = i === 1 ? 0.38 : 0.28;
          return (
            <group key={i} position={[cx, cy, 0]}>
              <mesh position={[0, -h / 2 - 0.03, 0]}>
                <cylinderGeometry args={[0.1, 0.06, 0.06, 10]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color={brass} />
              </mesh>
              <mesh castShadow>
                <cylinderGeometry args={[0.045, 0.05, h, 8]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color="#FFF7E2" />
              </mesh>
              <mesh position={[0, h / 2 + 0.08, 0]} scale={[flamePulse, flamePulse * 1.35, flamePulse]}>
                <sphereGeometry args={[0.055, 8, 8]} />
                <meshBasicMaterial color="#FFD86B" />
              </mesh>
            </group>
          );
        })}
      </group>
    );
  }

  if (prop.type === "stone-bridge") {
    const stone = c ?? "#B8A58B";
    return (
      <group>
        {/* Roman travertine roadway deck & low stone parapets */}
        <InkBox size={[8.6, 0.42, 1.8]} position={[0, 2.05, 0]} color={stone} />
        <InkBox size={[8.6, 0.46, 0.22]} position={[0, 2.48, 0.78]} color="#9E8C73" />
        <InkBox size={[8.6, 0.46, 0.22]} position={[0, 2.48, -0.78]} color="#9E8C73" />
        {/* Massive stone piers + arch spandrels */}
        {([-3.2, 0, 3.2] as const).map((px, i) => (
          <group key={i} position={[px, 0, 0]}>
            <InkBox size={[1.1, 2.0, 2.05]} position={[0, 1.0, 0]} color="#8E7D67" />
            <InkBox size={[1.26, 0.26, 2.22]} position={[0, 0.13, 0]} color="#756653" />
          </group>
        ))}
        {/* Curved arch blocks between piers */}
        {([-1.6, 1.6] as const).map((ax, i) => (
          <group key={i} position={[ax, 1.65, 0]}>
            <InkBox size={[2.2, 0.32, 1.72]} position={[0, 0.2, 0]} color="#A8967D" />
            <InkBox size={[0.55, 0.55, 1.76]} position={[-0.9, -0.1, 0]} rotation={[0, 0, 0.45]} color="#9E8C73" />
            <InkBox size={[0.55, 0.55, 1.76]} position={[0.9, -0.1, 0]} rotation={[0, 0, -0.45]} color="#9E8C73" />
          </group>
        ))}
      </group>
    );
  }

  if (prop.type === "wooden-skiff") {
    const wood = c ?? "#7A5230";
    return (
      <group>
        {/* Clinker-built medieval wooden hull */}
        <InkBox size={[2.6, 0.36, 0.95]} position={[0, 0.2, 0]} color={wood} />
        <InkBox size={[0.55, 0.36, 0.65]} position={[1.45, 0.24, 0]} rotation={[0, 0, 0.25]} color="#684324" />
        <InkBox size={[0.55, 0.36, 0.65]} position={[-1.45, 0.24, 0]} rotation={[0, 0, -0.25]} color="#684324" />
        {/* Wooden rowing benches */}
        <InkBox size={[0.26, 0.08, 0.88]} position={[-0.45, 0.42, 0]} color="#9C6B3F" />
        <InkBox size={[0.26, 0.08, 0.88]} position={[0.45, 0.42, 0]} color="#9C6B3F" />
        {/* Resting wooden oars */}
        <mesh position={[0.1, 0.49, 0.25]} rotation={[0, 0.12, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.03, 0.03, 2.2, 8]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#B68754" />
        </mesh>
      </group>
    );
  }

  if (prop.type === "papal-throne") {
    const oak = "#4A372B";
    const crimson = c ?? "#A82428";
    return (
      <group>
        {/* Stepped stone dais */}
        <InkBox size={[2.0, 0.24, 1.35]} position={[0, 0.12, -0.05]} color="#9E8F79" />
        {/* Carved oak throne base + crimson seat cushion (compact depth so seated legs hang cleanly in front) */}
        <InkBox size={[1.32, 0.56, 0.62]} position={[0, 0.52, -0.08]} color={oak} />
        <InkBox size={[1.18, 0.2, 0.58]} position={[0, 0.9, -0.06]} color={crimson} />
        {/* High carved backrest + gilded gothic/romanesque crest */}
        <InkBox size={[1.38, 2.25, 0.2]} position={[0, 1.78, -0.4]} color={oak} />
        <InkBox size={[1.04, 1.72, 0.08]} position={[0, 1.74, -0.29]} color={crimson} />
        <InkBox size={[1.5, 0.24, 0.28]} position={[0, 2.95, -0.4]} color="#E6B84C" />
        {/* Carved armrests with gold finials */}
        <InkBox size={[0.18, 0.45, 0.64]} position={[-0.64, 1.04, -0.08]} color={oak} />
        <InkBox size={[0.18, 0.45, 0.64]} position={[0.64, 1.04, -0.08]} color={oak} />
      </group>
    );
  }

  return null;
};
