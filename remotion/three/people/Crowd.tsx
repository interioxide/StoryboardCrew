/** The crowds of an ordinary scene, as simpler versions of the same 3D people. */
import React, { useEffect, useLayoutEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import type { CrowdSpec, DressingItemSpec, SceneEra } from "../../../src/script/scriptJson.js";
import { detailOf, planCrowds } from "../../lib/people/crowdSize";
import type { People3d } from "../../lib/people/settings";
import { seatAt } from "../../lib/people/stage";
import type { Region } from "../../lib/people/wardrobe/items";
import { deckSupportAt, type DeckSupport } from "../../lib/worldPlacement";
import { ContactShadow } from "../ContactShadow";
import { CrowdFigure, CrowdMade } from "./CrowdFigure";
import { useCrowdBodies } from "./useCrowdBodies";

export const PeopleCrowd: React.FC<{
  crowds: readonly CrowdSpec[]; frame: number; durationFrames: number; fps: number; settings: People3d; era?: SceneEra | undefined; places?: readonly Region[] | undefined;
  decks: DeckSupport[]; dressing: readonly DressingItemSpec[]; skins: readonly string[]; hairs: readonly string[];
}> = ({ crowds, frame, durationFrames, fps, settings, era, places, decks, dressing, skins, hairs }) => {
  const camera = useThree(s => s.camera), key = JSON.stringify({ crowds, durationFrames, fps, settings, era, places, decks, seats: dressing, skins, hairs }), fine = detailOf(crowds);
  // The key holds everything that is read here.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const planned = useMemo(() => planCrowds(crowds, { era, places, heritage: settings.heritage, skins, hairs, frames: durationFrames, fps, deck: (x, z) => (decks.length ? deckSupportAt({ decks }, x, z) : undefined), seat: (x, z) => seatAt(dressing, x, z) }), [key]);
  const body = useCrowdBodies(planned, settings, era, fine), there = Boolean(body);
  const blocks = useMemo(() => {
    if (!body) return undefined;
    const made = new CrowdMade(planned, body, fine), all = planned.map(crowd => new CrowdFigure(crowd, made, settings, durationFrames, fps));
    return { all, dispose: () => { all.forEach(b => b.dispose()); made.dispose(); } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [there, planned]);
  useEffect(() => () => blocks?.dispose(), [blocks]);
  useLayoutEffect(() => { blocks?.all.forEach(b => b.set(frame, camera.position.toArray())); });
  if (!blocks) return null;
  return <>{blocks.all.map((b, i) => <React.Fragment key={i}>
    <primitive object={b.mesh} />
    {b.crowd.members.map(m => {
      const f = Math.max(0, Math.min(durationFrames, Math.round(frame))), yaw = m.track.yaw[f]!, x = m.track.x[f]!, z = m.track.z[f]!, k = m.size / 1.5;
      return <group key={m.id} position={[x, m.y, z]} rotation={[0, yaw, 0]}>
        <ContactShadow width={1.05 * k} depth={0.85 * k} position={[0, 0.006, 0]} opacity={0.4} />
        {m.seat?.drawn && <Bench top={m.seat.top} wide={(crowds[i]!.spacing ?? 0.95) * 1.005} />}
      </group>;
    })}
  </React.Fragment>)}</>;
};
/** A plain wooden bench under someone who sits where no seat stands; those of a row meet. */
const Bench: React.FC<{ top: number; wide: number }> = ({ top, wide }) => <group position={[0, 0, -0.1]}>
  <mesh position={[0, top - 0.035, 0]} castShadow receiveShadow><boxGeometry args={[wide, 0.07, 0.5]} /><meshStandardMaterial color="#6E4F33" roughness={0.75} /></mesh>
  {[-1, 1].map(s => <mesh key={s} position={[s * (wide / 2 - 0.12), (top - 0.07) / 2, 0]} castShadow receiveShadow><boxGeometry args={[0.07, top - 0.07, 0.42]} /><meshStandardMaterial color="#5A4029" roughness={0.8} /></mesh>)}
</group>;
