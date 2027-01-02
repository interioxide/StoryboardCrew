/** The motorcycle round the four-stroke engine: a step-through commuter at its real size, engine left open to view. */
import React, { createContext, useContext, useMemo } from "react";
import * as THREE from "three";
import { body, FRONT_AXLE, GROUND, legShield, mudguard, REAR_AXLE } from "../../lib/engineering/motorcycleShape";

type V3 = [number, number, number];
type Props = {
  /** Crankshaft angle in degrees; turns the wheels. */
  angle: number;
  /** 1 = solid; 0 = gone. */
  opacity: number;
  /** 0 = the near leg shield is solid; 1 = it has cleared to show the engine. */
  cutOpen: number;
};

const FINISH = {
  paint: { color: "#B3121B", roughness: 0.24, metalness: 0.12, clearcoat: 1 },
  black: { color: "#17191D", roughness: 0.42, metalness: 0.1, clearcoat: 0.4 },
  plastic: { color: "#22252A", roughness: 0.72, metalness: 0.05, clearcoat: 0 },
  rubber: { color: "#141517", roughness: 0.9, metalness: 0, clearcoat: 0 },
  seat: { color: "#1B1B1E", roughness: 0.66, metalness: 0, clearcoat: 0.1 },
  alloy: { color: "#B9C0C8", roughness: 0.34, metalness: 0.88, clearcoat: 0 },
  cast: { color: "#8D949C", roughness: 0.52, metalness: 0.75, clearcoat: 0 },
  chrome: { color: "#E4E9EE", roughness: 0.1, metalness: 1, clearcoat: 0 },
  frame: { color: "#1C1F24", roughness: 0.45, metalness: 0.6, clearcoat: 0 },
  decal: { color: "#E9ECEF", roughness: 0.35, metalness: 0.2, clearcoat: 0.6 },
} as const;
type Kind = keyof typeof FINISH;

const Fade = createContext(1);

const Skin: React.FC<{ kind: Kind; opacity?: number; double?: boolean }> = ({ kind, opacity, double }) => {
  const own = useContext(Fade);
  const o = opacity ?? own;
  const faded = o < 0.99;
  return (
    <meshPhysicalMaterial key={faded ? "faded" : "solid"} {...FINISH[kind]} clearcoatRoughness={0.12} transparent={faded} opacity={o} depthWrite={!faded} side={double ? THREE.DoubleSide : THREE.FrontSide} />
  );
};

const Shape: React.FC<{ geometry: THREE.BufferGeometry; kind: Kind; opacity?: number }> = ({ geometry, kind, opacity }) => (
  <mesh geometry={geometry} castShadow={(opacity ?? 1) > 0.6} receiveShadow><Skin kind={kind} double {...(opacity !== undefined ? { opacity } : {})} /></mesh>
);

/** A bent tube through its points. */
const Pipe: React.FC<{ points: V3[]; r: number; kind: Kind }> = ({ points, r, kind }) => {
  const geometry = useMemo(() => {
    const p = points.map(v => new THREE.Vector3(...v));
    const curve = p.length === 2 ? new THREE.LineCurve3(p[0]!, p[1]!) : new THREE.CatmullRomCurve3(p, false, "centripetal");
    return new THREE.TubeGeometry(curve, p.length === 2 ? 1 : 48, r, 18, false);
  }, []);
  return <Shape geometry={geometry} kind={kind} />;
};

/** A disc or drum with its axis across the motorcycle. */
const Disc: React.FC<{ at: V3; r: number; wide: number; kind: Kind; top?: number }> = ({ at, r, wide, kind, top }) => (
  <mesh position={at} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
    <cylinderGeometry args={[top ?? r, r, wide, 48]} />
    <Skin kind={kind} />
  </mesh>
);

const Wheel: React.FC<{ at: [number, number]; spin: number; front?: boolean }> = ({ at, spin, front }) => {
  const spoke = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(28, -15);
    s.quadraticCurveTo(110, -5, 208, -17);
    s.lineTo(208, 17);
    s.quadraticCurveTo(110, 5, 28, 15);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 16, bevelEnabled: true, bevelSize: 3, bevelThickness: 3, bevelSegments: 3 }).translate(0, 0, -8);
  }, []);
  const tread = useMemo(() => new THREE.LatheGeometry(
    ([[207, -30], [222, -36], [246, -39], [264, -33], [275, -20], [280, 0], [275, 20], [264, 33], [246, 39], [222, 36], [207, 30]] as [number, number][])
      .map(([r, y]) => new THREE.Vector2(r, y)), 96).rotateX(Math.PI / 2), []);
  const rim = useMemo(() => new THREE.LatheGeometry(
    ([[196, -26], [212, -33], [214, -28], [202, -20], [200, 0], [202, 20], [214, 28], [212, 33], [196, 26], [192, 0], [196, -26]] as [number, number][])
      .map(([r, y]) => new THREE.Vector2(r, y)), 96).rotateX(Math.PI / 2), []);
  return (
    <group position={[at[0], at[1], 0]}>
      <group rotation={[0, 0, spin]}>
        <Shape geometry={tread} kind="rubber" />
        <Shape geometry={rim} kind="alloy" />
        {[0, 1, 2, 3, 4].map(i => (
          <group key={i} rotation={[0, 0, (i * Math.PI * 2) / 5]}><Shape geometry={spoke} kind="cast" /></group>
        ))}
        <Disc at={[0, 0, 0]} r={front ? 38 : 62} wide={front ? 70 : 96} kind="cast" />
        {front && <Disc at={[0, 0, 44]} r={110} wide={4} kind="chrome" />}
        {front && <Disc at={[0, 0, 46.5]} r={62} wide={5} kind="black" />}
        {!front && <Disc at={[0, 0, -62]} r={78} wide={6} kind="cast" />}
      </group>
      <Disc at={[0, 0, 0]} r={10} wide={210} kind="alloy" />
      {front && (
        <mesh position={[-88, 62, 48]} rotation={[0, 0, 0.95]} castShadow>
          <boxGeometry args={[40, 82, 42]} />
          <Skin kind="cast" />
        </mesh>
      )}
    </group>
  );
};

/** Rear shock: a chrome rod inside a red spring. */
const Shock: React.FC<{ z: number }> = ({ z }) => {
  const [from, to] = [new THREE.Vector3(REAR_AXLE[0] + 14, REAR_AXLE[1] + 34, z), new THREE.Vector3(-385, 372, z)];
  const length = from.distanceTo(to);
  const spring = useMemo(() => {
    const turns = 11;
    const pts = Array.from({ length: turns * 20 + 1 }, (_, i) => {
      const u = i / (turns * 20);
      return new THREE.Vector3(Math.cos(u * turns * Math.PI * 2) * 23, u * length * 0.62, Math.sin(u * turns * Math.PI * 2) * 23);
    });
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 24, 5, 8, false);
  }, [length]);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  return (
    <group position={from} quaternion={turn}>
      <mesh position={[0, length / 2, 0]} castShadow><cylinderGeometry args={[9, 9, length, 20]} /><Skin kind="chrome" /></mesh>
      <mesh position={[0, length * 0.14, 0]} castShadow><cylinderGeometry args={[19, 19, length * 0.28, 24]} /><Skin kind="black" /></mesh>
      <mesh position={[0, length * 0.93, 0]} castShadow><cylinderGeometry args={[25, 25, 26, 24]} /><Skin kind="black" /></mesh>
      <group position={[0, length * 0.27, 0]}><Shape geometry={spring} kind="paint" /></group>
    </group>
  );
};

/** The gearbox half of the engine case, behind the crank, with its round clutch cover. */
const Gearbox: React.FC = () => {
  const housing = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-56, 56);
    s.lineTo(-150, 66);
    s.quadraticCurveTo(-236, 62, -240, -4);
    s.quadraticCurveTo(-236, -68, -160, -74);
    s.lineTo(-56, -66);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 118, bevelEnabled: true, bevelSize: 7, bevelThickness: 7, bevelSegments: 5, curveSegments: 24 }).translate(0, 0, -64);
  }, []);
  return (
    <>
      <Shape geometry={housing} kind="cast" />
      <Disc at={[-156, -4, 72]} r={58} top={50} wide={26} kind="alloy" />
      <Disc at={[-156, -4, 87]} r={30} wide={6} kind="cast" />
      {[0, 1, 2, 3, 4, 5].map(i => (
        <Disc key={i} at={[-156 + 54 * Math.cos((i * Math.PI) / 3), -4 + 54 * Math.sin((i * Math.PI) / 3), 80]} r={5} wide={14} kind="chrome" />
      ))}
      <Pipe points={[[-205, 32, 70], [-212, 40, 100], [-250, 120, 108], [-262, 165, 110], [-262, 168, 150]]} r={8} kind="chrome" />
    </>
  );
};

const RIBS = {
  tunnel: [
    { at: [505, 470], h: 60, w: 52 }, { at: [400, 330], h: 66, w: 56 }, { at: [270, 205], h: 58, w: 56 },
    { at: [130, 165], h: 48, w: 54 }, { at: [10, 215], h: 66, w: 62 }, { at: [-70, 320], h: 80, w: 74 },
  ],
  side: [
    { at: [20, 300], h: 74, w: 66 }, { at: [-120, 325], h: 104, w: 104 }, { at: [-290, 388], h: 92, w: 120 },
    { at: [-460, 440], h: 68, w: 112 }, { at: [-640, 492], h: 48, w: 88 }, { at: [-800, 540], h: 26, w: 52 },
  ],
  seat: [
    { at: [40, 392], h: 20, w: 58 }, { at: [-70, 432], h: 34, w: 92 }, { at: [-230, 470], h: 40, w: 122 },
    { at: [-360, 494], h: 44, w: 128 }, { at: [-480, 532], h: 44, w: 122 }, { at: [-620, 558], h: 34, w: 104 }, { at: [-715, 570], h: 16, w: 76 },
  ],
  nose: [
    { at: [430, 690], h: 40, w: 96 }, { at: [490, 694], h: 70, w: 132 }, { at: [550, 684], h: 70, w: 118 }, { at: [592, 672], h: 52, w: 88 },
  ],
  beak: [
    { at: [470, 590], h: 40, w: 70 }, { at: [530, 560], h: 72, w: 92 }, { at: [562, 500], h: 58, w: 70 }, { at: [548, 430], h: 30, w: 40 },
  ],
} satisfies Record<string, { at: [number, number]; h: number; w: number }[]>;

/** Smoke from the muffler, at most a faint haze. */
const Smoke: React.FC<{ angle: number }> = ({ angle }) => {
  const fade = useContext(Fade);
  return (
    <>
      {Array.from({ length: 8 }, (_, i) => {
        const u = ((angle / 260 + i / 8) % 1 + 1) % 1;
        return (
          <mesh key={i} position={[-745 - u * 210, -32 + u * 90 + Math.sin(u * 6 + i) * 10, 128]} renderOrder={1002}>
            <sphereGeometry args={[16 + u * 58, 18, 14]} />
            <meshBasicMaterial color="#AAB0B8" transparent opacity={fade * 0.1 * Math.sin(u * Math.PI)} depthWrite={false} />
          </mesh>
        );
      })}
    </>
  );
};

export const MotorcycleShell: React.FC<Props> = ({ angle, opacity, cutOpen }) => {
  const shape = useMemo(() => ({
    tunnel: body(RIBS.tunnel, 0.8),
    side: body(RIBS.side, 0.72),
    seat: body(RIBS.seat, 0.7),
    nose: body(RIBS.nose, 0.85),
    beak: body(RIBS.beak, 0.85),
    front: mudguard(FRONT_AXLE, 292, 22, 158, 58),
    rear: mudguard(REAR_AXLE, 300, 62, 196, 66),
    shields: ([-1, 1] as const).map(side => ({ side, outer: legShield(side), inner: legShield(side, 7) })),
  }), []);
  if (opacity <= 0.01) return null;
  const near = opacity * Math.max(0.1, 1 - cutOpen);
  const spin = -((angle * Math.PI) / 180) * 0.12;
  const [fx, fy] = FRONT_AXLE;
  const [rx, ry] = REAR_AXLE;

  return (
    <Fade.Provider value={opacity}>
      <Wheel at={FRONT_AXLE} spin={spin} front />
      <Wheel at={REAR_AXLE} spin={spin} />
      <Shape geometry={shape.front} kind="paint" />
      <Shape geometry={shape.rear} kind="plastic" />
      <Pipe points={[[-790, 505, 0], [-835, 360, 0], [-850, 250, 0]]} r={26} kind="plastic" />

      {/* Frame, engine hangers, footpegs and centre stand */}
      <Pipe points={[[505, 560, 0], [400, 330, 0], [250, 195, 0], [60, 175, 0], [-90, 260, 0]]} r={24} kind="frame" />
      {[-46, 46].map(z => <Pipe key={z} points={[[-60, 250, z], [-150, 130, z], [-190, 30, z]]} r={14} kind="frame" />)}
      {[-70, 70].map(z => <Pipe key={z} points={[[-90, 270, z], [-400, 385, z], [-780, 520, z * 0.6]]} r={11} kind="frame" />)}
      <Pipe points={[[-80, -112, -270], [-80, -112, 270]]} r={9} kind="frame" />
      {[-215, 215].map(z => <Pipe key={z} points={[[-80, -106, z - 48], [-80, -106, z + 48]]} r={17} kind="rubber" />)}
      {[-1, 1].map(s => <Pipe key={s} points={[[-190, -78, s * 70], [-225, -170, s * 100], [-240, GROUND + 8, s * 135]]} r={11} kind="frame" />)}

      {/* Fork, handlebar, levers and mirrors */}
      {[-64, 64].map(z => (
        <React.Fragment key={z}>
          <Pipe points={[[fx - 210, fy + 420, z], [fx - 115, fy + 232, z]]} r={14} kind="chrome" />
          <Pipe points={[[fx - 122, fy + 246, z], [fx, fy, z]]} r={21} kind="cast" />
        </React.Fragment>
      ))}
      <Pipe points={[[fx - 206, fy + 410, -86], [fx - 206, fy + 410, 86]]} r={19} kind="frame" />
      <Pipe points={[[420, 712, -330], [470, 706, -140], [480, 700, 0], [470, 706, 140], [420, 712, 330]]} r={11} kind="frame" />
      {[-1, 1].map(s => (
        <React.Fragment key={s}>
          <Pipe points={[[437, 710, s * 225], [417, 712, s * 342]]} r={18} kind="rubber" />
          <Pipe points={[[474, 704, s * 200], [482, 700, s * 250], [462, 700, s * 330]]} r={6} kind="alloy" />
          <Pipe points={[[452, 715, s * 178], [448, 760, s * 205], [440, 792, s * 232]]} r={6} kind="black" />
          <mesh position={[436, 812, s * 246]} scale={[0.32, 0.72, 1]} castShadow><sphereGeometry args={[62, 28, 20]} /><Skin kind="black" /></mesh>
          <mesh position={[418, 812, s * 246]} rotation={[0, -Math.PI / 2, 0]} scale={[1, 0.72, 1]}><circleGeometry args={[52, 32]} /><Skin kind="chrome" /></mesh>
          {/* Indicators */}
          <mesh position={[572, 560, s * 92]} scale={[1, 0.6, 0.7]}><sphereGeometry args={[34, 24, 16]} /><meshStandardMaterial color="#E58A12" emissive="#7A3C00" roughness={0.25} transparent={opacity < 0.99} opacity={opacity} /></mesh>
        </React.Fragment>
      ))}

      {/* Body */}
      <Shape geometry={shape.tunnel} kind="plastic" />
      <Shape geometry={shape.side} kind="paint" />
      <Shape geometry={shape.seat} kind="seat" />
      <Shape geometry={shape.nose} kind="paint" />
      <Shape geometry={shape.beak} kind="paint" />
      {shape.shields.map(({ side, outer, inner }) => (
        <React.Fragment key={side}>
          <Shape geometry={outer} kind="paint" {...(side > 0 ? { opacity: near } : {})} />
          <Shape geometry={inner} kind="plastic" {...(side > 0 ? { opacity: near } : {})} />
        </React.Fragment>
      ))}
      {[-1, 1].map(s => <Pipe key={s} points={[[-60, 318, s * 92], [-250, 372, s * 121], [-460, 438, s * 113], [-660, 500, s * 86]]} r={5} kind="decal" />)}
      {[-1, 1].map(s => <Pipe key={s} points={[[-560, 566, s * 112], [-720, 596, s * 96], [-800, 600, s * 40]]} r={11} kind="alloy" />)}

      {/* Lamps */}
      <mesh position={[606, 676, 0]} scale={[0.42, 0.74, 1]}>
        <sphereGeometry args={[78, 32, 24]} />
        <meshPhysicalMaterial color="#F6F1E2" emissive="#FFE9B8" emissiveIntensity={0.7} roughness={0.08} clearcoat={1} transparent={opacity < 0.99} opacity={opacity} />
      </mesh>
      <mesh position={[-822, 545, 0]} scale={[0.6, 0.6, 1.2]}>
        <sphereGeometry args={[42, 28, 20]} />
        <meshPhysicalMaterial color="#C1121F" emissive="#7A0A10" roughness={0.15} clearcoat={1} transparent={opacity < 0.99} opacity={opacity} />
      </mesh>

      <Gearbox />

      {/* Swingarm, chain case and shocks */}
      {[-84, 84].map(z => <Pipe key={z} points={[[-215, 8, z], [rx - 30, ry, z]]} r={17} kind="frame" />)}
      <Pipe points={[[-215, 40, -74], [rx, ry + 62, -74]]} r={14} kind="black" />
      <Pipe points={[[-215, -30, -74], [rx, ry - 62, -74]]} r={14} kind="black" />
      <Shock z={-104} />
      <Shock z={104} />

      {/* Exhaust: down from the port under the head, back beneath the case, and along the near side */}
      <Pipe points={[[171, -44, 0], [176, -84, 8], [140, -122, 40], [20, -132, 86], [-160, -126, 122], [-290, -112, 128]]} r={14} kind="chrome" />
      <Disc at={[171, -52, 0]} r={1} wide={1} kind="cast" />
      <Pipe points={[[-270, -114, 128], [-330, -106, 128]]} r={27} kind="black" />
      <Pipe points={[[-325, -107, 128], [-720, -44, 128]]} r={43} kind="black" />
      <Pipe points={[[-715, -45, 128], [-742, -41, 128]]} r={30} kind="chrome" />
      <mesh position={[-520, -70, 150]} rotation={[0, 0, -0.158]} scale={[1, 0.24, 0.16]} castShadow>
        <sphereGeometry args={[165, 40, 20]} />
        <Skin kind="chrome" />
      </mesh>
      <Smoke angle={angle} />
    </Fade.Provider>
  );
};
