# Format Drafts

One topic per field, written before the schema was fixed. Kinds and connections here are placeholders that the field kits will define. Sizes and values are fact-sheet ids.

## Mechanical: two-ratio gearbox

```json
{
  "parts": [
    { "id": "case", "kind": "housing", "size": { "length": "caseLength", "diameter": "caseDiameter" }, "fixed": true },
    { "id": "input", "kind": "shaft", "size": { "diameter": "shaftDiameter", "length": "shaftLength" } },
    { "id": "output", "kind": "shaft", "size": { "diameter": "shaftDiameter", "length": "shaftLength" } },
    { "id": "drive1", "kind": "gear", "size": { "module": "gearModule", "width": "gearWidth" }, "values": { "teeth": "teethDrive1" }, "options": { "form": "helical" } },
    { "id": "driven1", "kind": "gear", "size": { "module": "gearModule", "width": "gearWidth" }, "values": { "teeth": "teethDriven1" }, "options": { "form": "helical" } },
    { "id": "collar", "kind": "collar", "size": { "diameter": "collarDiameter", "length": "collarLength" } }
  ],
  "connect": [
    { "kind": "bearing", "from": "case.input", "to": "input.start" },
    { "kind": "bearing", "from": "case.output", "to": "output.start" },
    { "kind": "fixed", "from": "input.axis", "to": "drive1.centre", "offset": "firstGearPosition" },
    { "kind": "bearing", "from": "output.axis", "to": "driven1.centre", "offset": "firstGearPosition" },
    { "kind": "mesh", "from": "drive1.teeth", "to": "driven1.teeth" },
    { "kind": "slider", "from": "output.axis", "to": "collar.centre", "offset": "collarPosition" }
  ],
  "drives": [{ "id": "engine", "part": "input", "action": "turn", "value": "inputSpeed" }],
  "states": [
    { "id": "neutral", "set": {} },
    { "id": "first", "set": { "collar.locks": "driven1" } }
  ]
}
```

## Electrical: one lamp on a house circuit

```json
{
  "parts": [
    { "id": "wall", "kind": "plate", "size": { "width": "wallWidth", "height": "wallHeight", "thickness": "wallThickness" }, "fixed": true },
    { "id": "panel", "kind": "supply", "values": { "voltage": "mainsVoltage", "frequency": "mainsFrequency" } },
    { "id": "breaker", "kind": "breaker", "values": { "rating": "breakerRating" } },
    { "id": "switch", "kind": "switch" },
    { "id": "lamp", "kind": "load", "values": { "power": "lampPower" } },
    { "id": "live", "kind": "wire", "ends": ["panel.live", "breaker.in"], "size": { "diameter": "wireDiameter" } },
    { "id": "switched", "kind": "wire", "ends": ["switch.out", "lamp.in"], "size": { "diameter": "wireDiameter" } }
  ],
  "connect": [
    { "kind": "mount", "from": "wall.face", "to": "panel.back", "offset": "panelAcross", "rise": "panelHeight" }
  ],
  "states": [
    { "id": "off", "set": { "switch.closed": false } },
    { "id": "on", "set": { "switch.closed": true } }
  ]
}
```

(Other mounts and wires omitted.)

## Civil: suspension bridge

```json
{
  "parts": [
    { "id": "ground", "kind": "block", "size": { "length": "groundLength", "width": "groundWidth", "height": "groundDepth" }, "fixed": true },
    { "id": "tower", "kind": "tower", "size": { "height": "towerHeight" }, "repeat": 2 },
    { "id": "deck", "kind": "beam", "size": { "length": "totalLength", "width": "deckWidth" }, "values": { "massPerLength": "deckMass" } },
    { "id": "cable", "kind": "cable", "ends": ["tower[0].saddle", "tower[1].saddle"], "size": { "sag": "cableSag", "diameter": "cableDiameter" } },
    { "id": "hanger", "kind": "hanger", "ends": ["cable.along", "deck.along"], "repeat": "hangerCount", "size": { "diameter": "hangerDiameter" } }
  ],
  "connect": [
    { "kind": "fixed", "from": "ground.top", "to": "tower.base", "offset": "mainSpan" },
    { "kind": "fixed", "from": "tower.deck", "to": "deck.middle" }
  ]
}
```

## Geology: faulted rock block

```json
{
  "parts": [
    {
      "id": "strata", "kind": "strata", "fixed": true,
      "size": { "length": "blockLength", "width": "blockWidth" },
      "items": [
        { "id": "shale", "size": { "thickness": "shaleThickness" }, "material": "shale" },
        { "id": "limestone", "size": { "thickness": "limestoneThickness" }, "material": "limestone" }
      ]
    },
    { "id": "fault", "kind": "fault", "values": { "dip": "faultDip" } }
  ],
  "connect": [{ "kind": "splits", "from": "fault.plane", "to": "strata.middle" }],
  "drives": [{ "id": "slip", "part": "fault", "action": "slide", "value": "slipDistance" }]
}
```

## What the drafts required

All four fit one format once it has these general fields. None is specific to one field.

| Field | Needed by |
| --- | --- |
| `ends`: a part that stretches between two points | wires, cables, hangers, pipes, belts |
| `values`: quantities that are not sizes, apart from `size` | teeth, voltage, mass, dip |
| `options`: named choices | gear form, dam type |
| `repeat`: copies, addressed `part[0]` | towers, hangers, storeys |
| `items`: named layers inside one part, addressed `part.item` | rock layers, battery layers, wall layers |
| `states`: named settings a scene switches on a spoken word | gear selection, switches, gates |
| `offset` and `rise` on a connection: where along a face or axis | mounts, gears on shafts |

Two behaviours also follow. A connection either places a part or only links two that are already placed. Some calculations, such as a circuit, cover the whole model at once and cannot be walked outward from a drive.
