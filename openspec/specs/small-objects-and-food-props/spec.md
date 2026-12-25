# small-objects-and-food-props Specification

## Purpose

Provides a deterministic, multi-part procedural 3D kit for foods, utensils, cookware, and small tabletop objects with grounded bases, close-up detail, automatic tabletop seating, and seamless CC0 `.glb` catalog fallback.

## Requirements

### Requirement: Procedural multi-part food and culinary shapes
The 3D renderer SHALL provide deterministic, multi-part procedural shapes for common foods (including curved fruit/bananas, mounded rice/grains, sliced or whole loaves, pastries/cookies, plated meals, and sauce bowls) that render recognizable silhouettes without requiring manual primitive assembly.

#### Scenario: Curved fruit renders with natural bend and stem
- **WHEN** a `setPiece` part specifies a curved fruit food shape (such as a banana or banana bunch) in a 3D scene
- **THEN** the renderer draws a curved, tapered silhouette with stem and tip details rather than a straight pill or capsule

#### Scenario: Plated meal combines rimmed dish and food components
- **WHEN** a `setPiece` specifies a plated meal or food bowl shape
- **THEN** the renderer composes the vessel rim, interior food mound, and distinct food pieces deterministically from the scene seed and color parameters

### Requirement: Procedural multi-part utensil and small-tool shapes
The 3D renderer SHALL provide deterministic procedural shapes for common dining utensils, kitchenware, and lab/craft small objects (including spoon, fork, knife, ladle, mortar and pestle, chopsticks, lidded cooking pot, handled mug/cup, labeled bottle with internal liquid and cap, woven tray/basket, and dropper vial).

#### Scenario: Utensil renders with distinct handle and working head
- **WHEN** a `setPiece` part specifies a utensil shape (such as `spoon`, `fork`, `knife`, or `ladle`)
- **THEN** the renderer builds a tapered handle joined to an anatomically recognizable bowl, tines, or blade that catches specular highlights in close-up shots

#### Scenario: Labeled bottle renders flush cap and interior liquid
- **WHEN** a `setPiece` part specifies a labeled bottle or dropper vial shape
- **THEN** the renderer renders the glass body, proportional mid-body label band, interior liquid volume, and a cap or dropper bulb seated flush on the bottle neck

### Requirement: Grounded origins and automatic tabletop seating
All newly introduced food, utensil, cookware, and small-object shapes SHALL use a bottom-grounded local origin (`y = 0` at the resting base), and the `setPieces` renderer MUST automatically lift any elevated tabletop `setPiece` whose geometry dips below its supporting table, bench, desk, or shelf surface.

#### Scenario: Centered vessel placed at tabletop height rests flush on the table
- **WHEN** a `setPiece` containing centered geometry (such as a `lathe` bottle or bowl) is positioned at a supporting table's top height
- **THEN** the renderer automatically lifts the piece so its lowest geometry rests flush on the supporting tabletop without submerging through the slab

#### Scenario: Ceiling lamps and floor furniture are not altered by tabletop seating
- **WHEN** a scene includes overhead hanging lamps or floor-standing tables and chairs
- **THEN** automatic tabletop seating leaves their vertical positions unchanged

### Requirement: Semantic CC0 GLB auto-upgrade for small objects
The 3D renderer SHALL support optional semantic auto-upgrade of food, utensil, and small-object shapes against `assets/models/catalog.json`, rendering a normalized CC0 `.glb` model when a matching entry exists and falling back to the procedural builder otherwise with zero network calls.

#### Scenario: Matching food or utensil GLB upgrades the procedural prop
- **WHEN** a scene places a food or utensil shape whose semantic tag matches an installed entry in `assets/models/catalog.json`
- **THEN** the renderer loads and displays the harmonized `.glb` model scaled to the requested size and grounded on its resting surface

#### Scenario: Missing GLB falls back cleanly to procedural geometry
- **WHEN** no matching `.glb` exists in `assets/models/catalog.json` for a requested food or utensil shape
- **THEN** the renderer displays the deterministic procedural 3D shape with zero errors or render stalls
