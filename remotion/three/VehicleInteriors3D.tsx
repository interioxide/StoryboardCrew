import { made } from "./realistic/made";
import React, { useMemo } from "react";
import * as THREE from "three";
import type { Scene3dSpec } from "../../src/script/scriptJson.js";

const vehTexCache = new Map<string, THREE.CanvasTexture>();

/** Procedural stitched leather / woven upholstery texture for car & aircraft seats. */
function getUpholsteryTexture(color: string): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `upholstery:${color}`;
  const hit = vehTexCache.get(key);
  if (hit) return hit;

  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);

  // Subtle horizontal ribbed seat padding shading
  for (let y = 0; y < size; y += 32) {
    const g = ctx.createLinearGradient(0, y, 0, y + 32);
    g.addColorStop(0, "rgba(0,0,0,0.22)");
    g.addColorStop(0.2, "rgba(255,255,255,0.08)");
    g.addColorStop(0.85, "rgba(0,0,0,0.04)");
    g.addColorStop(1, "rgba(0,0,0,0.25)");
    ctx.fillStyle = g;
    ctx.fillRect(0, y, size, 32);
  }
  // Vertical bolster stitching lines
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.setLineDash([5, 5]);
  ctx.lineWidth = 2;
  for (const sx of [36, size - 36]) {
    ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, size); ctx.stroke();
  }
  ctx.setLineDash([]);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  vehTexCache.set(key, tex);
  return tex;
}

/** Procedural glowing car dashboard gauge cluster & center navigation screen. */
function getCarDashTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = "car-dash-v2";
  const hit = vehTexCache.get(key);
  if (hit) return hit;

  const w = 512;
  const h = 128;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#0B1120";
  ctx.fillRect(0, 0, w, h);

  // Twin glowing speedometer / tachometer dials (left driver cluster)
  for (const cx of [105, 195]) {
    ctx.strokeStyle = "#38BDF8";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, 66, 36, Math.PI * 0.75, Math.PI * 2.25);
    ctx.stroke();
    ctx.strokeStyle = "#EF4444";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, 66);
    ctx.lineTo(cx + 22, 46);
    ctx.stroke();
  }
  // Center infotainment GPS screen
  ctx.fillStyle = "#0F172A";
  ctx.fillRect(265, 22, 130, 84);
  ctx.strokeStyle = "#38BDF8";
  ctx.lineWidth = 2;
  ctx.strokeRect(265, 22, 130, 84);
  ctx.strokeStyle = "#22C55E";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(280, 96);
  ctx.quadraticCurveTo(325, 62, 342, 32);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  vehTexCache.set(key, tex);
  return tex;
}

/** Procedural backlit cockpit overhead switch matrix. */
function getOverheadPanelTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = "cockpit-overhead-v2";
  const hit = vehTexCache.get(key);
  if (hit) return hit;

  const w = 512;
  const h = 192;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#1E293B";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 3;
  for (let x = 16; x < w; x += 120) {
    ctx.strokeRect(x, 12, 108, h - 24);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 3; col++) {
        const bx = x + 16 + col * 30;
        const by = 28 + row * 36;
        const idx = row * 3 + col + x;
        ctx.fillStyle = idx % 7 === 0 ? "#22C55E" : idx % 5 === 0 ? "#FACC15" : idx % 4 === 0 ? "#38BDF8" : "#0F172A";
        ctx.fillRect(bx, by, 18, 12);
        ctx.strokeStyle = "#64748B";
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, 18, 12);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  vehTexCache.set(key, tex);
  return tex;
}

/** Procedural glass-cockpit Primary Flight Display (artificial horizon, pitch ladder, compass). */
function getAvionicsTexture(mode: "pfd" | "radar"): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `avionics-v2:${mode}`;
  const hit = vehTexCache.get(key);
  if (hit) return hit;

  const w = 256;
  const h = 192;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#060D1A";
  ctx.fillRect(0, 0, w, h);

  if (mode === "pfd") {
    ctx.fillStyle = "#0284C7";
    ctx.fillRect(46, 18, 164, 78);
    ctx.fillStyle = "#78350F";
    ctx.fillRect(46, 96, 164, 78);
    ctx.strokeStyle = "#F8FAFC";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(46, 96);
    ctx.lineTo(210, 96);
    ctx.stroke();
    for (const dy of [-40, -20, 20, 40]) {
      ctx.beginPath();
      ctx.moveTo(106, 96 + dy);
      ctx.lineTo(150, 96 + dy);
      ctx.stroke();
    }
    ctx.strokeStyle = "#FACC15";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(92, 96);
    ctx.lineTo(116, 96);
    ctx.lineTo(116, 104);
    ctx.moveTo(164, 96);
    ctx.lineTo(140, 96);
    ctx.lineTo(140, 104);
    ctx.stroke();
    ctx.fillStyle = "#0F172A";
    ctx.fillRect(8, 18, 32, 156);
    ctx.fillRect(216, 18, 32, 156);
    ctx.fillStyle = "#34D399";
    ctx.font = "bold 12px monospace";
    ctx.fillText("280", 12, 100);
    ctx.fillText("350", 220, 100);
  } else {
    ctx.strokeStyle = "#22C55E";
    ctx.lineWidth = 1.5;
    for (const r of [36, 72, 108]) {
      ctx.beginPath();
      ctx.arc(128, 168, r, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.strokeStyle = "#E879F9";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(128, 168);
    ctx.lineTo(114, 110);
    ctx.lineTo(142, 48);
    ctx.stroke();
    ctx.fillStyle = "rgba(34,197,94,0.45)";
    ctx.beginPath();
    ctx.ellipse(92, 84, 22, 12, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(250,204,21,0.55)";
    ctx.beginPath();
    ctx.ellipse(96, 84, 10, 6, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  vehTexCache.set(key, tex);
  return tex;
}

/**
 * Cinema close-up 3D car cabin: stitched leather bucket seats, seatbelts, foreground
 * steering wheel & glowing gauge/GPS dashboard, rearview mirror, and passing road/streetlights outside.
 */
export const CarInterior3D: React.FC<{
  lighting: Scene3dSpec["lighting"];
  wallColor?: string;
  trimColor?: string;
  frame: number;
}> = ({ lighting, wallColor = "#1E293B", trimColor = "#334155", frame }) => {
  const isNight = lighting === "night" || lighting === "noir";
  const isGolden = lighting === "golden";
  const seatTex = useMemo(() => getUpholsteryTexture(trimColor), [trimColor]);
  const dashTex = useMemo(() => getCarDashTexture(), []);
  const roadBob = Math.sin(frame * 0.45) * 0.015;
  const scrollX = (frame * 0.28) % 18;

  return (
    <group position={[0, roadBob, 0]}>
      {/* Passing exterior highway scenery behind rear/side windows */}
      <group position={[0, 0, -5.8]}>
        {[-12, -6, 0, 6, 12].map((bx, i) => {
          const px = ((bx + scrollX + 15) % 30) - 15;
          return (
            <group key={i} position={[px, 0, -1.2]}>
              <mesh position={[0, 2.2, 0]}>
                <cylinderGeometry args={[0.055, 0.075, 4.4, 8]} />
                <meshStandardMaterial {...made("plaster")} color={isNight ? "#334155" : "#475569"} roughness={0.6} />
              </mesh>
              {isNight ? (
                <group position={[0, 4.15, 0.2]}>
                  <mesh>
                    <sphereGeometry args={[0.18, 10, 8]} />
                    <meshBasicMaterial color="#FEF9C3" />
                  </mesh>
                  <mesh>
                    <sphereGeometry args={[0.48, 10, 8]} />
                    <meshBasicMaterial color="#FDE047" transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} />
                  </mesh>
                </group>
              ) : (
                <mesh position={[0, 3.6, 0]}>
                  <sphereGeometry args={[0.95, 12, 10]} />
                  <meshStandardMaterial {...made("foliage")} color={isGolden ? "#3F6212" : "#2E7D32"} roughness={0.85} />
                </mesh>
              )}
            </group>
          );
        })}
        <mesh position={[0, 0.7, -2.5]}>
          <boxGeometry args={[36, 1.4, 0.2]} />
          <meshBasicMaterial color={isNight ? "#0F172A" : isGolden ? "#6B4423" : "#334155"} />
        </mesh>
      </group>

      {/* Cabin floor & center console tunnel */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1.5]} receiveShadow>
        <planeGeometry args={[7.2, 16]} />
        <meshStandardMaterial {...made("fabric")} color="#0F172A" roughness={0.92} />
      </mesh>
      <mesh position={[0, 0.34, -0.6]}>
        <boxGeometry args={[0.42, 0.68, 6.4]} />
        <meshStandardMaterial {...made("plastic")} color={wallColor} roughness={0.52} metalness={0.18} />
      </mesh>
      {/* Metallic gear shifter on console */}
      <mesh position={[0, 0.78, 0.15]} rotation={[0.18, 0, 0]}>
        <cylinderGeometry args={[0.025, 0.03, 0.28, 8]} />
        <meshStandardMaterial {...made("brushed-metal")} color="#CBD5E1" metalness={0.8} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.92, 0.2]}>
        <sphereGeometry args={[0.065, 10, 8]} />
        <meshStandardMaterial {...made("plastic")} color="#0F172A" roughness={0.3} metalness={0.4} />
      </mesh>

      {/* Cozy intimate cabin roof headliner + interior dome light (clean headroom above hair) */}
      <mesh position={[0, 3.35, 0.8]}>
        <boxGeometry args={[6.4, 0.24, 12]} />
        <meshStandardMaterial {...made("fabric")} color="#CBD5E1" roughness={0.85} />
      </mesh>
      <mesh position={[0, 3.22, -0.6]}>
        <boxGeometry args={[0.52, 0.04, 0.26]} />
        <meshBasicMaterial color={isNight ? "#FEF3C7" : "#F8FAFC"} />
      </mesh>

      {/* Rear deck & side door panels + A/B/C pillars (cozy car width x = ±2.15) */}
      <mesh position={[0, 0.82, -3.4]}>
        <boxGeometry args={[5.4, 1.64, 0.4]} />
        <meshStandardMaterial {...made("plastic")} color={wallColor} roughness={0.58} />
      </mesh>
      {[-2.15, 2.15].map((px, i) => (
        <group key={i}>
          <mesh position={[px, 0.9, -0.8]}>
            <boxGeometry args={[0.32, 1.8, 6.4]} />
            <meshStandardMaterial {...made("plastic")} color={wallColor} roughness={0.54} />
          </mesh>
          <mesh position={[px * 0.95, 2.48, -3.2]} rotation={[0.16, 0, px < 0 ? -0.14 : 0.14]}>
            <boxGeometry args={[0.32, 1.95, 0.4]} />
            <meshStandardMaterial {...made("plastic")} color={trimColor} roughness={0.48} />
          </mesh>
          <mesh position={[px, 2.45, -1.0]}>
            <boxGeometry args={[0.26, 1.85, 0.3]} />
            <meshStandardMaterial {...made("plastic")} color={trimColor} roughness={0.48} />
          </mesh>
        </group>
      ))}

      {/* Two contoured stitched-leather bucket seats positioned closely side-by-side */}
      {[-0.82, 0.82].map((sx, i) => (
        <group key={i} position={[sx, 0, -1.05]}>
          <mesh position={[0, 0.46, 0.32]}>
            <boxGeometry args={[1.05, 0.24, 1.05]} />
            <meshStandardMaterial {...made("matte")} color="#FFFFFF" map={seatTex ?? undefined} roughness={0.62} />
          </mesh>
          <mesh position={[0, 1.32, -0.22]} rotation={[-0.12, 0, 0]} castShadow>
            <boxGeometry args={[1.02, 1.48, 0.22]} />
            <meshStandardMaterial {...made("matte")} color="#FFFFFF" map={seatTex ?? undefined} roughness={0.62} />
          </mesh>
          {/* Side seat bolsters */}
          {[-0.48, 0.48].map((bx, bi) => (
            <mesh key={bi} position={[bx, 1.28, -0.1]} rotation={[-0.12, 0, 0]}>
              <capsuleGeometry args={[0.095, 1.18, 6, 10]} />
              <meshStandardMaterial {...made("matte")} color={wallColor} roughness={0.55} />
            </mesh>
          ))}
          {/* Chrome headrest posts + contoured headrest */}
          {[-0.14, 0.14].map((hx, hi) => (
            <mesh key={hi} position={[hx, 2.08, -0.29]}>
              <cylinderGeometry args={[0.022, 0.022, 0.22, 8]} />
              <meshStandardMaterial {...made("brushed-metal")} color="#CBD5E1" metalness={0.85} roughness={0.2} />
            </mesh>
          ))}
          <mesh position={[0, 2.28, -0.3]}>
            <boxGeometry args={[0.52, 0.38, 0.2]} />
            <meshStandardMaterial {...made("matte")} color="#FFFFFF" map={seatTex ?? undefined} roughness={0.58} />
          </mesh>
        </group>
      ))}

      {/* Foreground dashboard sill, glowing cluster & steering wheel rim */}
      <group position={[0, 0.72, 0.85]}>
        <mesh>
          <boxGeometry args={[4.6, 0.56, 0.5]} />
          <meshStandardMaterial {...made("plastic")} color="#0F172A" roughness={0.48} metalness={0.22} />
        </mesh>
        <mesh position={[0, 0.08, -0.26]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[2.6, 0.38]} />
          <meshBasicMaterial map={dashTex ?? undefined} />
        </mesh>
        {/* Driver steering wheel */}
        <group position={[-0.82, 0.44, -0.2]} rotation={[0.25, 0, 0]}>
          <mesh>
            <torusGeometry args={[0.34, 0.038, 10, 28]} />
            <meshStandardMaterial {...made("matte")} color="#0F172A" roughness={0.35} metalness={0.35} />
          </mesh>
          <mesh>
            <cylinderGeometry args={[0.1, 0.1, 0.06, 14]} />
            <meshStandardMaterial {...made("plastic")} color="#334155" roughness={0.4} metalness={0.5} />
          </mesh>
        </group>
      </group>

      {/* Rearview mirror */}
      <group position={[0, 2.96, 0.9]}>
        <mesh position={[0, 0.18, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.28, 8]} />
          <meshStandardMaterial {...made("plastic")} color="#0F172A" />
        </mesh>
        <mesh>
          <boxGeometry args={[0.64, 0.17, 0.07]} />
          <meshStandardMaterial {...made("plastic")} color="#1E293B" roughness={0.28} metalness={0.48} />
        </mesh>
      </group>

      <pointLight position={[0, 1.6, 1.8]} intensity={isNight ? 1.15 : 0.45} distance={10} color={isNight ? "#38BDF8" : "#FEF3C7"} />
    </group>
  );
};

/**
 * Commercial airliner passenger cabin: curved pressurized fuselage walls, stitched navy seats,
 * overhead bins with glowing seatbelt signs, warm LED cove strips, and oval cloud porthole windows.
 */
export const AircraftInterior3D: React.FC<{
  lighting: Scene3dSpec["lighting"];
  wallColor?: string;
  trimColor?: string;
  frame: number;
}> = ({ lighting, wallColor = "#E2E8F0", trimColor = "#1E3A5F", frame }) => {
  const isNight = lighting === "night" || lighting === "noir";
  const isGolden = lighting === "golden";
  const seatTex = useMemo(() => getUpholsteryTexture(trimColor), [trimColor]);
  const windowSky = isNight ? "#0B1936" : isGolden ? "#F59E0B" : "#38BDF8";
  const cloudShift = (frame * 0.04) % 8;

  return (
    <group>
      {/* Carpeted cabin floor + center aisle runner */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1.5]} receiveShadow>
        <planeGeometry args={[12, 26]} />
        <meshStandardMaterial {...made("fabric")} color="#1E293B" roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 1.5]}>
        <planeGeometry args={[1.6, 26]} />
        <meshStandardMaterial {...made("fabric")} color="#334155" roughness={0.92} />
      </mesh>

      {/* Curved fuselage ceiling & rear bulkhead (generous headroom above seated passengers) */}
      <mesh position={[0, 4.3, 1.5]}>
        <boxGeometry args={[8.4, 0.35, 24]} />
        <meshStandardMaterial {...made("plastic")} color={wallColor} roughness={0.58} />
      </mesh>
      <mesh position={[0, 2.2, -7.8]}>
        <boxGeometry args={[7.2, 4.6, 0.4]} />
        <meshStandardMaterial {...made("plastic")} color="#CBD5E1" roughness={0.68} />
      </mesh>

      {/* Left & Right cabin walls + high overhead bins + oval porthole windows (x = ±3.05) */}
      {[-3.05, 3.05].map((wx, side) => (
        <group key={side}>
          <mesh position={[wx, 2.2, -1.5]}>
            <boxGeometry args={[0.32, 4.5, 16]} />
            <meshStandardMaterial {...made("plastic")} color={wallColor} roughness={0.56} />
          </mesh>
          <mesh position={[wx * 0.72, 3.78, -1.5]} rotation={[0, 0, side === 0 ? -0.24 : 0.24]}>
            <boxGeometry args={[1.45, 0.68, 15]} />
            <meshStandardMaterial {...made("plastic")} color="#F1F5F9" roughness={0.44} />
          </mesh>
          {/* Bin latch strip + warm LED cabin cove light */}
          <mesh position={[wx * 0.56, 3.55, -1.5]}>
            <boxGeometry args={[0.07, 0.07, 15]} />
            <meshStandardMaterial {...made("brushed-metal")} color="#94A3B8" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[wx * 0.45, 4.08, -1.5]}>
            <boxGeometry args={[0.12, 0.07, 15]} />
            <meshBasicMaterial color={isNight ? "#60A5FA" : "#FEF3C7"} />
          </mesh>
          {[-6.0, -4.0, -2.0, 0.0, 2.0].map((wz, wi) => (
            <group key={wi} position={[wx + (side === 0 ? 0.18 : -0.18), 1.85, wz]} rotation={[0, side === 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
              <mesh scale={[0.78, 1.15, 1]}>
                <circleGeometry args={[0.42, 24]} />
                <meshStandardMaterial {...made("plastic")} color="#94A3B8" roughness={0.38} metalness={0.25} />
              </mesh>
              <mesh position={[0, 0, 0.015]} scale={[0.7, 1.05, 1]}>
                <circleGeometry args={[0.35, 24]} />
                <meshBasicMaterial color={windowSky} />
              </mesh>
              {!isNight && (
                <mesh position={[((wi * 0.35 + cloudShift) % 0.45) - 0.22, -0.1, 0.025]} scale={[1.1, 0.42, 1]}>
                  <circleGeometry args={[0.14, 14]} />
                  <meshBasicMaterial color="#FFFFFF" transparent opacity={0.78} />
                </mesh>
              )}
            </group>
          ))}
        </group>
      ))}

      {/* Rows of stitched upholstered passenger seats flanking the narrow aisle */}
      {[-5.2, -3.1, -1.05].map((sz, ri) => (
        <group key={ri}>
          {[-1.75, 1.75].map((sx, si) => (
            <group key={si} position={[sx, 0, sz]}>
              <mesh position={[0, 0.46, 0.15]}>
                <boxGeometry args={[1.85, 0.22, 0.85]} />
                <meshStandardMaterial {...made("fabric")} color="#FFFFFF" map={seatTex ?? undefined} roughness={0.75} />
              </mesh>
              <mesh position={[0, 1.22, -0.22]} rotation={[-0.1, 0, 0]} castShadow>
                <boxGeometry args={[1.85, 1.42, 0.2]} />
                <meshStandardMaterial {...made("fabric")} color="#FFFFFF" map={seatTex ?? undefined} roughness={0.75} />
              </mesh>
              {[-0.45, 0.45].map((hx, hi) => (
                <mesh key={hi} position={[hx, 1.76, -0.15]}>
                  <boxGeometry args={[0.48, 0.32, 0.07]} />
                  <meshStandardMaterial {...made("fabric")} color="#F8FAFC" roughness={0.88} />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      ))}

      <pointLight position={[0, 3.6, -1.5]} intensity={isNight ? 0.65 : 1.1} distance={16} color={isNight ? "#93C5FD" : "#FFFBEB"} />
    </group>
  );
};

/**
 * Aircraft flight-deck cockpit: panoramic windshield with clouds, backlit overhead switch matrix,
 * glowing glass-cockpit PFD & radar displays, dual control yokes, and metallic throttle levers.
 */
export const Cockpit3D: React.FC<{
  lighting: Scene3dSpec["lighting"];
  wallColor?: string;
  frame: number;
}> = ({ lighting, wallColor = "#1E293B", frame }) => {
  const isNight = lighting === "night" || lighting === "noir";
  const pfdTex = useMemo(() => getAvionicsTexture("pfd"), []);
  const radarTex = useMemo(() => getAvionicsTexture("radar"), []);
  const overheadTex = useMemo(() => getOverheadPanelTexture(), []);
  const cloudDrift = (frame * 0.06) % 16;

  return (
    <group>
      {/* Drifting cloud deck outside the panoramic windshield */}
      {!isNight && (
        <group position={[-8 + cloudDrift, 1.6, -9.5]}>
          {[-5, 0, 5, 10].map((cx, i) => (
            <mesh key={i} position={[cx, (i % 2) * 0.5, -i * 0.8]} scale={[2.4, 0.65, 1]}>
              <sphereGeometry args={[1.1, 14, 10]} />
              <meshBasicMaterial color="#F8FAFC" transparent opacity={0.8} />
            </mesh>
          ))}
        </group>
      )}

      {/* Flight deck floor & tight overhead ceiling */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1.5]} receiveShadow>
        <planeGeometry args={[8.4, 18]} />
        <meshStandardMaterial {...made("fabric")} color="#0F172A" roughness={0.9} />
      </mesh>
      <mesh position={[0, 3.55, 1.5]}>
        <boxGeometry args={[8.4, 0.28, 12]} />
        <meshStandardMaterial {...made("plastic")} color="#1E293B" roughness={0.65} />
      </mesh>

      {/* Cozy side cockpit bulkheads (x = ±2.65) */}
      {[-2.65, 2.65].map((sx, i) => (
        <mesh key={i} position={[sx, 1.85, 1.5]}>
          <boxGeometry args={[0.3, 3.8, 16]} />
          <meshStandardMaterial {...made("plastic")} color={wallColor} roughness={0.58} metalness={0.22} />
        </mesh>
      ))}

      {/* Angled overhead avionics switch matrix (clear of pilot head in close-ups) */}
      <group position={[0, 3.3, -2.0]} rotation={[0.35, 0, 0]}>
        <mesh>
          <boxGeometry args={[4.8, 0.22, 1.8]} />
          <meshStandardMaterial {...made("plastic")} color="#334155" roughness={0.52} metalness={0.3} />
        </mesh>
        <mesh position={[0, -0.115, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[4.5, 1.55]} />
          <meshBasicMaterial map={overheadTex ?? undefined} />
        </mesh>
      </group>

      {/* Panoramic windshield center & side mullion struts */}
      {[-2.35, 0, 2.35].map((mx, i) => (
        <mesh key={i} position={[mx, 2.25, -3.2]} rotation={[0.24, 0, 0]}>
          <boxGeometry args={[i === 1 ? 0.14 : 0.28, 1.9, 0.2]} />
          <meshStandardMaterial {...made("metal")} color="#0F172A" roughness={0.4} metalness={0.55} />
        </mesh>
      ))}

      {/* Main Glareshield & Glass-Cockpit Instrument Panel */}
      <group position={[0, 0.85, -2.9]}>
        <mesh>
          <boxGeometry args={[5.4, 1.7, 0.95]} />
          <meshStandardMaterial {...made("plastic")} color={wallColor} roughness={0.52} metalness={0.32} />
        </mesh>
        <mesh position={[0, 0.89, 0.14]}>
          <boxGeometry args={[5.4, 0.12, 1.25]} />
          <meshStandardMaterial {...made("matte")} color="#0F172A" roughness={0.6} />
        </mesh>
        {[
          [-1.55, pfdTex],
          [-0.55, radarTex],
          [0.55, radarTex],
          [1.55, pfdTex],
        ].map(([dx, tex], i) => (
          <mesh key={i} position={[dx as number, 0.34, 0.49]}>
            <planeGeometry args={[0.88, 0.68]} />
            <meshBasicMaterial map={(tex as THREE.CanvasTexture | null) ?? undefined} color="#FFFFFF" />
          </mesh>
        ))}
        {/* Dual control yokes */}
        {[-0.92, 0.92].map((yx, i) => (
          <group key={i} position={[yx, 0.22, 0.78]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.04, 0.04, 0.48, 10]} />
              <meshStandardMaterial {...made("brushed-metal")} color="#334155" metalness={0.7} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0, 0.22]}>
              <torusGeometry args={[0.22, 0.032, 8, 20, Math.PI * 1.15]} />
              <meshStandardMaterial {...made("plastic")} color="#0F172A" roughness={0.4} metalness={0.35} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Center throttle quadrant pedestal */}
      <group position={[0, 0.52, -1.75]}>
        <mesh>
          <boxGeometry args={[0.68, 1.04, 1.8]} />
          <meshStandardMaterial {...made("plastic")} color="#334155" roughness={0.5} metalness={0.3} />
        </mesh>
        {[-0.12, 0.12].map((tx, i) => (
          <group key={i} position={[tx, 0.68, -0.25]} rotation={[-0.35, 0, 0]}>
            <mesh>
              <cylinderGeometry args={[0.03, 0.03, 0.42, 8]} />
              <meshStandardMaterial {...made("brushed-metal")} color="#CBD5E1" metalness={0.85} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.22, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.045, 0.045, 0.12, 10]} />
              <meshStandardMaterial {...made("plastic")} color="#0F172A" roughness={0.4} />
            </mesh>
          </group>
        ))}
      </group>

      <pointLight position={[0, 1.8, -2.5]} intensity={isNight ? 1.15 : 0.6} distance={10} color="#38BDF8" />
    </group>
  );
};

/**
 * Passenger / commuter train car interior: high arched ceiling (y = 4.35, clear of all characters' heads),
 * wide panoramic windows with scrolling passing scenery or night tunnel lights outside,
 * stitched passenger seats, overhead luggage racks, stainless grab poles, and swaying hanging straps.
 */
export const TrainInterior3D: React.FC<{
  lighting: Scene3dSpec["lighting"];
  wallColor?: string;
  trimColor?: string;
  frame: number;
}> = ({ lighting, wallColor = "#E2E8F0", trimColor = "#1D4ED8", frame }) => {
  const isNight = lighting === "night" || lighting === "noir";
  const isGolden = lighting === "golden";
  const seatTex = useMemo(() => getUpholsteryTexture(trimColor), [trimColor]);
  const windowSky = isNight ? "#0B1528" : isGolden ? "#F59E0B" : "#7DD3FC";
  // Gentle rhythmic rail-joint micro-bob
  const railBob = Math.sin(frame * 0.48) * 0.014;
  const scrollZ = (frame * 0.34) % 16;

  return (
    <group position={[0, railBob, 0]}>
      {/* Non-slip speckled train floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1.5]} receiveShadow>
        <planeGeometry args={[8.4, 26]} />
        <meshStandardMaterial {...made("plastic")} color="#334155" roughness={0.88} />
      </mesh>
      {/* Center aisle tactile strip */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 1.5]}>
        <planeGeometry args={[1.5, 26]} />
        <meshStandardMaterial {...made("matte")} color="#475569" roughness={0.9} />
      </mesh>

      {/* High ceiling (y = 4.35) + recessed bright ceiling light panels */}
      <mesh position={[0, 4.35, 1.5]}>
        <boxGeometry args={[8.4, 0.3, 26]} />
        <meshStandardMaterial {...made("plastic")} color="#F1F5F9" roughness={0.55} />
      </mesh>
      {[-5.2, -1.6, 2.0].map((lz, i) => (
        <mesh key={i} position={[0, 4.18, lz]}>
          <boxGeometry args={[1.35, 0.04, 2.2]} />
          <meshBasicMaterial color={isNight ? "#E0F2FE" : "#FFFBEB"} />
        </mesh>
      ))}

      {/* End gangway bulkhead wall with sliding vestibule door */}
      <mesh position={[0, 2.2, -8.2]}>
        <boxGeometry args={[7.2, 4.5, 0.38]} />
        <meshStandardMaterial {...made("plastic")} color="#CBD5E1" roughness={0.65} />
      </mesh>
      <mesh position={[0, 1.65, -7.98]}>
        <boxGeometry args={[1.65, 3.1, 0.08]} />
        <meshStandardMaterial {...made("brushed-metal")} color="#94A3B8" roughness={0.42} metalness={0.35} />
      </mesh>
      <mesh position={[0, 2.25, -7.92]}>
        <planeGeometry args={[0.92, 1.25]} />
        <meshBasicMaterial color="#1E293B" />
      </mesh>

      {/* Left & Right train side walls, panoramic windows, overhead luggage racks & swaying hand-straps */}
      {[-3.15, 3.15].map((wx, side) => (
        <group key={side}>
          {/* Lower side wall panel below windows */}
          <mesh position={[wx, 0.72, -1.5]}>
            <boxGeometry args={[0.32, 1.44, 18]} />
            <meshStandardMaterial {...made("plastic")} color={wallColor} roughness={0.55} />
          </mesh>
          {/* Upper header beam above panoramic windows */}
          <mesh position={[wx, 3.68, -1.5]}>
            <boxGeometry args={[0.32, 1.4, 18]} />
            <meshStandardMaterial {...made("plastic")} color={wallColor} roughness={0.55} />
          </mesh>
          {/* Window mullions */}
          {[-7.2, -4.6, -2.0, 0.6, 3.2].map((mz, mi) => (
            <mesh key={mi} position={[wx, 2.2, mz]}>
              <boxGeometry args={[0.34, 1.75, 0.28]} />
              <meshStandardMaterial {...made("brushed-metal")} color="#94A3B8" roughness={0.42} metalness={0.3} />
            </mesh>
          ))}
          {/* Wide panoramic window panes with scrolling exterior lights/scenery */}
          {[-5.9, -3.3, -0.7, 1.9].map((wz, wi) => {
            const passOffset = ((wi * 1.4 + scrollZ) % 2.2) - 1.1;
            return (
              <group key={wi} position={[wx + (side === 0 ? 0.08 : -0.08), 2.2, wz]} rotation={[0, side === 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
                <mesh>
                  <planeGeometry args={[2.32, 1.56]} />
                  <meshBasicMaterial color={windowSky} />
                </mesh>
                {/* Passing horizon / tunnel streak */}
                <mesh position={[passOffset * 0.55, isNight ? 0.15 : -0.35, 0.015]}>
                  <planeGeometry args={[isNight ? 0.65 : 1.1, isNight ? 0.12 : 0.42]} />
                  <meshBasicMaterial color={isNight ? "#FEF08A" : isGolden ? "#92400E" : "#15803D"} transparent opacity={isNight ? 0.8 : 0.75} />
                </mesh>
              </group>
            );
          })}

          {/* High brushed-steel overhead luggage rack (y = 3.68, well above heads) */}
          <mesh position={[wx * 0.78, 3.68, -1.5]}>
            <boxGeometry args={[1.15, 0.07, 16]} />
            <meshStandardMaterial {...made("brushed-metal")} color="#CBD5E1" metalness={0.75} roughness={0.28} />
          </mesh>

          {/* Overhead stainless handrail bar + gently swaying commuter hand-straps */}
          <mesh position={[wx * 0.52, 3.74, -1.5]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.032, 0.032, 16, 10]} />
            <meshStandardMaterial {...made("brushed-metal")} color="#E2E8F0" metalness={0.85} roughness={0.2} />
          </mesh>
          {[-5.4, -3.4, -1.4, 0.6].map((hz, hi) => {
            const sway = Math.sin(frame * 0.08 + hi * 1.1 + side) * 0.12;
            return (
              <group key={hi} position={[wx * 0.52, 3.74, hz]} rotation={[0, 0, sway]}>
                <mesh position={[0, -0.22, 0]}>
                  <boxGeometry args={[0.04, 0.42, 0.02]} />
                  <meshStandardMaterial {...made("fabric")} color="#334155" roughness={0.7} />
                </mesh>
                <mesh position={[0, -0.46, 0]}>
                  <torusGeometry args={[0.085, 0.02, 8, 16]} />
                  <meshStandardMaterial {...made("plastic")} color="#F8FAFC" roughness={0.4} />
                </mesh>
              </group>
            );
          })}

          {/* Vertical floor-to-ceiling stainless steel grab poles */}
          {[-4.2, -0.2].map((pz, pi) => (
            <mesh key={pi} position={[wx * 0.52, 2.15, pz]}>
              <cylinderGeometry args={[0.036, 0.036, 4.3, 10]} />
              <meshStandardMaterial {...made("brushed-metal")} color="#E2E8F0" metalness={0.85} roughness={0.2} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Rows of stitched commuter seats on left & right */}
      {[-5.6, -3.4, -1.2].map((sz, ri) => (
        <group key={ri}>
          {[-1.95, 1.95].map((sx, si) => (
            <group key={si} position={[sx, 0, sz]}>
              <mesh position={[0, 0.46, 0.14]}>
                <boxGeometry args={[1.75, 0.22, 0.86]} />
                <meshStandardMaterial {...made("fabric")} color="#FFFFFF" map={seatTex ?? undefined} roughness={0.72} />
              </mesh>
              <mesh position={[0, 1.24, -0.22]} rotation={[-0.08, 0, 0]} castShadow>
                <boxGeometry args={[1.75, 1.44, 0.2]} />
                <meshStandardMaterial {...made("fabric")} color="#FFFFFF" map={seatTex ?? undefined} roughness={0.72} />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      <pointLight position={[0, 3.85, -1.5]} intensity={isNight ? 0.95 : 1.15} distance={16} color={isNight ? "#E0F2FE" : "#FFFBEB"} />
    </group>
  );
};

/**
 * City / transit bus interior: high ceiling (y = 4.35, clear of all characters' heads),
 * iconic yellow powder-coated vertical stanchions & overhead handrails with red STOP buttons,
 * wide city windows with scrolling passing buildings/streetlights, upholstered transit seats,
 * and subtle road-suspension bounce.
 */
export const BusInterior3D: React.FC<{
  lighting: Scene3dSpec["lighting"];
  wallColor?: string;
  trimColor?: string;
  frame: number;
}> = ({ lighting, wallColor = "#E2E8F0", trimColor = "#0F766E", frame }) => {
  const isNight = lighting === "night" || lighting === "noir";
  const isGolden = lighting === "golden";
  const seatTex = useMemo(() => getUpholsteryTexture(trimColor), [trimColor]);
  const windowSky = isNight ? "#0B1528" : isGolden ? "#F59E0B" : "#7DD3FC";
  // Distinct city-bus suspension bounce
  const busBob = Math.sin(frame * 0.42) * 0.022;
  const scrollZ = (frame * 0.28) % 16;

  return (
    <group position={[0, busBob, 0]}>
      {/* Ribbed rubber transit bus floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1.5]} receiveShadow>
        <planeGeometry args={[8.4, 26]} />
        <meshStandardMaterial {...made("matte")} color="#1E293B" roughness={0.92} />
      </mesh>
      {/* Yellow safety aisle edge lines */}
      {[-0.78, 0.78].map((ax, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[ax, 0.01, 1.5]}>
          <planeGeometry args={[0.08, 26]} />
          <meshBasicMaterial color="#FACC15" />
        </mesh>
      ))}

      {/* High ceiling (y = 4.35) + dual fluorescent ceiling light strips */}
      <mesh position={[0, 4.35, 1.5]}>
        <boxGeometry args={[8.4, 0.28, 26]} />
        <meshStandardMaterial {...made("plastic")} color="#F1F5F9" roughness={0.6} />
      </mesh>
      {[-1.1, 1.1].map((lx, i) => (
        <mesh key={i} position={[lx, 4.19, -1.2]}>
          <boxGeometry args={[0.24, 0.04, 16]} />
          <meshBasicMaterial color={isNight ? "#FEF9C3" : "#FFFBEB"} />
        </mesh>
      ))}

      {/* Rear emergency-exit bus wall + rear window */}
      <mesh position={[0, 2.2, -7.8]}>
        <boxGeometry args={[7.0, 4.5, 0.36]} />
        <meshStandardMaterial {...made("plastic")} color="#CBD5E1" roughness={0.68} />
      </mesh>
      <mesh position={[0, 2.35, -7.58]}>
        <planeGeometry args={[3.8, 1.55]} />
        <meshBasicMaterial color={windowSky} />
      </mesh>

      {/* Digital amber NEXT STOP LED display suspended high near ceiling */}
      <group position={[0, 3.85, -4.6]}>
        <mesh>
          <boxGeometry args={[2.1, 0.34, 0.16]} />
          <meshStandardMaterial {...made("plastic")} color="#0F172A" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0, 0.09]}>
          <planeGeometry args={[1.85, 0.18]} />
          <meshBasicMaterial color="#F59E0B" />
        </mesh>
      </group>

      {/* Left & Right bus walls, wide city windows, yellow transit handrails & red STOP buttons */}
      {[-3.05, 3.05].map((wx, side) => (
        <group key={side}>
          <mesh position={[wx, 0.72, -1.5]}>
            <boxGeometry args={[0.3, 1.44, 18]} />
            <meshStandardMaterial {...made("plastic")} color={wallColor} roughness={0.58} />
          </mesh>
          <mesh position={[wx, 3.68, -1.5]}>
            <boxGeometry args={[0.3, 1.38, 18]} />
            <meshStandardMaterial {...made("plastic")} color={wallColor} roughness={0.58} />
          </mesh>
          {/* Window pillar mullions */}
          {[-6.8, -4.4, -2.0, 0.4, 2.8].map((mz, mi) => (
            <mesh key={mi} position={[wx, 2.2, mz]}>
              <boxGeometry args={[0.32, 1.72, 0.24]} />
              <meshStandardMaterial {...made("metal")} color="#475569" roughness={0.45} />
            </mesh>
          ))}
          {/* Wide bus windows with scrolling city silhouette / night lights */}
          {[-5.6, -3.2, -0.8, 1.6].map((wz, wi) => {
            const passOffset = ((wi * 1.3 + scrollZ) % 2.0) - 1.0;
            return (
              <group key={wi} position={[wx + (side === 0 ? 0.08 : -0.08), 2.2, wz]} rotation={[0, side === 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
                <mesh>
                  <planeGeometry args={[2.15, 1.54]} />
                  <meshBasicMaterial color={windowSky} />
                </mesh>
                <mesh position={[passOffset * 0.55, isNight ? 0.12 : -0.25, 0.015]}>
                  <planeGeometry args={[isNight ? 0.55 : 0.95, isNight ? 0.16 : 0.65]} />
                  <meshBasicMaterial color={isNight ? "#FDE047" : isGolden ? "#78350F" : "#475569"} transparent opacity={0.8} />
                </mesh>
              </group>
            );
          })}

          {/* Signature yellow powder-coated overhead handrail bar */}
          <mesh position={[wx * 0.52, 3.74, -1.5]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.036, 0.036, 16, 10]} />
            <meshStandardMaterial {...made("plastic")} color="#FACC15" roughness={0.32} metalness={0.35} />
          </mesh>
          {/* Swaying yellow-accented transit hand-loops */}
          {[-5.0, -3.0, -1.0, 1.0].map((hz, hi) => {
            const sway = Math.sin(frame * 0.09 + hi * 1.2 + side) * 0.14;
            return (
              <group key={hi} position={[wx * 0.52, 3.74, hz]} rotation={[0, 0, sway]}>
                <mesh position={[0, -0.2, 0]}>
                  <boxGeometry args={[0.04, 0.38, 0.02]} />
                  <meshStandardMaterial {...made("fabric")} color="#1E293B" roughness={0.7} />
                </mesh>
                <mesh position={[0, -0.42, 0]}>
                  <torusGeometry args={[0.08, 0.022, 8, 16]} />
                  <meshStandardMaterial {...made("plastic")} color="#FACC15" roughness={0.35} />
                </mesh>
              </group>
            );
          })}

          {/* Vertical yellow floor-to-ceiling stanchion poles + red STOP request buttons */}
          {[-4.0, -0.2].map((pz, pi) => (
            <group key={pi} position={[wx * 0.52, 0, pz]}>
              <mesh position={[0, 2.15, 0]}>
                <cylinderGeometry args={[0.04, 0.04, 4.3, 10]} />
                <meshStandardMaterial {...made("plastic")} color="#FACC15" roughness={0.32} metalness={0.35} />
              </mesh>
              {/* Red STOP button housing */}
              <mesh position={[0, 1.65, 0.045]}>
                <boxGeometry args={[0.09, 0.14, 0.05]} />
                <meshStandardMaterial {...made("plastic")} color="#DC2626" emissive="#EF4444" emissiveIntensity={0.25} roughness={0.4} />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* Rows of teal/moquette upholstered bus seats */}
      {[-5.4, -3.3, -1.2].map((sz, ri) => (
        <group key={ri}>
          {[-1.85, 1.85].map((sx, si) => (
            <group key={si} position={[sx, 0, sz]}>
              <mesh position={[0, 0.46, 0.14]}>
                <boxGeometry args={[1.68, 0.22, 0.84]} />
                <meshStandardMaterial {...made("fabric")} color="#FFFFFF" map={seatTex ?? undefined} roughness={0.78} />
              </mesh>
              <mesh position={[0, 1.22, -0.22]} rotation={[-0.08, 0, 0]} castShadow>
                <boxGeometry args={[1.68, 1.4, 0.18]} />
                <meshStandardMaterial {...made("fabric")} color="#FFFFFF" map={seatTex ?? undefined} roughness={0.78} />
              </mesh>
              {/* Yellow top seat grab handle */}
              <mesh position={[0, 1.94, -0.26]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.025, 0.025, 1.4, 8]} />
                <meshStandardMaterial {...made("plastic")} color="#FACC15" roughness={0.35} />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      <pointLight position={[0, 3.85, -1.5]} intensity={isNight ? 0.95 : 1.15} distance={16} color={isNight ? "#FEF3C7" : "#FFFBEB"} />
    </group>
  );
};
