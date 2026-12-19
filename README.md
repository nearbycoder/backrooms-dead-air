[![Backrooms Dead Air. A column of chairs disappears into the ceiling of an empty office.](public/media/share.jpg)](https://nearbycoder.github.io/backrooms-dead-air/)

# Backrooms · Dead Air

[**Play in your browser**](https://nearbycoder.github.io/backrooms-dead-air/) · [Watch the trailer](https://nearbycoder.github.io/backrooms-dead-air/media/trailer.mp4) · [Compare lighting](https://nearbycoder.github.io/backrooms-dead-air/lighting/) · [How the world is built](docs/world.md) · [Build and test](docs/build.md)

It’s October 14, 1998. You’re closing After Hours Video. Someone just returned a tape of the stockroom, filmed from inside the wall.

Walk past the shelves and under the STAFF ONLY sign. At the end of the corridor, press **E**, click the door or tap the hand to open it. Walk through at your own pace. Follow the static to a television, take the tape beside it and watch the recording play on the set. There’s one tape in each of eight districts. When the phone rings, answer it. Follow the signal to a service elevator or back to the first hall. Open the staff door from the other side and bring the tapes to the counter.

![Sun through the windows of the drained swimming hall, captured in the game](public/media/pool.webp)

## Getting lost

The maze extends in every direction. Each run rearranges the neighborhoods. A strip of carpet might open onto an empty shopping center, a service tunnel or the shallow end of a pool. The game streams a local piece of the world as you walk.

- **2,048 floor plans** pass a structural comparison across all rotations and reflections. Eight districts have 256 each. A further 208 section templates include the opening rooms and pieces of large connected spaces. Those 208 are outside the count.
- **4,096 Blender mesh variants** span 64 prop families. Different finishes, placements and reduced-detail copies don’t increase that number.
- **Working elevators** connect pairs of distant landings. Walk into the car and step clear of the doors. You can turn around, step back out or watch the indicator change as the car moves.
- **Walk-through doors** lead to eight different places beyond the video store. Walk through an opening at any speed and look for a photograph on the other side.
- **Eight master reels** are hidden at the centers of eight landmarks. Finding them all changes the ending. All 16 recordings have an audio track, a captioned video and a transcript in the tape log.
- **Channel 09** carries 64 moving scenes. Open the tape log and select **Track Channel 09** to find one. Center it and hold still for two seconds to record your own picture. Complete a district’s eight pictures to hear a message.
- **Three hunters** react differently to movement, light and eye contact. Listen before you run. Your encounter notes and the recovered tapes offer clues.

The game saves a live trip in this browser when local storage is available. It saves the hunter too. Getting caught ends the trip, clears the save and sends you back to the store for a new run. Your floor plan sketchbook and Channel 09 album persist separately on the same device. Open the tape log to compare this run with all the rooms you’ve surveyed on this device.

## Playing

| Action | Keyboard and mouse | Standard controller |
| --- | --- | --- |
| Walk and turn | WASD and mouse, drag or arrow keys | Left and right sticks |
| Look up or down | Mouse or Page Up / Page Down | Right stick |
| Run / crouch | Shift / C | RT or left stick click / B |
| Interact | E | A |
| Flashlight | F | X |
| Track a signal | R | Y |
| Mark a wall | Q | LB |
| Tape log | Tab or J | View |
| Pause | Esc or P | Start |
| Compare bounced light | G | Settings |
| Fullscreen | M | Settings |

In menus, use the D-pad to move and adjust sliders. Press A to select and B to go back. The right stick scrolls long pages. Start begins a run from the title screen and resumes from the pause screen.

On a touchscreen, drag on the left to walk and on the right to look. Use the hand to interact. Running and crouching are toggles. The radio normally gives a direct bearing. **Guide radio through passages** turns its arrow toward walkable openings and keeps it tuned to one destination. The distance stays a straight-line measurement.

The game contains sudden noises, pursuit and intermittent flashing lights. Settings include light flashes, camera motion, film grain, field of view, exposure, narration and sound captions.

## Performance

A recent browser with WebGL 2 and hardware acceleration is recommended. The title screen loads separately from the renderer. Opening the trailer or playing a tape fetches that video on demand.

Use **Settings → GPU quality** before starting or while paused. Auto times a small draw at startup and adjusts to sustained frame times as you move. On slower connections it can open the store with smaller textures and bring in the full detail during play. Enabling data saver in a browser that reports it keeps compact assets in Auto. Phone has its own shader. Phone and Low use compact versions of the models, material textures and lightmaps. Balanced and above include moving shadows from ceiling lights and a one-bounce flashlight. Native renders at the display’s pixel density up to the GPU texture limit. It adds 4× multisampling on supported desktop displays up to 4.15 million pixels. Settings reports the render dimensions and can show the live frame rate. HDR highlights are optional on compatible displays and browsers. See [the quality table and rendering notes](docs/world.md#lighting-and-performance).

The rooms have precomputed direct and indirect lighting. At the staff door, look at the light spilling over the carpet as the panel opens. Try **G** in a pool hall to see what the bounced light contributes, then aim the flashlight at a colored wall.

## Run locally

Use a recent Node.js release with npm. The geometry, lightmaps, textures and media are included.

```sh
npm ci
npm run dev
```

Open the local URL Vite prints. Run `npm test` to check the world and `npm run build` to type-check and generate the static site. [Build notes](docs/build.md) cover the optional Blender, C++ and media pipelines, browser tests and profiling.

## Credits

An independent game inspired by the Backrooms internet legend. The [original Level 0 setting](https://backrooms-wiki.wikidot.com/level-0), the [Poolrooms](https://backrooms-wiki.wikidot.com/level-37) and [the cinematography of Backrooms](https://theasc.com/article/backrooms-cinematography-cox/) informed the environments. The story, locations, creatures, models and recordings in Dead Air were made for this game.

The rendering approach follows OpenAI’s [Building Afterlight with Astra](https://developers.openai.com/blog/building-afterlight-with-astra). Built with [Three.js](public/licenses/three.txt), TypeScript, Vite and Blender. The [panel lighting](docs/world.md#surfaces-and-the-camera) uses [LTC data](public/licenses/ltc.txt) from Three.js. [Surface scans](docs/materials.md) come from Poly Haven. See [key art](docs/art.md) and [synthetic voice and audio notes](docs/build.md#sound-and-footage). The typefaces are [Anton](public/licenses/anton.txt), [Inter](public/licenses/inter.txt) and [IBM Plex Mono](public/licenses/ibm-plex-mono.txt).
