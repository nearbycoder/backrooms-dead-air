# How the world is built

[Play](https://nearbycoder.github.io/backrooms-dead-air/) · [Project overview](../README.md) · [Build instructions](build.md)

## Space and variety

World coordinates are in meters. A run seed addresses a grid of 24 m sections. The map generator only needs a coordinate and the seed to describe a room. Backtracking reproduces the architecture, including the orientation of the door you just ran through. Marks, missing tapes and other changes live in the run state.

The first few sections keep the palette of the entry hall. Beyond them, [district assignment](../src/world/distribution.ts) uses a jittered Voronoi field, with occasional incursions from a different district. Alongside ordinary rooms are linked groups, including a bath complex, and eight landmarks each spanning a 3 × 3 block. Each landmark has a single master reel. A working lift can connect distant parts of the map.

| District | Architecture | Landmark |
| --- | --- | --- |
| The Threshold | Yellow paper, dropped ceilings, stacks of furniture | The Inversion |
| Habitable Zone | Car parks and industrial storage | The Flyover |
| Pipe Dreams | Service walks, tanks and pipes | Boiler Nine |
| The Empty Office | Desk islands, meeting rooms and files | The Exchange |
| The Grand Meridian | Hotel corridors and balconies | The Inner Court |
| The Poolrooms | Drained halls, showers and flooded tile | The Rain Cathedral |
| West Court | Shuttered shops and arcades | The Final Showing |
| Quiet Hours | Empty streets under a false night sky | Stillwater |

![A hotel atrium with stairs and balconies, captured in the game](../public/media/hotel.webp)

### What counts as one design

The [plan builders](../src/world/annex/plans.ts) use 32 architectural families. Parameters change circulation, wall spans, columns, levels and openings. A separate pass adds the local finishes, lighting and furniture. A family recurs. A floor plan only enters the set of 2,048 once.

1. Build a candidate before furnishing it. Ignore the shared boundary that lets adjacent sections connect.
2. Use the collision code to sample head-to-foot clearance across the central 21 m on a 32 × 32 grid. Generate all eight rotations and reflections of this mask.
3. Reject very empty or crowded plans. Reject a duplicate at the coarser 8 × 8 scale, too.
4. Compare against every earlier accepted mask. Require at least 62 changed cells and a Sørensen–Dice similarity of at most 0.75, even in the closest orientation.
5. Record the accepted seed offsets. Regenerate this set in the [library tests](../tests/library.test.ts) so accidental changes to the geometry can fail the build checks.

See [curation](../tools/curate.ts) and [floor plan comparisons](../tools/floorprints.ts). The count excludes every store, outdoor space, landmark piece, color change, rotated placement and dressed copy. The game deliberately revisits familiar designs in distant neighborhoods. A permutation distributes the 256 accepted plans per district in two dimensions. It prevents the same accepted plan recurring within a sliding 16 × 16 neighborhood. [Distribution tests](../tests/distribution.test.ts) cover long axis walks and boundaries between neighborhoods.

The sketchbook in the tape log reconstructs the plans the player has found. The separate browser record contains only catalogue numbers. Erasing the current run removes the location, inventory, photographs, marks and active pursuit.

### Doors and movement

The first door is a hinged panel between two rooms in the same scene. The store and the first hall meet at the same floor seam. The panel and its solid rotate about one hinge. The player can look back, stand in the jamb or return to the store. The closer yields if the player comes back during the swing. Once the door latches, the maze can reuse the space behind it. A three-section detour keeps the surrounding rooms connected. See [the opening](../src/game/stockroom.ts) and [the entrance test](../tests/stockroom.mjs).

[The eight destinations](../src/world/outside/destinations.ts) are separate 72 m scenes. They include a filling station, a lighthouse, a winter railway stop, a farm, a rooftop transmitter, a ballpark, a woodland camp and a town square. Each has a photograph, a return opening and its own weather or ambience.

Each [elevator](../src/game/lift.ts) uses a lit car and a pair of sliding leaves. Walking across the sill keeps the eye, speed and flashlight aligned with the car. The sensor reopens the doors if someone turns back. The previous landing stays in memory until the new one is ready. If the download fails, the doors reopen on the original floor. Pausing or quitting in the car preserves the save on the landing. A landing can also have an outside door. Its view stays attached to the landing as the passenger moves. [A test ride](../tests/platform.mjs) looks through both doors, runs across a narrow landing onto a winter station platform and returns.

[Sound travels through openings](../src/game/acoustics.ts). The staff door uses the angle of the solid leaf. The elevator uses the width of the gap between its panels. The listener hears a share of the neighboring space according to distance, occlusion and direction. The mixer keeps oscillators running through the crossing. [Audio tests](../tests/audio.mjs) measure the fluorescent hum in the left and right channels. Collecting the district tape silences the television static.

After the last payphone call, the service elevator returns to the first hall. The staff door can now swing into the shop. Its original hinge and the same two floors serve both directions. The last scene waits for the player to walk to the counter. The front door has a separate hinge and opens onto the pavement in the eight-reel ending. See [the return test](../tests/return.mjs) and [both routes](../tests/explore.mjs).

Before a doorway can be placed, its frame, return landing and first stride are checked against the local solid geometry. During play, a second camera shows the destination from the transformed eye position. The [crossing code](../src/game/crossings.ts) intersects each stride with the opening. The view and the player use the same transform for position, velocity and direction. Near the frame, a camera matched to the player's field of view projects the destination into the opening with its own shadows, flashlight and atmospheric scattering. The rooms exchange places in the renderer in the crossing frame. The departure room stays available for an immediate look back. The [doorway test](../tests/sills.mjs) compares the two sides 0.16 mm apart.

The default receiver points straight at a target. The optional [passage guide](../src/game/receiver.ts) searches the section graph, then works backward from an opening or target on a finer walkability field. This second pass respects interior solids and avoids accidental exits through unrelated doors.

## Lighting and performance

The design follows [Building Afterlight with Astra](https://developers.openai.com/blog/building-afterlight-with-astra). The arrangement of rooms, transport code and shaders are specific to this game. The base renderer is Three.js with WebGL 2. The optional output stage handles extended highlights.

- The [C++ tracer](../tools/bake/tracer.cpp) walks a bounding volume hierarchy on the CPU. It traces diffuse paths against simplified materials and geometry. Production maps use 768 samples per lightmap point and up to five bounces. Joined spaces can contribute neighboring geometry and lights.
- Each lossless WebP packs separate direct and indirect atlases, a sun visibility channel and a 16 × 6 × 16 grid of probes for objects without mapped surfaces. The shader and the baker share the [atlas packer](../src/world/room.ts). Press **G** to compare with the exposure held briefly constant.
- The staff door changes the light on both sides. The [door baker](../tools/bake/swing.ts) traces the joined rooms with the door shut and at six additional angles in each direction. It keeps only the 8 × 8 blocks with a measurable change, including the light probes. The [shader](../src/engine/shaders/hinge.glsl) interpolates between nearby angles in linear light as the solid panel moves. The [browser check](../tests/swing.mjs) holds the camera, exposure and panel still to measure the changing direct and bounced light. Missing patches leave the base lightmaps intact.
- Sunlight uses cached directional shadow maps, with a local pass for motion. The flashlight has its own color and depth view. The [bounce shader](../src/engine/shaders/bounce.frag) reconstructs lit patches, checks for blockers and estimates one bounce on a moving 12 × 8 × 12 grid. Volumetric light and motes make the cone visible.
- The [surface shader](../src/engine/shaders/room.frag) combines the material scans with geometric wear, relief, grout and Fresnel reflections. Cubemap probes approximate reflections on walls. Mirrored views cover up to two floor or water heights. Moving floats, drips and footsteps disturb the water.
- Larger pieces of broken tile are modeled directly. The fine rubble field in the drained baths represents 2.4 million candidate fragments. Projected size, distance and the GPU budget select a small subset to draw.
- Exposure, ambient occlusion, bloom and camera effects are composited in [the optics pass](../src/engine/optics.ts). The renderer uses float targets where supported. The optional [WebGPU presentation stage](../src/engine/display.ts) checks for extended output and falls back to the standard canvas if it fails. See [extended canvas tone mapping](https://developer.mozilla.org/en-US/docs/Web/API/GPUCanvasContext/configure).

The renderer checks the depth of solid geometry before shading dense interiors above 2.45 million pixels. The mirror camera clips at the reflecting plane. Above 1.4 million pixels, light shafts and ambient occlusion share a half-resolution buffer with depth-aware reconstruction. The scene, material response and lens pass stay at the dimensions shown in Settings.

### GPU quality

The pixel counts below cap the main view. The mirror scale is a fraction of each view dimension. Some passes only run when the surface or light is visible.

| Preset | Pixel ceiling | Planar reflection | Flashlight bounce samples | Base sun shadow size |
| --- | ---: | ---: | ---: | ---: |
| Phone | 350,000 | Off | 0 | 512 |
| Low | 680,000 | 28% | 0 | 768 |
| Balanced | 1,350,000 | 42% | 16 | 1,024 |
| High | 2,400,000 | 56% | 32 | 1,536 |
| Ultra | 4,600,000 | 75% | 48 | 2,048 |
| Native | Display | 100% | 64 | 3,072 |

All presets keep baked lighting, a direct flashlight and the same map and encounter rules. [Auto](../src/engine/quality.ts) watches frame times, ignores isolated stalls and waits before trying an expensive tier again. It can reduce internal resolution below Phone under load. Native is selected manually. It respects the device’s maximum texture dimensions.

Geometry loads by prop family or page. A worker assembles material batches and spatial groups. [Streaming](../src/game/stream.ts) keeps nearby rooms, retries interrupted transfers and holds the player at the last safe point if the next room is missing. The simulation pauses during a blocking transfer. The live map cache has a separate limit from the player’s persistent list of visited sections.

### Ways to check the result

[Door tests](../tests/doors.mjs) compare frames separated by ten micrometers at a seam, with fixed exposure and grain turned off. They run in both directions with and without the flashlight. [Lighting tests](../tests/lighting.mjs) compare light contributions. [The bake test](../tests/lightmaps.test.ts) verifies the release matches the source geometry, lamp positions, tracer and atlas dimensions. The [streaming test](../tests/stream.mjs) renders a long walk under WebGL. The separate [endurance test](../tests/endurance.ts) follows an accelerated route with the actual movement and collision code. Its duration estimate uses the normal 2.54 m/s walking speed.
