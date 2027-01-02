# Universal one-take: design

**Date:** 2026-12-31 · **Status:** approved by the owner 2026-12-31 · **Builds on:** `2026-12-30-living-world-explainer-design.md`

## 1. What we want and why

One-take videos work, but only at a river. The owner wants them for any story: "make it fully universal". Today every new kind of place needs code first, so most topics fall back to separate scenes.

**Goal:** the story decides the place. The world-director describes it in `script.json`, and it is drawn without new code.

## 2. What ties one-takes to the river today

| Part | Today | Tied to the river? |
|---|---|---|
| Camera path, views, captions, timing, review sheet | Work on any thing in the world | Hardly: the looks `river`, `bed` and `site`, and sizes taken from the river's width |
| Worker and most actions | Work at any spot in metres | No |
| Ground | One formula: two banks and a bed | Yes |
| Water | One flowing sheet with one level | Yes |
| Plants and surroundings | Placed along the banks | Yes |
| Things | 13 kinds, separate from the 49 ready-made models and the existing props | Not tied, but a short list |
| Sounds | River and flood loops, by distance from the banks | Partly |
| Scale | Metres, about 5 to 60 m across | Too narrow for a cell or a planet |

## 3. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| A | Build one place at a time | Best look per place, but never universal |
| **B** | **A general place builder (chosen)** | The biggest job; a new kind of place may look plainer at first |
| C | Fly the camera through the existing sets | Quick, but the place can't be dug, flooded or cut open |

The owner answered the recommendation of B with "make it fully universal" on 2026-12-31.

## 4. Design

### 4.1 The place is described, not picked from a list
A place is made of a few parts that combine freely:

- **Setting:** `outdoors`, `indoors` (floor, walls, openings), `inside` (within a machine, a body or the ground) or `space`.
- **Ground:** landforms added together, each with a spot and size: plain, slope, channel, basin, hill, ridge, cliff, shelf, cave.
- **Layers:** what a cut shows below, top to bottom, each with a material and thickness.
- **Water:** any number of bodies (sea, river, lake, pool), each with its own level, flow and waves.
- **Surface:** areas of grass, sand, snow, rock, mud, asphalt, concrete, tiles or wood.
- **Surroundings:** what fills the distance, such as trees, houses, tall buildings, mountains, stars or nothing.
- **Scale:** how much one unit is, from a cell to a planet. Camera distances, speeds and clearances follow it.

The river becomes one such description. Bridge scripts keep working, and the approved bridge video must look the same.

### 4.2 Any object
A thing comes from one of these, tried in this order:
1. the 13 kinds one-takes already have,
2. a ready-made model from `docs/MODEL_CATALOG.md`, including its moving parts and cuts,
3. an existing 3D prop or vehicle,
4. a **built shape**: the world-director puts it together from simple solids (boxes, rods, tubes, domes, plates, extruded outlines) with real materials.

The fourth means a missing object no longer blocks a story. Built shapes are simpler than real models, so the owner is told when a *main* subject would be one.

People stay the 3D figure, with clothes, hats and tools for different jobs and eras. The drawn 2D characters are flat, so a camera that goes round them would show it; they stay in separate scenes.

### 4.3 Any change
New actions, all lasting like the current ones:
- **Movement:** move, turn, lift, sink, open, close.
- **Shape and matter:** grow, shrink, split, melt, freeze, burn, change colour.
- **Nature:** wave, shake, wind, snow, smoke, lava.
- **Flow:** spread or stream along a path (heat, blood, current, data, crowds).
- **Machines:** run, stop, and take apart a ready-made model.

As now, these are planned movements that look right, not a physics simulation.

### 4.4 Stories that travel
A world may have several **stations**, each with its own place. The camera goes from one to the next in the same shot by travelling along a route, diving into the ground, passing through a door or cloud, or shrinking into an object. Years pass in place: light, buildings and people change while the camera moves. This is what makes history stories and cause-and-effect across distances possible.

### 4.5 Camera, sound and checks
- A stop may look at any thing, water body, landform or station. The camera stays out of walls and ground.
- Sound loops belong to what makes them (sea, traffic, fire, machine, crowd, room), and grow quieter with distance. New sounds are free, logged in `assets/LICENSES.csv` and stored locally.
- `validate` checks any place: things rest on something, nothing sits inside something else, people stay out of danger, and stops can see their subject.
- All style values stay in the style bibles.

### 4.6 `/make-video`
- **"How should the camera move?" is asked for every 9:16 video**, with all three options.
- The recommendation is still judged from the story. One-take is always possible, but not always recommended: stories carried by faces and conversations are usually better in separate scenes, and the question says so in one line.
- `world-places` changes from a list of places to what the builder can do, so roles still know its limits.

## 5. Steps

Each step is its own OpenSpec change on `dev`, ends with a rendered sample for the owner to approve, and is useful on its own.

| Step | Builds | Sample |
|---|---|---|
| 1. Any land and water | Landforms, layers, water bodies, surfaces, surroundings; wave, shake and lift | A tsunami, from the sea floor to the coast |
| 2. Any object | Ready-made models, props and built shapes in the world; dressed people | A city street with its pipes and tunnel |
| 3. Any change | The rest of 4.3 | A volcano eruption |
| 4. Any setting and scale | Indoors, inside, space | Inside a working heart or engine |
| 5. Stories that travel | Stations and passages | A short history story over several places |
| 6. Open to all | The camera question for every 9:16 video, role instructions, three test stories on unlike topics | Three review sheets |

After each step `/make-video` offers one-take for the stories that step makes possible. The owner doesn't wait for step 6 to use them.

## 6. Limits and what would make it fail

**Not in this work:** 16:9 one-takes, exact physics, drawn 2D characters in one-takes, lifelike human faces, changes to separate-scene videos.

**Constraints:** free and open source only, CPU only, no network while rendering, same result on every render.

**It fails if**
- new places look like the river with other colours,
- the grey-box look returns because objects are too plain,
- the bridge video changes,
- rendering gets much slower. Each step measures its sample against the bridge video; above twice its time per second of video, it is made faster before approval.

**Biggest risks:** looks (many places from one builder can look alike) and render time (rich models in one lasting world). That is why every step ends with a sample, and why the look is checked in stills before a full render.

## 7. My calls, for the owner to check
- The tsunami's wave and lifting sea floor move into step 1, because the first sample needs them.
- One-takes stay vertical only.
- When a main subject has to be a built shape, `/make-video` asks before going on. For small objects it doesn't.
- The one-take length stays about 40 seconds (125 words).

## 8. Update, 2027-01-02 (approved; 16:9 and one shot through places are done and used by `/make-video`)

The owner asked for one-takes in every story, in 9:16 and 16:9, indoors and outdoors. This would replace "16:9 one-takes" under *Not in this work*, "One-takes stay vertical only" in section 7, and the order in section 5.

**What was missed before.** Approach C (fly through the existing sets) was turned down because those sets can't be dug, flooded or cut open. Most stories don't need that. The existing sets already have rooms, streets, vehicles, space, crowds, animals and 3D people who act and talk, in both screen shapes, and `continuesShot` already plays scenes of the *same* place as one unbroken shot. What is missing is a way to carry the shot from one place into the next.

So there are two kinds of one-take, and the story decides which:

- **Changing place** (built): one place that is dug, flooded, broken and built.
- **Through places** (new): one shot through any existing sets. In the same place it plays on. Between places the camera goes through a *passage*: a doorway, close past a wall or a back, into darkness, through cloud, or into an object. The join is hidden there, as films shot "in one take" do it.

| Step | Builds | Sample |
|---|---|---|
| 1. Any land and water | Done | Tsunami |
| 2. Wide screen | 16:9 one-takes (`one-take-landscape`) | The tsunami in 16:9 |
| 3. One shot through any places | Passages; rules that keep speed, direction, light and people going across a join; role instructions. **After this every story can be a one-take** | A short story from a street into a house, with people talking |
| 4. Any object and change in a changing place | Ready-made models, built shapes, fire, lava, growth, machines | A volcano eruption |
| 5. Changing rooms and insides | Rooms, bodies and machines that can be opened, flooded and taken apart | Inside a working heart |
| 6. Proof | Three stories on unlike topics, in both shapes | Six review sheets |

Steps 4 and 5 make one-takes richer; they are no longer needed to make one at all.
