# Proposal

## Why

Characters act well inside one scene but lose the thread of the story. A crying character is fine again after a cut, a punched character doesn't notice, hands flick between fixed shapes, clothes hang rigid, and a character who sits down changes legs in one frame.

## What Changes

- **Carry-over:** a character marked `continues` in `script.json` starts the scene as they ended the previous one: same action, expression and face effect. The scene-director marks it. Nothing carries over by itself.
- **Automatic partner reactions:** when one character acts on another, the other reacts (takes the hit, hugs back, offers a hand). Anything scripted for that character wins, and `react: false` turns it off.
- **New actions:** `take_hit` and `offer_hand`, used by the automatic reactions and available to scripts.
- **Hands:** fingers curl smoothly between hand shapes.
- **Cloth and hair:** skirts, robes, capes, aprons, scarves and long hair sway with movement and a light outdoor breeze. The strength is set per channel.
- **Sitting:** a character lowers into a seat and rises from it instead of switching legs.

**Existing videos:** finished files don't change. If re-rendered, they would look different in four ways: hands, clothes, sitting, and partner reactions (only where `handshake`, `shove`, `pat_shoulder` or `arrest` is aimed at someone with nothing scripted). Carry-over changes nothing until a script uses it.

## Capabilities

### New Capabilities

- `character-continuity`: how a character's state carries from one scene to the next.
- `partner-reactions`: how a character responds when another character acts on them.
- `hand-and-cloth-motion`: how hands change shape and how clothes and hair move.
- `seated-motion`: how characters sit down and stand up.

### Modified Capabilities

None.

## Impact

- **Script schema:** optional `continues` and `react` on characters; two new actions.
- **Code:** `src/script/` (schema, checks, era), `src/render/plan.ts`, `remotion/lib/actor3d.ts`, `remotion/lib/storyActions.ts`, `remotion/three/` (characters, appearance layers, scene), style bible types.
- **Channels:** one new style-bible setting in each channel.
- **Agents and docs:** scene-director, scene-reviewer, README, `docs/SCRIPT_SYNTAX.md`, `docs/STYLE_GUIDE.md`, `docs/ARCHITECTURE.md`.
- **Dependencies:** none added. Still CPU-only with no network calls.
