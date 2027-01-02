/** The country round a cut-open dam: bedrock, lake and river, wooded valley sides, mountains, sky and weather. Drawn in metres. */
import React, { useMemo } from "react";
import * as THREE from "three";
import { hillAt, type DamSectionPlan } from "../../lib/model/damSection";
import { FAR, lumps, scatter } from "./cutaway";
import { bedrockMaterial, lakeFaceMaterial, lakeTopMaterial, skyMaterial, type CutawayUniforms, type Plant, type Reach } from "./cutawayMaterials";
import { Birds, Boat, Mountains, planted } from "./PierLandscape";
import { clamp, groundTexture, smooth } from "./sectionTextures";

const AIR = new THREE.Color("#B9CAD3");
const hazy = (z: number) => 1 - Math.exp(-Math.max(0, -z - 160) / 760);

const Forest: React.FC<{ s: DamSectionPlan; u: CutawayUniforms }> = ({ s, u }) => {
  const stands = useMemo(() => planted(u, Array.from({ length: 24000 }, (_, i) => {
    const [x, z] = [-760 + scatter(i, 1) * 1680, -s.width * 0.9 - scatter(i, 2) ** 1.4 * 780];
    const pick = scatter(i, 3);
    const kind: Plant = pick < 0.46 ? "broad" : pick < 0.93 ? "round" : "palm";
    return { i, x, z, y: hillAt(s, x, z), kind, h: 9 + scatter(i, 4) ** 1.6 * 13 };
  }).filter(t => {
    // Woods come in stands, with clearings; none grow where the lake rises and falls or on the works.
    const dry = t.x > s.base * 0.15 ? t.y > 13 : t.y > s.top * 1.06;
    return dry && !(t.x < s.base * 1.1 && t.z > -s.width - 8) && lumps(t.x, t.z, 85, 6) > 0.26 + 0.18 * scatter(t.i, 9) - clamp(t.y / 500);
  })), [s, u]);
  return <>{stands.map((mesh, k) => <primitive key={k} object={mesh} />)}</>;
};

/** Water with its cut side at the front and its surface reaching back to the shore. `run` 0 is a lake, 1 a river. */
export const Reaches: React.FC<{ u: CutawayUniforms; from: number; to: number; level: number; back: number; run: number; lake: boolean; tall: number }> = ({ u, from, to, level, back, run, lake, tall }) => {
  const [near, far] = [Math.max(from, -700), Math.min(to, 700)];
  const made = useMemo(() => {
    const reach: Reach = { uLevel: { value: level }, uRun: { value: run } };
    const mid = (near + far) / 2;
    return {
      reach, face: lakeFaceMaterial(u, reach, lake), top: lakeTopMaterial(u, reach, lake),
      side: new THREE.PlaneGeometry(far - near, tall * 1.1 + 4).translate(mid, (tall * 1.1 - 4) / 2, -0.15),
      strip: new THREE.PlaneGeometry(far - near, 60, Math.ceil((far - near) / 4), 15).rotateX(-Math.PI / 2).translate(mid, 0, -30.15),
      open: new THREE.PlaneGeometry(to - from, Math.max(1, back - 60)).rotateX(-Math.PI / 2).translate((from + to) / 2, 0, -60.15 - Math.max(1, back - 60) / 2),
    };
  }, [u, near, far, from, to, back, lake, tall]);
  made.reach.uLevel.value = level;
  made.reach.uRun.value = run;
  return level <= 0.2 ? null : (
    <>
      <mesh geometry={made.side} material={made.face} />
      {[made.strip, made.open].map((g, k) => <mesh key={k} geometry={g} material={made.top} frustumCulled={false} />)}
    </>
  );
};

export const Valley: React.FC<{ s: DamSectionPlan; u: CutawayUniforms; tSec: number; level: number }> = ({ s, u, tSec, level }) => {
  const own = useMemo(() => ({
    sky: skyMaterial(u), rock: bedrockMaterial(u),
    dome: new THREE.PlaneGeometry(6800, 3600).translate(0, 1300, -1420),
    front: new THREE.PlaneGeometry(FAR * 2, 2400).translate(0, -1194, 0),
  }), [u]);
  const grass = useMemo(groundTexture, []);
  const hill = useMemo(() => {
    const g = new THREE.PlaneGeometry(2400, 1000, 320, 150).rotateX(-Math.PI / 2).translate(80, 0, -500);
    const at = g.getAttribute("position") as THREE.BufferAttribute;
    const uv = g.getAttribute("uv") as THREE.BufferAttribute;
    const colors = new Float32Array(at.count * 3);
    const [grassy, wooded, bare, pale, stone] = ["#87955A", "#40582F", "#98805E", "#B8A585", "#837E71"].map(c => new THREE.Color(c)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color];
    for (let i = 0; i < at.count; i++) {
      const [x, z] = [at.getX(i), at.getZ(i)];
      const y = hillAt(s, x, z);
      at.setY(i, y);
      // Counting the climb keeps the ground from smearing down steep faces.
      uv.setXY(i, x / 60, (z - y * 1.2) / 60);
      const c = grassy.clone().lerp(wooded, smooth((lumps(x, z, 85, 6) - 0.28) * 3.4));
      // The lake's rise and fall leaves a bare shore in faint level rings.
      const shore = x < s.base * 0.12 ? 1 - smooth((y - s.top * 0.99) / 9) : 0;
      if (shore > 0) c.lerp(bare.clone().lerp(pale, 0.5 + 0.5 * Math.sin(y * 1.1 + lumps(x, z, 40, 2) * 5)), shore);
      // Rock shows where the wall is keyed into the valley side.
      const keyed = smooth(1 - Math.abs(x - s.base * 0.3) / (s.base * 0.62)) * (1 - smooth((-z - s.width - 14) / 26));
      c.lerp(stone, keyed * 0.85).lerp(AIR, hazy(z) * 0.65).toArray(colors, i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, [s]);
  const storm = u.uStorm.value;
  // The boat sets off at 6 m/s and slows as it nears the wall, so it never passes it.
  const sailed = -s.base * (0.35 + 0.6 * Math.exp((-tSec * 6) / (s.base * 0.6)));
  return (
    <>
      <mesh geometry={own.dome} material={own.sky} renderOrder={-10} />
      <Mountains rise={1.25} dull={storm} />
      <mesh geometry={own.front} material={own.rock} />
      <mesh geometry={hill} receiveShadow><meshStandardMaterial vertexColors map={grass} roughness={0.95} envMapIntensity={0.5} /></mesh>
      <Forest s={s} u={u} />
      {storm < 0.3 && <Birds tSec={tSec} at={[-40, s.crown * 0.9, -120]} size={2.4} />}
      {storm < 0.3 && level > s.depth * 0.3 && <Boat u={u} tSec={tSec} at={[sailed, level - 0.2, -75]} heading={-0.12} size={1.5} />}
    </>
  );
};

export const Rain: React.FC<{ tSec: number; storm: number }> = ({ tSec, storm }) => {
  const at: number[] = [];
  for (let i = 0; i < 900; i++) {
    const near = scatter(i, 13);
    const x = -260 + scatter(i, 10) * 620;
    const y = 330 - ((scatter(i, 11) + tSec * (1.7 + near * 0.7)) % 1) * 330;
    const z = -20 - (1 - near) * 220;
    at.push(x, y, z, x - 2 - near * 1.6, y - 9 - near * 9, z);
  }
  return storm <= 0 ? null : (
    <lineSegments key={Math.round(tSec * 1000)} renderOrder={1016}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[new Float32Array(at), 3]} /></bufferGeometry>
      <lineBasicMaterial color="#DDEBF5" transparent opacity={0.36 * storm} depthWrite={false} />
    </lineSegments>
  );
};
