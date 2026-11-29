# bitGen Studio — performance: the stress project and the harness (3.38.0, 3.38.1)

EDITOR-GAP Round 3 item 1: "a stress project + performance harness; fix the worst bottlenecks it shows".

## The stress project (lib/stressProject.js)
An hour-long edit, the same every time (a seeded random): **V1** back to back (263 clips, 8 - 20 s, every 5th graded with an
effect, every 3rd with a transition), **2 video layers** of picture-in-picture with moves (120), **2 picture layers** with
Ken Burns (101), **a title layer** (118 fades), **music + voice-over** (162), **1,199 captions**, **59 markers** -
**764 clips**, a 250 KB timeline. Its media (6 videos - two 4K with `--uhd` -, 3 pictures, 2 sounds) is made with ffmpeg.

## The harness (scripts/perf-harness.js)
With the app running: `node scripts/perf-harness.js [--minutes 60] [--uhd] [--headed] [--strict] [--keep]`.
It first checks bitGen Studio is running and is the version on disk (an update needs a restart - it says so); it needs
Playwright once: `npm install -g playwright` and `npx playwright install chromium` (not into the app folder while the app
runs - npm stops with EBUSY). `--headed` (3.38.1) measures in a visible window, which uses the graphics card like the app's
own window - headless may not. It builds a **1-minute**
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

## Tim's PC (3.38.0, headless, --uhd: two 4K sources) - 30 Nov 2026
| measure | 60 min | 1 min | added by the length |
|---|---:|---:|---:|
| load | 173 ms | 31 ms | +142 |
| render the layers | 67 ms | 9 ms | +58 |
| draw one preview frame (p95) | 5.3 ms | 2.7 ms | +2.6 |
| seek (frame ready) | 238 ms | 61 ms | +176 |
| select + Properties | 3.6 ms | 2.4 ms | +1.2 |
| scroll (to the next frame, p95) | 70 ms | 55 ms | +15 |
| server GET / POST timeline | 3 / 4 ms | 1 / 3 ms | |
| playing: frames a second / long tasks | 8.1 / 0 ms | 7.6 / 0 ms | ×1.07 |

**What it says:** the length costs little now (0 over the scale budgets, no long tasks). Playback is ~8 frames a second even
with ONE minute and no long tasks - not our JavaScript: decoding and drawing the frames (two 4K sources). It may be partly the
headless test browser not using the graphics card - **run `--headed` next** (3.38.1) for the real figure before R3.2
(WebCodecs: the browser's own decoder, frame-exact, several streams at once).

## 🎞 Frame-exact preview: WebCodecs (3.39.0, EDITOR-GAP R3.2)
The still picture of an MP4 / MOV clip now comes from the browser's VideoDecoder: `static/mp4demux.js` reads only the file's
index (the moov box, by byte ranges - the first 256 KB in one request holds it for a file written for streaming), and
`ext/timelinedock/tlcodec.js` decodes from the keyframe before t to the frame at t, with a few frames past it for stepping.
Playing stays on the `<video>` elements unless 🎞▶ (`--decoder play`).

**Proven here** (scripts/test-codec-ui.js, a video whose frames show their own number): 19 seeks out of 19 on the exact
frame - forwards, backwards, across keyframes, B-frames, the last frame; the harness: 8 of 8 seeks exact on the stress media.

**What the container showed** (2 cores, no GPU - software decoding, so only the direction counts):
| | `<video>` | 🎞 decoder |
|---|---:|---:|
| 30 frames of the 4K stress source decoded (low-latency mode on / off) | | 939 / 237 ms - so it is OFF |
| seek, a file already opened (the stress project) | ~330 ms | ~240 ms |
| seek p50 in the harness (2-minute --uhd: files opened as met, 4K) | 326 ms | 410 - 600 ms (always the exact frame) |
| 1.5 s of playing, 448x252 test clip: new pictures | 38 - 44 | 41 - 42 (🎞▶) |

Fixed on the way: the decoder's pictures are bounded (Chromium's decoders hand them out from a small pool and STALL while
too many are held); ▶ right after a seek restarts the stream from the keyframe but keeps the pictures already decoded;
the queue of chunks is not capped at 3 (it drains only between the page's tasks - a busy page fell a frame behind a paint).

## Tim's PC, 3.39.0, `--uhd --headed` (a visible window: the graphics card) - 30 Nov 2026
| the hour (1 minute) | `--decoder on` (the default) | `--decoder play` | `--decoder off` |
|---|---:|---:|---:|
| seek (frame ready) p50, ms | **93** (36) - exact 7 of 7 | 206 (70) - exact 8 of 8 | 130 (34) - not checked |
| play: frames a second | 30.4 (27.3) | 28.3 (28.6) | 30.8 (28.8) |
| play: new pictures a second (V1) | **26.8** (25) | 11.8 (14.3) | **26.8** (26.5) |
| play: long tasks in 4 s | 0 (101 ms) | 0 | 0 |
| draw one frame p95, ms | 5.7 | 5.9 | 5.8 |
| heap MB | 109 | 129 | 38 |

**What it says:**
- **The headless runs misled us.** With the graphics card, the hour plays at ~30 frames a second with 26.8 new pictures a
  second from two 4K sources (30 fps media) and no long tasks: the `<video>` path already plays in real time. The ~8 fps of
  3.38 was the headless browser decoding and drawing without the GPU.
- **The default is right:** the decoder's still pictures are exact AND faster than the `<video>` seek on the hour (93 vs
  130 ms), the same on the minute (36 vs 34); playing is unchanged (it stays on `<video>`).
- **Playing through the decoder (🎞▶) is worse here - less than half the new pictures (11.8 vs 26.8).** The browser's own
  video path decodes and presents on the GPU without the page; WebCodecs hands every frame to the page's main thread, which
  then uploads it to draw. 🎞▶ stays opt-in (it is still useful to compare); it does not become the default.
- **WebGPU is not needed for playback:** drawing one frame takes ~6 ms and playback has no long tasks - drawing is not the
  limit. EDITOR-GAP R3.2 is closed on these numbers.
- The one ✗ (scroll +79 ms in the `on` run) did not repeat in the other two runs (+6, +26) - noise; the absolute scroll
  budget (50 ms) is missed with one minute too (52 - 67 ms): the layers' scroll is the next thing to look at.

## Scroll (3.39.1)
Tim's PC missed "scroll to the next frame ≤ 50 ms" even with one minute (52 - 67 ms). Two things were wrong, and a third was
our own:
- **The measure**: it ran straight after the select step, so it paid for the preview's redraw that step asked for; and its
  50 ms assumed a 60 Hz screen - Tim's ran the playback at 30 frames a second, a 30 Hz projector / TV mode, where "the next
  frame" is never under 33 ms. The harness now lets the preview finish first, measures the screen's own frame
  (`the screen: one frame = ... ms`) and adds **scroll: frames late p95** (budget ≤ 1); the ms row's absolute budget is at
  least two of the screen's frames. `--trace` lists what ran in the slow frames (the browser's long-animation-frame records).
- **3.39.0's decoder** (found with --trace): clips the playhead had left kept decoding their last target, and every picture
  they finished repainted the whole preview - 48 repaints during 20 scroll steps of the 2-minute project. Now a decoder
  repaints only for a clip in the latest paint, a still picture once (when its exact frame arrives), and one off the screen
  drops its target. And the <video> PARKED for ▶ repainted the preview when its seek finished - that seek is quiet now.
- After: 48 -> 2 repaints in the scroll; the 1-minute project scrolls in one frame here (24 ms at 57 Hz), the 2-minute 4K one
  within the scale budgets.
- **Tim's PC, 3.39.1, `--uhd --headed --trace` (30 Nov 2026): 0 over budget - every absolute budget met too.** The screen:
  31.1 ms a frame (32 Hz - the projector). Scroll p95 36.7 ms on the hour, 36.2 on the minute = one frame (0.2 late), no slow
  frames in the trace. Playing: 31 frames a second (the screen's rate), 26.5 new pictures a second from two 4K sources, 0
  long tasks. Seeks 152 ms p50 on the hour (93 in the 3.39.0 run - it varies), 7 of 7 on the exact frame.

## Left for later
- **Playback and drawing pictures** are the browser's own work (drawImage, video decode) - on a computer without a GPU
  even one clip plays a few frames a second. Round 3 item 2 (WebCodecs + WebGPU) is that work.
- **Render the layers** (+132 ms for an hour) re-builds every clip's element on each edit; drawing only the visible part
  (virtual layers) is the next step if real projects grow past a few thousand clips.
- Run the harness on a real PC (`--uhd` too) and keep its report - the absolute budgets are a guess until then.
