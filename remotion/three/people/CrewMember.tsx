/** A 3D person at work in a one-take world. The group around them stands at their feet and faces the way they do. */
import React, { useEffect, useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import type { SceneEra } from "../../../src/script/scriptJson.js";
import { actorBlinkAmount } from "../../lib/actor3d";
import { inHand, TOOL_LONG, working } from "../../lib/people/working";
import type { People3d } from "../../lib/people/settings";
import type { ThingState } from "../../lib/world/types";
import { HEIGHT } from "../../lib/world/limbs";
import { lookOf } from "./lookOf";
import { PersonFigure } from "./PersonFigure";
import { toolOf } from "./ActionProps";
import { usePeopleModel } from "./usePeopleModel";

/** The settings of a world's 3D people and the moment; null where people are the older workers. */
export type Crew = { settings: People3d; frame: number; fps: number; age?: SceneEra | undefined };
export const CrewContext = React.createContext<Crew | null>(null);

/** From the hand to the working end of each tool as it is modelled. */
const MADE_LONG = { shovel: 1.29, hammer: 0.33 } as const;

export const CrewMember: React.FC<{ t: ThingState; crew: Crew; clip: THREE.Plane[] }> = ({ t, crew, clip }) => {
  const model = usePeopleModel(), look = JSON.stringify(lookOf(t.person!, t.id, crew.settings.heritage, { age: crew.age, tucked: true }));
  const made = useMemo(() => {
    if (!model) return undefined;
    const person = new PersonFigure(model, JSON.parse(look)), tools = { shovel: toolOf("shovel"), hammer: toolOf("hammer") };
    person.root.add(tools.shovel, tools.hammer);
    return { person, tools };
  }, [model, look]);
  useEffect(() => () => {
    if (!made) return;
    for (const o of Object.values(made.tools)) { made.person.root.remove(o); o.traverse(m => { if (m instanceof THREE.Mesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); }
    made.person.dispose();
  }, [made]);
  useLayoutEffect(() => {
    if (!made || !t.posed?.doing) return;
    const { person, tools } = made, size = t.size[1] / HEIGHT, time = crew.frame / crew.fps + (t.id.charCodeAt(0) % 7) * 0.37;
    const now = working({ doing: t.posed.doing, rig: person.rig, sole: person.sole, t: time, strength: crew.settings.expression_strength });
    person.root.position.set(0, person.sole * size, 0);
    person.root.scale.setScalar(size);
    const pose = person.set({ stance: now.stance, face: now.face, gaze: now.gaze, blink: actorBlinkAmount(crew.frame, t.id), sway: [0, 0] });
    for (const kind of ["shovel", "hammer"] as const) {
      const o = tools[kind], mine = now.tool?.kind === kind ? now.tool : undefined;
      o.visible = Boolean(mine);
      if (!mine) continue;
      const h = inHand(person.rig, pose, mine), y = new THREE.Vector3(...h.dir).multiplyScalar(kind === "shovel" ? -1 : 1), x = new THREE.Vector3(...h.front);
      o.position.set(...h.at);
      o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)));
      o.scale.set(mine.size, (mine.size * TOOL_LONG[kind]) / MADE_LONG[kind], mine.size);
    }
    person.root.traverse(o => { if (o instanceof THREE.Mesh) for (const m of [o.material].flat() as THREE.Material[]) m.clippingPlanes = clip; });
  });
  return made ? <primitive object={made.person.root} /> : null;
};
