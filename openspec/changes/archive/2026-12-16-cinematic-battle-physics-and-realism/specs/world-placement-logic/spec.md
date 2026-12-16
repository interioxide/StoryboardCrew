# world-placement-logic Delta Specification

## ADDED Requirements

### Requirement: Permanent ship roof and superstructure solid exclusion volumes
`worldZonesFor` (`remotion/lib/worldPlacement.ts`) SHALL register 3D solid exclusion volumes (`solidVolumes`) for permanent non-walkable vessel superstructures—including the `turtle-ship` fixed sloped plank carapace, the `atakebune` *yagura* castle deckhouse, and the `panokseon` aft *jangdae* command pavilion—transformed into world space by each prop's `(x, y, z, rotY, scale)`.

#### Scenario: Character intersecting the permanent sloped turtle-ship roof fails validation
- **WHEN** a scene places a character or `crowd` member at `(x, y, z)` inside the 3D bounding volume of a `turtle-ship`'s permanent sloped roof carapace
- **THEN** `npm run validate` fails with a blocking physics error stating that the character/crowd clips through the vessel's permanent roof/superstructure and directing the author to stage boarders on an adjacent vessel or `boarding: "gangplank"`

#### Scenario: Character standing inside the atakebune castle wall fails validation
- **WHEN** a scene places a character inside the solid `yagura` castle box of an `atakebune` instead of on its open forward/aft deck or gangplank
- **THEN** `npm run validate` fails with a blocking physics error naming the intersecting superstructure

### Requirement: Strict rotated deck-boundary physics and open-water overhang rejection
When a character or `crowd` member stands over open water (`water.layout === "full"` or inside the water zone of `ocean-front` / `river-bank` / `horizon`), `validateWorldPlacement` and `checkScriptJson` SHALL transform the character's XZ position (and every `crowd` member's computed `(wx, wz)` position) into the local rotated frame of every nearby vessel's walkable deck or `boarding: "gangplank"` and SHALL hard-fail if any character or crowd member falls outside the walkable deck footprint (overhanging open water) OR sits below `deckY - 0.35`.

#### Scenario: Character overhanging off a tapered ship edge over open water fails validation
- **WHEN** a scene places a character at the outer edge of a ship hull outside `[-deckHalfX, deckHalfX] × [-deckHalfZ, deckHalfZ]` over `water.layout: "full"` with no gangplank covering that point
- **THEN** `npm run validate` fails with a blocking physics error explaining that the character overhangs open water outside the vessel's walkable deck

#### Scenario: Crowd members auto-ground cleanly onto rotated ship decks at render time
- **WHEN** a valid `crowd` block is placed on a rotated `panokseon` or `atakebune` walkable deck
- **THEN** `Crowd3D` seats every member at `deckSupportAt(decks, wx, wz)` with zero members submerged below the deck surface or overhanging into water
