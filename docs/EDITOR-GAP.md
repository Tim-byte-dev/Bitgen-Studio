# bitGen Studio vs the commercial editors - gap audit (29 Nov 2026, bitGen 3.20.0)

Compared against **Premiere 27** (Nov 2026), **After Effects 27** (Nov 2026), **DaVinci Resolve 21** (June 2026) and
**CapCut Desktop 2026**. bitGen's side was checked against `docs/USAGE.md` and the code; the others against their own
"what's new" pages and release notes (sources at the end).

**✅ have · 🟡 partly · ❌ missing.** Effort: **S** = a day or two, **M** = about a week, **L** = several weeks,
**XL** = a project of its own.

## The short version

- **Creating footage: bitGen is ahead.** Screenplay → scenes → rendered video with sound, voices, music, an image editor
  and 3D, all local. The others are adding generative media as paid cloud credits (Premiere's Generative Media Tool,
  Firefly; CapCut's script-to-video).
- **The classic editing feature list: close to parity.** The earlier Premiere / After Effects gap rounds (2.406 - 2.520)
  already gave the timeline the four trims, multicam, nesting, proxies, wheels / curves / HSL / scopes / LUTs / power
  windows with tracking, HDR, ProRes / DNx / AV1, XML / FCPXML / AAF / EDL / OTIO, a mixer with ducking and loudness,
  transcript editing, object cut-out (SAM 2), camera solving, object removal, a Graph Editor, expressions, text
  animators and a GPU compositor.
- **What is really missing** is a short list: **animated word-by-word captions, caption translation / AI dubbing, speaker
  detection, AI search of your media, colour management (OCIO / ACES), audio dynamics and plug-ins, node compositing,
  a templates / stickers library, and photo-style AI retouch on video** (face refine, focus, relight).
- **The biggest gap is not a feature, it is proof.** Long timelines, odd files and hours of real use. The editors are
  marked "not yet tested enough with real projects" in the README. That needs a performance harness and real projects,
  not more features.

## 1. Editing and the timeline

| Feature | Who has it | bitGen | Effort | Note |
|---|---|---|---|---|
| Ripple / roll / slip / slide, J-K-L, markers, In/Out | all | ✅ | - | 2.407 - 2.413 |
| Multicam (sync by sound, cut live) | Pr, Re | ✅ | - | 2.416 |
| **Multicam auto-switch by who is speaking** | Re (SmartSwitch) | ✅ | M | ✅ **3.34.0**: 🎥 ▸ 🗣 an angle per speaker, a lead, the shortest shot, a wide angle for pauses |
| Nested sequences, compound clips | Pr, Re | ✅ | - | ⧉ Nest 2.414 |
| Edit by transcript, remove pauses / fillers | Pr, Re, CC | ✅ | - | 2.408 / 2.414 |
| **Checkerboard dialogue by speaker** (IntelliCut) | Re | ✅ | M | ✅ **3.34.0**: 💬 ▸ ⇵ each speaker's lines on their own 🗣 track |
| **Script → assembled timeline** (IntelliScript, Final Draft import) | Re | 🟡 | M | the scene board renders a screenplay; no "assemble my *shot* footage by the script" or .fdx import |
| Scene-cut detection | all | ✅ | - | ✂ Scene cuts |
| Beat detection / cut to the beat | CC, Re | ✅ | - | 🤖 2.420 |
| Auto reframe (follows the subject) | Pr, CC | ✅ | - | 📤 fit *follow* |
| Speed ramps, optical-flow slow motion | all | ✅ | - | 🎬 Speed |
| **Frame interpolation (AI, RIFE-class)** | Re, CC | ✅ | S | ✅ **done in 3.30.0** - Speed ▸ Frames ▸ AI (RIFE): RIFE ncnn Vulkan draws the in-betweens (x2 - x8), cached; optical flow when it cannot |
| AI extend a clip / B-roll / new take | Pr (Generative Extend) | ✅ | - | 🤖 2.420 - local, no credits |
| **Voice-over record on the timeline** | Pr, Re | ✅ | S | ✅ **done in 3.27.0** - 🎙 on the menu bar / a Mixer strip: pre-roll, punch in / out, latency, stacked takes |
| **Media management: bins, ratings, tags, smart bins** | Pr, Re | ✅ | M | ✅ **3.35.0**: ★ 1-5 stars, ⚑ pick / reject, 🏷 tags (yours + the vision model's), smart bins = saved searches that fill themselves (Assets dock) |
| **AI search of media by content** (IntelliSearch, Media Intelligence) | Re, Pr | ✅ | M | ✅ **3.35.0**: 🔎 the vision model describes every picture / video (3 frames) once, + prompts + Whisper words; search by meaning-aware words across Assets and Gallery |
| AI assistant that does project tasks | Pr, AE (AI Assistant, Nov 2026) | 🟡 | M | the LLM chat drives prompts / scene boards; not "do this to my timeline" |
| Mobile / iPad companion | Pr, Re, CC | ❌ | XL | not a goal (local desktop app) |

## 2. Colour

| Feature | Who has it | bitGen | Effort | Note |
|---|---|---|---|---|
| Wheels, curves, HSL, H/H H/S, scopes, LUTs, looks | all | ✅ | - | 🎨 2.406 - 2.412 |
| Power windows + tracking | Re, Pr | ✅ | - | 2.416 |
| Shot match | Re, Pr | ✅ | - | 🎯 Match 2.415 |
| **Auto colour / auto balance** | Re, Pr, CC | ✅ | S | ✅ **done in 3.23.0** - white balance + levels into the R / G / B curves, one clip or all |
| **Colour management: OCIO / ACES 2.0, log camera input transforms** | Re, AE (ACES 2.0, Sept 2026) | ✅ | L | ✅ **3.41.0**: 17 camera inputs (Apple, ARRI, Blackmagic, Canon, DJI, Panasonic, RED, Sony) → ACEScct (the grade) → the ACES 2.0 output (Rec.709 / sRGB), inside the same 33-pt table the canvas and the compile share; checked against OpenColorIO 2.6. Not yet: your own .ocio config, HDR in / out, auto-detecting the camera, compositing in linear light |
| HDR delivery (HDR10, HLG) | Re, Pr | ✅ | - | 2.417 |
| **Node-based grading** | Re | ❌ | L | layers of corrections exist; a node graph does not |
| Film look creator / grain / halation | Re | 🟡 | S | looks + grain; no halation / gate weave |
| **AI depth of field / rack focus** (CineFocus) | Re | ✅ | M | ✅ **3.37.0**: 🎯 focus on a clip - Depth Anything V2 Small per frame, ⌖ pick the point, ◆ rack focus keys; canvas + compile |
| **AI relight, face refine, age, blemish removal on video** | Re | 🟡 | M | ✅ **3.37.0**: 🙂 face retouch - faces found + followed (YuNet), skin smoothed / lifted / warmed; no relight or age yet |
| **AI sharpen (UltraSharpen)** | Re | ✅ | - | SeedVR2, RTX Video, DLSS upscalers |

## 3. Audio

| Feature | Who has it | bitGen | Effort | Note |
|---|---|---|---|---|
| Mixer, pan, mute / solo, meters, ducking, LUFS | all | ✅ | - | 🎚 2.415 |
| EQ, multiband, reverb, voice clarity, denoise | all | ✅ | - | 🎧 2.412 |
| **Compressor, limiter, gate, de-esser per clip / track** | Pr, Re, AE (Sept 2026) | ✅ | S | ✅ **done in 3.26.0** - ⚡ per track in the Mixer (presets, live comp / limiter) |
| **Voice isolation on timeline clips** | Pr (Enhance Speech), Re | ✅ | S | ✅ **done in 3.26.0** - 🎧 Sound ▸ 🎙 isolate (Inworld's Voice Isolator) |
| **VST3 / AU plug-ins** | Pr, Re | ❌ | L | needs a native host process (the Edit Booth / timeline are in the browser) |
| Voice conversion (one voice → another) | Re (Studio) | ✅ | - | 🎤 Seed-VC / SoulX / RVC |
| Text-to-speech, voice cloning | CC | ✅ | - | OmniVoice / Ming / Bark |
| Music generation | CC (stock), Pr (none) | ✅ | - | MiniMax Music3, YuE2, ACE-Step |
| Automation lanes (volume / pan over time) | Pr, Re | 🟡 | S | volume keyframes yes; pan / effect automation lanes not drawn |
| Folder / bus tracks, submixes | Re (Fairlight 21) | ❌ | M | roles group voice / music / sfx; no buses |

## 4. Captions, text and languages

| Feature | Who has it | bitGen | Effort | Note |
|---|---|---|---|---|
| Auto captions (local Whisper), styles, .srt | all | ✅ | - | 💬 2.406 |
| **Animated word-by-word captions** (highlight the word being said) | CC, Re (Animated Subtitles) | ✅ | **S** | ✅ **done in 3.21.0** - six animations + 12 presets, canvas and burn-in |
| **Caption translation, bilingual subtitles** | CC, Pr | ✅ | **S** | ✅ **done in 3.22.0** - the app's LLM translates, show one / both, .srt per language |
| **AI dubbing** (translate + same voice + lip sync) | CC (paid), others via plug-ins | ✅ | M | ✅ **3.31.0**: 🌐 Dub - Whisper → LLM translate → the speaker's cloned voice → fitted lines over the music & effects, on a DUB track; **3.32.0**: 👄 lip sync - LatentSync 1.6 / 1.5 or MuseTalk 1.5, downloaded when picked |
| **Speaker detection (who says what)** | Re, Pr | ✅ | M | ✅ **3.33.0**: SpeechBrain ECAPA fingerprints + clustering (downloaded when first used) → 💬 captions per speaker (colour, name, a new cue per speaker). Feeds multicam auto-switch / checkerboard next |
| Text animators, presets, 3D text | AE, CC | ✅ | - | 2.411 / 2.493 |
| **Caption / title template library** (dozens of styles) | CC | 🟡 | M | ✅ **3.36.0**: 16 motion-graphics title templates + 24 caption presets + text effect presets; CapCut still ships hundreds |

## 5. Effects, compositing and motion graphics (After Effects ground)

| Feature | Who has it | bitGen | Effort | Note |
|---|---|---|---|---|
| Keyframes everywhere, Graph Editor, expressions | AE | ✅ | - | 2.489 / 2.516 |
| Masks, track mattes, blend modes, motion blur | AE | ✅ | - | 2.491 - 2.500 |
| Tracking, corner pin, 3D camera solve | AE | ✅ | - | 2.499 / 2.515 |
| **AI object matte / roto** | AE, Pr, Re | ✅ | - | 🧍 Cut out (SAM 2) 2.515 |
| Content-aware fill (remove an object) | AE | ✅ | - | 🩹 Remove 2.515 |
| Puppet pins, mesh warp, particles, generators | AE | ✅ | - | 2.507 |
| Lottie export | AE (via plug-in) | ✅ | - | 2.512 |
| **Node compositing** (Fusion-style) | Re | ❌ | XL | not worth chasing - layers cover most use |
| **3D in the composition: models, materials, depth of field** | AE (Advanced 3D, Substance) | 🟡 | M | 3D layers (Blender / Daz / glTF) render in; no DoF across layers |
| **Effect library size** | AE (hundreds), CC (thousands) | 🟡 | M | ~60 effects, 59 transitions, 44+ filters - grow by packs |
| Chroma key, stabilise, lens distort | all | ✅ | - | ✨ Effects |

## 6. Short-form / social (CapCut ground)

| Feature | Who has it | bitGen | Effort | Note |
|---|---|---|---|---|
| **Template videos** (pick a trend, drop your clips in) | CC | ✅ | M | ✅ **3.36.0**: 🎞 ten whole-video templates with clip slots in ✨ Auto edit - cut on your song's beats; save any storyboard as your own |
| **Stickers, emoji, animated GIF overlays** | CC | ✅ | S | ✅ **done in 3.29.0** - 😀 library: emoji, bitGen's own stickers, your folder; GIFs loop in the movie |
| Background removal without green screen | CC | ✅ | - | 🧍 Cut out |
| Beauty / face retouch on video | CC | ✅ | M | ✅ **3.37.0**: 🙂 face retouch on a clip |
| One-click export for TikTok / Reels / Shorts | CC | ✅ | - | 📤 reframe + social pack |
| Direct upload to platforms | CC | ❌ | M | each platform's API and sign-in; optional |

## 7. Delivery, exchange, standards

| Feature | Who has it | bitGen | Effort | Note |
|---|---|---|---|---|
| H.264 / HEVC / AV1 / ProRes / DNx / 10-bit, GPU encoders | all | ✅ | - | 📤 2.407 - 2.417 |
| XML, FCPXML, AAF, EDL, OTIO | Pr, Re | ✅ | - | ⇄ 2.407 - 2.417 |
| **Camera RAW** (BRAW, R3D, ARRIRAW, Canon / Sony RAW) | Pr, Re | ❌ | L | ffmpeg reads few; needs each maker's SDK |
| **Content Credentials (C2PA)** | Pr (June 2026) | ✅ | S | ✅ **done in 3.30.0** - 📤 Export ▸ 🔏: c2patool signs the master + formats (AI-made from the clips); your certificate or C2PA's test one |
| Render queue, background export | all | ✅ | - | the queue |

## 8. The engine - where the real gap is

| Item | Who has it | bitGen | Effort | Note |
|---|---|---|---|---|
| GPU compositing while playing | all | ✅ | - | 2.420 |
| **Hardware decoding of every layer while playing** (WebCodecs) | all (native) | 🟡 | L | ✅ **3.39.0**: 🎞 MP4 / MOV still pictures frame-exact through WebCodecs (static/mp4demux.js, ext/timelinedock/tlcodec.js) - faster than the `<video>` seek on Tim's PC (93 vs 130 ms on the hour); playing stays on `<video>`, which plays two 4K streams in real time with the GPU (26.8 new pictures / s); WebCodecs playback (🎞▶, opt-in) measured worse (11.8); WebGPU not needed (docs/PERF.md) |
| Proxies, render bar, ⚡ render | all | ✅ | - | 2.416 / 2.418 |
| **Long-timeline performance proof** (1 h, 200+ clips, 4K) | all | 🟡 | M | ✅ **3.38.0**: stress project (1 h, 764 clips) + scripts/perf-harness.js; 413 on save / compile, select and playback costs fixed - still to run on a real PC (docs/PERF.md) |
| **Crash-safe autosave, project recovery** | all | ✅ | S | ✅ **3.43.0**: checked - it did NOT survive a crash (the timeline reached the disk only on a clean exit / 💾, and the next start overwrote the browser's copy with the old file). Now: the timeline saved 1.5 s after each edit, the project every 30 s, the newest copy wins at start, the .prj / timeline files written crash-safe (.tmp + rename, .bak) |
| **Real-project testing** | all (millions of users) | ❌ | ongoing | the README's own ⚠ - weekly real edits, then beta users |

## The order I would do it in

**Round 1 - quick wins that people see (each S, about two weeks in all)**
1. ✅ (3.21.0) Animated word-by-word captions + a dozen caption styles.
2. ✅ (3.22.0) Caption translation + bilingual subtitles (the local LLM), .srt per language.
3. ✅ (3.23.0) Auto colour (white balance + levels), one click.
4. ✅ (3.26.0) Per-track compressor / limiter / gate / de-esser; Voice Isolator as a clip effect.
5. ✅ (3.27.0) Record voice-over straight onto the timeline.
6. ✅ (3.29.0) Stickers / emoji / GIF overlay library (local, searchable).
7. ✅ (3.30.0) AI frame interpolation as a Speed option; Content Credentials on export.

**Round 2 - the AI features that set bitGen apart (each M)**
1. ✅ (3.31.0 + 3.32.0) **AI dubbing**: Whisper → LLM translation → the speaker's own cloned voice → lip sync (LatentSync / MuseTalk). Nobody does this locally.
2. ✅ (3.33.0 + 3.34.0) Speaker detection → captions per speaker, multicam auto-switch, checkerboard dialogue.
3. ✅ (3.35.0) AI search of all media ("the shot with the red car at night") + ratings / tags / smart bins.
4. ✅ (3.36.0) Whole-video templates with clip slots (CapCut-style), and a bigger title / caption template pack.
5. ✅ (3.37.0) AI focus / depth of field and face retouch on video.

**Round 3 - the engine and proof (L, the long haul)**
1. ✅ (3.38.0) A stress project + performance harness; fix the worst bottlenecks it shows (docs/PERF.md).
2. ✅ (3.39.0) WebCodecs: frame-exact still pictures (seeks, scrubbing, steps). Tim's PC (headed): real-time 4K playback already on the `<video>` path, WebCodecs playback slower (opt-in 🎞▶), WebGPU not needed (docs/PERF.md).
3. ✅ (3.41.0) Colour management: the ACES 2.0 output, an ACEScct working space for the grade, 17 log camera inputs (OpenColorIO 2.6 as the reference). Follow-ups: a .ocio config, HDR, camera auto-detect, linear-light compositing.
4. ✅ (3.43.0) Crash recovery check - found and fixed (crash-safe autosave). Next: weekly real projects by Tim; then beta users.

**Not worth chasing now:** node compositing (Fusion), VST hosting, camera RAW SDKs, a mobile app, cloud collaboration
(it goes against local-first), hardware control surfaces.

## Sources

- Premiere - What's new (27.0, Nov 2026; 26.x): https://helpx.adobe.com/ro/premiere-pro/using/whats-new.html ·
  https://helpx.adobe.com/hk_en/premiere-pro/using/new-features.html · release notes:
  https://helpx.adobe.com/il_en/premiere-pro/release-note/release-notes-premiere-pro-cc.html
- After Effects - What's new (27.0 Nov 2026; 26.5 ACES 2.0 / OCIO 2.5.1; Object Matte):
  https://helpx.adobe.com/in_hi/after-effects/desktop/what-s-new/whats-new.html ·
  https://helpx.adobe.com/sa_en/after-effects/desktop/what-s-new/whats-new.html
- DaVinci Resolve 20 (AI IntelliScript, Animated Subtitles, Multicam SmartSwitch, IntelliCut, Voice Convert):
  https://www.blackmagicdesign.com/media/partial/release/20250404-02 ·
  https://petapixel.com/2025/04/04/davinci-resolve-20-delivers-more-than-100-new-features/
- DaVinci Resolve 21 (Photo page, IntelliSearch, CineFocus, UltraSharpen, Fairlight folders):
  https://www.blackmagicdesign.com/media/partial/release/20260414-01 ·
  https://nofilmschool.com/davinci-resolve-21-introduced-with-hundreds-of-new-features-ai-tools-and-a-photo-page ·
  https://www.redsharknews.com/davinci-resolve-21-final-release-record-beta
- CapCut Desktop (auto captions, bilingual subtitles, script to video, auto reframe, filler words):
  https://capcut.com/desktop/captions-for-video · https://www.capcut.com/tools/desktop-ai-power ·
  https://www.capcut.com/help/how-to-recognise-subtitles
