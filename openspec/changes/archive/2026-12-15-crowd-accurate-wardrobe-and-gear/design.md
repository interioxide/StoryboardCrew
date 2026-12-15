# Design

## Context

`AnimatedGlbCrowd.tsx` renders up to `MAX_GLB_CROWD_MEMBERS` (`18`) rigged Quaternius `human-animated.glb` (`1,578` tris, 41 humanoid bones) instances per crowd block with deterministic `THREE.AnimationMixer` playback, falling back to instanced procedural meshes for distant overflow or when the `.glb` is unavailable. Currently, clothing is limited to 4 flat bone-region vertex colors and basic box/cylinder placeholders, with no schema control over specific headwear, armor, capes, footwear, shields, weapons, or accessories (see `proposal.md` — Why).

## Goals / Non-Goals

**Goals:**
- Allow `script.json` to optionally declare exact `crowd[].wardrobe` (clothing, headwear, cape, footwear, gear, shield, accessories, trimColor) while preserving 100% backwards compatibility when omitted.
- Replace boxy placeholder attachments with cached, low-poly sculpted Three.js geometries (`LatheGeometry`, `ExtrudeGeometry`, tapered `CylinderGeometry`/`ConeGeometry`, curved shield domes) mounted on exact skeleton bones (`Head`, `Spine`, `Spine1`, `Spine2`, `Hips`, `Left/RightShoulder`, `RightHand`, `LeftForeArm`, `Left/RightLeg`, `Left/RightFoot`).
- Keep CPU render overhead minimal by caching all sculpted `BufferGeometry` instances once at module scope and reusing shared `MeshStandardMaterial`s per `(color, finish)` key.
- Enforce era consistency in `src/script/era.ts` for crowd wardrobe/gear.

**Non-Goals:**
- Cloth physics simulation (capes use deterministic sinusoidal wind/stride sway, not Verlet/soft-body physics).
- Adding paid or external `.glb` weapon/armor packs (all attachments are lightweight procedural Three.js meshes in `remotion/three/`).
- Replacing foreground 2D `Character2D3D` actors with 3D humans (this change applies strictly to `scene3d.crowd`).

## Decisions

### 1. Pure resolution layer in `remotion/lib/crowd3d.ts`
- **Decision:** Add `resolveCrowdMemberWardrobe(memberIndex, spec, era, traits)` as a pure, deterministic function in `remotion/lib/crowd3d.ts` returning a concrete `ResolvedCrowdWardrobe` (resolved `clothing`, `headwear`, `cape`, `footwear`, `gear`, `shield`, `accessories[]`, `trimColor`, `capeColor`, `shieldColor`, and refined `sleeveStyle`).
- **Rationale:** Keeps all era-default logic, faction color variation, and `"commander-only"` cape assignment (e.g., `memberIndex === 0` or front-row leader) 100% unit-testable in Node without WebGL/Three.js DOM dependencies, and guarantees frame-order determinism.
- **Alternative considered:** Computing gear choices inline inside `AnimatedGlbCrowd.tsx` — rejected because it mixes business logic with Three.js scene graph mutation and cannot be unit-tested cleanly.

### 2. Module-level cached sculpted geometry library (`remotion/three/crowdGearGeo.ts`)
- **Decision:** Build a dedicated pure-Three.js geometry cache module (`crowdGearGeo.ts`) producing reusable low-poly sculpted geometries in unit metre coordinates (scaled once via `m = 1 / (armatureScale * normScale)` on a single bone-child anchor group per bone!).
- **Rationale:** Putting a single `scale.setScalar(m)` anchor group on each bone (`Head`, `Spine2`, `RightHand`, `LeftForeArm`, etc.) means every attachment geometry is authored cleanly in real-world metres (e.g., `0.26m` shield radius, `1.75m` spear length, `0.68m` cape length) and shared across all crowd members with zero per-instance geometry allocations.
- **Alternative considered:** Re-creating `new THREE.BoxGeometry(m(...))` per crowd member — rejected because it creates dozens of duplicate GPU/CPU buffers per crowd member and encourages boxy silhouettes.

### 3. Bone-attachment map & deterministic cape sway
- **Decision:**
  - `Head`: hair silhouette + sculpted headwear (`helmet-chinese` with lamellar neck guard & crest, `helmet-roman` with transverse/longitudinal crest, `helmet-medieval` kettle/great helm, `helmet-modern` tactical dome, `conical-hat`, `turban`, `headscarf`/`hood`, `cap`, `fedora`, `beret`) + eyes/brows/facial hair/glasses.
  - `Spine2` / `Spine1` / `Spine` / `Hips`: sculpted chestplate/lamellar cuirass or draped cross-wrap robe, shoulder pauldrons (`LeftShoulder`/`RightShoulder`), belt + embossed `belt-plaque`, hanging `sash` ribbons, `quiver` / `backpack` on back (`-Z`), pleated skirt/armor tassets on `Hips`, and a dedicated `capePivot` on `Spine2` whose `rotation.x` swings deterministically with `tSec` and gait speed (`Idle` gentle breeze vs `Walk`/`Run` billowing lift).
  - `RightHand`: sculpted `spear` (shaft + gold collar + leaf blade + crimson tassel), `halberd` (*ji* crescent side-blade), `sword` (pommel + crossguard + tapered blade), `bow` (curved stave + bowstring), `musket`/`rifle`, `flag`, `torch`, `sign`, `phone`, `umbrella`, `tool`.
  - `LeftForeArm`: sculpted `round` (domed disc + central iron boss + rim), `kite` (teardrop), `scutum` (curved rectangular Roman shield), or `buckler` shield, or `scabbard` on `Hips`.
  - `LeftFoot` / `RightFoot` + `LeftLeg` / `RightLeg`: sculpted `boots` (cuffed shaft + sole), `greaves` (metallic shin plates), `sandals` (sole + ankle straps), or `shoes`.
- **Rationale:** Attaching to exact skeleton bones guarantees zero floating/detachment across all 7 `human-animated.glb` animation clips (`Idle`, `Walk`, `Run`, `Jump`, `Punch`, `Working`, `Death`).

### 4. Refined 6-zone vertex coloring on `Human_Mesh`
- **Decision:** Extend `classifyHumanBoneRegion` to support `collar`/`chest`/`sleeves`/`trouser`/`shoe`/`skin` shading nuances (including darker metallic sheen on armored limbs when `clothing` starts with `"armor-"` and subtle belt-line darkening on `Spine`) so the base humanoid mesh blends seamlessly under the sculpted bone attachments.

## Risks / Trade-offs

- **[Draw-call & CPU overhead on large crowds]** → Mitigated by caching all sculpted `BufferGeometry` and `MeshStandardMaterial` instances at module scope, keeping each attachment under ~120 triangles, and preserving `MAX_GLB_CROWD_MEMBERS = 18` with instanced fallback for overflow.
- **[Bone coordinate orientation differences across clips]** → Mitigated by anchoring each attachment to a metre-scaled pivot group on the target bone and verifying visual alignment in `Walk`, `Run`, and `Idle` frames on an actual rendered battle scene.
- **[Backwards compatibility with existing scripts]** → Mitigated by making `wardrobe` entirely optional in `CrowdSchema` and keeping legacy `props` / `colors` / `behavior` fields working identically.
