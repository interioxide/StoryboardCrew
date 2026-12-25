import React from "react";
import type { ActorAction } from "../../src/script/scriptJson.js";
import { STORY_PROP_SEC, storyPropAmount } from "../lib/storyActions";
import { Flat2DPart } from "./CharacterAppearanceLayers";

type Point = [number, number];

const mid = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

const Mic: React.FC = () => (
  <group rotation={[0, 0, -0.35]}>
    <Flat2DPart w={0.055} h={0.24} r={0.02} color="#1E293B" />
    <Flat2DPart w={0.12} h={0.13} r={0.06} color="#94A3B8" position={[0, 0.16, 0.004]} />
  </group>
);

const Phone: React.FC<{ live?: boolean }> = ({ live }) => (
  <group position={[0.02, 0.1, 0]} rotation={[0, 0, 0.12]}>
    <Flat2DPart w={0.16} h={0.28} r={0.03} color="#1E293B" />
    <Flat2DPart w={0.06} h={0.06} r={0.02} color="#475569" outline={false} position={[0.03, 0.08, 0.006]} />
    {live && <Flat2DPart w={0.035} h={0.035} r={0.017} color="#EF4444" outline={false} castShadow={false} position={[-0.04, 0.1, 0.008]} />}
  </group>
);

/**
 * A swaddled newborn lying along the arm, head toward +x: a wrapped cloth bundle with folds, a hood framing a round
 * face with closed sleeping eyes, a button nose, soft cheeks, a tuft of hair and one tiny hand peeking out.
 * Proportions follow a real newborn (head about a quarter of its length); it breathes gently.
 */
export const SwaddledInfant2D: React.FC<{ t: number; skin?: string }> = ({ t, skin = "#F1CBA8" }) => {
  const breathe = 1 + Math.sin(t * 2.6) * 0.02;
  const cloth = "#F3E8D6";
  const fold = "#E0CFB4";
  const ink = "#3A2A22";
  return (
    <group>
      <group scale={[1, breathe, 1]}>
        <Flat2DPart w={0.46} h={0.22} r={0.11} color={cloth} position={[-0.05, -0.005, 0]} rotationZ={0.06} />
        <Flat2DPart w={0.3} h={0.055} r={0.027} color={fold} outline={false} castShadow={false} position={[-0.03, 0.015, 0.004]} rotationZ={-0.55} />
        <Flat2DPart w={0.22} h={0.045} r={0.022} color={fold} outline={false} castShadow={false} position={[-0.16, -0.035, 0.004]} rotationZ={0.4} />
        <Flat2DPart w={0.1} h={0.035} r={0.017} color={fold} outline={false} castShadow={false} position={[-0.24, 0.03, 0.004]} rotationZ={-0.3} />
      </group>
      {/* Hood framing the face */}
      <Flat2DPart w={0.26} h={0.25} r={0.125} color={cloth} position={[0.165, 0.04, 0.003]} />
      {/* Face */}
      <Flat2DPart w={0.18} h={0.175} r={0.087} color={skin} position={[0.175, 0.035, 0.008]} />
      <Flat2DPart w={0.07} h={0.026} r={0.013} color="#3B2A22" outline={false} castShadow={false} position={[0.18, 0.112, 0.012]} rotationZ={-0.18} />
      {/* Closed sleeping eyes, nose, mouth, cheeks */}
      <Flat2DPart w={0.036} h={0.009} r={0.0045} color={ink} outline={false} castShadow={false} position={[0.148, 0.045, 0.013]} rotationZ={0.18} />
      <Flat2DPart w={0.036} h={0.009} r={0.0045} color={ink} outline={false} castShadow={false} position={[0.208, 0.045, 0.013]} rotationZ={-0.18} />
      <Flat2DPart w={0.016} h={0.013} r={0.0065} color="#D79C7E" outline={false} castShadow={false} position={[0.18, 0.022, 0.013]} />
      <Flat2DPart w={0.024} h={0.008} r={0.004} color="#B4645A" outline={false} castShadow={false} position={[0.18, 0.0, 0.013]} />
      <Flat2DPart w={0.034} h={0.024} r={0.012} color="#EFA493" outline={false} castShadow={false} position={[0.135, 0.017, 0.012]} />
      <Flat2DPart w={0.034} h={0.024} r={0.012} color="#EFA493" outline={false} castShadow={false} position={[0.225, 0.017, 0.012]} />
      {/* A tiny hand peeking out of the wrap */}
      <Flat2DPart w={0.052} h={0.046} r={0.023} color={skin} position={[0.065, 0.05, 0.011]} />
    </group>
  );
};

/** A newborn is roughly 30% of an adult's height; the drawing is 0.5 long, so it scales up to about 0.68 rig units. */
const INFANT_SCALE = 1.35;

const Seedlings: React.FC = () => (
  <group position={[0, 0.02, 0]}>
    {[-0.35, 0, 0.35].map(r => (
      <group key={r} rotation={[0, 0, r]}>
        <Flat2DPart w={0.045} h={0.28} r={0.02} color="#4D9A3A" position={[0, 0.12, 0]} />
      </group>
    ))}
  </group>
);

/**
 * Props that belong to a story action, drawn in upper-body space. `acting` is the hand on the side the character
 * acts toward, `other` the opposite one; `dir` mirrors one-sided props.
 */
const PropsFor: React.FC<{ action: ActorAction; amount: number; t: number; dir: -1 | 1; acting: Point; other: Point; uprightRot: number; held: boolean; babyHand?: Point }> = ({ action, amount, t, dir, acting, other, uprightRot, held, babyHand }) => {
  if (amount <= 0.01) return null;
  const at = (p: Point, children: React.ReactNode, z = 0.13) => (
    <group position={[p[0], p[1], z]} scale={[dir * amount, amount, 1]} rotation={[0, 0, uprightRot]}>{children}</group>
  );
  if (action === "handcuffed") {
    const [x, y] = mid(acting, other);
    return (
      <group>
        {at([x, y], <Flat2DPart w={Math.max(0.08, Math.round(Math.abs(acting[0] - other[0]) * 50) / 50)} h={0.03} r={0.012} color="#94A3B8" />)}
        {[acting, other].map((p, i) => <React.Fragment key={i}>{at([p[0], p[1] + 0.07], <Flat2DPart w={0.17} h={0.07} r={0.03} color="#CBD5E1" />)}</React.Fragment>)}
      </group>
    );
  }
  // The one-arm guard cradle keeps the baby even though the other hand holds a weapon.
  if (action === "cradle_baby_guard") {
    const arm = babyHand ?? acting;
    return (
      <group position={[arm[0] + dir * 0.12, arm[1] + 0.1, 0.1]} scale={[dir * amount * INFANT_SCALE, amount * INFANT_SCALE, 1]} rotation={[0, 0, dir * 0.1]}>
        <SwaddledInfant2D t={t} />
      </group>
    );
  }
  if (action === "eat_fruit") {
    const u = t % 2.6;
    const bitten = u > 0.95;
    return (
      <>
        {at([acting[0], acting[1] + 0.02], (
          <group>
            {/* Lush round peach / forbidden fruit cradled directly in the acting hand */}
            <Flat2DPart w={0.3} h={0.28} r={0.14} color="#FF9E8A" />
            <Flat2DPart w={0.15} h={0.15} r={0.075} color="#FFE4A8" outline={false} position={[-0.04, 0.03, 0.008]} />
            <Flat2DPart w={0.12} h={0.06} r={0.03} color="#4CAF50" position={[0.05, 0.145, 0.01]} rotationZ={0.38} />
            {bitten && (
              <Flat2DPart w={0.12} h={0.12} r={0.06} color="#FFF4D6" outline={false} position={[0.085, 0.02, 0.012]} />
            )}
          </group>
        ), 0.13)}
        <FoodResidue2D origin={acting} dir={dir} t={t} crumbColor="#FFE4A8" juiceColor="#FF7B5C" />
      </>
    );
  }
  if (held) return null;
  switch (action) {
    case "fan_self":
      return at(acting, (
        <group position={[-0.06, 0.12, 0]} rotation={[0, 0, 0.35]}>
          <Flat2DPart w={0.04} h={0.2} r={0.015} color="#7C4A22" position={[0, -0.1, -0.002]} />
          <Flat2DPart w={0.34} h={0.3} r={0.13} color="#E3B45C" position={[0, 0.1, 0]} />
          {[-0.09, 0, 0.09].map(x => <Flat2DPart key={x} w={0.014} h={0.24} r={0.006} color="#B07A2B" outline={false} castShadow={false} position={[x, 0.1, 0.006]} />)}
        </group>
      ));
    case "shock_bill": {
      const c = mid(acting, other);
      return at([c[0], c[1] + 0.08], (
        <group>
          <Flat2DPart w={0.42} h={0.46} r={0.02} color="#F8F5EC" />
          {[0.14, 0.07, 0].map(y => <Flat2DPart key={y} w={0.28} h={0.02} r={0.008} color="#94A3B8" outline={false} castShadow={false} position={[0, y, 0.006]} />)}
          <Flat2DPart w={0.2} h={0.06} r={0.015} color="#DC2626" outline={false} castShadow={false} position={[0.05, -0.12, 0.006]} />
        </group>
      ), 0.08);
    }
    case "empty_pockets": {
      const u = t % 4.6;
      const out = storyPropAmount((u - 0.55) / 0.4) * (1 - storyPropAmount((u - 4) / 0.4));
      if (out <= 0.01) return null;
      return (
        <>
          {[-1, 1].map(s => (
            <group key={s} position={[s * 0.45, 0.06, 0.06]} scale={[amount * out, amount * out, 1]} rotation={[0, 0, s * 0.5]}>
              <Flat2DPart w={0.15} h={0.2} r={0.06} color="#F8F5EC" position={[0, -0.06, 0]} />
            </group>
          ))}
        </>
      );
    }
    case "cradle_baby": {
      const c = mid(acting, other);
      return (
        <group position={[c[0], c[1] + 0.08, 0.1]} scale={[dir * amount * INFANT_SCALE, amount * INFANT_SCALE, 1]} rotation={[0, 0, 0.12]}>
          <SwaddledInfant2D t={t} />
        </group>
      );
    }
    case "interview_mic":
    case "karaoke_sing":
      return at(acting, <Mic />);
    case "selfie":
      return at(acting, <Phone />);
    case "livestream":
      return at(acting, <Phone live />);
    case "eat_kamayan":
    case "sit_eat":
      return (
        <>
          {at([other[0] + dir * 0.1, other[1] - 0.04], (
            <group>
              <Flat2DPart w={0.44} h={0.09} r={0.04} color="#F1F5F9" />
              <Flat2DPart w={0.28} h={0.1} r={0.05} color="#FFFDF5" position={[0, 0.07, -0.004]} />
            </group>
          ), 0.1)}
          {(() => {
            const u = t % 2.6;
            const bite = storyPropAmount((u - 0.35) / 0.2) * (1 - storyPropAmount((u - 1.1) / 0.2));
            return bite > 0.01 ? at([acting[0], acting[1] + 0.05], <group scale={[bite, bite, 1]}><Flat2DPart w={0.1} h={0.09} r={0.04} color="#FFFDF5" /></group>, 0.14) : null;
          })()}
          <FoodResidue2D origin={acting} dir={dir} t={t} crumbColor="#FFFDF5" juiceColor="#D9A438" />
        </>
      );
    case "plant_rice":
      return <>{at(acting, <Seedlings />)}{at(other, <Seedlings />)}</>;
    case "hammer_forge":
      return (
        <group position={[acting[0], acting[1], 0.1]} scale={[dir * amount, amount, 1]} rotation={[0, 0, dir * Math.min(0.1, -1.7 + (acting[1] - 0.5) * 1.95)]}>
          <Flat2DPart w={0.06} h={0.44} r={0.02} color="#7C4A22" position={[0, 0.14, 0]} />
          <Flat2DPart w={0.26} h={0.15} r={0.03} color="#64748B" position={[0, 0.36, 0.004]} />
        </group>
      );
    case "ring_bell":
      return (
        <group position={[acting[0], acting[1], 0.06]} scale={[amount, amount, 1]} rotation={[0, 0, uprightRot]}>
          <Flat2DPart w={0.045} h={4} r={0.015} color="#C9A063" position={[0, 1.7, 0]} />
        </group>
      );
    case "jeepney_hang":
      return (
        <group position={[acting[0], acting[1], 0.05]} scale={[amount, amount, 1]} rotation={[0, 0, uprightRot]}>
          <Flat2DPart w={0.07} h={2.6} r={0.03} color="#CBD5E1" position={[0, -0.5, 0]} />
        </group>
      );
    case "check_watch":
      return at([acting[0] - dir * 0.09, acting[1]], (
        <group>
          <Flat2DPart w={0.06} h={0.17} r={0.02} color="#3F2A1D" />
          <Flat2DPart w={0.1} h={0.1} r={0.05} color="#FACC15" position={[0, 0, 0.004]} />
          <Flat2DPart w={0.06} h={0.06} r={0.03} color="#FFFFFF" outline={false} castShadow={false} position={[0, 0, 0.008]} />
        </group>
      ));
    case "cast_vote": {
      const left = 1 - storyPropAmount((t - 1.45) / 0.3);
      if (left <= 0.01) return null;
      return at([acting[0], acting[1] - 0.04], <group scale={[1, left, 1]}><Flat2DPart w={0.2} h={0.24} r={0.015} color="#F8F5EC" /><Flat2DPart w={0.12} h={0.02} r={0.008} color="#64748B" outline={false} position={[0, 0.04, 0.005]} /></group>, 0.08);
    }
    default:
      return null;
  }
};

type Blend = { action: ActorAction; prevAction: ActorAction; actionElapsedSec: number; prevActionElapsedSec?: number };

/** The current action's props growing in, and the previous action's shrinking away, so nothing pops. */
function phases(s: Blend): { action: ActorAction; amount: number; t: number }[] {
  if (s.prevAction === s.action) return [{ action: s.action, amount: 1, t: s.actionElapsedSec }];
  const k = storyPropAmount(s.actionElapsedSec / STORY_PROP_SEC);
  return [
    { action: s.action, amount: k, t: s.actionElapsedSec },
    { action: s.prevAction, amount: 1 - k, t: s.prevActionElapsedSec ?? 0 },
  ];
}

/** Hand-held props of a story action (upper-body space). */
/** Deterministic animated food residue (crumbs & juice flecks) bursting and falling with gravity on every bite. */
const FoodResidue2D: React.FC<{ origin: [number, number]; dir: -1 | 1; t: number; crumbColor: string; juiceColor: string }> = ({ origin, dir, t, crumbColor, juiceColor }) => {
  const u = t % 2.6;
  const dt = u - 0.88;
  if (dt <= 0 || dt > 0.95) return null;
  const fade = Math.max(0, 1 - dt / 0.95);
  const specks = [
    { vx: 0.24, vy: 0.22, r: 0.036, col: crumbColor },
    { vx: -0.18, vy: 0.26, r: 0.03, col: juiceColor },
    { vx: 0.34, vy: 0.12, r: 0.028, col: juiceColor },
    { vx: -0.08, vy: 0.3, r: 0.032, col: crumbColor },
    { vx: 0.14, vy: 0.16, r: 0.026, col: crumbColor },
    { vx: -0.26, vy: 0.14, r: 0.024, col: juiceColor },
  ];
  return (
    <group position={[origin[0] + dir * 0.05, origin[1] + 0.06, 0.18]}>
      {specks.map((sp, i) => {
        const px = sp.vx * dir * dt;
        const py = sp.vy * dt - 0.5 * 1.15 * dt * dt;
        const sc = Math.max(0.01, fade);
        return (
          <group key={i} position={[px, py, 0]} scale={[sc, sc, 1]}>
            <Flat2DPart w={sp.r} h={sp.r} r={sp.r * 0.5} color={sp.col} outline={false} castShadow={false} />
          </group>
        );
      })}
    </group>
  );
};

export const StoryHandProps2D: React.FC<{ state: Blend; dir: -1 | 1; left: Point; right: Point; torsoTilt: number; held: boolean; weaponRight?: boolean }> = ({ state, dir, left, right, torsoTilt, held, weaponRight = false }) => (
  <>
    {phases(state).map(p => (
      <PropsFor key={p.action} {...p} dir={dir} acting={dir === 1 ? right : left} other={dir === 1 ? left : right} uprightRot={-torsoTilt} held={held} {...(weaponRight ? { babyHand: left } : {})} />
    ))}
  </>
);

/** The basket carried on the head (head space). */
export const StoryHeadProps2D: React.FC<{ state: Blend }> = ({ state }) => (
  <>
    {phases(state).filter(p => p.action === "carry_on_head" && p.amount > 0.01).map(p => (
      <group key={p.action} position={[0, 1.02, 0.02]} scale={[p.amount, p.amount, 1]}>
        <Flat2DPart w={0.16} h={0.08} r={0.03} color="#B91C1C" position={[0, -0.1, 0]} />
        {[-0.2, 0, 0.2].map((x, i) => <Flat2DPart key={x} w={0.24} h={0.22} r={0.11} color={["#F59E0B", "#84CC16", "#EF4444"][i]!} position={[x, 0.18, -0.006 - i * 0.002]} />)}
        <Flat2DPart w={0.76} h={0.26} r={0.09} color="#C08A4A" position={[0, 0.06, 0]} />
        <Flat2DPart w={0.7} h={0.03} r={0.01} color="#8A5A28" outline={false} castShadow={false} position={[0, 0.07, 0.006]} />
      </group>
    ))}
  </>
);

/** Things standing on the ground next to a story action: cart, anvil, ballot box (figure space, feet at 0). */
export const StoryGroundProps2D: React.FC<{ state: Blend; dir: -1 | 1; frame: number; fps: number }> = ({ state, dir, frame, fps }) => (
  <>
    {phases(state).map(({ action, amount }) => {
      if (amount <= 0.01) return null;
      const scale: [number, number, number] = [dir * amount, amount, 1];
      if (action === "push_cart") {
        const spin = -(frame / Math.max(1, fps)) * 3.2;
        return (
          <group key={action} scale={scale} position={[0, 0, 0.03]}>
            <Flat2DPart w={0.9} h={0.06} r={0.02} color="#7C4A22" position={[1.3, 1.16, 0.05]} rotationZ={-0.12} />
            <Flat2DPart w={1.3} h={0.5} r={0.05} color="#B7793C" position={[2.05, 0.95, 0]} />
            <Flat2DPart w={1.2} h={0.03} r={0.01} color="#7C4A22" outline={false} position={[2.05, 0.95, 0.008]} />
            <group position={[2.05, 0.4, 0.02]} rotation={[0, 0, spin]}>
              <Flat2DPart w={0.8} h={0.8} r={0.4} color="#5B3A1E" />
              <Flat2DPart w={0.58} h={0.58} r={0.29} color="#D8B383" outline={false} position={[0, 0, 0.006]} />
              {[0, 1, 2].map(i => <Flat2DPart key={i} w={0.06} h={0.62} r={0.01} color="#5B3A1E" outline={false} castShadow={false} position={[0, 0, 0.01]} rotationZ={(i * Math.PI) / 3} />)}
            </group>
          </group>
        );
      }
      if (action === "hammer_forge") {
        const u = (state.actionElapsedSec % 1.5) - 0.52;
        const glow = state.action === action && u >= 0 ? Math.max(0, 1 - u / 0.25) : 0;
        return (
          <group key={action} scale={[scale[0], scale[1] * 1.12, 1]} position={[dir * 1.2, 0, 0.06]}>
            <Flat2DPart w={0.46} h={0.62} r={0.04} color="#6B4423" position={[0, 0.31, 0]} />
            <Flat2DPart w={0.24} h={0.2} r={0.02} color="#475569" position={[0, 0.7, 0.004]} />
            <Flat2DPart w={0.66} h={0.18} r={0.05} color="#64748B" position={[0.02, 0.87, 0.008]} />
            <Flat2DPart w={0.42} h={0.06} r={0.02} color="#F97316" position={[-0.06, 0.99, 0.012]} />
            {glow > 0.02 && [-0.9, -0.3, 0.3, 0.9].map(a => (
              <Flat2DPart key={a} w={0.04} h={0.1} r={0.015} color="#FDE047" outline={false} castShadow={false} position={[Math.sin(a) * (0.35 - glow * 0.2), 1.04 + Math.cos(a) * (0.35 - glow * 0.2), 0.02]} rotationZ={-a} />
            ))}
          </group>
        );
      }
      if (action === "cast_vote") {
        return (
          <group key={action} scale={scale} position={[dir * 1.05, 0, 0.05]}>
            <Flat2DPart w={0.7} h={0.7} r={0.03} color="#7C4A22" position={[0, 0.35, -0.004]} />
            <Flat2DPart w={0.6} h={0.72} r={0.04} color="#E2E8F0" position={[0, 1.06, 0]} />
            <Flat2DPart w={0.3} h={0.04} r={0.015} color="#1D1D1F" outline={false} position={[0, 1.38, 0.006]} />
            <Flat2DPart w={0.26} h={0.26} r={0.13} color="#2563EB" outline={false} position={[0, 1.04, 0.006]} />
            <Flat2DPart w={0.05} h={0.1} r={0.02} color="#FFFFFF" outline={false} position={[-0.04, 1.02, 0.01]} rotationZ={0.7} />
            <Flat2DPart w={0.05} h={0.17} r={0.02} color="#FFFFFF" outline={false} position={[0.03, 1.05, 0.01]} rotationZ={-0.6} />
          </group>
        );
      }
      return null;
    })}
  </>
);
