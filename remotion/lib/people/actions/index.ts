/** Every action a script can give, as 3D people do it. A missing one does not compile, and `tests/people/actions.test.ts` names it. */
import type { ActorAction } from "../../../../src/script/scriptJson.ts";
import type { Act } from "./core.ts";
import { FIGHTING } from "./fighting.ts";
import { MOVING } from "./moving.ts";
import { PAIRS } from "./pairs.ts";
import { SEATED } from "./seated.ts";
import { STANDING } from "./standing.ts";
import { STORY } from "./story.ts";

export const ACTIONS: Readonly<Record<ActorAction, Act>> = { ...STANDING, ...MOVING, ...SEATED, ...STORY, ...FIGHTING, ...PAIRS };
