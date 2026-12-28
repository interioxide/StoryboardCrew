/**
 * A gravity dam cut open and filling the frame: bedrock below, lake and valley behind, and whatever the narration
 * names inside it. Drawn in metres; the geometry comes from `lib/model/damSection.ts`.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { hillAt, straight, type DamSectionPlan, type P2, type SectionItem } from "../../lib/model/damSection";
import type { Vec } from "../../lib/model/registry";
import { getWaterNormalTexture } from "../waterTex";
import { Arrow, getWaterDepthTexture } from "./DamMarks";
import type { Look } from "./subject";

const FAR = 1500;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const smooth = (n: number) => { const x = clamp(n); return x * x * (3 - 2 * x); };
/** A fixed scatter: the same numbers in every browser tab that renders a frame. */
const noise = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

const canvasTexture = (w: number, h: number, paint: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
};

/** Poured concrete: faint lift lines and speckle, no masonry. One tile is 40 m. */
const concrete = () => canvasTexture(512, 512, g => {
  g.fillStyle = "#C9C8C2";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    const v = noise(i * 3) > 0.5 ? 255 : 90;
    g.fillStyle = `rgba(${v},${v},${v - 6},${0.05 + noise(i * 7) * 0.09})`;
    g.fillRect(noise(i) * 512, noise(i + 9000) * 512, 1 + noise(i * 5) * 3, 1 + noise(i * 11) * 3);
  }
  for (let y = 0; y < 512; y += 128) {
    g.fillStyle = "rgba(90,90,86,0.20)";
    g.fillRect(0, y, 512, 2);
  }
}, [1 / 40, 1 / 40]);

/** Bedrock: uneven bands with cracks and embedded blocks, darker with depth. One tile is 260 m. */
const bedrock = () => canvasTexture(1024, 1024, g => {
  g.fillStyle = "#6F6459";
  g.fillRect(0, 0, 1024, 1024);
  for (let band = 0; band < 13; band++) {
    const y = band * 80;
    g.fillStyle = ["rgba(150,134,115,0.34)", "rgba(62,54,49,0.30)", "rgba(118,108,100,0.34)"][band % 3]!;
    g.beginPath();
    g.moveTo(0, y);
    for (let x = 0; x <= 1024; x += 32) g.lineTo(x, y + Math.sin((x / 1024) * Math.PI * 4 + band) * 13 + Math.sin((x / 1024) * Math.PI * 10 + band * 2) * 5);
    for (let x = 1024; x >= 0; x -= 32) g.lineTo(x, y + 46 + Math.sin((x / 1024) * Math.PI * 6 + band * 1.7) * 12);
    g.closePath();
    g.fill();
  }
  for (let i = 0; i < 1500; i++) {
    g.fillStyle = noise(i * 13) > 0.5 ? "rgba(205,190,170,0.13)" : "rgba(28,24,22,0.15)";
    const r = 1 + noise(i * 17) * 5;
    g.fillRect(noise(i + 50) * 1024, noise(i + 5000) * 1024, r * 1.8, r);
  }
  g.strokeStyle = "rgba(30,25,22,0.5)";
  for (let i = 0; i < 34; i++) {
    let [x, y] = [noise(i + 70) * 1024, noise(i + 700) * 1024];
    g.lineWidth = 1 + noise(i * 3) * 2;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 5; k++) {
      x += (noise(i * 9 + k) - 0.35) * 62;
      y += (noise(i * 5 + k) - 0.4) * 44;
      g.lineTo(x, y);
    }
    g.stroke();
  }
}, [1 / 260, 1 / 260]);

const sky = (top: string, low: string) => canvasTexture(4, 256, g => {
  const f = g.createLinearGradient(0, 0, 0, 256);
  f.addColorStop(0, top);
  f.addColorStop(1, low);
  g.fillStyle = f;
  g.fillRect(0, 0, 4, 256);
});

/** White water: streaks running down the picture. */
const foam = () => canvasTexture(256, 256, g => {
  g.fillStyle = "#8CCBEA";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 190; i++) {
    g.fillStyle = `rgba(255,255,255,${0.25 + noise(i * 3) * 0.6})`;
    const [x, y, h] = [noise(i) * 256, noise(i + 400) * 256, 20 + noise(i * 7) * 80];
    g.fillRect(x, y, 1.5 + noise(i * 11) * 5, h);
    g.fillRect(x, y - 256, 1.5 + noise(i * 11) * 5, h);
  }
}, [1, 1]);

const curveOf = (points: P2[]) => new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, "centripetal");

/** A flat band `half` to either side of a path, up to `share` of its length. */
function band(points: P2[], half: number, share = 1): THREE.BufferGeometry {
  const curve = curveOf(points);
  const n = 96;
  const at: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = Math.max(1e-4, share) * (i / n);
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u);
    at.push(p.x - t.y * half, p.y + t.x * half, 0, p.x + t.y * half, p.y - t.x * half, 0);
    if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
  }
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(at.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  g.setIndex(index);
  return g;
}

const Band: React.FC<{ path: P2[]; half: number; share?: number; z: number; color: string; opacity?: number; order?: number }> = ({ path, half, share = 1, z, color, opacity = 1, order = 1010 }) => {
  const geometry = useMemo(() => band(path, half, share), [path, half, share]);
  return share <= 0.002 || opacity <= 0 ? null : (
    <mesh geometry={geometry} position={[0, 0, z]} renderOrder={order}>
      <meshBasicMaterial color={color} side={THREE.DoubleSide} transparent opacity={opacity} depthWrite={false} toneMapped={false} />
    </mesh>
  );
};

/** Bright dashes moving along a path, so that a pipe reads as running water. */
const Flow: React.FC<{ path: P2[]; tSec: number; size: number; count: number; speed: number; z: number; share?: number; color?: string; opacity?: number }> = ({ path, tSec, size, count, speed, z, share = 1, color = "#FFFFFF", opacity = 0.95 }) => {
  const curve = useMemo(() => curveOf(path), [path]);
  return (
    <>
      {Array.from({ length: count }, (_, k) => {
        const u = (k / count + tSec * speed) % 1;
        if (u > share) return null;
        const p = curve.getPointAt(u);
        const t = curve.getTangentAt(u);
        return (
          <mesh key={k} position={[p.x, p.y, z]} rotation={[0, 0, Math.atan2(t.y, t.x) - Math.PI / 2]} renderOrder={1014}>
            <capsuleGeometry args={[size, size * 4.5, 4, 8]} />
            <meshBasicMaterial color={color} transparent opacity={opacity * Math.min(1, u * 10, (1 - u) * 10)} depthWrite={false} toneMapped={false} />
          </mesh>
        );
      })}
    </>
  );
};

const extruded = (outline: P2[], depth: number) =>
  new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: false });

const Box: React.FC<{ at: Vec; size: Vec; color: string; emissive?: string; metal?: number }> = ({ at, size, color, emissive, metal = 0 }) => (
  <mesh position={at} castShadow receiveShadow>
    <boxGeometry args={size} />
    <meshStandardMaterial color={color} roughness={metal ? 0.4 : 0.85} metalness={metal} emissive={emissive ?? "#000000"} />
  </mesh>
);

const Bedrock: React.FC<{ s: DamSectionPlan }> = ({ s }) => {
  const map = useMemo(bedrock, []);
  const shade = useMemo(() => canvasTexture(4, 256, g => {
    const f = g.createLinearGradient(0, 0, 0, 256);
    f.addColorStop(0, "rgba(20,16,14,0)");
    f.addColorStop(0.08, "rgba(20,16,14,0.12)");
    f.addColorStop(0.32, "rgba(20,16,14,0.78)");
    f.addColorStop(1, "rgba(20,16,14,0.9)");
    g.fillStyle = f;
    g.fillRect(0, 0, 4, 256);
  }), []);
  const front = useMemo(() => extruded([[-FAR, -700], [FAR, -700], [FAR, 0], [-FAR, 0]], 60), []);
  const hill = useMemo(() => {
    const g = new THREE.PlaneGeometry(2000, 900, 110, 60);
    g.rotateX(-Math.PI / 2);
    g.translate(100, 0, -450);
    const at = g.getAttribute("position") as THREE.BufferAttribute;
    const colors = new Float32Array(at.count * 3);
    const [low, high, bare] = [new THREE.Color("#7FA05B"), new THREE.Color("#4F7A48"), new THREE.Color("#A79A78")];
    for (let i = 0; i < at.count; i++) {
      const y = hillAt(s, at.getX(i), at.getZ(i));
      at.setY(i, y);
      // A bare strip marks where the water comes and goes.
      const shade = y < s.depth * 1.04 && at.getX(i) < s.base * 0.3 ? bare.clone().lerp(low, clamp((y - s.depth * 0.75) / (s.depth * 0.3))) : low.clone().lerp(high, noise(i) * 0.45 + clamp(y / 220) * 0.55);
      shade.toArray(colors, i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, [s]);
  const trees = useMemo(() => Array.from({ length: 170 }, (_, i) => {
    const [x, z] = [-560 + noise(i) * 1250, -s.width - 25 - noise(i + 300) * 330];
    return { x, z, y: hillAt(s, x, z), r: 5 + noise(i + 600) * 6, tint: noise(i + 900) };
  }).filter(t => t.y > s.top * 1.07 || (t.x > s.base * 1.7 && t.y > 14)), [s]);
  return (
    <>
      <mesh geometry={front} position={[0, 0, -60]} receiveShadow>
        <meshStandardMaterial map={map} roughness={0.95} />
      </mesh>
      <mesh position={[0, -350, 0.05]}>
        <planeGeometry args={[FAR * 2, 700]} />
        <meshBasicMaterial map={shade} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh geometry={hill} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.95} />
      </mesh>
      {trees.map((t, i) => (
        <mesh key={i} position={[t.x, t.y + t.r * 1.1, t.z]}>
          <coneGeometry args={[t.r, t.r * 2.7, 7]} />
          <meshStandardMaterial color={t.tint > 0.5 ? "#3E6B3F" : "#4C7D49"} roughness={0.95} flatShading />
        </mesh>
      ))}
    </>
  );
};

const Sky: React.FC<{ tSec: number; storm: number }> = ({ tSec, storm }) => {
  const clear = useMemo(() => sky("#2F7FD0", "#D5EAF8"), []);
  const dark = useMemo(() => sky("#232C38", "#6C7885"), []);
  const ridge = useMemo(() => [
    { z: -880, low: 210, tall: 95, color: "#6F9A8C" }, { z: -960, low: 260, tall: 140, color: "#93B4C4" },
  ].map(({ z, low, tall, color }, r) => {
    const outline: P2[] = [[-FAR, -300]];
    for (let x = -FAR; x <= FAR; x += 30) outline.push([x, low + Math.abs(Math.sin(x * 0.0043 + r * 2.1)) * tall + Math.sin(x * 0.019 + r) * 14]);
    outline.push([FAR, -300]);
    return { z, color, geometry: new THREE.ShapeGeometry(new THREE.Shape(outline.map(p => new THREE.Vector2(...p)))) };
  }), []);
  return (
    <>
      <color attach="background" args={["#D5EAF8"]} />
      {[{ map: clear, opacity: 1, z: -1100 }, { map: dark, opacity: storm, z: -1095 }].map(({ map, opacity, z }) => (opacity > 0 ? (
        <mesh key={z} position={[0, 700, z]} renderOrder={-10}>
          <planeGeometry args={[4200, 1500]} />
          <meshBasicMaterial map={map} transparent={opacity < 1} opacity={opacity} depthWrite={false} toneMapped={false} />
        </mesh>
      ) : null))}
      {ridge.map(r => (
        <mesh key={r.z} geometry={r.geometry} position={[0, 0, r.z]} renderOrder={-6}>
          <meshBasicMaterial color={`#${new THREE.Color(r.color).lerp(new THREE.Color("#46525D"), storm * 0.8).getHexString()}`} />
        </mesh>
      ))}
      {Array.from({ length: 9 }, (_, i) => {
        const x = ((noise(i) * 1700 + tSec * 9) % 1700) - 850;
        return (
          <mesh key={i} position={[x, 480 + noise(i + 20) * 190, -1000 + i]} scale={[95 + noise(i + 40) * 90, 17 + noise(i + 60) * 16 + storm * 26, 1]} renderOrder={-8}>
            <circleGeometry args={[1, 28]} />
            <meshBasicMaterial color={`#${new THREE.Color("#FFFFFF").lerp(new THREE.Color("#3A444F"), storm).getHexString()}`} transparent opacity={0.72} depthWrite={false} toneMapped={false} />
          </mesh>
        );
      })}
    </>
  );
};

const Rain: React.FC<{ tSec: number; storm: number }> = ({ tSec, storm }) => {
  const at: number[] = [];
  for (let i = 0; i < 420; i++) {
    const x = -260 + noise(i) * 620;
    const y = 330 - ((noise(i + 500) + tSec * (1.5 + noise(i + 900) * 0.5)) % 1) * 330;
    const z = -20 - noise(i + 1300) * 180;
    at.push(x, y, z, x - 3.2, y - 15, z);
  }
  return storm <= 0 ? null : (
    <lineSegments key={Math.round(tSec * 1000)} renderOrder={1016}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[new Float32Array(at), 3]} /></bufferGeometry>
      <lineBasicMaterial color="#DDEBF5" transparent opacity={0.55 * storm} depthWrite={false} />
    </lineSegments>
  );
};

/** Still or running water with its cut face at the front and its surface reaching back to the shore. */
const Water: React.FC<{ from: number; to: number; level: number; back: number; tSec: number; run: number; dull: number }> = ({ from, to, level, back, tSec, run, dull }) => {
  const face = useMemo(getWaterDepthTexture, []);
  const ripple = useMemo(() => {
    const t = getWaterNormalTexture("river").clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set((to - from) / 150, back / 90);
    t.needsUpdate = true;
    return t;
  }, [from, to, back]);
  ripple.offset.set((-tSec * (0.03 + run * 0.16)) % 1, 0);
  const mid = (from + to) / 2;
  const tint = `#${new THREE.Color("#FFFFFF").lerp(new THREE.Color("#8597A3"), dull).getHexString()}`;
  return level <= 0.2 ? null : (
    <>
      <mesh position={[mid, level / 2, 0.15]}>
        <planeGeometry args={[to - from, level]} />
        <meshBasicMaterial map={face} color={tint} />
      </mesh>
      <mesh position={[mid, level, -back / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[to - from, back]} />
        <meshStandardMaterial color="#3E9FCB" normalMap={ripple} roughness={0.24} metalness={0.1} />
      </mesh>
      <mesh position={[mid, level - 0.7, 0.3]}>
        <planeGeometry args={[to - from, 1.4]} />
        <meshBasicMaterial color="#D8F3FF" toneMapped={false} />
      </mesh>
    </>
  );
};

/** The lake drawn as what it is, a store of energy: its bars fill as the water rises. */
const Battery: React.FC<{ s: DamSectionPlan; level: number; shown: number }> = ({ s, level, shown }) => {
  const [left, right, low, high] = [-s.base * 0.64, -9, 9, s.depth - 9];
  const cells = 5;
  const full = clamp((level - low) / (high - low)) * cells;
  const each = (high - low) / cells;
  const rim = 3;
  return shown <= 0 ? null : (
    <group position={[0, 0, 1]}>
      {([[left, low, rim, high - low], [right - rim, low, rim, high - low], [left, low, right - left, rim], [left, high - rim, right - left, rim], [(left + right) / 2 - 13, high, 26, 7]] as const).map(([x, y, w, h], i) => (
        <mesh key={i} position={[x + w / 2, y + h / 2, 0]} renderOrder={1012}>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial color="#FFFFFF" transparent opacity={shown} depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
      {Array.from({ length: cells }, (_, i) => (
        <mesh key={`c${i}`} position={[(left + right) / 2, low + (i + 0.5) * each, 0]} renderOrder={1011}>
          <planeGeometry args={[right - left - 14, each - 5]} />
          <meshBasicMaterial color="#7CF26B" transparent opacity={0.72 * shown * clamp(full - i)} depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
};

const Machines: React.FC<{ s: DamSectionPlan; tSec: number; run: number }> = ({ s, tSec, run }) => {
  const { house, turbine, generator } = s;
  const wide = house.right - house.left;
  const mid = (house.left + house.right) / 2;
  const deep = 46;
  const turn = tSec * 3.4 * run;
  const wall = 2.6;
  return (
    <>
      {/* The hall: floor, back, sides and roof, open toward the viewer. */}
      <Box at={[mid, house.floor / 2, -deep / 2 - 1]} size={[wide, house.floor, deep]} color="#B9B8B1" />
      <Box at={[mid, (house.floor + house.height) / 2, -deep]} size={[wide, house.height - house.floor, 2]} color="#E9E2CF" />
      {[house.left + wall / 2, house.right - wall / 2].map(x => (
        <Box key={x} at={[x, (house.floor + house.height) / 2, -deep / 2]} size={[wall, house.height - house.floor, deep]} color="#D9D6CC" />
      ))}
      <Box at={[mid, house.height + 1.4, -deep / 2]} size={[wide + 5, 2.8, deep + 4]} color="#55656F" />
      {[-0.3, 0, 0.3].map(u => (
        <Box key={u} at={[mid + u * wide, house.height * 0.8, -deep + 1.6]} size={[8, 7, 0.6]} color="#A9DBF2" emissive="#2C4F60" />
      ))}
      {/* The turbine sits in a chamber of water. */}
      <mesh position={[turbine.x, turbine.y, -0.4]} renderOrder={1009}>
        <circleGeometry args={[turbine.radius * 1.25, 40]} />
        <meshBasicMaterial color="#1F7FB8" />
      </mesh>
      <group position={[turbine.x, turbine.y, 2]} rotation={[0, turn, 0]}>
        <mesh castShadow><cylinderGeometry args={[turbine.radius * 0.34, turbine.radius * 0.24, turbine.radius * 1.05, 20]} /><meshStandardMaterial color="#8C949B" metalness={0.6} roughness={0.35} /></mesh>
        {Array.from({ length: 9 }, (_, k) => (
          <group key={k} rotation={[0, (k / 9) * Math.PI * 2, 0]}>
            <mesh position={[turbine.radius * 0.66, 0, 0]} rotation={[0.62, 0, 0]} castShadow>
              <boxGeometry args={[turbine.radius * 0.72, turbine.radius * 0.95, 0.9]} />
              <meshStandardMaterial color={k % 3 ? "#F2C14B" : "#E08B28"} metalness={0.25} roughness={0.45} />
            </mesh>
          </group>
        ))}
      </group>
      <group position={[turbine.x, 0, 0]}>
        <Box at={[0, (turbine.y + generator.y) / 2 + 2, 0]} size={[2.6, generator.y - turbine.y, 2.6]} color="#C9CED3" metal={0.6} />
      </group>
      {/* The generator: magnets turning inside a ring of copper coils. */}
      <group position={[generator.x, generator.y, -generator.radius * 0.35]}>
        <group rotation={[0, turn, 0]}>
          <mesh castShadow><cylinderGeometry args={[generator.radius * 0.72, generator.radius * 0.72, generator.height, 32]} /><meshStandardMaterial color="#59636C" metalness={0.4} roughness={0.5} /></mesh>
          {Array.from({ length: 12 }, (_, k) => (
            <group key={k} rotation={[0, (k / 12) * Math.PI * 2, 0]}>
              <Box at={[generator.radius * 0.75, 0, 0]} size={[2, generator.height * 0.92, generator.radius * 0.28]} color={k % 2 ? "#D62839" : "#2456B8"} />
            </group>
          ))}
        </group>
        {Array.from({ length: 13 }, (_, k) => {
          const a = Math.PI + (k / 12) * Math.PI;
          return (
            <group key={k} rotation={[0, Math.PI - a, 0]}>
              <Box at={[-generator.radius * 1.03, 0, 0]} size={[3.4, generator.height * 1.25, 3.2]} color="#C9702E" metal={0.45} />
            </group>
          );
        })}
      </group>
    </>
  );
};

/** Power leaving the hall for a home on the bank. */
const Grid: React.FC<{ s: DamSectionPlan; tSec: number; on: number }> = ({ s, tSec, on }) => {
  const x = s.house.right + 36;
  const z = -112;
  const y = Math.max(hillAt(s, x, z), s.river.level + 5) + 1;
  const pylon = { x: s.house.right + 6, z: -80 };
  const ground = Math.max(hillAt(s, pylon.x, pylon.z), 0);
  const line: THREE.Vector3[] = [
    new THREE.Vector3(s.house.right - 9, s.house.height + 3, -30), new THREE.Vector3(pylon.x, ground + 82, pylon.z), new THREE.Vector3(x - 8, y + 27, z + 12),
  ];
  const wire = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 40, 0.65, 6), [s]);
  const path = useMemo(() => new THREE.CatmullRomCurve3(line), [s]);
  const glow = `#${new THREE.Color("#3A4048").lerp(new THREE.Color("#FFD85A"), on).getHexString()}`;
  return (
    <>
      <Box at={[x, y - 8, z]} size={[44, 20, 34]} color="#8E8570" />
      <Box at={[x, y + 11, z]} size={[31, 20, 23]} color="#F3E7CE" />
      <mesh position={[x, y + 28, z]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[26, 15, 4]} />
        <meshStandardMaterial color="#C4472F" roughness={0.8} flatShading />
      </mesh>
      {[-8.5, 8.5].map(dx => (
        <mesh key={dx} position={[x + dx, y + 12, z + 11.8]}>
          <planeGeometry args={[7.5, 8]} />
          <meshBasicMaterial color={glow} toneMapped={false} />
        </mesh>
      ))}
      <Box at={[x, y + 6, z + 11.7]} size={[5, 11, 0.6]} color="#7A4B2C" />
      {[-1, 1].map(k => (
        <mesh key={k} position={[pylon.x + k * 4, ground + 42, pylon.z]} rotation={[0, 0, k * 0.085]}>
          <cylinderGeometry args={[0.9, 1.2, 86, 6]} />
          <meshStandardMaterial color="#5B6670" />
        </mesh>
      ))}
      {[82, 68].map(h => <Box key={h} at={[pylon.x, ground + h, pylon.z]} size={[24, 1.6, 1.6]} color="#5B6670" />)}
      <mesh geometry={wire}><meshBasicMaterial color="#20262B" /></mesh>
      {on > 0 && [0, 1, 2, 3, 4].map(k => {
        const p = path.getPointAt((k / 5 + tSec * 0.45) % 1);
        return (
          <mesh key={k} position={p} renderOrder={1015}>
            <sphereGeometry args={[2.3, 12, 10]} />
            <meshBasicMaterial color="#FFE14A" transparent opacity={on} toneMapped={false} />
          </mesh>
        );
      })}
    </>
  );
};

/** Water going over the spillway as a wide sheet, white where it lands. */
const Spill: React.FC<{ s: DamSectionPlan; tSec: number; open: number; ghost?: string }> = ({ s, tSec, open, ghost }) => {
  const map = useMemo(foam, []);
  const bay = s.bays.find(b => b.spill)!;
  const deep = ghost ? s.width : bay.from - bay.to - 3;
  const top = ghost ? s.crown : s.sill;
  const thick = ghost ? 5 : 5.5;
  const path = useMemo(() => straight([[-4, top + thick * 0.8], [s.crest, top + thick * 0.8], [s.crest + (s.base - s.crest) * 0.06, s.sill * 0.94 + thick], [s.base, thick * 0.7], [s.base + 26, s.river.level]]), [s, top, thick]);
  const sheet = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(path.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, "centripetal");
    const n = 60;
    const at: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt(i / n);
      at.push(p.x, p.y, 0, p.x, p.y, -deep);
      uv.push(0, -i / 14, deep / 40, -i / 14);
      if (i) index.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
    }
    const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }, [s, deep]);
  map.offset.set(0, (tSec * 1.5) % 1);
  if (open <= 0) return null;
  const reach = smooth(open * 1.0);
  return (
    <group position={[0, 0, bay.from]}>
      <mesh geometry={sheet} renderOrder={1006}>
        <meshBasicMaterial {...(ghost ? { color: ghost } : { map })} side={THREE.DoubleSide} transparent opacity={(ghost ? 0.42 : 0.96) * open} depthWrite={false} />
      </mesh>
      <Band path={path} half={thick * 0.55} share={reach} z={0.9} color={ghost ?? "#3FA9DD"} opacity={ghost ? 0.85 : 1} />
      <Flow path={path} tSec={tSec} size={1.1} count={16} speed={0.75} z={1.6} share={reach} />
      {!ghost && Array.from({ length: 26 }, (_, k) => {
        const p = (tSec * 1.3 + noise(k)) % 1;
        return (
          <mesh key={k} position={[s.base + 4 + noise(k + 30) * 40, s.river.level + Math.sin(p * Math.PI) * (8 + noise(k + 60) * 16), 2 - noise(k + 90) * deep]} renderOrder={1013}>
            <sphereGeometry args={[4 + p * 7, 10, 8]} />
            <meshBasicMaterial color="#F2FAFF" transparent opacity={(1 - p) * 0.62 * reach} depthWrite={false} />
          </mesh>
        );
      })}
    </group>
  );
};

/** Water under the dam, and what engineers do about it. */
const Underneath: React.FC<{ s: DamSectionPlan; tSec: number; look: Look; shown: (item: SectionItem, seconds: number) => number }> = ({ s, tSec, look, shown }) => {
  const seep = shown("seepage", 1.4);
  const lift = shown("uplift", 0.8);
  const grout = smooth(shown("grout", 1.1));
  const drain = smooth(shown("drain", 0.8));
  // A sealed curtain slows the seepage and a drain takes its pressure away; the arrows shrink with each.
  const left = 1 - 0.42 * grout - 0.33 * drain;
  const { gallery, curtain } = s;
  const outfall = useMemo((): P2[] => [[gallery.x, gallery.y - gallery.radius * 0.6], [s.base * 0.6, gallery.y * 0.55], [s.base * 1.0, gallery.y * 0.4]], [s]);
  return (
    <>
      {s.seep.map((path, k) => (
        <React.Fragment key={k}>
          <Band path={path} half={1.5} share={smooth(seep)} z={0.6} color="#45B9F2" opacity={0.95 - 0.55 * grout} />
          <Flow path={path} tSec={tSec} size={0.95} count={9} speed={0.24} z={1.2} share={smooth(seep)} opacity={1 - 0.7 * grout} />
        </React.Fragment>
      ))}
      {grout > 0 && (
        <mesh position={[curtain.x, -(curtain.deep * grout) / 2, 1.6]} renderOrder={1012}>
          <planeGeometry args={[curtain.half * 2, curtain.deep * grout]} />
          <meshBasicMaterial color="#F1EEE4" transparent depthWrite={false} />
        </mesh>
      )}
      {drain > 0 && (
        <group>
          <mesh position={[gallery.x, gallery.y, 1.3]} renderOrder={1012}>
            <circleGeometry args={[gallery.radius * (0.4 + 0.6 * drain), 28]} />
            <meshBasicMaterial color="#26313A" transparent depthWrite={false} />
          </mesh>
          <Band path={s.drain} half={1.7} share={drain} z={1.4} color="#26313A" order={1012} />
          <Band path={outfall} half={2.2} share={drain} z={1.4} color="#26313A" order={1012} />
          <Flow path={s.drain} tSec={tSec} size={0.9} count={6} speed={0.6} z={2} share={drain} color="#6FD0FF" />
          <Flow path={outfall} tSec={tSec} size={1.1} count={9} speed={0.45} z={2} share={drain} color="#6FD0FF" />
        </group>
      )}
      {lift > 0 && [0.3, 0.46, 0.62, 0.78].map((u, k) => {
        const tall = s.sill * 0.34 * (1 - k * 0.17) * left * smooth(lift) * (0.95 + 0.05 * Math.sin(tSec * 5 + k));
        return <Arrow key={u} from={[s.base * u, -s.sill * 0.09, 3]} to={[s.base * u, -s.sill * 0.09 + tall, 3]} radius={1.9} color={look.uplift} />;
      })}
    </>
  );
};

export const DamSection: React.FC<{
  plan: DamSectionPlan;
  look: Look;
  tSec: number;
  level: number;
  /** How much of the wall stands, 0 to 1. */
  built: number;
  /** How far the gate has lifted, 0 to 1. */
  gate: number;
  /** How far the water's push arrows have come in, 0 to 1. */
  push: number;
  /** How far an item has come in since its word, over so many seconds. */
  shown: (item: SectionItem, seconds: number) => number;
}> = ({ plan: s, look, tSec, level: filled, built, gate, push, shown }) => {
  const stuff = useMemo(concrete, []);
  const walls = useMemo(() => s.bays.map(b => ({ ...b, geometry: extruded(b.outline, b.from - b.to) })), [s]);
  const rim = useMemo(() => straight([[0, 0], [0, s.crown], [s.crest, s.crown], [s.crest, s.sill], [s.base, 0], [0.5, 0]], 2), [s]);
  const storm = smooth(shown("storm", 0.9));
  const risen = smooth(built);
  // Until the wall stands the river runs straight through.
  const level = Math.max(s.river.level, s.river.level + (filled - s.river.level) * (built < 1 ? 0 : 1));
  const power = s.through === "powerhouse";
  const pipe = smooth(shown("penstock", 1.4));
  const run = shown("turbine", 1);
  const lights = shown("lights", 0.6);
  const weight = smooth(shown("weight", 0.8));
  const bay = s.bays.find(b => b.spill)!;
  const line = shown("flood-line", 0.5);
  return (
    <>
      <Sky tSec={tSec} storm={storm} />
      <Bedrock s={s} />
      <Water from={-FAR} to={0} level={level} back={620} tSec={tSec} run={built < 1 ? 1 : 0.15} dull={storm * 0.6} />
      {risen < 1 && <Water from={0} to={power ? s.house.left : s.river.from} level={s.river.level} back={s.width * 0.7} tSec={tSec} run={1} dull={0} />}
      <Water from={risen < 1 ? 0 : s.river.from} to={FAR} level={s.river.level} back={s.width * 0.7} tSec={tSec} run={1} dull={storm * 0.6} />

      {risen > 0.01 && (
        <group scale={[1, risen, 1]}>
          {walls.map(w => (
            <mesh key={w.from} geometry={w.geometry} position={[0, 0, w.to]} castShadow receiveShadow>
              <meshStandardMaterial map={stuff} roughness={0.9} />
            </mesh>
          ))}
          {/* The gate in its bay, under the bridge that lifts it. */}
          <Box at={[3, s.sill + s.gate.height / 2 + gate * s.gate.height * 1.15, (bay.from + bay.to) / 2]} size={[2.6, s.gate.height, s.gateLength - 1]} color="#C7502E" metal={0.3} />
          <Box at={[s.crest / 2, s.crown + (power ? 0 : s.gate.height * 1.05), (bay.from + bay.to) / 2]} size={[s.crest, 2.4, s.gateLength + 2]} color="#A9ABA8" />
          {!power && [bay.from - 1.5, bay.to + 1.5].map(z => <Box key={z} at={[s.crest / 2 + 1, (s.sill + s.crown + s.gate.height * 1.05) / 2, z]} size={[2.4, s.crown - s.sill + s.gate.height * 1.05, 2.4]} color="#7E8486" metal={0.3} />)}
        </group>
      )}

      {power && risen >= 1 && <Machines s={s} tSec={tSec} run={run > 0 ? 1 : 0} />}
      {power && lights > 0 && <Grid s={s} tSec={tSec} on={lights} />}
      {power && pipe > 0 && (
        <>
          <Band path={s.penstock} half={6.4} share={pipe} z={0.5} color="#4B555D" order={1007} />
          <Band path={s.penstock} half={4.6} share={pipe} z={0.7} color="#2FA3E0" order={1008} />
          <Flow path={s.penstock} tSec={tSec} size={1.25} count={13} speed={0.5} z={1.4} share={pipe} />
          <Band path={s.tailrace} half={5.4} share={smooth(run)} z={0.5} color="#4B555D" order={1007} />
          <Band path={s.tailrace} half={3.9} share={smooth(run)} z={0.7} color="#2FA3E0" order={1008} />
          <Flow path={s.tailrace} tSec={tSec} size={1.1} count={7} speed={0.6} z={1.4} share={smooth(run)} />
        </>
      )}
      {shown("river", 0.4) > 0 && [0, 1, 2, 3, 4, 5].map(k => {
        const x = -150 + ((k * 62 + tSec * 58) % 372);
        // With the wall up, only the river still coming in is moving.
        if (risen > 0.05 && x > -28) return null;
        return <Arrow key={k} from={[x, level * 0.5, 2]} to={[x + 26, level * 0.5, 2]} radius={1.5} color="#FFFFFF" />;
      })}

      <Battery s={s} level={level} shown={shown("battery", 0.5)} />
      <Underneath s={s} tSec={tSec} look={look} shown={shown} />

      {push > 0 && [0, 1, 2, 3, 4, 5].map(n => {
        // Each arrow is as long as the pressure at its depth, coming in from the surface down.
        const depth = (level * (n + 0.5)) / 6;
        const here = smooth(push * 6 - n);
        const long = s.sill * 0.62 * (depth / s.depth) * here * (0.97 + 0.03 * Math.sin(tSec * 5 + n));
        return <Arrow key={n} from={[-1 - long, level - depth, 3]} to={[-1, level - depth, 3]} radius={1.7} color={look.water_push} />;
      })}
      {shown("triangle", 0.9) > 0 && (
        <Band path={rim} half={1.5} share={smooth(shown("triangle", 0.9))} z={1.1} color={look.water_push} order={1013} />
      )}
      {weight > 0 && <Arrow from={[s.base * 0.3, s.sill * 0.62, 3]} to={[s.base * 0.3, s.sill * (0.62 - 0.58 * weight), 3]} radius={4} color={look.force_push} />}

      {!power && <Spill s={s} tSec={tSec} open={gate} />}
      {!power && <Spill s={s} tSec={tSec} open={shown("overtop", 0.5)} ghost={look.uplift} />}
      {line > 0 && Array.from({ length: 16 }, (_, k) => (
        <mesh key={k} position={[-4 - k * 11, s.top, 2]} renderOrder={1015}>
          <planeGeometry args={[7, 1.9]} />
          <meshBasicMaterial color={look.uplift} transparent opacity={line} depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
      <Rain tSec={tSec} storm={storm} />
    </>
  );
};
