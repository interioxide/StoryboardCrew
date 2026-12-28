import { handOff } from "../../lib/model/handOff";
import React, { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { heatColor } from "../../lib/engineering/heat";
import { frameBox, type Vec3 } from "../../lib/engineering/lens";
import { stageCast } from "../../lib/stageCast";
import { DEFAULT_STYLE_BIBLE } from "../../lib/styleBible";
import { Character2D3D } from "../Character2D3D";
import type { Scene3DProps } from "../Scene3D";
import { getSkyGradientTexture, getSurfacePbrSet, getValleyMistTexture } from "../textures";
import { EngineeringPost } from "./EngineeringPost";
import { Overlay } from "./Overlay";
import { overlayContent } from "./overlayContent";
import { CapFace, type Cut } from "./Solid";
import { STAGE_FRAMES, toStage, type Look, type PartLooks, type Subject, type SubjectSpec } from "./subject";

/** Seconds a section cut takes to sweep to its place. */
const CUT_SWEEP_S = 0.6;
/** Seconds an exploded view takes to open or close. */
const EXPLODE_S = 2;
/** How much of a see-through housing remains. */
const SHELL_OPACITY = 0.13;
/** The character rig stands about 2.75 units for an adult of 1.72 m, so a machine beside one is at true size. */
const UNITS_PER_METRE = 1.6;
/** Room a standing character takes to either side, gestures included. */
const CAST_HALF_WIDTH = 0.75;

const StageSetup: React.FC<{ clipping: boolean; envIntensity?: number }> = ({ clipping, envIntensity = 0.55 }) => {
  const { gl, scene } = useThree();
  // Runs while rendering: an effect would run after the first frame has already been captured.
  useMemo(() => {
    gl.localClippingEnabled = clipping;
    gl.toneMapping = THREE.NeutralToneMapping;
    gl.toneMappingExposure = 1.05;
    const pmrem = new THREE.PMREMGenerator(gl);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = envIntensity;
    pmrem.dispose();
  }, [gl, scene, clipping, envIntensity]);
  return null;
};

const Camera: React.FC<{ pos: Vec3; lookAt: Vec3; fov: number; near?: number; far: number; up?: Vec3 | undefined }> = ({ pos, lookAt, fov, near = 0.1, far, up }) => {
  const camera = useThree(s => s.camera) as THREE.PerspectiveCamera;
  camera.position.set(...pos);
  camera.up.set(...(up ?? [0, 1, 0]));
  camera.lookAt(...lookAt);
  camera.fov = fov;
  camera.near = near;
  camera.far = far;
  camera.updateProjectionMatrix();
  return null;
};

/** Studio floor and backdrop with a grid whose spacing states real sizes. No fog, weather or colour grade. */
/** Where the camera looks from: a block that names its place first comes down from the map's view. */
const aimFor = (place: boolean) => (t: number, azimuth: number, elevation: number) => (place ? handOff(t, azimuth, elevation) : { azimuth, elevation });

/** Outdoor river-valley diorama stage for hydroelectric dams: sunlit sky dome, layered mountains, valley mist, clouds, and earthy terrain floor. */
const ValleyStage: React.FC<{ tSec: number }> = ({ tSec }) => {
  const skyTex = useMemo(() => getSkyGradientTexture("#347CC4", "#9BC9EE", "#DCEAF5"), []);
  const mistTex = useMemo(() => getValleyMistTexture("#D8E8F4"), []);
  const groundPbr = useMemo(() => {
    const pbr = getSurfacePbrSet("rock", "worn");
    if (!pbr) return null;
    const clone = (t: THREE.DataTexture) => {
      const c = t.clone();
      c.wrapS = c.wrapT = THREE.RepeatWrapping;
      c.repeat.set(36, 18);
      c.needsUpdate = true;
      return c;
    };
    return { map: clone(pbr.map), normalMap: clone(pbr.normalMap), roughnessMap: clone(pbr.roughnessMap) };
  }, []);
  const groundNormalScale = useMemo(() => new THREE.Vector2(0.45, 0.45), []);

  // Mountain ridge silhouettes sized for the 15° telephoto camera at elevation 7° so peaks, valley dip, and sunlit sky frame the dam cleanly.
  const ridges = useMemo(() => {
    const makeRidge = (pts: [number, number][]) => {
      const s = new THREE.Shape();
      s.moveTo(pts[0]![0], -2);
      for (const [x, y] of pts) s.lineTo(x, y);
      s.lineTo(pts[pts.length - 1]![0], -2);
      s.closePath();
      return new THREE.ShapeGeometry(s);
    };
    return {
      far: makeRidge([
        [-18, 1.1], [-12, 2.3], [-7, 1.7], [-3.2, 2.5], [-1.2, 1.65], [0.2, 1.35],
        [1.6, 1.55], [3.6, 2.45], [7.5, 1.85], [12, 2.4], [18, 1.2],
      ]),
      mid: makeRidge([
        [-16, 0.7], [-10, 1.8], [-5.5, 1.3], [-2.6, 1.85], [-0.9, 0.95], [0.2, 0.75],
        [1.4, 1.05], [3.2, 1.75], [6.5, 1.35], [11, 1.85], [16, 0.8],
      ]),
      near: makeRidge([
        [-14, 0.3], [-8, 1.2], [-4, 0.85], [-1.9, 1.05], [-0.7, 0.35],
        [0.8, 0.35], [2.2, 0.95], [5.0, 1.25], [9, 0.9], [14, 0.4],
      ]),
    };
  }, []);

  const drift = (tSec * 0.05) % 8;

  return (
    <>
      <color attach="background" args={["#9BC9EE"]} />
      {/* Full sky backdrop plane behind the valley so the telephoto lens always sees a crisp blue-to-horizon gradient */}
      <mesh position={[0, 1.8, -18]} renderOrder={-10}>
        <planeGeometry args={[54, 10]} />
        <meshBasicMaterial map={skyTex} depthWrite={false} fog={false} />
      </mesh>
      {/* Soft drifting clouds in the upper sky */}
      {[
        { x: -1.6 + drift * 0.14, y: 2.35, z: -15.5, sx: 1.45, sy: 0.28 },
        { x: 1.4 + drift * 0.11, y: 2.65, z: -16.0, sx: 1.75, sy: 0.32 },
        { x: -0.2 + drift * 0.12, y: 2.05, z: -15.0, sx: 1.15, sy: 0.22 },
      ].map((c, i) => (
        <mesh key={i} position={[c.x, c.y, c.z]} scale={[c.sx, c.sy, 1]} renderOrder={-8}>
          <circleGeometry args={[1, 24]} />
          <meshBasicMaterial color="#F7FBFF" transparent opacity={0.68} depthWrite={false} fog={false} />
        </mesh>
      ))}
      {/* Layered mountain valley silhouettes */}
      <mesh geometry={ridges.far} position={[0, -0.1, -12]} renderOrder={-7}>
        <meshStandardMaterial color="#83A5C4" roughness={0.95} metalness={0} />
      </mesh>
      <mesh geometry={ridges.mid} position={[0, -0.1, -7.5]} renderOrder={-6}>
        <meshStandardMaterial color="#5E8375" roughness={0.94} metalness={0} />
      </mesh>
      <mesh geometry={ridges.near} position={[0, -0.1, -4.0]} renderOrder={-5}>
        <meshStandardMaterial color="#4B6F5C" roughness={0.95} metalness={0} />
      </mesh>
      {/* Atmospheric valley mist separating the mountains from the 3D dam cutaway */}
      <mesh position={[0, 0.85, -3.2]} renderOrder={-4}>
        <planeGeometry args={[28, 3.0]} />
        <meshBasicMaterial map={mistTex} transparent opacity={0.48} depthWrite={false} />
      </mesh>
      {/* Smooth rounded valley hillside mounds cradling the dam & reservoir from behind while keeping the front cutaway open */}
      <mesh position={[-2.2, -0.18, -2.0]} scale={[2.4, 0.55, 1.5]} receiveShadow>
        <sphereGeometry args={[1, 28, 16]} />
        <meshStandardMaterial
          color="#5C7354"
          map={groundPbr?.map ?? null}
          normalMap={groundPbr?.normalMap ?? null}
          normalScale={groundNormalScale}
          roughness={0.95}
        />
      </mesh>
      <mesh position={[2.3, -0.22, -2.1]} scale={[2.3, 0.48, 1.5]} receiveShadow>
        <sphereGeometry args={[1, 28, 16]} />
        <meshStandardMaterial
          color="#627858"
          map={groundPbr?.map ?? null}
          normalMap={groundPbr?.normalMap ?? null}
          normalScale={groundNormalScale}
          roughness={0.95}
        />
      </mesh>
      {/* Downstream river channel continuing rightward from the powerhouse */}
      <mesh position={[3.2, 0.012, 0.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[5.2, 0.58]} />
        <meshPhysicalMaterial
          color="#1E79AD"
          roughness={0.14}
          metalness={0.06}
          clearcoat={0.85}
          clearcoatRoughness={0.08}
          transparent
          opacity={0.88}
        />
      </mesh>
      {/* Bounded sunlit valley floor ending right behind the dam so the mountain horizon & sky remain visible */}
      <mesh position={[0, 0, 5.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[42, 16]} />
        <meshStandardMaterial
          color="#6A7F5E"
          map={groundPbr?.map ?? null}
          normalMap={groundPbr?.normalMap ?? null}
          normalScale={groundNormalScale}
          roughnessMap={groundPbr?.roughnessMap ?? null}
          roughness={0.92}
          metalness={0}
        />
      </mesh>
    </>
  );
};

/** Cinematic dark automotive engineering bay / workshop stage for mechanical cutaways. */
const WorkshopStage: React.FC<{ step: number }> = ({ step }) => {
  const backdropTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const g = c.getContext("2d")!;
    const rad = g.createRadialGradient(256, 235, 30, 256, 256, 360);
    rad.addColorStop(0, "#2C3748");
    rad.addColorStop(0.45, "#1A222D");
    rad.addColorStop(1, "#0C1017");
    g.fillStyle = rad;
    g.fillRect(0, 0, 512, 512);
    // Subtle warm overhead workshop bay glow streak
    const topGlow = g.createLinearGradient(0, 0, 0, 140);
    topGlow.addColorStop(0, "rgba(255, 214, 165, 0.14)");
    topGlow.addColorStop(1, "rgba(255, 214, 165, 0)");
    g.fillStyle = topGlow;
    g.fillRect(0, 0, 512, 140);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);

  const floorPbr = useMemo(() => {
    const pbr = getSurfacePbrSet("metal", "worn");
    if (!pbr) return null;
    const clone = (t: THREE.DataTexture) => {
      const c = t.clone();
      c.wrapS = c.wrapT = THREE.RepeatWrapping;
      c.repeat.set(28, 28);
      c.needsUpdate = true;
      return c;
    };
    return { map: clone(pbr.map), normalMap: clone(pbr.normalMap), roughnessMap: clone(pbr.roughnessMap) };
  }, []);
  const floorNormalScale = useMemo(() => new THREE.Vector2(0.32, 0.32), []);

  const lines = useMemo(() => {
    const build = (major: boolean) => {
      const p: number[] = [];
      const n = 36;
      for (let i = -n; i <= n; i++) {
        if ((i % 4 === 0) !== major) continue;
        const u = i * step;
        const far = n * step;
        p.push(u, 0.002, -3.5, u, 0.002, 3.5, -far, 0.002, u, far, 0.002, u);
      }
      return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    };
    return { major: build(true), minor: build(false) };
  }, [step]);

  return (
    <>
      <color attach="background" args={["#10151E"]} />
      {/* Radial dark workshop studio backdrop wall positioned far behind even wide full-motorcycle framing */}
      <mesh position={[0, 3.2, -18]} renderOrder={-10}>
        <planeGeometry args={[68, 38]} />
        <meshBasicMaterial map={backdropTex} depthWrite={false} fog={false} />
      </mesh>
      {/* Subtle architectural workshop bay columns & overhead LED light strips in deep background */}
      {[-9, -4.5, 0, 4.5, 9].map((x, i) => (
        <mesh key={`rib-${i}`} position={[x, 4.5, -15.5]} renderOrder={-9}>
          <boxGeometry args={[0.32, 14, 0.28]} />
          <meshStandardMaterial color="#18202C" roughness={0.65} metalness={0.5} />
        </mesh>
      ))}
      {[-5.5, 0, 5.5].map((x, i) => (
        <mesh key={`lamp-${i}`} position={[x, 7.6, -12]} rotation={[Math.PI / 2, 0, 0]} renderOrder={-8}>
          <planeGeometry args={[3.2, 0.22]} />
          <meshBasicMaterial color="#FFF1D6" transparent opacity={0.55} />
        </mesh>
      ))}
      {/* Brushed dark steel / sealed concrete engineering workbench floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[120, 120]} />
        <meshStandardMaterial
          color="#1D2430"
          map={floorPbr?.map ?? null}
          normalMap={floorPbr?.normalMap ?? null}
          normalScale={floorNormalScale}
          roughnessMap={floorPbr?.roughnessMap ?? null}
          roughness={0.44}
          metalness={0.32}
        />
      </mesh>
      <lineSegments geometry={lines.minor}>
        <lineBasicMaterial color="#2C3A4E" transparent opacity={0.28} />
      </lineSegments>
      <lineSegments geometry={lines.major}>
        <lineBasicMaterial color="#465C78" transparent opacity={0.48} />
      </lineSegments>
    </>
  );
};

const Stage: React.FC<{ look: Look; step: number }> = ({ look, step }) => {
  const lines = useMemo(() => {
    const build = (major: boolean) => {
      const p: number[] = [];
      const n = 40;
      for (let i = -n; i <= n; i++) {
        if ((i % 4 === 0) !== major) continue;
        const u = i * step;
        const far = n * step;
        p.push(u, 0.002, -1.2, u, 0.002, 2.5, -far, 0.002, u, far, 0.002, u);
        p.push(u, 0, -1.19, u, far, -1.19);
        if (i >= 0) p.push(-far, u, -1.19, far, u, -1.19);
      }
      return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    };
    return { major: build(true), minor: build(false) };
  }, [step]);
  return (
    <>
      <color attach="background" args={[look.backdrop]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[240, 240]} />
        <meshStandardMaterial color={look.floor} roughness={0.95} />
      </mesh>
      <lineSegments geometry={lines.minor}>
        <lineBasicMaterial color={look.grid_minor} transparent opacity={0.5} />
      </lineSegments>
      <lineSegments geometry={lines.major}>
        <lineBasicMaterial color={look.grid_major} transparent opacity={1} />
      </lineSegments>
    </>
  );
};

/** Dashed lines from each moved part's middle back to where it belongs, in engine millimetres. */
const Guides: React.FC<{ bounds: Record<string, THREE.Box3>; shiftOf: PartLooks["shiftOf"]; color: string }> = ({ bounds, shiftOf, color }) => {
  const points: number[] = [];
  for (const [part, box] of Object.entries(bounds)) {
    const [dx, dy, dz] = shiftOf(part);
    const length = Math.hypot(dx, dy, dz);
    const c = box.getCenter(new THREE.Vector3());
    for (let s = 0; s < length; s += 12) {
      const a = s / length;
      const b = Math.min(length, s + 7) / length;
      points.push(c.x + dx * a, c.y + dy * a, c.z + dz * a, c.x + dx * b, c.y + dy * b, c.z + dz * b);
    }
  }
  if (!points.length) return null;
  return (
    <lineSegments key={points.length} renderOrder={1003}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[new Float32Array(points), 3]} />
      </bufferGeometry>
      <lineBasicMaterial color={color} transparent opacity={0.8} />
    </lineSegments>
  );
};

/** A subject on the engineering stage, with any characters of the scene standing beside it. */
export function SubjectScene<Pose>({
  subject, spec, scene3d, characters, engineering, zones, width, height, durationFrames, globalFrame, revealAt, staticMode = false, talking = false, mouthShape, photoHeadMeta,
}: Scene3DProps & { subject: Subject<Pose>; spec: SubjectSpec }) {
  const look: Look = engineering ?? DEFAULT_STYLE_BIBLE.engineering;
  const raw = useCurrentFrame();
  const { fps } = useVideoConfig();
  const frame = staticMode ? Math.max(revealAt + 20, 30) : raw;
  const durationSec = durationFrames / fps;
  const tSec = frame / fps;

  const pose = subject.poseAt(tSec, durationSec);
  const progress = (fromS: number, forS: number) => Math.min(1, Math.max(0, (tSec - fromS) / forS));

  // The view opens only once the subject stands still, and closes again from `untilPct`.
  const ex = spec.explode;
  const exploded = !ex ? 0 : Math.min(
    progress(Math.max((ex.atPct ?? 0) * durationSec, subject.settledAtS(durationSec)), EXPLODE_S),
    ex.untilPct === undefined ? 1 : 1 - progress(ex.untilPct * durationSec, EXPLODE_S),
  );
  const outdoors = subject.stageStyle === "valley" || subject.stageStyle === "section";
  const workshop = subject.stageStyle === "workshop";
  const daylight = 1 - 0.62 * (subject.gloom?.(pose) ?? 0);
  const faded = spec.seeThrough ? progress((spec.seeThrough.atPct ?? 0) * durationSec, CUT_SWEEP_S) : 0;
  const scale = (spec.displayScale / 1000) * UNITS_PER_METRE;
  const { bounds, stageFrame } = subject;
  const axes = STAGE_FRAMES[stageFrame];

  const actors = stageCast(scene3d, characters, frame, durationFrames <= 1 ? 0 : frame / (durationFrames - 1), durationFrames, fps);

  const e = subject.extents;
  const lift = subject.stageStyle === "valley" || subject.stageStyle === "section" ? 0 : (workshop && e.min[1] < -150 ? 0.02 : 0.45);
  // The subject stands clear of the cast, on the side they are not.
  const halfLength = ((e.max[0] - e.min[0]) / 2) * scale;
  const xs = actors.map(a => a.x);
  const middle = !xs.length ? 0
    : xs.reduce((sum, x) => sum + x, 0) <= 0
      ? Math.max(...xs) + CAST_HALF_WIDTH + halfLength
      : Math.min(...xs) - CAST_HALF_WIDTH - halfLength;
  const origin: Vec3 = [middle - ((e.min[0] + e.max[0]) / 2) * scale, lift - e.min[1] * scale, 0];

  const box = useMemo(() => {
    const min: Vec3 = [origin[0] + e.min[0] * scale, lift, e.min[2] * scale];
    const max: Vec3 = [origin[0] + e.max[0] * scale, lift + (e.max[1] - e.min[1]) * scale, e.max[2] * scale];
    for (const a of actors) {
      min[0] = Math.min(min[0], a.x - CAST_HALF_WIDTH);
      max[0] = Math.max(max[0], a.x + CAST_HALF_WIDTH);
      min[1] = 0;
      max[1] = Math.max(max[1], 3);
    }
    if (ex && exploded > 0) {
      // Room for the parts that have moved.
      for (const [part, b] of Object.entries(bounds)) {
        const [dx, dy, dz] = subject.explodeOffset(part, exploded, ex.parts);
        const p = toStage(stageFrame, [b.min.x + dx, b.min.y + dy, b.min.z + dz]);
        const q = toStage(stageFrame, [b.max.x + dx, b.max.y + dy, b.max.z + dz]);
        for (const k of [0, 1] as const) {
          min[k] = Math.min(min[k], origin[k] + Math.min(p[k], q[k]) * scale);
          max[k] = Math.max(max[k], origin[k] + Math.max(p[k], q[k]) * scale);
        }
      }
    }
    return { min, max };
  }, [origin[0], scale, actors.length, actors[0]?.x, exploded]);
  const portrait = height > width;
  const scenePct = durationFrames <= 1 ? 0 : frame / (durationFrames - 1);
  const cut = spec.cut;
  const cutAxis = cut ? axes[cut.axis] : undefined;
  // The camera swings and closes in slowly, so the picture is never still. Label boxes are placed from the middle view.
  const lens = subject.flight?.lensDeg ?? (subject.camera ? 27 : look.lens_fov_deg);
  const free = zones ?? { top: height * 0.08, bottom: height * 0.6, left: 40, right: width * 0.1 };
  const pictureFrame = { aspect: width / height, clear: { left: free.left / width, right: 1 - free.right / width, top: free.top / height, bottom: free.bottom / height } };
  const ownAt = (t: number) => {
    const own = subject.camera?.(t * durationSec, durationSec, pictureFrame);
    if (!own) return null;
    const [pos, lookAt] = [own.pos, own.lookAt].map(p => toStage(stageFrame, p).map((v, n) => origin[n]! + v * scale) as Vec3) as [Vec3, Vec3];
    const ahead = new THREE.Vector3(...lookAt).sub(new THREE.Vector3(...pos)).normalize();
    return {
      pos, lookAt, distance: new THREE.Vector3(...pos).distanceTo(new THREE.Vector3(...lookAt)), fov: own.fovDeg, near: own.near * scale, far: own.far * scale,
      up: new THREE.Vector3(0, 1, 0).applyAxisAngle(ahead, (own.roll * Math.PI) / 180).toArray() as Vec3,
    };
  };
  const viewAt = (t: number, shaken = false): ReturnType<typeof frameBox> & { up?: Vec3 } => {
    const own = ownAt(t);
    if (own) return own;
    const grow = 1 - (look.camera_push_pct / 100) * (1 - t);
    const aim = aimFor("place" in spec && Boolean(spec.place));
    const tall = portrait ? subject.portraitView : undefined;
    const [w, h] = portrait ? [tall?.fill ?? 0.92, 0.55] : [0.82, 0.68];
    // Smooth cinematic zoom in/out onto the featured part.
    const zoom = spec.zoom && bounds[spec.zoom.part];
    let framed = box;
    if (subject.shot) {
      const onStage = (b: { min: Vec3; max: Vec3 }) => ({
        min: b.min.map((v, n) => origin[n]! + v * scale) as Vec3, max: b.max.map((v, n) => origin[n]! + v * scale) as Vec3,
      });
      const whole = onStage(subject.shot());
      const close = spec.zoom ? onStage(subject.shot(spec.zoom.part)) : whole;
      const x = Math.min(1, Math.max(0, spec.zoom?.direction === "in" ? (t - (spec.zoom.atPct ?? 0.02)) / 0.28 : 1 - (t - (spec.zoom?.atPct ?? 0.45)) / 0.4));
      const k = x * x * (3 - 2 * x);
      framed = {
        min: whole.min.map((v, n) => v + (close.min[n]! - v) * k) as Vec3,
        max: whole.max.map((v, n) => v + (close.max[n]! - v) * k) as Vec3,
      };
    } else if (spec.zoom && zoom) {
      const x = subject.stageStyle === "valley" || workshop
        ? Math.min(1, Math.max(0, spec.zoom.direction === "in" ? (t - 0.06) / 0.38 : 1 - (t - 0.12) / 0.66))
        : Math.min(1, Math.max(0, spec.zoom.direction === "in" ? (t - 0.65) / 0.35 : 1 - t / 0.35));
      const k = x * x * (3 - 2 * x);
      // A part that travels is followed.
      const [dx, dy, dz] = subject.movedBy?.(spec.zoom.part, subject.poseAt(t * durationSec, durationSec)) ?? [0, 0, 0];
      const p = toStage(stageFrame, [zoom.min.x + dx, zoom.min.y + dy, zoom.min.z + dz]);
      const q = toStage(stageFrame, [zoom.max.x + dx, zoom.max.y + dy, zoom.max.z + dz]);
      const rawMin: Vec3 = [origin[0] + Math.min(p[0], q[0]) * scale, origin[1] + Math.min(p[1], q[1]) * scale, origin[2] + Math.min(p[2], q[2]) * scale];
      const rawMax: Vec3 = [origin[0] + Math.max(p[0], q[0]) * scale, origin[1] + Math.max(p[1], q[1]) * scale, origin[2] + Math.max(p[2], q[2]) * scale];
      // Pad tight close-ups in valley/workshop mode so small parts keep crisp spatial context.
      if (subject.stageStyle === "valley" || workshop) {
        const fullW = box.max[0] - box.min[0];
        const fullH = box.max[1] - box.min[1];
        const minHalfW = fullW * (workshop ? 0.24 : 0.28);
        const minHalfH = fullH * (workshop ? 0.36 : 0.42);
        const cx = (rawMin[0] + rawMax[0]) / 2;
        const cy = (rawMin[1] + rawMax[1]) / 2;
        rawMin[0] = Math.min(rawMin[0], cx - minHalfW);
        rawMax[0] = Math.max(rawMax[0], cx + minHalfW);
        rawMin[1] = Math.min(rawMin[1], cy - minHalfH);
        rawMax[1] = Math.max(rawMax[1], cy + minHalfH);
      }
      framed = {
        min: box.min.map((v, n) => v + (rawMin[n]! - v) * k) as Vec3,
        max: box.max.map((v, n) => v + (rawMax[n]! - v) * k) as Vec3,
      };
    }
    const fly = subject.flight?.at(t);
    if (fly) {
      const seen = frameBox(framed, {
        fovDeg: lens, aspect: width / height, azimuth: (spec.azimuth ?? 0) + fly.azimuth, elevation: fly.elevation,
        fill: [(tall?.fill ?? w) * fly.closer, h * fly.closer], centreY: (portrait ? tall?.centreY ?? 0.4 : 0.48) + fly.raise,
      });
      const [sx, sy] = shaken ? subject.flight!.shake(t * durationSec, durationSec) : [0, 0];
      const jolt = (deg: number) => seen.distance * Math.tan((deg * Math.PI) / 180);
      const ahead = new THREE.Vector3(...seen.lookAt).sub(new THREE.Vector3(...seen.pos)).normalize();
      return {
        ...seen, lookAt: [seen.lookAt[0] + jolt(sx), seen.lookAt[1] + jolt(sy), seen.lookAt[2]],
        up: new THREE.Vector3(0, 1, 0).applyAxisAngle(ahead, (fly.roll * Math.PI) / 180).toArray() as Vec3,
      };
    }
    return frameBox(framed, {
      fovDeg: look.lens_fov_deg, aspect: width / height,
      // A cross or level section turns the camera toward its face.
      ...aim(t, (spec.azimuth ?? (cutAxis?.to === 0 ? 38 : 16)) + look.camera_drift_deg * (t - 0.5), cutAxis?.to === 1 ? 30 : tall?.elevation ?? 9),
      fill: [w * grow, h * grow], centreY: portrait ? tall?.centreY ?? 0.4 : 0.48,
    });
  };
  const view = viewAt(scenePct, true);
  const own = ownAt(scenePct);
  const restView = viewAt(0.5);
  const showing = (t: { atPct?: number | undefined; untilPct?: number | undefined }) =>
    scenePct >= (t.atPct ?? 0) && scenePct < (t.untilPct ?? 1.01);
  const spot = spec.labels.find(l => l.spotlight && showing(l))?.part;
  const heated = Boolean(spec.heat && scenePct >= (spec.heat.atPct ?? 0));
  const heatOf = (part: string) => (heated ? heatColor(look.heat_stops, subject.heatLevel(part)) : undefined);

  // The cut sweeps in from just beyond the near side of its parts to its place.
  const cutNow = cut ? Math.min(1, Math.max(0, (tSec - (cut.atPct ?? 0) * durationSec) / CUT_SWEEP_S)) : 0;
  const plane = useMemo(() => new THREE.Plane(), []);
  if (cut && cutAxis) {
    // The side the camera sees is removed: the positive side on the stage, whichever way the subject's axis points.
    const near = cutAxis.sign;
    const edge = near * Math.max(...cut.parts.filter(p => p in bounds)
      .map(p => near * (near > 0 ? bounds[p]!.max[cut.axis] : bounds[p]!.min[cut.axis])), near * cut.at);
    const eased = cutNow * cutNow * (3 - 2 * cutNow);
    const at = (edge + (cut.at - edge) * eased) * scale;
    const normal = [0, 0, 0];
    normal[cutAxis.to] = -1;
    plane.set(new THREE.Vector3(...normal), origin[cutAxis.to] + near * at);
  }
  const cuts = useMemo(() => {
    const out = new Map<string, Cut>();
    if (!cut || cutNow <= 0) return out;
    let order = 1;
    for (const { key, part } of subject.cuttable) {
      if (!cut.parts.includes(part)) continue;
      const own = subject.cutColor?.(part);
      out.set(key, { plane, face: heatOf(part) ?? own ?? look.cut_face, hatch: own ?? look.cut_hatch, angle: subject.hatchAngle(part), order: order++ });
    }
    return out;
  }, [subject.cuttable, plane, cutNow > 0, cut?.parts.join(), look.cut_face, look.cut_hatch, heated]);

  const shiftOf = (part: string) => subject.explodeOffset(part, exploded, ex?.parts);
  const looks: PartLooks = {
    finishOf: subject.finishOf,
    cutOf: key => cuts.get(key),
    opacityOf: part => (spec.seeThrough?.parts.includes(part) ? 1 - (1 - SHELL_OPACITY) * faded : 1),
    shiftOf,
    heatOf,
    dimOf: part => (spot && part !== spot ? (workshop ? 0.35 : 0.55) : 0),
    spot,
    backdrop: workshop ? "#151C26" : look.backdrop,
  };

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <ThreeCanvas width={width} height={height} shadows="percentage" gl={{ stencil: true }} camera={{ position: view.pos, fov: lens }}>
        <StageSetup clipping={Boolean(cut)} envIntensity={workshop ? 1.1 : 0.55} />
        <Camera pos={view.pos} lookAt={view.lookAt} up={view.up} fov={own?.fov ?? lens} {...(own ? { near: own.near } : {})} far={own?.far ?? Math.max(view.distance + 30, subject.stageStyle === "valley" || subject.stageStyle === "section" ? 180 : 40)} />
        <EngineeringPost samples={look.edge_samples} aoIntensity={subject.stageStyle === "section" ? 0 : look.ao_intensity} shade={!heated} grade={Boolean(subject.flight ?? subject.camera) || workshop} />
        <hemisphereLight args={workshop ? ["#9AC2E8", "#2B241E", 0.48] : subject.flight ? ["#C4DAF0", "#7A6A50", 0.55 * daylight] : outdoors ? ["#CFE8FF", "#5F6E5A", 0.6 * daylight] : ["#FFFFFF", "#8A909A", 0.35]} />
        <directionalLight
          position={workshop ? [-5.5, 8.5, 7.5] : subject.flight ? [-4.2, 4, 3.4] : [-3, 5, 4]}
          color={workshop ? "#FFE5C4" : subject.flight ? "#FFE3B8" : outdoors ? "#FFF7EA" : "#FFFFFF"}
          intensity={workshop ? 2.4 : subject.flight ? 1.9 * daylight : outdoors ? 1.35 * daylight : 1.15}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={workshop ? -9 : -6}
          shadow-camera-right={workshop ? 9 : 6}
          shadow-camera-top={workshop ? 9 : 6}
          shadow-camera-bottom={workshop ? -9 : -6}
          shadow-normalBias={0.02}
        />
        <directionalLight position={workshop ? [4.5, 2.6, -2.5] : [4, 2, 1]} color={workshop ? "#7CC4FF" : outdoors ? "#D6ECFF" : "#FFFFFF"} intensity={workshop ? 1.35 : outdoors ? 0.45 * daylight : 0.35} />
        {workshop && <directionalLight position={[-2.5, -1.8, 3.2]} color="#D8A474" intensity={0.45} />}
        {subject.stageStyle === "section" ? null : subject.stageStyle === "valley" ? <ValleyStage tSec={tSec} /> : workshop ? <WorkshopStage step={subject.gridMm * scale} /> : <Stage look={look} step={subject.gridMm * scale} />}
        <group position={origin} scale={scale}>
          {/* The subject's own frame, turned to how it lies on the stage. */}
          <group rotation={[0, 0, axes.turnZ]}>
            {subject.render(looks, pose, {
              frame: pictureFrame,
              heated, exploded, scenePct,
              cutPlane: part => (cut?.parts.includes(part) && cutNow > 0 ? plane : undefined),
            })}
            {ex?.guides && exploded > 0 && <Guides bounds={subject.guideParts ? Object.fromEntries(subject.guideParts.map(p => [p, bounds[p]!])) : bounds} shiftOf={shiftOf} color={look.dimension_line} />}
          </group>
        </group>
        {[...cuts.values()].map(c => (
          <CapFace key={c.order} cut={c} />
        ))}
        {characters.map((c, i) => (
          <Character2D3D
            key={`${c.id ?? c.role}-${i}`}
            spec={c}
            resolvedState={actors[i]!}
            lighting={scene3d.lighting}
            frame={globalFrame}
            sceneFrame={frame}
            durationFrames={durationFrames}
            fps={fps}
            revealAt={revealAt}
            talking={talking}
            mouthShape={mouthShape}
            photoHeadMeta={c.id ? photoHeadMeta?.[c.id] : undefined}
          />
        ))}
      </ThreeCanvas>
      <Overlay
        width={width}
        height={height}
        look={look}
        darkStage={workshop}
        zones={zones ?? { top: height * 0.08, bottom: height * 0.6, left: 40, right: width * 0.1 }}
        {...overlayContent({
          spec, annotations: subject.annotations(pose), bounds, gridLabel: subject.gridLabel, look, height, width,
          view: { ...view, fov: lens },
          restView: { ...restView, fov: lens },
          toWorld: p => {
            const s = toStage(stageFrame, p);
            return [origin[0] + s[0] * scale, origin[1] + s[1] * scale, s[2] * scale];
          },
          explodedBy: shiftOf,
          box,
          hasActors: actors.length > 0,
          showing,
        })}
        now={scenePct}
        fade={Math.min(0.2, (0.2 * fps) / Math.max(1, durationFrames))}
      />
    </div>
  );
};
