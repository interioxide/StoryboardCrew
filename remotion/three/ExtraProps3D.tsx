import React, { useMemo } from "react";
import * as THREE from "three";
import type { Prop3dSpec } from "../../src/script/scriptJson.js";
import { InkBox } from "./Environments";
import { Inked } from "./Inked";
import { toonGradient } from "./toon";
import { Car } from "./dressing/outdoor";

const DARK = "#1E293B";

let bulletTrainGeoCache: THREE.ExtrudeGeometry | null = null;
function getBulletTrainGeo(): THREE.ExtrudeGeometry {
  if (bulletTrainGeoCache) return bulletTrainGeoCache;
  const sh = new THREE.Shape();
  sh.moveTo(-2.6, 0.34);
  sh.lineTo(2.45, 0.34);
  sh.quadraticCurveTo(3.25, 0.42, 3.35, 0.72); // sleek aerodynamic bullet nose tip
  sh.quadraticCurveTo(3.05, 1.24, 2.05, 1.62); // raked high-speed cab windshield slope
  sh.lineTo(-2.55, 1.62); // smooth roof deck
  sh.quadraticCurveTo(-2.65, 1.6, -2.65, 1.45);
  sh.lineTo(-2.65, 0.42);
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: 1.26,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.63);
  bulletTrainGeoCache = geo;
  return geo;
}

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
    const bodyCol = c ?? "#F8FAFC";
    const livery = "#2563EB";
    return (
      <group>
        {/* Sculpted cylindrical fuselage + rounded aerodynamic radome nose + tapered tailcone (facing +X) */}
        <Inked thickness={0.028}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.37, 0.37, 3.6, 18]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={bodyCol} />
          </mesh>
          <mesh position={[1.82, -0.02, 0]} scale={[2.25, 1.0, 1.0]} castShadow>
            <sphereGeometry args={[0.37, 16, 14]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={bodyCol} />
          </mesh>
          <mesh position={[-2.2, 0.06, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <coneGeometry args={[0.37, 0.88, 16]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={bodyCol} />
          </mesh>
        </Inked>
        {/* Airline livery cheatline stripe + wraparound cockpit glass + cabin passenger windows */}
        <InkBox size={[3.45, 0.08, 0.76]} position={[0.02, -0.04, 0]} color={livery} castShadow={false} />
        <InkBox size={[0.42, 0.16, 0.48]} position={[2.02, 0.15, 0]} rotation={[0, 0, -0.22]} color="#0F172A" castShadow={false} />
        {([-1.25, -0.85, -0.45, -0.05, 0.35, 0.75, 1.15] as const).map((wx, i) => (
          <InkBox key={`pw-${i}`} size={[0.16, 0.1, 0.76]} position={[wx, 0.1, 0]} color="#0F172A" castShadow={false} />
        ))}
        {/* Swept main wings + upturned winglets + horizontal stabilizer */}
        <Inked thickness={0.024}>
          <mesh geometry={airlinerWingGeo} position={[0.15, -0.1, 0]} castShadow>
            <meshToonMaterial gradientMap={toonGradient(3)} color="#E2E8F0" />
          </mesh>
          <mesh geometry={airlinerTailGeo} position={[-1.95, 0.08, 0]} castShadow>
            <meshToonMaterial gradientMap={toonGradient(3)} color="#E2E8F0" />
          </mesh>
        </Inked>
        {/* Upturned winglets + port/starboard navigation lights */}
        {([-2.22, 2.22] as const).map((wz, i) => (
          <group key={`wl-${i}`} position={[-0.78, 0.08, wz]}>
            <InkBox size={[0.32, 0.36, 0.06]} position={[0, 0, 0]} rotation={[wz > 0 ? -0.2 : 0.2, 0, 0.25]} color={livery} castShadow={false} />
            <mesh position={[0.14, 0.14, 0]}>
              <sphereGeometry args={[0.045, 8, 8]} />
              <meshBasicMaterial color={wz > 0 ? "#22C55E" : "#EF4444"} />
            </mesh>
          </group>
        ))}
        {/* Swept vertical tailfin with livery accent */}
        <InkBox size={[0.88, 1.12, 0.09]} position={[-1.96, 0.68, 0]} rotation={[0, 0, 0.32]} color={livery} />
        <InkBox size={[0.24, 0.96, 0.11]} position={[-1.78, 0.66, 0]} rotation={[0, 0, 0.32]} color="#FACC15" castShadow={false} />
        {/* Under-wing twin turbofan nacelles with pylons & dark intake rings */}
        {([-1.08, 1.08] as const).map((ez, i) => (
          <group key={`eng-${i}`} position={[0.12, -0.32, ez]}>
            <InkBox size={[0.42, 0.22, 0.09]} position={[-0.04, 0.18, 0]} color="#94A3B8" castShadow={false} />
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.19, 0.16, 0.74, 14]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color="#475569" />
            </mesh>
            <mesh position={[0.37, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.15, 0.15, 0.05, 14]} />
              <meshBasicMaterial color="#0F172A" />
            </mesh>
          </group>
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
    const trainGeo = getBulletTrainGeo();
    return (
      <group>
        {/* Sleek aerodynamic bullet-nose high-speed railcar (KTX / Shinkansen silhouette) */}
        <Inked thickness={0.032}>
          <mesh geometry={trainGeo} castShadow receiveShadow>
            <meshToonMaterial gradientMap={toonGradient(3)} color={c ?? "#E2E8F0"} />
          </mesh>
        </Inked>
        {/* Sloped dark-glass cab windshield */}
        <InkBox size={[0.85, 0.34, 1.22]} position={[2.45, 1.26, 0]} rotation={[0, 0, -0.34]} color="#0F172A" castShadow={false} />
        {/* Glowing twin LED nose headlights */}
        {([-0.38, 0.38] as const).map((hz, i) => (
          <mesh key={`thl-${i}`} position={[3.26, 0.72, hz]}>
            <boxGeometry args={[0.14, 0.14, 0.24]} />
            <meshBasicMaterial color="#FEF08A" />
          </mesh>
        ))}
        {/* Signature royal-blue high-speed livery stripe + dark undercarriage skirt */}
        <InkBox size={[5.6, 0.18, 1.42]} position={[0.15, 0.68, 0]} color="#1D4ED8" castShadow={false} />
        <InkBox size={[5.1, 0.22, 1.28]} position={[-0.1, 0.3, 0]} color="#334155" />
        {/* Recessed passenger windows with dark frames */}
        {([-2.0, -1.25, -0.5, 0.25, 1.0, 1.7] as const).map((wx, i) => (
          <group key={`tw-${i}`} position={[wx, 1.16, 0]}>
            <InkBox size={[0.56, 0.42, 1.4]} position={[0, 0, 0]} color="#1E293B" castShadow={false} />
            <InkBox size={[0.48, 0.32, 1.42]} position={[0, 0, 0]} color="#BAE6FD" castShadow={false} />
          </group>
        ))}
        {/* Rooftop aerodynamic AC fairing & diamond pantograph */}
        <InkBox size={[1.4, 0.16, 0.72]} position={[0.2, 1.72, 0]} color="#94A3B8" />
        <InkBox size={[0.75, 0.28, 0.55]} position={[-1.4, 1.82, 0]} color="#475569" />
        {/* Steel bogie wheels */}
        {([-1.9, -1.2, 1.1, 1.8] as const).map((wx, i) => (
          <group key={`tb-${i}`}>
            <mesh position={[wx, 0.22, 0.62]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.22, 0.22, 0.12, 14]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={DARK} />
            </mesh>
            <mesh position={[wx, 0.22, -0.62]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.22, 0.22, 0.12, 14]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={DARK} />
            </mesh>
          </group>
        ))}
      </group>
    );
  }

  if (prop.type === "bus") {
    const busCol = c ?? "#F59E0B";
    return (
      <group>
        {/* Main sculpted coach body + beveled roof cap + lower chrome trim */}
        <InkBox size={[4.3, 1.56, 1.5]} position={[0, 1.08, 0]} color={busCol} />
        <InkBox size={[4.1, 0.18, 1.38]} position={[0, 1.92, 0]} color="#F8FAFC" />
        <InkBox size={[4.36, 0.16, 1.54]} position={[0, 0.62, 0]} color="#1D4ED8" castShadow={false} />
        {/* Wraparound front windshield + LED route sign + headlights + bumper */}
        <InkBox size={[0.14, 0.72, 1.34]} position={[2.14, 1.28, 0]} rotation={[0, 0, -0.08]} color="#0F172A" castShadow={false} />
        <InkBox size={[0.14, 0.22, 1.06]} position={[2.13, 1.74, 0]} color="#1E293B" castShadow={false} />
        <InkBox size={[0.16, 0.08, 0.74]} position={[2.14, 1.74, 0]} color="#FACC15" castShadow={false} />
        <InkBox size={[0.18, 0.2, 1.56]} position={[2.18, 0.44, 0]} color="#CBD5E1" />
        {([-0.54, 0.54] as const).map((hz, i) => (
          <mesh key={`bhl-${i}`} position={[2.18, 0.72, hz]}>
            <boxGeometry args={[0.08, 0.14, 0.24]} />
            <meshBasicMaterial color="#FEF08A" />
          </mesh>
        ))}
        {/* Side mirrors + framed passenger windows */}
        {([-0.86, 0.86] as const).map((mz, i) => (
          <InkBox key={`bm-${i}`} size={[0.08, 0.26, 0.14]} position={[2.18, 1.38, mz]} color="#1E293B" castShadow={false} />
        ))}
        {([-1.4, -0.52, 0.36, 1.24] as const).map((wx, i) => (
          <InkBox key={`bw-${i}`} size={[0.72, 0.58, 1.54]} position={[wx, 1.32, 0]} color="#BAE6FD" castShadow={false} />
        ))}
        {/* Detailed wheels with chrome rims */}
        {[[-1.3, 0.75], [1.3, 0.75], [-1.3, -0.75], [1.3, -0.75]].map(([wx, wz], i) => (
          <group key={`bwh-${i}`} position={[wx!, 0.34, wz!]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.34, 0.34, 0.22, 16]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={DARK} />
            </mesh>
            <mesh position={[0, 0, wz! > 0 ? 0.05 : -0.05]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.18, 0.18, 0.16, 12]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color="#CBD5E1" />
            </mesh>
          </group>
        ))}
      </group>
    );
  }

  if (prop.type === "jeepney") {
    const bodyCol = c ?? "#DC2626";
    const chrome = "#E2E8F0";
    const stainless = "#CBD5E1";
    return (
      <group>
        {/* Undercarriage chassis + rear mudflaps */}
        <InkBox size={[4.3, 0.16, 1.44]} position={[0.15, 0.44, 0]} color="#1E293B" />
        {([-0.74, 0.74] as const).map((mz, i) => (
          <InkBox key={`mf-${i}`} size={[0.06, 0.28, 0.28]} position={[-1.92, 0.28, mz]} color="#0F172A" castShadow={false} />
        ))}

        {/* Colorful Sarao-style painted front hood + festive side/top racing stripes + wheel fenders */}
        <InkBox size={[1.45, 0.84, 1.48]} position={[1.66, 0.96, 0]} color={bodyCol} />
        <InkBox size={[1.48, 0.18, 1.52]} position={[1.66, 0.94, 0]} color="#FACC15" castShadow={false} />
        <InkBox size={[1.48, 0.12, 1.52]} position={[1.66, 0.76, 0]} color="#2563EB" castShadow={false} />
        <InkBox size={[1.48, 0.07, 1.52]} position={[1.66, 1.07, 0]} color="#F8FAFC" castShadow={false} />
        {/* Front fender flares flanking the hood */}
        <InkBox size={[1.05, 0.18, 1.72]} position={[1.62, 0.68, 0]} color="#2563EB" />
        <InkBox size={[1.07, 0.06, 1.75]} position={[1.62, 0.78, 0]} color="#FACC15" castShadow={false} />
        {/* Painted upper hood cowl + royal-blue & gold air scoop */}
        <InkBox size={[1.38, 0.14, 1.38]} position={[1.64, 1.42, 0]} color={bodyCol} />
        <InkBox size={[1.15, 0.08, 0.68]} position={[1.62, 1.5, 0]} color="#2563EB" castShadow={false} />
        <InkBox size={[1.18, 0.05, 0.24]} position={[1.62, 1.54, 0]} color="#FACC15" castShadow={false} />
        {/* Chrome front grille surround + dark radiator recess + vertical chrome slats */}
        <InkBox size={[0.1, 0.66, 1.3]} position={[2.4, 0.96, 0]} color={chrome} castShadow={false} />
        <InkBox size={[0.11, 0.56, 1.16]} position={[2.41, 0.96, 0]} color="#1E293B" castShadow={false} />
        {([-0.42, -0.21, 0, 0.21, 0.42] as const).map((gz, i) => (
          <InkBox key={`gr-${i}`} size={[0.12, 0.52, 0.05]} position={[2.43, 0.96, gz]} color={chrome} castShadow={false} />
        ))}
        {/* Twin round headlights + amber turn signals */}
        {([-0.56, 0.56] as const).map((hz, i) => (
          <group key={`hl-${i}`} position={[2.42, 1.0, hz]}>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.13, 0.13, 0.08, 14]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={chrome} />
            </mesh>
            <mesh position={[0.04, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.095, 0.095, 0.04, 12]} />
              <meshBasicMaterial color="#FEF08A" />
            </mesh>
            <mesh position={[0.02, -0.2, hz > 0 ? 0.06 : -0.06]}>
              <boxGeometry args={[0.05, 0.07, 0.12]} />
              <meshBasicMaterial color="#F59E0B" />
            </mesh>
          </group>
        ))}
        {/* Heavy front chrome bumper + twin vertical bumper guards + yellow license plate */}
        <InkBox size={[0.2, 0.24, 1.72]} position={[2.48, 0.5, 0]} color={chrome} />
        <InkBox size={[0.06, 0.16, 0.46]} position={[2.59, 0.5, 0]} color="#FACC15" castShadow={false} />
        <InkBox size={[0.07, 0.05, 0.34]} position={[2.6, 0.5, 0]} color="#1D4ED8" castShadow={false} />
        {([-0.46, 0.46] as const).map((bz, i) => (
          <InkBox key={`bg-${i}`} size={[0.14, 0.36, 0.1]} position={[2.54, 0.56, bz]} color={chrome} castShadow={false} />
        ))}
        {/* Iconic chrome horse hood ornament */}
        <group position={[2.22, 1.56, 0]}>
          <InkBox size={[0.18, 0.12, 0.06]} position={[0, 0, 0]} color="#FACC15" castShadow={false} />
          <InkBox size={[0.07, 0.16, 0.05]} position={[0.06, 0.09, 0]} rotation={[0, 0, -0.35]} color={chrome} castShadow={false} />
        </group>

        {/* Main passenger cabin (tall enough to tower over 1.65u characters) */}
        <InkBox size={[2.95, 1.68, 1.66]} position={[-0.48, 1.36, 0]} color={bodyCol} />
        {/* Festive Sarao-style multi-color side livery stripes */}
        <InkBox size={[2.98, 0.2, 1.7]} position={[-0.48, 0.94, 0]} color="#FACC15" castShadow={false} />
        <InkBox size={[2.98, 0.14, 1.7]} position={[-0.48, 0.74, 0]} color="#2563EB" castShadow={false} />
        <InkBox size={[2.98, 0.08, 1.7]} position={[-0.48, 1.09, 0]} color="#F8FAFC" castShadow={false} />
        {/* Wheel-arch trim skirts */}
        <InkBox size={[0.92, 0.12, 1.74]} position={[-1.4, 0.62, 0]} color={chrome} castShadow={false} />

        {/* Open-air side passenger windows + interior bench + vertical chrome handrails */}
        <InkBox size={[2.4, 0.62, 1.69]} position={[-0.56, 1.56, 0]} color="#0F172A" castShadow={false} />
        <InkBox size={[2.32, 0.16, 1.48]} position={[-0.56, 1.32, 0]} color="#7C2D12" castShadow={false} />
        {([-1.45, -0.95, -0.45, 0.05, 0.5] as const).map((rx, i) => (
          <group key={`wr-${i}`}>
            <InkBox size={[0.045, 0.64, 0.045]} position={[rx, 1.56, 0.85]} color={chrome} castShadow={false} />
            <InkBox size={[0.045, 0.64, 0.045]} position={[rx, 1.56, -0.85]} color={chrome} castShadow={false} />
          </group>
        ))}

        {/* Split front windshield + center divider + sun visor + route signboard */}
        <InkBox size={[0.12, 0.58, 1.42]} position={[1.01, 1.66, 0]} color="#BAE6FD" castShadow={false} />
        <InkBox size={[0.14, 0.6, 0.07]} position={[1.02, 1.66, 0]} color={chrome} castShadow={false} />
        {/* Route signboard header above windshield */}
        <InkBox size={[0.16, 0.2, 1.48]} position={[1.02, 2.04, 0]} color="#FACC15" castShadow={false} />
        <InkBox size={[0.18, 0.09, 1.24]} position={[1.03, 2.04, 0]} color="#DC2626" castShadow={false} />
        {/* Sun visor eyebrow */}
        <InkBox size={[0.28, 0.06, 1.62]} position={[1.1, 2.15, 0]} rotation={[0, 0, -0.18]} color={bodyCol} castShadow={false} />

        {/* Twin side-view mirrors on chrome brackets */}
        {([-0.94, 0.94] as const).map((mz, i) => (
          <group key={`sm-${i}`} position={[1.02, 1.64, mz]}>
            <InkBox size={[0.05, 0.05, 0.22]} position={[0, 0, mz > 0 ? -0.08 : 0.08]} color={chrome} castShadow={false} />
            <InkBox size={[0.08, 0.22, 0.14]} position={[0.02, 0.06, 0]} color="#1E293B" castShadow={false} />
          </group>
        ))}

        {/* Arched roof + full chrome roof rack + side rails */}
        <InkBox size={[2.98, 0.12, 1.56]} position={[-0.48, 2.24, 0]} color="#F8FAFC" />
        <InkBox size={[2.76, 0.06, 1.4]} position={[-0.48, 2.34, 0]} color={chrome} />
        {([-0.68, 0.68] as const).map((rz, i) => (
          <InkBox key={`rr-${i}`} size={[2.72, 0.1, 0.05]} position={[-0.48, 2.42, rz]} color={chrome} castShadow={false} />
        ))}

        {/* Rear entry grab handles, step & red taillights */}
        {([-0.68, 0.68] as const).map((tz, i) => (
          <group key={`tl-${i}`}>
            <InkBox size={[0.08, 0.16, 0.18]} position={[-1.97, 0.88, tz]} color="#EF4444" castShadow={false} />
            <InkBox size={[0.05, 0.88, 0.05]} position={[-1.99, 1.48, tz * 0.72]} color={chrome} castShadow={false} />
          </group>
        ))}
        <InkBox size={[0.24, 0.07, 0.9]} position={[-2.04, 0.42, 0]} color={chrome} castShadow={false} />

        {/* Detailed wheels with tires + chrome hubcaps */}
        {[[-1.4, 0.84], [1.62, 0.84], [-1.4, -0.84], [1.62, -0.84]].map(([wx, wz], i) => (
          <group key={`wh-${i}`} position={[wx!, 0.42, wz!]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.42, 0.42, 0.26, 18]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={DARK} />
            </mesh>
            <mesh position={[0, 0, wz! > 0 ? 0.06 : -0.06]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.22, 0.22, 0.18, 14]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={chrome} />
            </mesh>
          </group>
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

  if (prop.type === "expressway") {
    const concrete = c ?? "#CBD5E1";
    const deckY = 2.65;
    const spanW = 34;
    const car1X = ((tSec * 3.2) % 30) - 15;
    const car2X = 15 - ((tSec * 2.7 + 9.5) % 30);
    const car3X = ((tSec * 2.9 + 14.0) % 30) - 15;
    return (
      <group>
        {/* Heavy concrete twin T-piers + crosshead beams spanning beyond both camera edges */}
        {([-14.4, -10.8, -7.2, -3.6, 0, 3.6, 7.2, 10.8, 14.4] as const).map((px, i) => (
          <group key={`pier-${i}`} position={[px, 0, 0]}>
            <InkBox size={[0.68, deckY - 0.3, 0.68]} position={[0, (deckY - 0.3) / 2, 0]} color="#94A3B8" />
            <InkBox size={[0.92, 0.24, 0.92]} position={[0, 0.12, 0]} color="#64748B" />
            <InkBox size={[1.15, 0.36, 2.35]} position={[0, deckY - 0.22, 0]} color={concrete} />
          </group>
        ))}

        {/* Continuous elevated multi-lane charcoal asphalt highway deck (never cut off at screen edges) */}
        <InkBox size={[spanW, 0.34, 2.5]} position={[0, deckY, 0]} color="#334155" />
        {/* Concrete side Jersey barriers / parapets */}
        <InkBox size={[spanW, 0.42, 0.16]} position={[0, deckY + 0.32, 1.2]} color={concrete} />
        <InkBox size={[spanW, 0.42, 0.16]} position={[0, deckY + 0.32, -1.2]} color={concrete} />
        {/* Dashed yellow center divider & continuous white shoulder lines */}
        {Array.from({ length: 20 }, (_, i) => -15.2 + i * 1.6).map((dx, i) => (
          <InkBox key={`dl-${i}`} size={[0.9, 0.03, 0.08]} position={[dx, deckY + 0.19, 0]} color="#FACC15" castShadow={false} />
        ))}
        <InkBox size={[spanW - 0.4, 0.03, 0.05]} position={[0, deckY + 0.19, 0.92]} color="#F8FAFC" castShadow={false} />
        <InkBox size={[spanW - 0.4, 0.03, 0.05]} position={[0, deckY + 0.19, -0.92]} color="#F8FAFC" castShadow={false} />

        {/* Overhead steel highway sign gantry + green directional signboards */}
        {([-1.25, 1.25] as const).map((gz, i) => (
          <InkBox key={`gp-${i}`} size={[0.14, 2.35, 0.14]} position={[0, deckY + 1.32, gz]} color="#64748B" />
        ))}
        <InkBox size={[0.14, 0.18, 2.66]} position={[0, deckY + 2.45, 0]} color="#64748B" />
        <InkBox size={[0.1, 0.68, 1.95]} position={[0.06, deckY + 2.35, 0]} color="#15803D" />
        <InkBox size={[0.12, 0.1, 1.35]} position={[0.08, deckY + 2.48, 0]} color="#F8FAFC" castShadow={false} />
        <InkBox size={[0.12, 0.08, 0.95]} position={[0.08, deckY + 2.24, 0]} color="#FACC15" castShadow={false} />

        {/* Highway cobra-head streetlights across the full span */}
        {([-12.0, -8.0, -4.0, 4.0, 8.0, 12.0] as const).map((lx, i) => (
          <group key={`hl-${i}`} position={[lx, deckY + 0.5, -1.16]}>
            <InkBox size={[0.09, 1.95, 0.09]} position={[0, 0.98, 0]} color="#475569" />
            <InkBox size={[0.08, 0.08, 0.58]} position={[0, 1.95, 0.25]} color="#475569" castShadow={false} />
            <mesh position={[0, 1.9, 0.52]}>
              <boxGeometry args={[0.18, 0.06, 0.14]} />
              <meshBasicMaterial color="#FEF08A" />
            </mesh>
          </group>
        ))}

        {/* Three sculpted real-world sedans cruising smoothly along the expressway */}
        <group position={[car1X, deckY + 0.18, 0.52]} scale={0.28}>
          <Car color="#EF4444" />
        </group>
        <group position={[car2X, deckY + 0.18, -0.52]} rotation={[0, Math.PI, 0]} scale={0.28}>
          <Car color="#2563EB" />
        </group>
        <group position={[car3X, deckY + 0.18, 0.52]} scale={0.28}>
          <Car color="#F59E0B" />
        </group>
      </group>
    );
  }

  if (prop.type === "port-crane") {
    const steel = c ?? "#C83E2B";
    const darkSteel = "#334155";
    const sway = Math.sin(tSec * 2.2) * 0.08;
    return (
      <group>
        {/* Heavy steel crane rail base + 4 A-frame legs */}
        <InkBox size={[3.6, 0.22, 2.2]} position={[0, 0.11, 0]} color={darkSteel} />
        {([-1.4, 1.4] as const).map((lx, i) => (
          <group key={`leg-${i}`}>
            <InkBox size={[0.24, 4.6, 0.24]} position={[lx, 2.4, 0.85]} color={steel} />
            <InkBox size={[0.24, 4.6, 0.24]} position={[lx, 2.4, -0.85]} color={steel} />
            {/* Side diagonal cross-bracing */}
            <InkBox size={[0.14, 1.9, 0.14]} position={[lx, 2.1, 0]} rotation={[0.78, 0, 0]} color={steel} castShadow={false} />
            <InkBox size={[0.14, 1.9, 0.14]} position={[lx, 2.1, 0]} rotation={[-0.78, 0, 0]} color={steel} castShadow={false} />
          </group>
        ))}
        {/* Upper horizontal crane bridge & cantilevered boom arm */}
        <InkBox size={[5.8, 0.36, 2.1]} position={[0.4, 4.75, 0]} color={steel} />
        <InkBox size={[1.1, 0.72, 0.95]} position={[0.2, 4.2, 0.35]} color="#FACC15" />
        <InkBox size={[0.55, 0.38, 0.98]} position={[0.35, 4.25, 0.35]} color="#BAE6FD" castShadow={false} />
        {/* Hanging spreader cables + lifted teal export container */}
        <group position={[1.45 + sway, 3.05, 0]}>
          <InkBox size={[0.04, 1.45, 0.04]} position={[-0.65, 0.85, 0]} color="#1E293B" castShadow={false} />
          <InkBox size={[0.04, 1.45, 0.04]} position={[0.65, 0.85, 0]} color="#1E293B" castShadow={false} />
          <InkBox size={[1.55, 0.12, 0.72]} position={[0, 0.15, 0]} color="#FACC15" />
          <InkBox size={[1.6, 0.78, 0.76]} position={[0, -0.32, 0]} color="#0D9488" />
        </group>
        {/* Dockside stacked colorful shipping containers */}
        <InkBox size={[1.7, 0.78, 0.82]} position={[-2.75, 0.39, 0.35]} color="#2563EB" />
        <InkBox size={[1.7, 0.78, 0.82]} position={[-2.75, 1.18, 0.35]} color="#D97706" />
        <InkBox size={[1.7, 0.78, 0.82]} position={[-2.75, 0.39, -0.55]} color="#DC2626" />
      </group>
    );
  }

  if (prop.type === "factory") {
    const brick = c ?? "#9A4A3A";
    const roof = "#475569";
    return (
      <group>
        {/* Concrete industrial foundation plinth */}
        <InkBox size={[5.4, 0.24, 3.2]} position={[0, 0.12, 0]} color="#64748B" />
        {/* Main industrial factory hall */}
        <InkBox size={[5.1, 2.75, 2.9]} position={[0, 1.6, 0]} color={brick} />
        {/* 3 Sawtooth industrial skylight roof bays */}
        {([-1.6, 0, 1.6] as const).map((rx, i) => (
          <group key={`saw-${i}`} position={[rx, 3.32, 0]}>
            <InkBox size={[1.65, 0.72, 2.86]} position={[0, 0, 0]} rotation={[0, 0, -0.24]} color={roof} />
            <InkBox size={[0.12, 0.65, 2.6]} position={[0.76, 0.08, 0]} color="#BAE6FD" castShadow={false} />
          </group>
        ))}
        {/* Twin tall industrial smokestacks with red/white warning bands */}
        {([-1.8, -0.95] as const).map((sx, i) => (
          <group key={`stk-${i}`} position={[sx, 2.9, -1.05]}>
            <mesh position={[0, 1.45, 0]} castShadow>
              <cylinderGeometry args={[0.2, 0.3, 2.9, 12]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color="#64748B" />
            </mesh>
            <mesh position={[0, 2.45, 0]}>
              <cylinderGeometry args={[0.215, 0.225, 0.3, 12]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color="#DC2626" />
            </mesh>
            <mesh position={[0, 2.1, 0]}>
              <cylinderGeometry args={[0.225, 0.235, 0.26, 12]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color="#F8FAFC" />
            </mesh>
          </group>
        ))}
        {/* Steel roll-up loading bay door + glowing upper factory windows */}
        <InkBox size={[1.45, 1.55, 0.12]} position={[-1.25, 1.0, 1.47]} color="#334155" castShadow={false} />
        {([0.65, 1.05, 1.45] as const).map((by, i) => (
          <InkBox key={`rb-${i}`} size={[1.38, 0.04, 0.14]} position={[-1.25, by, 1.48]} color="#64748B" castShadow={false} />
        ))}
        {([0.2, 1.0, 1.8] as const).map((wx, i) => (
          <group key={`fw-${i}`} position={[wx, 2.05, 1.47]}>
            <InkBox size={[0.56, 0.72, 0.08]} position={[0, 0, 0]} color="#1E293B" castShadow={false} />
            <mesh position={[0, 0, 0.05]}>
              <planeGeometry args={[0.46, 0.6]} />
              <meshBasicMaterial color="#FDE68A" />
            </mesh>
          </group>
        ))}
      </group>
    );
  }

  if (prop.type === "rice-paddy") {
    return (
      <group>
        {/* 3 Stepped terraced rice paddies with earthy mud bunds, sky-reflecting water & lush green rice rows */}
        {[
          { y: 0.12, z: 0.9, w: 6.4, d: 1.75, col: "#4F7D3C" },
          { y: 0.44, z: -0.75, w: 7.2, d: 1.75, col: "#5A8B44" },
          { y: 0.76, z: -2.4, w: 8.0, d: 1.75, col: "#457036" },
        ].map((t, ti) => (
          <group key={`ter-${ti}`} position={[0, t.y, t.z]}>
            {/* Earthy retaining mud bund */}
            <InkBox size={[t.w, 0.34, t.d]} position={[0, 0, 0]} color="#6E5538" />
            {/* Shimmering shallow flooded water bed */}
            <mesh position={[0, 0.18, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[t.w - 0.28, t.d - 0.28]} />
              <meshBasicMaterial color="#7AB3C6" />
            </mesh>
            {/* Neat rows of lush green rice shoots */}
            {([-0.42, 0, 0.42] as const).map((rz, ri) => (
              <InkBox key={`rc-${ri}`} size={[t.w - 0.55, 0.14, 0.16]} position={[0, 0.24, rz]} color={t.col} castShadow={false} />
            ))}
          </group>
        ))}
      </group>
    );
  }

  if (prop.type === "colonial-palace") {
    const cream = c ?? "#F0E6D2";
    const trim = "#C9B79C";
    return (
      <group>
        {/* Stepped stone plinth & grand entry staircase */}
        <InkBox size={[6.6, 0.32, 3.0]} position={[0, 0.16, 0]} color="#9E9587" />
        <InkBox size={[2.2, 0.2, 0.75]} position={[0, 0.1, 1.72]} color="#B6ADA0" />
        {/* Main two-story Spanish-colonial neoclassical palace body */}
        <InkBox size={[6.2, 3.55, 2.5]} position={[0, 2.08, 0]} color={cream} />
        <InkBox size={[6.42, 0.2, 2.7]} position={[0, 3.9, 0]} color={trim} />
        {/* Grand classical triangular pediment over central portico */}
        <mesh position={[0, 4.42, 1.1]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[1.65, 0.92, 4]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color={cream} />
        </mesh>
        {/* Terracotta hip roof */}
        <InkBox size={[6.45, 0.52, 2.72]} position={[0, 4.22, -0.08]} color="#8C3B2B" />
        {/* Front arched colonnade: 6 fluted columns */}
        {([-2.5, -1.5, -0.55, 0.55, 1.5, 2.5] as const).map((cx, i) => (
          <mesh key={`col-${i}`} position={[cx, 1.98, 1.38]} castShadow>
            <cylinderGeometry args={[0.13, 0.15, 3.35, 12]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color="#F8F4EA" />
          </mesh>
        ))}
        {/* Central grand arched doorway + warm-lit upper capiz windows */}
        <InkBox size={[1.0, 1.55, 0.1]} position={[0, 1.1, 1.27]} color="#4A2E1A" castShadow={false} />
        {([-2.0, -1.0, 0, 1.0, 2.0] as const).map((wx, i) => (
          <group key={`pw-${i}`} position={[wx, 2.95, 1.27]}>
            <InkBox size={[0.56, 0.85, 0.08]} position={[0, 0, 0]} color="#5C4432" castShadow={false} />
            <mesh position={[0, 0, 0.05]}>
              <planeGeometry args={[0.44, 0.72]} />
              <meshBasicMaterial color="#FDE68A" />
            </mesh>
          </group>
        ))}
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
