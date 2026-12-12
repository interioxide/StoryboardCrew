# Proposal

## Why

The `clap` action for 2D articulated characters looks unnatural across views and body builds: both hands render as wide-spread flat `"open"` palms facing the camera (reading like waving jazz hands instead of palms slapping together), the elbow bend (`2.68 rad`) creates a sharp hairpin kink in rubber-hose arms, fixed shoulder-independent arm angles cause hands to cross on slim/child builds or leave a gap on stocky/broad builds, side and three-quarter facings swing one arm behind the torso and cross the arms in an X, and the comic impact burst is hardcoded at `x = 0, z = +0.135` (floating on the chest in side views and in front of the back in `back` view).

## What Changes

- **Dedicated edge-on clapping hand art (`CartoonHand2D`):** Add a `"clap"` hand texture shape (fingers held neatly together in a slight side-edge profile with thumb along the inner/upper edge) so the two palms visibly face each other and slap flat together instead of facing the camera with splayed fingers.
- **Width-aware front & back clapping kinematics:** Compute natural upper-arm and forearm angles from the character's actual shoulder positions (`leftShoulderX`, `rightShoulderX`) without extreme hairpin elbow folds, so palms swing clearly apart and meet cleanly at chest center across `child`, `slim`, `average`, `stocky`, and `broad` builds.
- **Direction-aware side & three-quarter clapping:** When facing `left` or `right`, extend both arms forward in front of the chest toward the facing direction (`+X` or `-X`), opening and closing cleanly toward a front-of-chest strike point instead of swinging behind the spine or crossing over the torso.
- **Midpoint-anchored, depth-aware impact burst:** Anchor the synchronized clap-impact radial lines directly to the midpoint between the two clapping hands (moving forward in front of the chest in `left`/`right` views) and layer the burst behind the torso in `back` view.
- **Scope assumption:** This change fixes `clap` only (preserving `clapPulse` timing and leaving `Crowd3D`, `pray`, `arms_crossed`, and other gestures unchanged) and requires no script schema changes.

Existing videos that use the `clap` action would render differently if rendered again, with natural edge-on clapping hands, proper side/three-quarter arm placement, and accurately positioned impact bursts. Videos without `clap` render identically. Scripts need no changes.

## Capabilities

### New Capabilities
- `character-clap-pose`: How 2D articulated characters draw clapping hands, solve width- and facing-aware clapping arm kinematics, and position the synchronized clap-impact burst across front, three-quarter, side, and back views.

### Modified Capabilities

None.

## Impact

- **Code:** `remotion/lib/actor3d.ts` (pure `clapArmKinematics` / `clapImpactPoint` helpers and updated `clap` pose), `remotion/three/Character2D3D.tsx` (`"clap"` hand shape in `CartoonHand2D`, width/profile-aware clap arm application, midpoint-anchored and back-view-layered impact burst).
- **Tests:** New unit tests in `tests/remotion/clap.test.ts` covering palm contact across body builds, elbow-angle smoothness, left/right side/3Q mirroring without arm-crossing, and impact-burst midpoint/depth placement, while keeping `tests/remotion/character2d3d.test.ts` passing.
- **Docs:** Update `docs/CHARACTER_BIBLE.md` to document the clapping pose and hand art.
- No new dependencies, no script schema changes, and fully CPU-only / offline.
