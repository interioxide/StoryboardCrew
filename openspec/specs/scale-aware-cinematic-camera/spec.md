# scale-aware-cinematic-camera Specification

## Purpose

Automatically adapts 3D camera distance, elevation, angle, and field of view when a scene contains monumental real-life-scale vessels, aircraft, or large vehicles so shots convey cinematic scale without clipping into hulls or shrinking on-board characters.

## Requirements

### Requirement: Monumental vessel establishing shot framing
The 3D camera system MUST support an `ESTAB` shot size and an optional `frameScale` mode (`"auto" | "vessel" | "characters"`), and MUST compute bounding-sphere camera distance, elevation, and hero angle so huge vessels, aircraft, or vehicles (`bounding radius ≥ 5u`) fit cinematically inside both `9:16` portrait and `16:9` landscape viewports.

#### Scenario: Establishing shot of a monumental ship frames full hull and masts
- **WHEN** a 3D scene contains a real-scale `ship`, `warship`, or `airplane` and uses `shot: "ESTAB"` or `frameScale: "vessel"` (or `WIDE`/`drone-reveal`/`hero-reveal` with no close character `followTarget`)
- **THEN** the camera automatically pulls back and elevates/tilts to a cinematic three-quarter or low-angle hero perspective that frames the full monumental vessel cleanly without cropping its masts or wings

#### Scenario: Explicit character framing stays intimate on board a huge ship
- **WHEN** a 3D scene stages characters on a real-scale `ship` deck and uses `shot: "CU"` or `"MS"` (or sets `followTarget` to a character or `frameScale: "characters"`)
- **THEN** the camera frames the characters at readable medium or close-up scale while keeping the curved deck, gunwales, sails, and ocean horizon visible around them

### Requirement: Hull-safe camera clearance on large vessels
When framing characters standing on or beside a real-life-scale vessel or large vehicle, the 3D camera MUST avoid placing the camera position inside solid hull sides, masts, or fuselages by nudging camera elevation and lateral offset to a clear deck-rail or exterior sightline.

#### Scenario: On-board character shot clears ship gunwales and masts
- **WHEN** a character stands on the waist deck of a real-scale `ship` and the camera performs an orbit, dolly, or medium shot aimed at that character
- **THEN** the camera remains clear of the ship's outer hull walls and mainmast so the character is never blocked by vessel geometry
