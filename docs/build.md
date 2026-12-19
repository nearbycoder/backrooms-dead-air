# Build and test

[Project overview](../README.md) · [World and lighting](world.md)

## Quick start

The static game includes the generated data. The normal build uses Node.js and npm, with no asset service, token or game server. Development used Node.js 26 on Linux.

```sh
npm ci
npm run dev -- --port 5173 --strictPort
```

Open [the local game](http://127.0.0.1:5173/). A second terminal can run `npm test` and `npm run build`. For a local release check, run `npm run preview`. The site is the contents of `dist/`. Relative asset URLs support a GitHub Pages project subdirectory. To use another host, update the canonical, social image and source links in the HTML and About menu. Serve over HTTPS or localhost for browser features such as optional WebGPU output.

## Verifying a release

The Node tests cover placement, route continuity, encounters, portal clearances, lightmap inputs and dimensions, model data and quality budgets. The framebuffer and interaction tests use Playwright. Install Chromium once with `npx playwright install chromium`. The browser helper can also use a Chromium executable specified by `CHROME`. For the site, studies, smoke and first-run tests you can also install Playwright Firefox and WebKit and set `ENGINE=firefox` or `ENGINE=webkit`. Use a GPU for profiling. `CPU=1` is for software-rendered checks.

Run `npm run test:browser` for the browser integration suite. It starts its own isolated Vite server. You can also select cases by name, for example `npm run test:browser -- doors portals`.

With the development server running, these commands exercise individual parts of the player and renderer.

```sh
node tests/site.mjs
node tests/studies.mjs
node tests/smoke.mjs
node tests/stockroom.mjs
node tests/swing.mjs
node tests/monitors.mjs
node tests/deck.mjs
node tests/lift.mjs
node tests/platform.mjs
node tests/return.mjs
node tests/first-run.mjs
node tests/mobile.mjs
node tests/controller.mjs
node tests/graphics.mjs
node tests/staging.mjs
node tests/lighting.mjs
node tests/radiance.mjs
node tests/exposure.mjs
node tests/transport.mjs
node tests/fixture-shadows.mjs
node tests/panels.mjs
node tests/solar.mjs
node tests/secondary.mjs
node tests/hidden.mjs
node tests/basin.mjs
node tests/sampling.mjs
node tests/coverage.mjs
node tests/air.mjs
node tests/scattering.mjs
node tests/skies.mjs
node tests/volumes.mjs
node tests/meadow.mjs
node tests/doors.mjs
node tests/origin.mjs
node tests/portals.mjs
node tests/sills.mjs
node tests/aperture.mjs
node tests/exit-light.mjs
node tests/wakes.mjs
node tests/incidents.mjs
node tests/encounters.mjs
DEFEND=1 node tests/encounters.mjs
node tests/hunters.mjs
node tests/hunt.mjs
node tests/restart.mjs
node tests/recovery.mjs
node tests/resume.mjs
node tests/survey.mjs
node tests/channel.mjs
MOBILE=1 node tests/channel.mjs
node tests/audio.mjs
node tests/payphone.mjs
node tests/recordings.mjs
node tests/explore.mjs
BONUS=1 node tests/explore.mjs
```

The HDR test uses a simulated display capability with actual WebGPU readback. On Linux with a working Vulkan installation, run `VULKAN=1 node tests/hdr.mjs`. This does not measure a physical display. The touch tests emulate a phone viewport and inputs on the host GPU. The controller test injects standard Gamepad API samples in slot two and exercises menu navigation, play, a held Start button and disconnecting.

- Run `node tests/performance.mjs` to measure the quality tiers. Use `CONNECTED=9 SCENES=spill,threshold,dry,baths node tests/performance.mjs` to include seeded partitions and transfer through the open doors. To measure the last few steps of a pursuit with the flashlight on, run `SCENES=listener,attendant,spool node tests/performance.mjs`. For a single 4K pass use `W=3840 H=2160 LEVELS=5 BENCH=144 node tests/performance.mjs`.
- Run `node tests/door-performance.mjs relay innings farrow` to measure a moving flashlight and both views at three distances. The test selects a clear approach with the collision system. Use `W=3840 H=2160 LEVELS=5 DEPTHS=.26,1.7,2.3,2.94` for native 4K. The results measure a loaded location and include the time between display frames.
- Run `W=3840 H=2160 LEVEL=5 node tests/sills.mjs relay innings farrow` to compare the images immediately before and after a crossing. The default run checks all eight destinations in both directions with the flashlight off and on. The `aperture` and `exit-light` tests also take `LEVEL`, `W`, `H` and `BYTE=1`.
- Run `LEVELS=0,1,2,3,4,5 node tests/radiance.mjs` to compare the final pictures with and without floating-point color attachments across all presets. Set `W=1920 H=1080 LEVELS=3,5` to exercise the high-resolution passes. Use `BYTE=1` with the lighting, fixture-shadows, first-run, portals or resume tests to force the 8-bit path.
- Run `node tests/exposure.mjs` to verify the camera response to changing light at simulated 30, 120 and 240 Hz. This exercises the light meter separately from the speed of the display.
- Run `node tests/volumes.mjs` to compare the decoded water and cloud fields with workers enabled and blocked and check the size of the temporary canvas.
- Run `node tests/passes.mjs` to time individual render passes with WebGL timer queries. The default resolution is 3840 × 2160. The test requires the timer-query extension.
- Run `node tests/visual.mjs dry-hall,2.122,7.63,0.923,-0.167` to save a camera view. The optional arguments after the room are x, z, yaw, pitch, eye height, flashlight and bounced light. Angles are in radians.
- Run `ROOMS=256 LEVEL=3 node tests/stream.mjs` to drive a long walk through the renderer. Run `ROUTES=125 node --import tsx --test tests/receiver.test.ts` to walk between objectives across many seeds.
- Run `node tests/origin.mjs` to compare the same four views and camera motions near the start and 30.72 km away. It also steps across a change in rendering coordinates and back on Phone and High. Use `DISTANT=1 node tests/portals.mjs` to enter and leave all eight outdoor areas from the distant location. The `LEVEL=0 FAIL=1` options exercise compact assets and the retry path for a failed download.
- Run `node tests/journey.mjs` to test a whole trip through the game loop on a fixed map. The pilot follows the radio with simulated movement and look controls. It lives with the normal hunters and collision rules. Use `BONUS=1 LEVEL=3 node tests/journey.mjs` for the eight master reels and the street ending. Rendering samples every ninth simulation tick by default, so this measures gameplay and streaming, not frame rate.
- Run `node tests/atlas.mjs` to capture two interior views of every accepted plan. Set `DOORWAYS=1` to inspect two entrances instead. `FIRST` and `END` select a half-open range. Use `STRIDE=32` to revisit the same architectural family in each set. Images and statistics go to `.work/`. These views intentionally omit adjacent sections. Very dark entrances also get a second exposure with the flashlight on to check that the player can see the way through.
- Run `FULL_DECODE=1 npm test` to decode every release lightmap, regenerate each compact layout in memory and compare all its pixels. The regular tests check all digests and dimensions and decode a sample of the compact maps.
- Run `CHANNEL_RUNS=10 node --import tsx --test tests/channel.test.ts` to walk to all 64 Channel 09 subjects on each of ten map seeds. Use `COMPLETE=1 npm run test:browser -- channel` to capture all scenes on desktop and touch layouts and test the saved pictures and calls.
- Run `THROTTLE=10 node tests/startup.mjs` after a build to simulate a cold launch at 10 Mbit/s with 70 ms of latency. The startup, stream and atlas tests start isolated local servers as needed.
- `SITE=https://nearbycoder.github.io/backrooms-dead-air/ node tests/site.mjs` checks the public URL. The studies, smoke, mobile, first-run and startup tests accept the same override. The first-run test follows the radio using ordinary keyboard input, collects and plays a tape, reloads the page and checks the saved game. Deeper tests use development hooks that are excluded from the production bundle.

## Rebuilding the assets

These steps are optional. Keep the existing files for projects that only change controls, sound or UI.

### Geometry and navigation

[The Blender script](../tools/models/library.py) builds 64 variants for each of 64 prop families. Of the 4,096 meshes, 3,776 also have compact versions. It exports indexed mesh pages and lower-detail alternatives. [The store packer](../tools/shop.ts) assembles just the models needed at startup. Development used Blender 4.5 in background mode.

```sh
npm run models
npm run shop
node tools/models/sprig.mjs
```

Pass a family to rebuild just those meshes, for example `npm run models -- chair`. The `--compact` argument limits the run to compact meshes. Set `BLEND_SAMPLE=1` to also save the sample collection in `.work/props.blend`. Create `.work/` first when starting from a fresh checkout.

If the plan grammar changes, `npm run curate` searches for the accepted set of seed offsets and rewrites the variants file. This can change many downstream sections. If those plans or their dressing change, use `npm run stages` to select sites for the moving scenes. Review these locations in the renderer. After changing room geometry, run `npm run catalog` to refresh target positions, signs and portal masks. Then bake the lighting and run the tests.

### Hunter lighting

Run `npm run bake:hunters` after changing a [hunter mesh](../src/engine/hunter-rig.ts), its reference poses or the [visibility calculation](../tools/bake/contact.py). This uses Blender in background mode and writes the three sets of lighting samples to `src/engine/data/hunters.bin`. Set `BLENDER` to override the executable. The room lightmaps are independent of this step.

The [rig test](../tests/hunter-light.test.ts) checks the bake against a digest of the posed meshes and checks texture coordinates throughout a stride. With the development server running, `node tests/hunters.mjs` compares each flashlight shadow with the corresponding solid mesh and isolates the contribution from the baked visibility on Phone and High.

### Light transport

The offline tool requires a C++20 compiler with OpenMP. It compiles the tracer locally and writes lossless atlases to `public/light/`. Set `CXX` to override the compiler. The uncompressed intermediates live in `.work/bake/`.

```sh
OMP_NUM_THREADS=12 npm run bake -- dry-hall works-yard
OMP_NUM_THREADS=12 npm run bake
```

The first command targets specific rooms. The second checks the full library. A digest of the tracer and scene input skips up-to-date maps. Rebuilding everything takes hours on a multicore CPU. The script compiles the tracer only when a scene needs it. Each process reuses one temporary room file and one raw atlas, saving about 6.4 GB of intermediate files on a full run. Door poses have a separate cache so they can be reused after an interruption. A preview can use smaller `SPP` and `BOUNCES` with `FORCE=1`. Run a normal bake again to restore release quality before committing.

Use `npm run bake -- store threshold` after changing either side of the staff door. The two rooms share geometry in the tracer. Each has a closed-door base map and a separate lossless file in `public/light/hinge/` for the moving light. The tests check the input hashes, block addresses, filtering borders, neutral closed position and both directions of travel.

A normal bake also regenerates [doorway transfer](../tools/bake/passages.ts). Use `npm run bake:passages` to rebuild it on its own. The C++ solver shares the [ray tests](../tools/bake/rays.hpp) with the main tracer. It saves full and narrow aperture coefficients in `public/light/reach/`. The outgoing energy comes from the uncompressed probe colors decoded from the release WebPs. It takes 36 bytes per plan in `src/engine/data/reach.bin`. The [browser test](../tests/passages.mjs) holds exposure still, removes a neighboring room and brings it back, then rotates it.

For exterior changes, use `npm run bake -- innings` with the affected location ID. This also refreshes the small [exterior lighting table](../src/engine/data/exits.json) using the same [diffuse path solver](../tools/bake/irradiance.hpp) as the room maps. The test checks the geometry, the direction of the sun, the dimensions of the opening and the sampler version.

A normal bake also regenerates stale compact files. To rebuild compact maps from complete full-resolution WebPs without running the tracer, use `npm run bake:compact`. The mobile manifest records the full map digest and the packing script version.

The remaining lookup tables and volumes can be regenerated separately with Node.js.

```sh
npm run bake:finish
npm run bake:water
npm run bake:clouds
```

The first integrates the GGX response and packs the [panel lighting matrices](../public/licenses/ltc.txt) distributed with Three.js. Both tables go in `src/engine/data/`. The second writes two animated wave fields in `public/water/`. The third computes cloud density and direct and diffuse transmission for each sky in `public/sky/`. For a single destination use `npm run bake:clouds -- innings`. A change to a sun direction in [climate.ts](../src/world/outside/climate.ts) needs both the affected outdoor map and its cloud volume regenerated.

### Surface maps and cover

The [material list](materials.md) links to the original CC0 scans. `node tools/materials.mjs` downloads and verifies them, then builds the texture arrays’ source images. It uses curl, Sharp and a local cache. Run `node tools/tufts.mjs` to regenerate the carpet loops. Follow these steps with `node tools/compact.mjs`. `node tools/film.mjs` generates the graphic grain and print mask. The [cover artwork and prompt](art.md) are separate from the playable geometry.

### Lighting comparisons

Run `npm run studies` to capture the [six studies](https://nearbycoder.github.io/backrooms-dead-air/lighting/). The [capture script](../tools/studies.mjs) starts a local Vite server and renders matching pairs on Native with fixed camera, time, exposure and white balance. Each pair changes one lighting feature. It writes 1920 × 1080 and 960 × 540 WebPs and a thumbnail into `public/lighting/frames/`. To refresh just the stained glass and doorway studies, run `npm run studies -- bath field`. The game never loads these images. Run `npm run test:browser -- site studies` to check the link from About, image selection, touch and keyboard input, history, and recovery from a failed or delayed request.

### Sound and footage

The game synthesizes the room tone, footsteps, movement through water, equipment and pursuit cues in Web Audio. The camera paths and sound design of the trailer are in [tools/cinema](../tools/cinema). The title art is an illustration. The gallery locations, collectible photographs, trailer scenes and playable recordings use the game renderer.

- With the development server running, `npm run stills` refreshes the gallery and photographs. `npm run share` makes the social image.
- `npm run trailer` renders 945 frames at 24 fps, builds the stereo mix and encodes desktop and mobile MP4s. Playwright, FFmpeg with libx264 and ffprobe are required.
- `npm run recordings` reuses the included MP3 narration, generates captions from the transcripts and cut times, then renders all 16 in-game clips and converts the district tapes to 12 fps frame sheets. `node tools/cinema/tapes.mjs` rerenders the video portion alone. Run `npm run screens` after any manual changes to these clips to update the in-world TV frames and their light output.

The two fictional narrators and the payphone caller use blended synthetic voices, rendered offline with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) and [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx). The browser only receives the finished recordings. To rerecord new dialogue, put `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the [model files release](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0) in `.work/speaker/`. This example uses uv and Python 3.12.

```sh
npx tsx tools/cinema/readings.ts
uv venv --python 3.12 .work/speaker/venv
uv pip install --python .work/speaker/venv/bin/python kokoro-onnx==0.6.1 scipy soundfile
.work/speaker/venv/bin/python tools/cinema/readings.py
```

The 11 [payphone calls](../src/game/tapes.ts) and eight [Channel 09 messages](../src/game/transmissions.ts) use a telephone filter and share their text with the live captions. To regenerate a single line, pass its file stem to the Python script, for example `call-door`. Voice clips download on answer, recovery or replay with voices enabled.

Adjust the sentence timings in [cuts.json](../tools/cinema/cuts.json) for changed dialogue and run `npm run recordings` again. Only the release media belongs in the static site.
