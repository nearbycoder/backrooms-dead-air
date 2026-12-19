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

### Rendering long walks

A 32-bit coordinate near 24 km has almost 2 mm between representable positions. From very close to a wall, a tiny turn could displace its edge by several pixels. The map, collision system and saves use JavaScript's double precision. Just before submitting geometry to WebGL, the [renderer shifts the view](../src/engine/origin.ts) to a nearby origin on a 96 m grid. This keeps both horizontal coordinates of the camera within 48 m of zero.

Shadow projections, reflection probes, water ripples, dust, hand-drawn marks and footprints use that same frame. Each live view through a doorway has its own origin. The renderer restores the full coordinates before the next interaction. The [distance test](../tests/origin.mjs) measures the difference in the displayed image after translating a scene and its camera by 30.72 km.

### What counts as one design

The [plan builders](../src/world/annex/plans.ts) use 32 architectural families. Parameters change circulation, wall spans, columns, levels and openings. A separate pass adds the local finishes, lighting and furniture. A family recurs. A floor plan only enters the set of 2,048 once.

1. Build a candidate before furnishing it. Ignore the shared boundary that lets adjacent sections connect.
2. Use the collision code to sample head-to-foot clearance across the central 21 m on a 32 × 32 grid. Generate all eight rotations and reflections of this mask.
3. Reject very empty or crowded plans. Reject a duplicate at the coarser 8 × 8 scale, too.
4. Compare against every earlier accepted mask. Require at least 62 changed cells and a Sørensen–Dice similarity of at most 0.75, even in the closest orientation.
5. Record the accepted seed offsets. Regenerate this set in the [library tests](../tests/library.test.ts) so accidental changes to the geometry can fail the build checks.

See [curation](../tools/curate.ts) and [floor plan comparisons](../tools/floorprints.ts). The count excludes every store, outdoor space, landmark piece, color change, rotated placement and dressed copy. The game deliberately revisits familiar designs in distant neighborhoods. A permutation distributes the 256 accepted plans per district in two dimensions. It prevents the same accepted plan recurring within a sliding 16 × 16 neighborhood. [Distribution tests](../tests/distribution.test.ts) cover long axis walks and boundaries between neighborhoods.

The sketchbook in the tape log reconstructs the plans the player has found. It stores catalogue numbers locally. Erasing the current run removes the location, inventory, eight outdoor photographs, marks and active pursuit.

### Channel 09

Each district has [eight moving scenes](../src/world/channel). Examples include a row of traffic lights in the parking garage, a miniature model of the chair column and a bowling lane where the pins keep falling without a ball. Each one occupies a surveyed opening in an existing floor plan. The extra props, motion and sound add no entries to the plan count.

Open the tape log and select **Channel 09 → Track Channel 09**. The [tuner](../src/game/channel-guide.ts) searches for an unrecorded scene in nearby neighborhoods. From inside the room, center the movement, step back if needed and hold the camera steady. Walls block the shot. Recording all eight scenes in one district unlocks a call that can be played again from the album.

[The recorder](../src/game/filming.ts) copies one frame from the actual game at the end of a successful exposure. The image keeps the player's angle, aspect ratio, lighting and moment in the movement. The game saves frame numbers in local storage and JPEGs with a long side of up to 640 pixels in IndexedDB. The album survives death. The browser can keep the numbers if it runs out of room for pictures. No pictures are uploaded.

### Doors and movement

The first door is a hinged panel between two rooms in the same scene. The store and the first hall meet at the same floor seam. The panel and its solid rotate about one hinge. The player can look back, stand in the jamb or return to the store. The closer yields if the player comes back during the swing. Once the door latches, the maze can reuse the space behind it. A three-section detour keeps the surrounding rooms connected. See [the opening](../src/game/stockroom.ts) and [the entrance test](../tests/stockroom.mjs).

[The eight destinations](../src/world/outside/destinations.ts) are separate 72 m scenes. They include a filling station, a lighthouse, a winter railway stop, a farm, a rooftop transmitter, a ballpark, a woodland camp and a town square. Each has a photograph, a return opening and its own weather or ambience.

Each [elevator](../src/game/lift.ts) uses a lit car and a pair of sliding leaves. Walking across the sill keeps the eye, speed and flashlight aligned with the car. The sensor reopens the doors if someone turns back. On the [three escalator landings](../tests/mezzanine.mjs), the car and the mall use different floor heights. The crossing shifts the feet, smoothed eye position and destination camera by the same vertical distance. The previous landing stays in memory until the new one is ready. If the download fails, the doors reopen on the original floor. Pausing or quitting in the car preserves the save on the landing. A landing can also have an outside door. Its view stays attached to the landing as the passenger moves. [A test ride](../tests/platform.mjs) looks through both doors, runs across a narrow landing onto a winter station platform and returns.

[Sound travels through openings](../src/game/acoustics.ts). The staff door uses the angle of the solid leaf. The elevator uses the width of the gap between its panels. The listener hears a share of the neighboring space according to distance, occlusion and direction. The mixer keeps oscillators running through the crossing. [Audio tests](../tests/audio.mjs) measure the fluorescent hum in the left and right channels. Collecting the district tape silences the television static.

After the last payphone call, the service elevator returns to the first hall. The staff door can now swing into the shop. Its original hinge and the same two floors serve both directions. The last scene waits for the player to walk to the counter. The front door has a separate hinge and opens onto the pavement in the eight-reel ending. See [the return test](../tests/return.mjs) and [both routes](../tests/explore.mjs).

Before a doorway can be placed, its frame, return landing and first stride are checked against the local solid geometry. During play, a second camera shows the destination from the transformed eye position. The [crossing code](../src/game/crossings.ts) intersects each stride with the opening. The view and the player use the same transform for position, velocity and direction. Near the frame, a camera matched to the player's field of view projects the destination into the opening with its own shadows, flashlight and atmospheric scattering. The rooms exchange places in the renderer in the crossing frame. The departure room stays available for an immediate look back. The [doorway test](../tests/sills.mjs) compares the two sides 0.16 mm apart.

The [doorway renderer](../src/engine/doorway.ts) draws the opening before the wall behind it. Within 3.1 m of the frame it projects the destination's light volume, local sunlight shadows and wet reflections from the moving eye. A smaller rectangle limits the work to the part of the view the door can reveal. It leaves extra space for water ripples, reflection blur and contact shadows. The [comparison test](../tests/aperture.mjs) also checks views where a corner has gone behind the camera.

The default receiver points straight at a target. The optional [passage guide](../src/game/receiver.ts) searches the section graph, then works backward from an opening or target on a finer walkability field. This second pass respects interior solids and avoids accidental exits through unrelated doors.

## Lighting and performance

The design follows [Building Afterlight with Astra](https://developers.openai.com/blog/building-afterlight-with-astra). The arrangement of rooms, transport code and shaders are specific to this game. The base renderer is Three.js with WebGL 2. The optional output stage handles extended highlights.

### What is baked

- The [C++ tracer](../tools/bake/tracer.cpp) walks a bounding volume hierarchy on the CPU. It traces diffuse paths against simplified material colors, room geometry and [prop silhouettes](../tools/bake/shapes.ts). Release maps use 768 samples per point and up to five bounces. Joined spaces can contribute neighboring geometry and lights.
- Each of the 2,266 room and location maps stores four 512-pixel-wide planes in a lossless WebP. The first two hold the direct and indirect irradiance, with sunlight visibility and near-surface occlusion in alpha. The next stores the rate at which each light component changes as a surface tilts along its two tangent axes. The last holds bit masks for individual light fixtures. The [shader](../src/engine/shaders/transport.glsl) can respond to a bump in the plaster and suppress a ceiling light's highlight behind a wall. The shader and baker share the [atlas packer](../src/world/room.ts).
- The lower strip holds a 16 × 6 × 16 grid. Each point carries direct and bounced light from six directions. Models without surface charts, including moving furniture and hunters, sample it using their orientation and position. **G** switches off bounced lighting and briefly holds exposure for comparison.
- [Compact maps](../tools/bake/compact.ts) use the full grid and full-size color planes. Reducing the directional and visibility layers brings the atlas width down to 1,280 pixels. This saves 37.5% of decoded lightmap memory. Each direct and indirect color channel stays within one 8-bit step of the original. Lamp visibility bits are voted independently.
- For the 2,248 sections with ordinary doorways, [a second integration](../tools/bake/passages.cpp) measures how much of each surface’s hemisphere is visible through the nearest opening. Two aperture widths are traced with 30 directions each. [The game](../src/engine/passages.ts) matches the open lanes in both sections after rotation, reads the color of the neighboring light probes and applies the measured transfer to the walls and floor. Closed lanes contribute nothing. On Phone, Low or a slow connection, a short cone clipped by the first partition approximates the light. The detailed map fades in on nearby sections using full assets. Neither version adds a draw call.
- The [exterior solver](../tools/bake/exits.cpp) measures the light coming back through each of the eight outdoor doors with 168 sample positions and 2,048 paths per position. It records direct sky, indirect light and visibility of the sun separately. The [room shader](../src/engine/shaders/exits.glsl) integrates the opening against each surface normal. At the ballpark the sunset can reach across a long hall. At the farm the sun is behind the wall, so the colors of the ground and sky matter more.
- The receiving hallway varies by seed. When a section loads, [the engine](../src/engine/exit-light.ts) casts parallel sun rays through a 96 × 114 grid to the first solid on the indoor side. A wall can catch the light and shadow the floor behind it. Haze and dust use that projection too. If the same texture slot is needed for conifer needles, the center ray limits the beam. [The test](../tests/exit-light.mjs) switches off each contribution in turn.
- The [door baker](../tools/bake/swing.ts) traces the joined shop and hall with the door shut and at six additional angles in each direction. It saves 8 × 8 blocks where the light changes, including the probe values. The [hinge shader](../src/engine/shaders/hinge.glsl) interpolates between neighboring angles in linear light as the solid panel moves. Missing patches leave the base maps intact. [A browser test](../tests/swing.mjs) holds the camera, exposure and panel still to isolate each contribution.

### What moves

- Sunlight uses a cached view along the sun direction and a local view for nearby movement. Both projections stay aligned with the shadow texels. On High and above, [the solar filter](../src/engine/shaders/penumbra.glsl) estimates the separation between a blocker and its receiver using 13 depth samples. A tilted plane cannot widen its own shadow. Where light and shadow meet, the filter integrates the solar disk over a patch up to five texels across. The [penumbra test](../tests/solar.mjs) measures edge width at three separations and checks the effect on the checkout floor and the drained hall.
- On Balanced and above, [ceiling fixtures](../src/engine/fixture-shadows.ts) also cast moving shadows. Each light has a view of nearby casters. The shader uses coverage and two depth moments to widen a shadow as the caster moves away from its receiver. Static light views can be reused. The [shadow test](../tests/fixture-shadows.mjs) moves a hunter and a carousel, then checks the restored frames.
- On Balanced and above, [the air volume](../src/engine/air.ts) reads all six faces of the baked light probes and the staff door corrections. It combines up to nine adjacent rooms into ten one-meter slices and interpolates between them in world space. [A ray through the volume](../src/engine/shaders/optics.frag) picks up the local light color as the air attenuates more distant surfaces. [The skylight pattern](../src/engine/shaders/skylight.glsl) filters the light on the marble, the shafts and individual dust particles. The tracer evaluates the same design during the bake.
- Each hunter carries its own [self-shadow samples](../src/engine/hunter-light.ts). Blender traces 192 rays per vertex out to 31.2 cm on seven poses. Four sample the stride, and three cover rest, perching and attack. As the hunter moves, the renderer blends the samples to shade the folds in its coat or the gaps between its ribs. All three hunters share one 94 kB download. The [material shader](../src/engine/shaders/hunter.glsl) follows the moving mesh, so the weave in a sleeve, cracks in a porcelain mask and wet ridges on a shell stay in place as the figure turns.
- The flashlight has its own color and depth view. The [bounce shader](../src/engine/shaders/bounce.frag) reconstructs lit patches, checks for blockers and estimates one bounce on a moving 12 × 8 × 12 grid. Volumetric light and motes make the cone visible.
- The [store monitors](../src/engine/monitors.ts) take turns rendering two separate cameras. Watch the stockroom feed as you open the staff door. The two images share a texture and the [CRT shader](../src/engine/shaders/crt.glsl) adds the raster, phosphors and rolling interference. Taking a district tape starts the matching footage [on the set beside it](../src/engine/deck.ts). The mean linear color of each frame changes the illumination of nearby surfaces using the lamp’s baked visibility. The TV goes dark when the tape ends.
- [Eight cloud volumes](../tools/bake/clouds.ts) use the same sun directions as their outdoor scenes. Each voxel stores density, sunlight transmission and overhead visibility. [A sky pass](../src/engine/shaders/overcast.frag) integrates light along rays covering the hemisphere. Two views bracket the current time. Wind and camera displacement shift each view before interpolation. The sky works through doorways and mirrors, and has a procedural fallback while data is in transit.
- The farm has staggered rows of individually modeled corn. On Balanced and above, [meadow grass](../src/engine/meadow.ts) grows in the fields and near the camp, ballpark and lighthouse. Paths and building footprints exclude the roots. A metre of ground keeps its own seed as the camera moves. The [vertex shader](../src/engine/shaders/meadow.vert) bends each blade in the wind and samples the lightmap coordinates of its root. [The field test](../tests/meadow.mjs) turns away, returns to the first view and checks the rendered image.
- [Water](../tools/bake/water.mjs) uses an offline simulation of 16 refracted rays per sample over a periodic wave field. The slope of the reflecting surface and the bright caustic patterns come from the same simulation. The [shader](../src/engine/shaders/water.glsl) combines two moving scales of the field with local disturbances from footsteps, floats and drips. The pool absorbs more light along longer paths.

### Surfaces and the camera

- The [surface shader](../src/engine/shaders/room.frag) combines scanned materials with height relief, looped carpet, wallpaper seams, ceiling grids, beveled ceramic, chipped glaze and water collecting in worn patches. Larger pieces of broken tile are modeled directly. The fine rubble field represents 2.4 million candidate fragments. Projected size, distance and the GPU budget select a subset to draw.
- [Panel highlights](../src/engine/shaders/panels.glsl) integrate a rectangle over a transformed hemisphere. This models a long tube and a square diffuser with different shapes even when they have the same area. The method is [Real-Time Polygonal-Light Shading with Linearly Transformed Cosines](https://eheitzresearch.wordpress.com/415-2/) by Heitz, Dupuy, Hill and Neubelt (2016). The offline tool packs the matrix fit supplied by Three.js into a pair of byte planes in the normal array. See the [LTC license](../public/licenses/ltc.txt) and [numerical comparison](../tests/panels.mjs).
- The [reflection shader](../src/engine/shaders/environment.glsl) uses up to two cube captures with distance in alpha. It adjusts the reflection direction to the room bounds and nearby captured surfaces. Mirrored cameras cover up to two wet floor or water heights. The glaze, chipped tile, grout and puddles reflect those images with different sharpness.
- A [64 × 64 table](../tools/bake/finish.mjs) integrates the GGX microfacet response with 8,192 samples per entry. It uses the spherical-cap construction from [Dupuy and Benyoub](https://arxiv.org/pdf/2306.05044). See also [Heitz on visible normals](https://jcgt.org/published/0007/04/01/paper.pdf) and [Filament on energy compensation](https://google.github.io/filament/main/filament.html). An [independent numerical check](../tests/finish.test.ts) compares against integration over the hemisphere and tests a uniform white environment.
- [The optics pass](../src/engine/optics.ts) measures luminance and color, adjusts exposure and white balance, and combines contact shadows, light shafts, narrow and broad glare, edge filtering and film grain. The renderer uses float targets where supported. The optional [WebGPU output](../src/engine/display.ts) checks for extended highlights and falls back to the standard canvas if needed. See [extended canvas tone mapping](https://developer.mozilla.org/en-US/docs/Web/API/GPUCanvasContext/configure).

When the GPU lacks both floating-point color attachment extensions, [the color encoder](../src/engine/shaders/radiance.glsl) uses the hardware sRGB transfer to preserve shadow detail. It compresses highlights before storing the scene and expands them when sampling. Cube reflections and glare use a fixed scale so the GPU can average the light in linear space. Moving fixture shadows also use a packed representation. [Image comparisons](../tests/radiance.mjs) check seven scenes including the first corridor, the bright pool, a dark passage and the campfire.

The [light meter](../src/engine/shaders/meter.frag) saves exposure and white balance in two adjacent RGBA8 pixels. This gives it the precision to accumulate small changes between frames on high refresh rate displays. The lens shader reads the pair once per fullscreen vertex. [Response tests](../tests/exposure.mjs) compare the meter with the expected adaptation curves and check the exposure lock.

The renderer chooses a shader for windowless interiors, sunlit buildings or rooms that need water and outdoor effects. Dense interiors above 2.45 million pixels use a depth pass before shading. At 4.9 million pixels and up this extends to all interiors, including [apparently empty halls](../tests/hidden.mjs) that conceal other rooms. Filled pools calculate a refracted hit on the tiled bottom. The [water surface can therefore hide the floor](../tests/basin.mjs) in the depth pass for the main view. At these resolutions the tile and water draw calls also reuse the same vertex buffers with separate shader programs. This lets the compiler remove unused material calculations. Drained basins and reflections keep their original depth rules. The mirror camera clips at the reflecting plane. The GPU can skip empty regions of the moving shadow map. [The comparison test](../tests/secondary.mjs) switches these shader and shadow optimizations off and checks the displayed image.

Above 1.4 million pixels, one ray per 4 × 4 block samples the air up to 48 times. Neighboring rays use staggered positions. If a thin railing falls between rays, the renderer traces another ray at the railing. The result combines with ambient occlusion at half resolution. Both reconstructions use depth to separate surfaces. The scene, material response and lens pass stay at the dimensions shown in Settings. [The volume test](../tests/air.mjs) rotates and translates a hall and measures the light through the glass. [The shaft test](../tests/scattering.mjs) compares six scenes with a reference using 128 samples per ray.

### GPU quality

The pixel counts below cap the main view. The mirror scale is a fraction of each view dimension. Some passes only run when the surface or light is visible.

| Preset | Pixel ceiling | Planar reflection | Flashlight bounce samples | Base sun shadow size | Live fixture views |
| --- | ---: | ---: | ---: | ---: | ---: |
| Phone | 350,000 | Off | 0 | 512 | Off |
| Low | 680,000 | 28% | 0 | 768 | Off |
| Balanced | 1,350,000 | 42% | 16 | 1,024 | 1 × 256² |
| High | 2,400,000 | 56% | 32 | 1,536 | 2 × 384² |
| Ultra | 4,600,000 | 75% | 48 | 2,048 | 4 × 512² |
| Native | Display | 100% | 64 | 3,072 | 4 × 768² |

On desktop, setting **Native** manually enables four coverage samples when the actual color and depth formats support them and the view stays within 4,147,200 pixels. That limits extra multisample storage to about 190 MiB. Larger views use [the edge filter](../src/engine/shaders/edges.glsl) alone. It interpolates in a bounded color space before returning to linear radiance for exposure and glare. [Coverage tests](../tests/coverage.mjs) switch the buffers on and off at the same size and check the resolved image, depth effects and texture counts. [Sampling tests](../tests/sampling.mjs) compare with a 16-position reference and measure shimmer during a quarter-pixel pan.

All presets keep baked lighting, a direct flashlight and the same map and encounter rules. Phone uses a [smaller surface shader](../src/engine/shaders/phone.glsl). Phone and Low request compact textures, lightmaps and models. Auto keeps compact assets on touchscreens and when the browser reports a data saver preference. Manual settings always control the asset size.

On a slow desktop connection, Auto can open the shop with compact surface scans. It estimates throughput from the page’s existing transfers, keeps the selected geometry and lightmaps, and fetches the full scans at low priority once the game is on screen. Each texture array uploads on a separate frame. The engine keeps drawing with the original pair until both replacements are ready. A quality change cancels the pending swap.

A short [startup measurement](../src/engine/calibration.ts) times an offscreen draw, excluding shader compilation. It can lower the initial Auto tier on a slow graphics device. It never reads the adapter name or saves a score. [Auto](../src/engine/quality.ts) watches frame times, ignores isolated stalls and waits before trying an expensive tier again. It can reduce internal resolution below Phone under load. Native is selected manually. It respects the device’s maximum texture dimensions.

A [worker](../src/engine/volume.worker.ts) unpacks the water and sky data while the camera keeps moving. The largest source image is 10,368 pixels tall. Reading [a few slices at a time](../src/engine/volume.ts) keeps each temporary canvas below 1 MiB. The same decoder also works on the main thread when workers or offscreen canvases are unavailable.

Geometry loads by prop family or page. A worker assembles material batches and spatial groups. [Streaming](../src/game/stream.ts) keeps nearby rooms, retries interrupted transfers and holds the player at the last safe point if the next room is missing. The simulation pauses during a blocking transfer. The live map cache has a separate limit from the player’s persistent list of visited sections.

### Ways to check the result

[Drag the divider across six pairs of game captures](https://nearbycoder.github.io/backrooms-dead-air/lighting/) to compare bounced light, shafts in the air, stained glass, the flashlight, puddle reflections and sunlight entering through a doorway. In the game, **G** toggles bounced light while you walk.

[Door tests](../tests/doors.mjs) compare frames separated by ten micrometers at a seam, with fixed exposure and grain turned off. They run in both directions with and without the flashlight. [Lighting tests](../tests/lighting.mjs) compare light contributions. [The bake test](../tests/lightmaps.test.ts) verifies the release matches the source geometry, lamp positions, tracer and atlas dimensions. The [streaming test](../tests/stream.mjs) renders a long walk under WebGL. The separate [endurance test](../tests/endurance.ts) follows an accelerated route with the actual movement and collision code. Its duration estimate uses the normal 2.54 m/s walking speed.
