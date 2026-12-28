/** Realistic 3D commuter underbone motorcycle (Honda Wave 110 style) wrapping the cutaway engine for opening scenes. */
import React, { useMemo } from "react";
import * as THREE from "three";

type Props = {
  /** Crankshaft angle in degrees (drives wheel & sprocket rotation). */
  angle: number;
  /** 1 = full solid bodywork (with cutaway bay window); 0 = fully faded out. */
  opacity: number;
  /** 0 = solid side fairing; 1 = near-side fairing ghosted/cut open to expose the engine. */
  cutOpen: number;
};

const PAINT_RED = "#C91822";
const PAINT_DARK_RED = "#8E1018";
const DARK_TRIM = "#1D222B";
const MATTE_PLASTIC = "#252B35";
const FRAME_STEEL = "#2C3440";
const RUBBER = "#181A1E";
const ALLOY = "#C4CCD6";
const CHROME = "#E2E8F0";
const SEAT_LEATHER = "#1F2127";
const CALIPER_GOLD = "#C99A2E";

/** Helical coil spring geometry along +Y from 0 to height (for realistic rear coil-over shocks). */
function makeCoilSpring(radius: number, wire: number, height: number, turns = 8): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  const steps = turns * 16;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const a = u * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, u * height, Math.sin(a) * radius));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps, wire, 8, false);
}

/** One realistic Y-spoke cast alloy motorcycle wheel with contoured tire, brake disc, and gold caliper. */
const Wheel: React.FC<{ position: [number, number, number]; spin: number; opacity: number; front?: boolean }> = ({
  position, spin, opacity, front = false,
}) => {
  const transparent = opacity < 0.99;
  const pairs = [0, 1, 2, 3, 4].map(i => (i * Math.PI * 2) / 5);
  return (
    <group position={position}>
      {/* Spinning tire, rim, Y-spokes, hub, and brake rotor */}
      <group rotation={[0, 0, spin]}>
        {/* Sculpted rubber tire */}
        <mesh castShadow receiveShadow>
          <torusGeometry args={[128, 30, 22, 56]} />
          <meshStandardMaterial color={RUBBER} roughness={0.84} metalness={0.04} transparent={transparent} opacity={opacity} />
        </mesh>
        {/* Subtle inner tire bead ring */}
        <mesh>
          <torusGeometry args={[103, 7, 12, 48]} />
          <meshStandardMaterial color="#272B32" roughness={0.72} metalness={0.08} transparent={transparent} opacity={opacity} />
        </mesh>
        {/* Machined alloy rim lip */}
        <mesh castShadow>
          <torusGeometry args={[97, 8.5, 14, 48]} />
          <meshStandardMaterial color={ALLOY} roughness={0.22} metalness={0.88} transparent={transparent} opacity={opacity} />
        </mesh>
        {/* 5 paired Y-spokes (modern Honda Wave alloy wheel look) */}
        {pairs.map((a, i) => (
          <React.Fragment key={i}>
            {[-0.14, 0.14].map((off, j) => {
              const ang = a + off;
              return (
                <mesh
                  key={j}
                  rotation={[0, 0, ang]}
                  position={[Math.cos(a) * 26 + Math.cos(ang) * 32, Math.sin(a) * 26 + Math.sin(ang) * 32, 0]}
                  castShadow
                >
                  <boxGeometry args={[68, 6.5, 11]} />
                  <meshStandardMaterial color="#8E98A6" roughness={0.28} metalness={0.85} transparent={transparent} opacity={opacity} />
                </mesh>
              );
            })}
          </React.Fragment>
        ))}
        {/* Center machined hub + axle nut */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[25, 25, 44, 28]} />
          <meshStandardMaterial color="#4A525E" roughness={0.32} metalness={0.86} transparent={transparent} opacity={opacity} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[11, 11, 56, 16]} />
          <meshStandardMaterial color={CHROME} roughness={0.18} metalness={0.94} transparent={transparent} opacity={opacity} />
        </mesh>
        {/* Front drilled stainless brake disc + dark carrier, or rear sprocket */}
        <mesh position={[0, 0, front ? 23 : -23]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[front ? 60 : 50, front ? 60 : 50, 4, 36]} />
          <meshStandardMaterial color={front ? "#CDD5DF" : "#4A525D"} roughness={0.24} metalness={0.92} transparent={transparent} opacity={opacity} />
        </mesh>
        {front && (
          <mesh position={[0, 0, 24.5]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[36, 36, 3.5, 24]} />
            <meshStandardMaterial color="#2A303A" roughness={0.45} metalness={0.75} transparent={transparent} opacity={opacity} />
          </mesh>
        )}
      </group>
      {/* Fixed gold 2-piston brake caliper (does not spin with wheel) */}
      {front && (
        <mesh position={[-42, 34, 26]} rotation={[0, 0, -0.65]} castShadow>
          <boxGeometry args={[34, 24, 22]} />
          <meshStandardMaterial color={CALIPER_GOLD} roughness={0.3} metalness={0.82} transparent={transparent} opacity={opacity} />
        </mesh>
      )}
    </group>
  );
};

/** Tube segment connecting two 3D points. */
const Tube: React.FC<{
  from: [number, number, number];
  to: [number, number, number];
  radius: number;
  color: string;
  metalness?: number;
  roughness?: number;
  opacity: number;
}> = ({ from, to, radius, color, metalness = 0.72, roughness = 0.34, opacity }) => {
  const { mid, len, quat } = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const dir = b.clone().sub(a);
    const length = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return { mid: a.add(b).multiplyScalar(0.5).toArray() as [number, number, number], len: length, quat: q };
  }, [from[0], from[1], from[2], to[0], to[1], to[2]]);
  const transparent = opacity < 0.99;
  return (
    <mesh position={mid} quaternion={quat} castShadow>
      <cylinderGeometry args={[radius, radius, len, 16]} />
      <meshStandardMaterial color={color} metalness={metalness} roughness={roughness} transparent={transparent} opacity={opacity} />
    </mesh>
  );
};

/** Realistic coil-over shock absorber (chrome damper shaft + real helical red spring + end eyelets). */
const CoilShock: React.FC<{ from: [number, number, number]; to: [number, number, number]; opacity: number }> = ({ from, to, opacity }) => {
  const { pos, len, quat, springGeo } = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const dir = b.clone().sub(a);
    const length = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return { pos: from, len: length, quat: q, springGeo: makeCoilSpring(13, 3.2, length * 0.74, 8) };
  }, [from[0], from[1], from[2], to[0], to[1], to[2]]);
  const transparent = opacity < 0.99;
  return (
    <group position={pos} quaternion={quat}>
      {/* Chrome inner damper rod */}
      <mesh position={[0, len / 2, 0]}>
        <cylinderGeometry args={[5.5, 5.5, len, 14]} />
        <meshStandardMaterial color={CHROME} metalness={0.94} roughness={0.14} transparent={transparent} opacity={opacity} />
      </mesh>
      {/* Upper dark damper reservoir cap */}
      <mesh position={[0, len * 0.88, 0]}>
        <cylinderGeometry args={[12, 12, len * 0.18, 16]} />
        <meshStandardMaterial color={DARK_TRIM} metalness={0.65} roughness={0.35} transparent={transparent} opacity={opacity} />
      </mesh>
      {/* Real helical coil spring */}
      <mesh geometry={springGeo} position={[0, len * 0.12, 0]} castShadow>
        <meshPhysicalMaterial color={PAINT_RED} roughness={0.22} metalness={0.3} clearcoat={0.8} transparent={transparent} opacity={opacity} />
      </mesh>
    </group>
  );
};

export const MotorcycleShell: React.FC<Props> = ({ angle, opacity, cutOpen }) => {
  if (opacity <= 0.01) return null;

  const spin = -((angle * Math.PI) / 180) * 0.25;
  const transparent = opacity < 0.99;
  const nearFairingOpacity = opacity * Math.max(0.08, 1 - cutOpen * 0.9);
  const nearTransparent = nearFairingOpacity < 0.99;

  const { legShieldGeo, rearBodyGeo, rearStripeGeo, frontFenderGeo, seatGeo, cowlGeo, visorGeo, exhaustHeaderGeo, mufflerGeo, heatShieldGeo } = useMemo(() => {
    const ext = (s: THREE.Shape, depth: number, bevel = 5) =>
      new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.85, bevelSegments: 4, curveSegments: 32 });

    // Flowing curved underbone front leg shield arching cleanly above the engine
    const leg = new THREE.Shape();
    leg.moveTo(165, 92);
    leg.quadraticCurveTo(215, 70, 260, 88);
    leg.bezierCurveTo(286, 138, 304, 188, 294, 232);
    leg.quadraticCurveTo(268, 248, 242, 238);
    leg.bezierCurveTo(222, 196, 198, 148, 162, 112);
    leg.closePath();

    // Sweeping sporty Honda Wave rear side cowl
    const rear = new THREE.Shape();
    rear.moveTo(-78, 32);
    rear.bezierCurveTo(-45, 78, -22, 112, 8, 114);
    rear.bezierCurveTo(-90, 128, -245, 146, -402, 152);
    rear.quadraticCurveTo(-426, 138, -418, 112);
    rear.bezierCurveTo(-335, 84, -228, 46, -124, 18);
    rear.quadraticCurveTo(-96, 18, -78, 32);
    rear.closePath();

    // Accent racing stripe along the rear side cowl
    const stripe = new THREE.Shape();
    stripe.moveTo(-110, 74);
    stripe.quadraticCurveTo(-240, 108, -382, 132);
    stripe.lineTo(-376, 118);
    stripe.quadraticCurveTo(-235, 92, -104, 58);
    stripe.closePath();

    // Curved hugger front fender following the front tire arc
    const fender = new THREE.Shape();
    fender.moveTo(298, 16);
    fender.bezierCurveTo(345, 62, 415, 86, 488, 66);
    fender.quadraticCurveTo(516, 52, 514, 34);
    fender.bezierCurveTo(445, 58, 368, 46, 314, 4);
    fender.closePath();

    // Contoured two-up commuter seat with subtle rider step
    const seat = new THREE.Shape();
    seat.moveTo(-22, 114);
    seat.bezierCurveTo(-110, 126, -245, 142, -388, 148);
    seat.quadraticCurveTo(-404, 162, -390, 178);
    seat.bezierCurveTo(-310, 192, -230, 186, -165, 174);
    seat.bezierCurveTo(-112, 162, -62, 166, -18, 142);
    seat.quadraticCurveTo(-12, 126, -22, 114);
    seat.closePath();

    // Sculpted aerodynamic headlight cowl
    const cowl = new THREE.Shape();
    cowl.moveTo(212, 240);
    cowl.quadraticCurveTo(265, 224, 304, 236);
    cowl.quadraticCurveTo(318, 262, 304, 286);
    cowl.quadraticCurveTo(264, 304, 218, 290);
    cowl.quadraticCurveTo(202, 268, 212, 240);
    cowl.closePath();

    // Smoked windscreen visor atop the headlight cowl
    const visor = new THREE.Shape();
    visor.moveTo(246, 288);
    visor.quadraticCurveTo(286, 294, 302, 276);
    visor.quadraticCurveTo(282, 318, 242, 316);
    visor.closePath();

    // Continuous smooth-bent stainless exhaust header from engine exhaust port under bike
    const headerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(156, -54, -22),
      new THREE.Vector3(128, -108, -44),
      new THREE.Vector3(45, -124, -58),
      new THREE.Vector3(-115, -118, -64),
    ]);
    const mufflerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-115, -118, -64),
      new THREE.Vector3(-235, -96, -68),
      new THREE.Vector3(-360, -64, -70),
    ]);
    const shieldCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-152, -108, -46),
      new THREE.Vector3(-242, -90, -49),
      new THREE.Vector3(-326, -70, -51),
    ]);

    return {
      legShieldGeo: ext(leg, 16, 5),
      rearBodyGeo: ext(rear, 16, 5),
      rearStripeGeo: ext(stripe, 4, 1),
      frontFenderGeo: ext(fender, 22, 4),
      seatGeo: ext(seat, 18, 5),
      cowlGeo: ext(cowl, 20, 5),
      visorGeo: ext(visor, 12, 2),
      exhaustHeaderGeo: new THREE.TubeGeometry(headerCurve, 32, 11.5, 14, false),
      mufflerGeo: new THREE.TubeGeometry(mufflerCurve, 24, 24, 18, false),
      heatShieldGeo: new THREE.TubeGeometry(shieldCurve, 20, 10, 12, false),
    };
  }, []);

  return (
    /* Undo STAGE_FRAMES.lying (-PI/2 around Z) so the motorcycle sits upright (+x forward right, +y up). */
    <group rotation={[0, 0, Math.PI / 2]}>
      {/* Front & Rear Wheels */}
      <Wheel position={[415, -86, 0]} spin={spin} opacity={opacity} front />
      <Wheel position={[-325, -86, 0]} spin={spin} opacity={opacity} />

      {/* Underbone Tubular Backbone Frame & Center Tunnel */}
      <Tube from={[258, 224, 0]} to={[145, 118, 0]} radius={16} color={FRAME_STEEL} opacity={opacity} />
      <Tube from={[145, 118, 0]} to={[-55, 82, 0]} radius={15} color={FRAME_STEEL} opacity={opacity} />
      <Tube from={[-55, 82, 0]} to={[-88, -38, 0]} radius={13} color={FRAME_STEEL} opacity={opacity} />
      {/* Matte charcoal underbone step-through center tunnel */}
      <Tube from={[155, 118, 0]} to={[-32, 92, 0]} radius={24} color={MATTE_PLASTIC} metalness={0.18} roughness={0.65} opacity={opacity} />
      {/* Rear subframe rails & pillion grab rail */}
      {[-34, 34].map(z => (
        <React.Fragment key={`sub-${z}`}>
          <Tube from={[-55, 82, z]} to={[-360, 144, z]} radius={9} color={FRAME_STEEL} opacity={opacity} />
          <Tube from={[-88, -38, z]} to={[-245, 118, z]} radius={8} color={FRAME_STEEL} opacity={opacity} />
          {/* Silver aluminium passenger grab rail */}
          <Tube from={[-350, 152, z * 1.1]} to={[-430, 166, z * 0.9]} radius={6.5} color={ALLOY} metalness={0.86} roughness={0.24} opacity={opacity} />
        </React.Fragment>
      ))}
      <Tube from={[-430, 166, -31]} to={[-430, 166, 31]} radius={6.5} color={ALLOY} metalness={0.86} roughness={0.24} opacity={opacity} />

      {/* Front Telescopic Forks (chrome stanchions + stepped dark sliders + dust boots + triple clamp) */}
      {[-42, 42].map(z => (
        <React.Fragment key={`fork-${z}`}>
          <Tube from={[268, 234, z]} to={[348, 66, z]} radius={11} color={CHROME} metalness={0.95} roughness={0.12} opacity={opacity} />
          <Tube from={[344, 74, z]} to={[354, 52, z]} radius={14.5} color={RUBBER} metalness={0.05} roughness={0.82} opacity={opacity} />
          <Tube from={[352, 56, z]} to={[415, -86, z]} radius={15.5} color="#343C48" metalness={0.78} roughness={0.28} opacity={opacity} />
        </React.Fragment>
      ))}
      <Tube from={[274, 218, -48]} to={[274, 218, 48]} radius={11} color={DARK_TRIM} opacity={opacity} />

      {/* Rear Swingarm & Realistic Helical Twin Coil-Over Shocks */}
      {[-46, 46].map(z => (
        <React.Fragment key={`rear-${z}`}>
          <Tube from={[-88, -38, z]} to={[-325, -86, z]} radius={12} color="#3A4350" metalness={0.8} roughness={0.3} opacity={opacity} />
          <CoilShock from={[-308, -74, z * 1.12]} to={[-242, 118, z * 1.06]} opacity={opacity} />
        </React.Fragment>
      ))}

      {/* Rider & Passenger Footpegs + Rear Fender Mudguard */}
      <Tube from={[-18, -62, -96]} to={[-18, -62, 96]} radius={7.5} color={RUBBER} metalness={0.1} roughness={0.82} opacity={opacity} />
      <Tube from={[-388, 126, 0]} to={[-442, 52, 0]} radius={14} color={MATTE_PLASTIC} metalness={0.15} roughness={0.72} opacity={opacity} />

      {/* Rear Drive Chain (far -z side) */}
      <Tube from={[-48, -28, -42]} to={[-325, -52, -42]} radius={4.5} color="#4B535E" opacity={opacity} />
      <Tube from={[-48, -56, -42]} to={[-325, -120, -42]} radius={4.5} color="#4B535E" opacity={opacity} />

      {/* Smooth Continuous Bent Exhaust Header, Tapered Muffler, End-Cap & Animated Smoke (far -z side) */}
      <mesh geometry={exhaustHeaderGeo} castShadow>
        <meshStandardMaterial color="#7B838E" metalness={0.86} roughness={0.32} transparent={transparent} opacity={opacity} />
      </mesh>
      <mesh geometry={mufflerGeo} castShadow>
        <meshStandardMaterial color="#20252D" metalness={0.68} roughness={0.3} transparent={transparent} opacity={opacity} />
      </mesh>
      <mesh geometry={heatShieldGeo} castShadow>
        <meshStandardMaterial color={CHROME} metalness={0.94} roughness={0.14} transparent={transparent} opacity={opacity} />
      </mesh>
      {/* Brushed stainless muffler end-cap & dark tailpipe outlet nozzle */}
      <group position={[-362, -63, -70]} rotation={[0, 0, -0.25]}>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[25, 19, 18, 20]} />
          <meshStandardMaterial color={ALLOY} metalness={0.88} roughness={0.22} transparent={transparent} opacity={opacity} />
        </mesh>
        <mesh position={[-11, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[12, 12, 10, 16]} />
          <meshStandardMaterial color="#0E1116" metalness={0.3} roughness={0.85} transparent={transparent} opacity={opacity} />
        </mesh>
      </group>
      {/* Animated exhaust smoke puffs billowing out of the motorcycle muffler */}
      {Array.from({ length: 7 }, (_, i) => {
        const phase = (((angle / 220) + i / 7) % 1 + 1) % 1;
        const px = -376 - phase * 115;
        const py = -58 + phase * 42 + Math.sin(phase * Math.PI * 2 + i) * 7;
        const pz = -70 + Math.cos(phase * Math.PI * 2 + i) * 6;
        const rad = 10 + phase * 26;
        const puffOpacity = opacity * 0.42 * Math.sin(phase * Math.PI) * (1 - phase * 0.35);
        return (
          <mesh key={`msmoke-${i}`} position={[px, py, pz]} renderOrder={1002}>
            <sphereGeometry args={[rad, 14, 10]} />
            <meshStandardMaterial
              color={phase < 0.22 ? "#E5D3B8" : "#C4CBD6"}
              roughness={0.95}
              metalness={0}
              transparent
              opacity={puffOpacity}
              depthWrite={false}
            />
          </mesh>
        );
      })}

      {/* Glossy Crimson Hugger Front Fender */}
      <mesh geometry={frontFenderGeo} position={[0, 0, -34]} scale={[1, 1, 3.1]} castShadow>
        <meshPhysicalMaterial
          color={PAINT_RED}
          roughness={0.16}
          metalness={0.26}
          clearcoat={0.95}
          clearcoatRoughness={0.1}
          transparent={transparent}
          opacity={opacity}
        />
      </mesh>

      {/* Aerodynamic Headlight Cowl, Smoked Visor & Glowing LED Headlight */}
      <mesh geometry={cowlGeo} position={[0, 0, -48]} scale={[1, 1, 4.8]} castShadow>
        <meshPhysicalMaterial
          color={PAINT_RED}
          roughness={0.16}
          metalness={0.26}
          clearcoat={0.95}
          clearcoatRoughness={0.1}
          transparent={transparent}
          opacity={opacity}
        />
      </mesh>
      <mesh geometry={visorGeo} position={[0, 0, -34]} scale={[1, 1, 5.6]}>
        <meshPhysicalMaterial
          color="#141922"
          roughness={0.1}
          metalness={0.15}
          clearcoat={1}
          clearcoatRoughness={0.05}
          transparent
          opacity={opacity * 0.85}
        />
      </mesh>
      {/* Glowing LED headlight + amber turn signal strip */}
      <mesh position={[314, 260, 0]} rotation={[0, Math.PI / 2, 0]}>
        <circleGeometry args={[23, 28]} />
        <meshBasicMaterial color="#FFF7DF" toneMapped={false} transparent={transparent} opacity={opacity} />
      </mesh>
      {[-34, 34].map(z => (
        <mesh key={`sig-${z}`} position={[298, 224, z]} rotation={[0, Math.PI / 2, 0]}>
          <circleGeometry args={[8, 16]} />
          <meshBasicMaterial color="#F59E0B" toneMapped={false} transparent={transparent} opacity={opacity} />
        </mesh>
      ))}

      {/* Handlebars, Textured Grips, Brake Lever & Side Mirrors */}
      <Tube from={[222, 274, -142]} to={[222, 274, 142]} radius={8.5} color={DARK_TRIM} metalness={0.45} roughness={0.62} opacity={opacity} />
      {[-118, 118].map(z => (
        <Tube key={`grip-${z}`} from={[222, 274, z * 0.82]} to={[222, 274, z * 1.22]} radius={12} color={RUBBER} metalness={0.08} roughness={0.88} opacity={opacity} />
      ))}
      {[-95, 95].map(z => (
        <React.Fragment key={`mir-${z}`}>
          <Tube from={[222, 278, z]} to={[208, 338, z * 1.15]} radius={3.5} color={DARK_TRIM} opacity={opacity} />
          <mesh position={[204, 344, z * 1.15]}>
            <boxGeometry args={[12, 24, 42]} />
            <meshStandardMaterial color={DARK_TRIM} roughness={0.38} metalness={0.35} transparent={transparent} opacity={opacity} />
          </mesh>
        </React.Fragment>
      ))}

      {/* Contoured Black Two-Up Seat & Glowing Ruby Tail Light */}
      <mesh geometry={seatGeo} position={[0, 0, -48]} scale={[1, 1, 5.2]} castShadow>
        <meshStandardMaterial color={SEAT_LEATHER} roughness={0.76} metalness={0.06} transparent={transparent} opacity={opacity} />
      </mesh>
      <mesh position={[-422, 134, 0]}>
        <boxGeometry args={[15, 26, 48]} />
        <meshBasicMaterial color="#EF4444" toneMapped={false} transparent={transparent} opacity={opacity} />
      </mesh>

      {/* Far-side (-z) Curved Leg Shield, Rear Cowl & Racing Stripe (stays solid behind engine) */}
      <mesh geometry={legShieldGeo} position={[0, 0, -76]} castShadow>
        <meshPhysicalMaterial color={PAINT_DARK_RED} roughness={0.18} metalness={0.25} clearcoat={0.9} clearcoatRoughness={0.12} transparent={transparent} opacity={opacity} />
      </mesh>
      <mesh geometry={rearBodyGeo} position={[0, 0, -68]} castShadow>
        <meshPhysicalMaterial color={PAINT_DARK_RED} roughness={0.18} metalness={0.25} clearcoat={0.9} clearcoatRoughness={0.12} transparent={transparent} opacity={opacity} />
      </mesh>

      {/* Near-side (+z) Curved Leg Shield, Rear Cowl & Accent Stripe — smoothly ghosts open during cutaway! */}
      <mesh geometry={legShieldGeo} position={[0, 0, 58]} castShadow={nearFairingOpacity > 0.5}>
        <meshPhysicalMaterial
          color={PAINT_RED}
          roughness={0.16}
          metalness={0.26}
          clearcoat={0.95}
          clearcoatRoughness={0.1}
          transparent={nearTransparent}
          opacity={nearFairingOpacity}
          depthWrite={!nearTransparent}
        />
      </mesh>
      <mesh geometry={rearBodyGeo} position={[0, 0, 50]} castShadow={nearFairingOpacity > 0.5}>
        <meshPhysicalMaterial
          color={PAINT_RED}
          roughness={0.16}
          metalness={0.26}
          clearcoat={0.95}
          clearcoatRoughness={0.1}
          transparent={nearTransparent}
          opacity={nearFairingOpacity}
          depthWrite={!nearTransparent}
        />
      </mesh>
      <mesh geometry={rearStripeGeo} position={[0, 0, 68]}>
        <meshStandardMaterial
          color="#E5EAF0"
          roughness={0.28}
          metalness={0.45}
          transparent={nearTransparent}
          opacity={nearFairingOpacity}
          depthWrite={!nearTransparent}
        />
      </mesh>
    </group>
  );
};
