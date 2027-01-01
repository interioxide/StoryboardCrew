/** A 3D person in an ordinary scene, with what they hold and the marks of what they feel. */
import React, { useEffect, useLayoutEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { useVideoConfig } from "remotion";
import * as THREE from "three";
import type { CharacterSpec, SceneEra } from "../../../src/script/scriptJson.js";
import type { Actor3dState } from "../../lib/actor3d";
import { longSkirt, playing, walksFor } from "../../lib/people/fromScript";
import type { People3d } from "../../lib/people/settings";
import type { Placed, Track } from "../../lib/people/stage";
import { ContactShadow } from "../ContactShadow";
import { heldBy, ownFor } from "../../lib/people/held";
import { ActionProps } from "./ActionProps";
import { HeldThings, ownThing } from "./Held";
import { Carried } from "./Carried";
import { moodOf, sweatAt, tearsAt } from "../../lib/people/effects";
import { Effects } from "./Effects";
import { PersonFigure } from "./PersonFigure";
import { lookOf } from "./lookOf";
import { usePeopleModel } from "./usePeopleModel";

const LYING = new Set(["lying", "sleeping"]);
/** Fades a person in without showing the body through the clothes. */
function fade(root: THREE.Object3D, opacity: number) {
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh) || o.parent?.name === "effects") return;
    const m = o.material as THREE.Material, own = (m.userData.ownOpacity ??= m.opacity) as number, hash = opacity < 0.999;
    if (m.alphaHash !== hash) { m.alphaHash = hash; m.needsUpdate = true; }
    m.opacity = own * opacity;
  });
}

export const Person3D: React.FC<{
  spec: CharacterSpec; state: Actor3dState; actorId: string; index: number; placed: readonly Placed[]; track: Track; cast: readonly CharacterSpec[];
  frame: number; durationFrames: number; fps: number; settings: People3d; opacity?: number; saddle?: number | undefined; volley?: boolean; /** The time the scene is set in. */ era?: SceneEra | undefined;
}> = ({ era, spec, state, actorId, index, placed, track, cast, frame, durationFrames, fps, settings, opacity = 1, saddle, volley = false }) => {
  // A still, such as the thumbnail, is one frame long.
  const photo = useVideoConfig().durationInFrames === 1;
  const model = usePeopleModel(), camera = useThree(s => s.camera), look = JSON.stringify({ ...lookOf(spec, actorId, settings.heritage, { age: era }), holds: { prop: spec.prop, appearance: { weaponHand: spec.appearance?.weaponHand, weaponOrProp: spec.appearance?.weaponOrProp, offhand: spec.appearance?.offhand } } });
  const made = useMemo(() => {
    if (!model) return undefined;
    const looks = JSON.parse(look), person = new PersonFigure(model, looks), held = heldBy(looks.holds), names = held.map(h => h.name), things = new HeldThings(looks.silhouette), props = new ActionProps(looks.skin, looks.silhouette, kind => { const n = kind === "bow" ? undefined : ownFor(kind, names), h = held.find(x => x.name === n); return h && ownThing(h); }), carried = new Carried(looks.silhouette), effects = new Effects(person);
    person.root.add(props.root, things.root, carried.root, effects.root);
    return { person, props, things, carried, effects };
  }, [model, look]);
  useEffect(() => () => { if (made) { made.effects.dispose(); made.carried.dispose(); made.props.dispose(); made.things.dispose(); made.person.dispose(); } }, [made]);
  const walks = useMemo(() => (made ? walksFor(track, fps, longSkirt(made.person.rig)) : []), [track, fps, made]), at = placed[index]!;
  useLayoutEffect(() => {
    if (!made) return;
    const { person, props, things, carried, effects } = made, { root, rig } = person, size = at.size;
    const now = playing({ spec, state, rig, placed: at, others: placed, track, walks, frame, frames: durationFrames, fps, actorId, camera: camera.position.toArray(), strength: settings.expression_strength, giftOf: i => cast[i]?.holding, saddle, volley, photo });
    root.rotation.y = now.yaw - Math.PI / 2; root.position.set(now.root[0], now.root[1] + person.sole * size, now.root[2]); root.scale.setScalar(size);
    const pose = person.set({ ...now, mood: moodOf(now.fx?.kind, now.fx?.since ?? 0), tears: now.fx?.kind === "tears" ? tearsAt(now.fx.since) : undefined, sweat: now.fx?.kind === "sweat_drop" ? sweatAt(now.fx.since) : undefined });
    props.set(now.props.uses, now.props.left, { rig, pose, e: now.props.e, t: frame / fps, desk: now.desk }, now.props.there, now.props.action, now.props.flies, now.props.kept);
    things.set(now.held, { rig, pose, e: now.props.e, t: frame / fps, desk: now.desk });
    carried.set(now.gift, now.props.action === "throw" && now.props.there > 0.5 ? { spec: spec.throwObject, e: now.props.e, reach: (spec.throwObject?.distance ?? 2.4) / size, left: now.props.left } : undefined, rig, pose);
    const back = root.quaternion.clone().invert();
    effects.set(now.fx, pose, back.clone().multiply(camera.quaternion), camera.position.clone().sub(root.position).applyQuaternion(back).divideScalar(size), { fov: (camera as THREE.PerspectiveCamera).fov, aspect: (camera as THREE.PerspectiveCamera).aspect }, now.blink);
    fade(root, opacity);
  });
  if (!made) return null;
  const lies = LYING.has(state.action), k = at.size / 1.5;
  return (
    <>
      {saddle === undefined && !at.bike && <group position={[at.x, at.y + 0.006, at.z]} rotation={[0, at.yaw, 0]}><ContactShadow width={(lies ? 0.95 : 1.1) * k} depth={(lies ? 2.7 : 0.95) * k} opacity={0.42 * opacity} /></group>}
      <primitive object={made.person.root} />
    </>
  );
};
