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

The Node tests cover placement, route continuity, encounters, portal clearances, lightmap inputs and dimensions, model data and quality budgets. The framebuffer and interaction tests use Playwright. Install Chromium once with `npx playwright install chromium`. The browser helper can also use a Chromium executable specified by `CHROME`. For the site, smoke and first-run tests you can also install Playwright Firefox and WebKit and set `ENGINE=firefox` or `ENGINE=webkit`. Use a GPU for profiling. `CPU=1` is for software-rendered checks.

Run `npm run test:browser` for the browser integration suite. It starts its own isolated Vite server. You can also select cases by name, for example `npm run test:browser -- doors portals`.

With the development server running, these commands exercise individual parts of the player and renderer.

```sh
node tests/site.mjs
node tests/smoke.mjs
node tests/stockroom.mjs
node tests/swing.mjs
node tests/lift.mjs
node tests/platform.mjs
node tests/return.mjs
node tests/first-run.mjs
node tests/mobile.mjs
node tests/controller.mjs
node tests/graphics.mjs
node tests/lighting.mjs
node tests/doors.mjs
node tests/portals.mjs
node tests/sills.mjs
node tests/wakes.mjs
node tests/incidents.mjs
node tests/encounters.mjs
DEFEND=1 node tests/encounters.mjs
node tests/hunt.mjs
node tests/restart.mjs
node tests/recovery.mjs
node tests/resume.mjs
node tests/survey.mjs
node tests/audio.mjs
node tests/payphone.mjs
node tests/recordings.mjs
node tests/explore.mjs
BONUS=1 node tests/explore.mjs
```

The HDR test uses a simulated display capability with actual WebGPU readback. On Linux with a working Vulkan installation, run `VULKAN=1 node tests/hdr.mjs`. This does not measure a physical display. The touch tests emulate a phone viewport and inputs on the host GPU. The controller test injects standard Gamepad API samples in slot two and exercises menu navigation, play, a held Start button and disconnecting.

- Run `node tests/performance.mjs` to measure the quality tiers. For a single 4K pass use `W=3840 H=2160 LEVELS=5 BENCH=144 node tests/performance.mjs`.
- Run `node tests/passes.mjs` to time individual render passes with WebGL timer queries. The default resolution is 3840 × 2160. The test requires the timer-query extension.
- Run `node tests/visual.mjs dry-hall,2.122,7.63,0.923,-0.167` to save a camera view. The optional arguments after the room are x, z, yaw, pitch, eye height, flashlight and bounced light. Angles are in radians.
- Run `ROOMS=256 LEVEL=3 node tests/stream.mjs` to drive a long walk through the renderer. Run `ROUTES=125 node --import tsx --test tests/receiver.test.ts` to walk between objectives across many seeds.
- Run `node tests/journey.mjs` to test a whole trip through the game loop on a fixed map. The pilot follows the radio with simulated movement and look controls. It lives with the normal hunters and collision rules. Use `BONUS=1 LEVEL=3 node tests/journey.mjs` for the eight master reels and the street ending. Rendering samples every ninth simulation tick by default, so this measures gameplay and streaming, not frame rate.
- Run `node tests/atlas.mjs` to capture two interior views of every accepted plan. Set `DOORWAYS=1` to inspect two entrances instead. `FIRST` and `END` select a half-open range. Use `STRIDE=32` to revisit the same architectural family in each set. Images and statistics go to `.work/`. These views intentionally omit adjacent sections.
- Run `FULL_DECODE=1 node --import tsx --test tests/lightmaps.test.ts` to decode all lightmaps during the consistency check.
- Run `THROTTLE=10 node tests/startup.mjs` after a build to simulate a cold launch at 10 Mbit/s with 70 ms of latency. The startup, stream and atlas tests start isolated local servers as needed.
- `SITE=https://nearbycoder.github.io/backrooms-dead-air/ node tests/site.mjs` checks the public URL. The smoke, mobile, first-run and startup tests accept the same override. The first-run test follows the radio using ordinary keyboard input, collects and plays a tape, reloads the page and checks the saved game. Deeper tests use development hooks that are excluded from the production bundle.

## Rebuilding the assets

These steps are optional. Keep the existing files for projects that only change controls, sound or UI.

### Geometry and navigation

[The Blender script](../tools/models/library.py) builds 64 variants per family. It exports indexed mesh pages and lower-detail alternatives. [The store packer](../tools/shop.ts) assembles just the models needed at startup. Development used Blender 4.5 in background mode.

```sh
npm run models
npm run shop
node tools/models/sprig.mjs
```

Pass a family to rebuild just those meshes, for example `npm run models -- chair`. The `--compact` argument limits the run to compact meshes. Set `BLEND_SAMPLE=1` to also save the sample collection in `.work/props.blend`. Create `.work/` first when starting from a fresh checkout.

If the plan grammar changes, `npm run curate` searches for the accepted set of seed offsets and rewrites the variants file. This can change many downstream sections. After changing room geometry, run `npm run catalog` to refresh target positions, signs and portal masks. Then bake the lighting and run the tests.

### Light transport

The offline tool requires a C++20 compiler with OpenMP. It compiles the tracer locally and writes lossless atlases to `public/light/`. Set `CXX` to override the compiler. The uncompressed intermediates live in `.work/bake/`.

```sh
OMP_NUM_THREADS=12 npm run bake -- dry-hall works-yard
OMP_NUM_THREADS=12 npm run bake
```

The first command targets specific rooms. The second checks the full library. A digest of the tracer and scene input skips up-to-date maps. Rebuilding everything takes hours on a multicore CPU. A preview can use smaller `SPP` and `BOUNCES` with `FORCE=1`. Run a normal bake again to restore release quality before committing.

Use `npm run bake -- store threshold` after changing either side of the staff door. The two rooms share geometry in the tracer. Each has a closed-door base map and a separate lossless file in `public/light/hinge/` for the moving light. The tests check the input hashes, block addresses, filtering borders, neutral closed position and both directions of travel.

### Surface maps and cover

The [material list](materials.md) links to the original CC0 scans. `node tools/materials.mjs` downloads and verifies them, then builds the texture arrays’ source images. It uses curl, Sharp and a local cache. Follow it with `node tools/compact.mjs`. `node tools/film.mjs` generates the graphic grain and print mask. The [cover artwork and prompt](art.md) are separate from the playable geometry.

### Sound and footage

The game synthesizes the room tone, footsteps, movement through water, equipment and pursuit cues in Web Audio. The camera paths and sound design of the trailer are in [tools/cinema](../tools/cinema). The title art is an illustration. The gallery locations, collectible photographs, trailer scenes and playable recordings use the game renderer.

- With the development server running, `npm run stills` refreshes the gallery and photographs. `npm run share` makes the social image.
- `npm run trailer` renders 945 frames at 24 fps, builds the stereo mix and encodes desktop and mobile MP4s. Playwright, FFmpeg with libx264 and ffprobe are required.
- `npm run recordings` reuses the included MP3 narration, generates captions from the transcripts and cut times, then renders all 16 in-game clips. `node tools/cinema/tapes.mjs` rerenders the video portion alone.

The two fictional narrators and the payphone caller use blended synthetic voices, rendered offline with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) and [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx). The browser only receives the finished recordings. To rerecord new dialogue, put `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the [model files release](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0) in `.work/speaker/`. This example uses uv and Python 3.12.

```sh
npx tsx tools/cinema/readings.ts
uv venv --python 3.12 .work/speaker/venv
uv pip install --python .work/speaker/venv/bin/python kokoro-onnx==0.6.1 scipy soundfile
.work/speaker/venv/bin/python tools/cinema/readings.py
```

The 11 short calls use a telephone filter and share their text with the live [captions](../src/game/tapes.ts). To regenerate a single line, pass its file stem to the Python script, for example `call-door`. Calls only download on answer with voices enabled.

Adjust the sentence timings in [cuts.json](../tools/cinema/cuts.json) for changed dialogue and run `npm run recordings` again. Only the release media belongs in the static site.
