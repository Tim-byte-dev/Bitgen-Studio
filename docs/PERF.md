# bitGen Studio — performance: the stress project and the harness (3.38.0)

EDITOR-GAP Round 3 item 1: "a stress project + performance harness; fix the worst bottlenecks it shows".

## The stress project (lib/stressProject.js)
An hour-long edit, the same every time (a seeded random): **V1** back to back (263 clips, 8 - 20 s, every 5th graded with an
effect, every 3rd with a transition), **2 video layers** of picture-in-picture with moves (120), **2 picture layers** with
Ken Burns (101), **a title layer** (118 fades), **music + voice-over** (162), **1,199 captions**, **59 markers** -
**764 clips**, a 250 KB timeline. Its media (6 videos - two 4K with `--uhd` -, 3 pictures, 2 sounds) is made with ffmpeg.

## The harness (scripts/perf-harness.js)
With the app running: `node scripts/perf-harness.js [--minutes 60] [--uhd] [--strict] [--keep]`. It builds a **1-minute**
project and the **stress** one in projects of their own, opens each in a browser and times what an editor feels: load,
render the layers, save, draw one preview frame, seek (the frame ready), select a clip + its Properties, scroll, 4 s of
playback (frames a second, long tasks), the server's GET / POST of the timeline, the elements drawn and the memory.
It prints a table and writes `perf/<version>-...json` (gitignored).

**Two kinds of budget** (scripts/perf-budgets.json):
- **scale** - what the hour ADDS over the 1-minute project on the same machine. True on any computer: the `--strict` gate.
- **absolute** - the numbers to expect on a real PC with a GPU. A machine without a GPU (a test container) misses playback,
  scroll and seek even with ONE clip, so there they are only reported.

## What it found and fixed (3.38.0)
| | before | after | 1-minute project |
|---|---:|---:|---:|
| saving / compiling an hour's timeline | **refused: 413 "the request is too big"** | 23 ms | 4 ms |
| select a clip on the canvas + its Properties | 250 ms (the whole timeline re-drawn) | 23 ms | 12 ms |
| blocking work while playing 4 s | 5.9 s | 3.2 s | 3.3 s |

- **413** - a whole timeline is posted to save it and to ⚙ Compile; the app's JSON limit was 100 KB, an hour's edit is
  250 KB. routes/bigBodies.js gives the timeline routes (timelines, export, captions, Auto edit) 64 MB.
- **Playback** - the render bar re-stringified the whole timeline every 0.4 s and every late frame threw its list away, so
  the next frame re-costed (hashed) every stretch of the hour and was late too (ext/timelinedock/tlrender.js: kept while
  playing, a late stretch marked in place). The preview read its own size every frame, which forced a whole-page layout
  (canvas.js: a ResizeObserver).
- **Select** - picking a clip on the canvas re-rendered every layer; it is highlighted in place now.

## The numbers now (this container: no GPU, 1800 x 1100 headless Chromium)
| measure | 60 min | 1 min | added by the length | scale budget |
|---|---:|---:|---:|---:|
| load (tlSwitch) | 448 ms | 67 ms | +381 | ≤ +1000 |
| render the layers | 155 ms | 23 ms | +132 | ≤ +250 |
| save | 1.8 ms | 0.1 ms | +1.7 | ≤ +30 |
| draw one preview frame (p95) | 13 ms | 7 ms | +5.7 | ≤ +15 |
| seek (frame ready) | 330 ms | 137 ms | +193 | ≤ +400 |
| select + Properties | 23 ms | 12 ms | +11 | ≤ +50 |
| scroll (to the next frame, p95) | 257 ms | 201 ms | +56 | ≤ +60 |
| server GET / POST timeline | 9 / 23 ms | 3 / 4 ms | +6 / +19 | ≤ +100 / +150 |
| playing: long tasks in 4 s | 3.2 s | 3.3 s | -0.1 s | ≤ +1.5 s |
| elements in the layers / heap | 6,790 / 44 MB | 210 / 35 MB | | |

## Left for later
- **Playback and drawing pictures** are the browser's own work (drawImage, video decode) - on a computer without a GPU
  even one clip plays a few frames a second. Round 3 item 2 (WebCodecs + WebGPU) is that work.
- **Render the layers** (+132 ms for an hour) re-builds every clip's element on each edit; drawing only the visible part
  (virtual layers) is the next step if real projects grow past a few thousand clips.
- Run the harness on a real PC (`--uhd` too) and keep its report - the absolute budgets are a guess until then.
