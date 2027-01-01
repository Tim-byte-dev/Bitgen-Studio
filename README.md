<h1><img src="docs/images/page/top.webp" width="100%" alt="bitGen Studio - local creative suite boosted by local AI. From 3D sketch to AI image, video, music and print, desktop and Android. Public beta, free and open source (MIT)."></h1>

<p align="center">
  <a href="#install-with-one-file-windows-linux-macos"><img src="docs/images/page/b-download.webp" height="46" alt="Download"></a>
  <a href="https://tigerart.com.au/"><img src="docs/images/page/b-website.webp" height="46" alt="Website"></a>
  <a href="docs/USAGE.md"><img src="docs/images/page/b-guide.webp" height="46" alt="User guide"></a>
  <a href="https://tigerart.com.au/#films"><img src="docs/images/page/b-films.webp" height="46" alt="Films"></a>
  <a href="https://github.com/Tim-byte-dev/Bitgen-Studio/discussions"><img src="docs/images/page/b-talk.webp" height="46" alt="Discussions"></a>
</p>

Draw plans and build in 3D, walk through what you made, paint and lay out for print, cut video, make songs, and run **ComfyUI** models without leaving the window. **The tools work in your own hands. AI on your own computer helps when you ask**: a draft to start from, a background, a voice, a dull job done for you. No account and no subscription: it runs on your own computer, unless you choose a cloud service for a job.

> [!WARNING]
> **Public beta: still in testing.** New versions come almost every day, so expect rough edges and the odd bug. Bug reports and improvements are very welcome: open an issue or send a pull request. **[docs/BETA.md](docs/BETA.md)** says how to report a problem, **[CONTRIBUTING.md](misc/CONTRIBUTING.md)** how to help.

<details>
<summary><b>What has been tested, and what has not</b></summary>

| Area | Status |
|---|---|
| 🧩 **Model manager** | ✅ Tested by the developer on real hardware - works |
| 🖼️ **Image generation** (every built-in style) | ✅ Tested on real hardware - works |
| 🎬 **Video generation** | ✅ Tested on real hardware - works |
| 🎵 **Music** | ✅ Tested on real hardware - works |
| 💬 **Local LLM** (chat, screenplays, ✨ Enhance) | ✅ Tested on real hardware - works |
| 📦 **Installing from this repository** (Windows, the setup wizard: ComfyUI, PyTorch, the node packs) | ✅ Tested on a fresh install - works |
| ☁️ **RunPod pods** (remote generation) | ✅ Tested on a real RunPod A40 pod - works: create / start / stop / terminate, ComfyUI installed on a new pod, models downloaded by the pod from Hugging Face and Civitai, LoRAs sent from your computer, Krea 2 pictures rendered, YuE2's model on the same pod |
| 🖌️ **The editors** (image editor, timeline, CAD sketches and 3D bodies) | ⚠️ Built and covered by the automated tests, but **not yet tested enough with real projects** |
| 📏 **Sketcher** (3D modelling, rooms, profiles, cameras) | ⚠️ Built and covered by the automated tests, but **not yet tested enough with real projects** |
| 🎮 **Unreal Engine and Daz Studio bridges** | 🧪 Experimental - tested only against stand-in servers, not inside the real programs |

If you try one of the ⚠️ or 🧪 areas, your reports are especially useful.

</details>

<h3><img src="docs/images/page/s-livery.webp" width="100%" alt="From start to finish: create, picture, video - the A310, VH-BGA"></h3>
<table>
  <tr>
    <td width="33%" valign="top"><img src="docs/images/page/p-home-livery.webp" width="100%" alt="The airliner in the Sketcher, wearing its bitGen Studio livery"><br><b>1. Create</b><br>Model the whole 46.66-metre airliner at real size with the Sketcher's tools, paint the livery in the image editor and put it on the hull and the engines.</td>
    <td width="33%" valign="top"><img src="docs/images/page/p-home-runway.webp" width="100%" alt="An AI-made photo of the airliner on a runway at sunset"><br><b>2. Picture</b><br>Send the 3D view to an image model on your own card. It sees your shape, your wings and your livery, and puts them on a runway at sunset.</td>
    <td width="33%" valign="top"><img src="docs/images/page/p-home-runway-front.webp" width="100%" alt="The airliner taxiing towards the camera at sunset"><br><b>3. Video</b><br>A local video model makes the aircraft taxi in the evening light. Drop the clips on the timeline and cut them to the beat.</td>
  </tr>
</table>

**Nothing to export in between.** The 3D model, the layers, the pictures and the clips are in one project. Change the camera, the livery or the light and make it again.

<h3><img src="docs/images/page/s-inside.webp" width="100%" alt="Aerospace: inside the A310 - cockpit, cabin and flight"></h3>
<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/images/page/p-home-cockpit.webp" width="100%" alt="The A310 cockpit: yoke, screens, dials and the overhead panel"><br><b>A cockpit you can fly from</b><br>The yokes, levers, switches, screens and dials were drawn in the Sketcher, then flown in its own flight mode by day and by night. It can go to Microsoft Flight Simulator 2024 too.</td>
    <td width="50%" valign="top"><img src="docs/images/page/p-aero-cabin-cut.webp" width="100%" alt="The A310 cut open lengthwise: business seats in front, economy behind"><br><b>The whole cabin, cut open</b><br>206 seats, overhead bins, lights and galleys. A slider cuts the model anywhere to look inside.</td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="docs/images/page/p-aero-cabin-business.webp" width="100%" alt="Walking through the business cabin"><br><b>Walk through it at eye height</b><br>Your own height, walls that stop you, a torch and the mouse to look around: see whether the space feels right.</td>
    <td width="50%" valign="top"><img src="docs/images/page/p-aero-cabin-economy.webp" width="100%" alt="The economy cabin: rows of blue seats with the butterfly on every headrest"><br><b>Your artwork on every surface</b><br>Artwork from the image editor goes on bins, walls and headrests, so a whole interior can carry one brand.</td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="docs/images/page/p-air-runway.webp" width="100%" alt="The A310 on the test airfield's runway in low sun"><br><b>Take off from an airfield you drew</b><br>bitGen's own flight mode. A 3,200-metre runway, hangars and a tower are there to fetch for free, and aeroplanes and helicopters can fly there.</td>
    <td width="50%" valign="top"><img src="docs/images/page/p-air-wet.webp" width="100%" alt="Two hangars after rain, mirrored in the wet concrete"><br><b>Light that follows rays</b><br>Sun shadows, bounced light and mirrors in wet tarmac are worked out on your own graphics card, from noon to night. The buildings are solid: land on a roof, or hit one and be told which.</td>
  </tr>
</table>

**Free models to open, change and fly:** the A310, its cockpit and seat, the airfield and a light aircraft are on [tigerart.com.au ▸ Models](https://tigerart.com.au/models.php), or in the Sketcher under ☰ File ▸ 🎁 Free models.

<h3><img src="docs/images/page/s-pano.webp" width="100%" alt="Pictures all around you: one picture in, the whole place out"></h3>
<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/images/page/p-pano-picture.webp" width="100%" alt="An AI-made picture of an old Chinese village"><br><b>1. Start with a picture</b><br>Two words, "Chinese village", made this one. A photo of your own works too, or several taken turning round in one spot.</td>
    <td width="50%" valign="top"><img src="docs/images/page/p-pano-place.webp" width="100%" alt="The 360 Panorama box: the picture placed in the middle of a green sheet"><br><b>2. Put it on the sphere</b><br>Drag it to where it belongs and say what is around it. The image model fills everything green.</td>
  </tr>
</table>
<p><a href="https://tigerart.com.au/#pano-h"><img src="docs/images/page/p-pano-village.webp" width="100%" alt="The finished 360 degree panorama of the village"></a></p>

**3. Look round.** The finished panorama can be the place in your film, the sky of a 3D scene, or a world for a VR headset. [Turn it yourself on the website](https://tigerart.com.au/#pano-h).

<h3><img src="docs/images/page/s-models.webp" width="100%" alt="AI models and hardware: ComfyUI, your models, and what they cost to run"></h3>
<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/images/page/p-model-manager.webp" width="100%" alt="The Model manager: each model as a card"><br><b>Every model as a card</b><br>Checkpoints and LoRAs with pictures, descriptions and trigger words, looked up on Civitai for you. (Civitai is closed to Australia, so that part does not work from there.)</td>
    <td width="50%" valign="top"><img src="docs/images/page/p-runs-on-gpus.webp" width="100%" alt="Runs on: a graphics card or a service for each kind of job"><br><b>Choose where each job runs</b><br>Pictures, video, music, speech, stems and the language model can each run on this computer, on another of your graphics cards or on a rented GPU.</td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="docs/images/page/p-image-styles.webp" width="100%" alt="The settings of a picture style"><br><b>The newest models from a dropdown</b><br>Pick a style and press Generate, or swap its checkpoint, sampler, LoRAs and size. MiniMax H3, LTX, Wan, Krea 2, FLUX 3 Klein, MOSS-Image, Qwen Image and more, or your own ComfyUI graph.</td>
    <td width="50%" valign="top"><img src="docs/images/page/p-costs-docker.webp" width="100%" alt="The Costs docker: each service with its cost this month"><br><b>Know what a render cost</b><br>bitGen reads the graphics card's power while it works. Type in your price per kWh and every render and training run shows what it used and what that cost.</td>
  </tr>
</table>

**The models are not ours.** bitGen Studio is free and open source, but each AI model has its own licence, and some are limited to certain regions or to non-commercial use. Check a model's licence before you use what it makes commercially.

<h3><img src="docs/images/page/s-tools.webp" width="100%" alt="Tools and sound: goal mode, print, the music studio and the StoryBoard"></h3>
<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/images/page/p-aero-a310-sketcher.webp" width="100%" alt="The airliner in bitGen's Sketcher"><br><b>3D Sketcher and CAD</b><br>Draw, push and pull, or model with real sketches and features. Houses with every wall and truss, machines, aircraft, parts for your 3D printer.</td>
    <td width="50%" valign="top"><img src="docs/images/page/p-home-editor.webp" width="100%" alt="The image editor with the A310's livery and its layers"><br><b>Image editor with layers</b><br>Goal mode works here: say "business cards for my shop", and the AI plans it, works the editor step by step and leaves you layers you can still change. A print PDF comes with bleed and crop marks.</td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="docs/images/page/p-shot-booth.webp" width="100%" alt="The Edit Booth: the synth's knobs, the looper and the multitrack timeline"><br><b>Music studio and synth</b><br>Have your words sung by YuE2, ACE-Step or MiniMax. Split a song into stems, play a synth or your MIDI keyboard, loop, record and mix.</td>
    <td width="50%" valign="top"><img src="docs/images/page/p-shot-timeline.webp" width="100%" alt="The video timeline with its preview"><br><b>Video timeline and StoryBoard</b><br>Load a song, cut it into scenes, add your characters and places, and let the language model write each shot. Then cut, grade and finish it on the timeline.</td>
  </tr>
</table>

<h3><img src="docs/images/page/s-helpers.webp" width="100%" alt="Helpers: Sam runs the office. The others know their trade."></h3>
<table>
  <tr>
    <td width="50%" valign="top"><b>Samantha (Sam) and your mail</b><br>She reads the mail in bitGen's own mail docker, points out what is urgent and writes a reply. It waits in Drafts until you have read it.</td>
    <td width="50%" valign="top"><b>A calendar she can use</b><br>Day, week and month, kept on your computer as ordinary calendar files. Sam checks what is coming up, and asks before she adds anything.</td>
  </tr>
  <tr>
    <td width="50%" valign="top"><b>Kevin, Rob, Leslie, Jesse and Jason</b><br>A graphic designer, a 3D modeller, a songwriter, a scriptwriter and a creative director. They work on the document you have open and correct their work when you ask.</td>
    <td width="50%" valign="top"><b>Do they really remember?</b><br>A memory test asks a character twenty questions with its memory and without, and shows you every answer. Web look-ups, the wake name and access from outside are off until you switch them on.</td>
  </tr>
</table>

<h3><img src="docs/images/page/s-phone.webp" width="100%" alt="On your phone: the Android app, voices and characters that stay the same"></h3>
<table>
  <tr>
    <td width="50%" valign="top"><b>bitGen builds its own app</b><br>No app store and no account. Scan a QR code to install it, then reach your PC over Wi-Fi, or from outside through a tunnel you switch on.</td>
    <td width="50%" valign="top"><b>Render from anywhere</b><br>Start a picture, a video or a song on the phone. Your graphics card at home does the work, and the queue shows how far it is.</td>
  </tr>
  <tr>
    <td width="50%" valign="top"><b>Talk to it</b><br>Say what you want and hear the answer in a voice cloned from a few seconds of speech.</td>
    <td width="50%" valign="top"><b>Characters that stay themselves</b><br>Train a character's face as a LoRA on your own card and make its sheet from every side, with its own voice and nature.</td>
  </tr>
</table>

## Made for people who make things

bitGen is for artists, tinkerers and makers, and for everyone who would rather share an idea than lock it away. It is a set of tools first: you can do all of the work with your own hands, and most of the tools never need AI at all. What you make stays yours, and the code is open, so what you learn here is yours to pass on. [Share what you know](https://github.com/Tim-byte-dev/Bitgen-Studio/discussions).

<h3><img src="docs/images/page/s-all.webp" width="100%" alt="Everything else: what it does, tool by tool"></h3>

The **[Feature Reference](docs/bitGen-Studio-Features.pdf)** lists every feature (1,700+), what it does, where to find it and the version it arrived in. You can [search them on the website](https://tigerart.com.au/features.php) too.

<details>
<summary><b>The tools in short</b></summary>

| | |
|---|---|
| 🎬 **Films and music videos** | A local LLM writes a screenplay, either a film whose characters speak in their own cloned voices or a music video cut to a song's segments. The scene board renders each scene with MiniMax H3 (video *and* sound), LTX 2.3 / 2.5 or Wan 2.1 / 2.2. You keep, redo, upscale and produce one film from the kept takes. |
| 🧑‍🎤 **Characters and swaps** | Character sheets, voices, clothing and identity models that follow a character through every scene. Character swap replaces the person in any video, VR footage included, and keeps the performance and the sound. |
| 🎞️ **Timeline** | A preview canvas with layers, keyframes, effects and adjustment layers. Also: colour grading, masks and tracking, multicam, nesting, proxies, captions, a track mixer, transitions, motion-graphics templates and real-time playback with a render bar. AI tools work inside the timeline, and you can export to FCP7 XML, FCPXML and AAF. |
| 🖌️ **Image editor** | Layers, masks, smart objects with smart filters, and adjustment and fill layers. Selections, painting and retouching, warps (puppet, liquify, perspective) and type with OpenType features. It also has paths and vector shapes, drawing tools, frames, artboards, dimensions, channels, actions (.atn too), documents, PSD and PDF, and ✨ AI generate / fill / edit. |
| 📐 **CAD** | Sketch layers with real constraints and dimensions: trim, extend, fillet, offset, patterns, DXF / SVG in and out, and measure. A **parametric 3D body** layer supports extrude, revolve, fillet, chamfer, shell and split body, with named parameters. It is built by **OpenCascade** in the browser or by **Blender**, and exports STL, glTF and STEP. A CAD ribbon runs along the top of the image editor and the timeline. |
| 🎮 **Unreal Engine 5.8** | A plugin links the Unreal Editor. You get Unreal layers and **MetaHuman** layers in the image editor, and Unreal, MetaHuman and **Unreal camera** layers on the timeline (rendered by the Movie Render Queue). You can move the camera (orbit, look, pan, dolly, roll) and set its lens, f-stop, focus and exposure. You can add **lights, volumetric lights and volumetric fog**, all from inside bitGen. |
| 📏 **Sketcher** | 3D modelling the quick way (draw, push / pull, offset, groups) and whole rooms and houses: shared walls, doors and windows, roofs, stairs, lights, an outline of every part with its own properties, skirting / cornice / door and window frame / sill profiles you can draw, furniture, people and materials, wall types built up layer by layer (brick, air gap, frame, insulation, plasterboard - their thickness), walls taken out one at a time or set interior / exterior, ⛰ terrain (a sculpt brush, contour lines the ground follows, a heightmap picture, cut / fill pads), 🏊 pools and 🛣 driveways on Bézier curves. Cameras you move and turn with on-screen widgets give shots with depth and normal maps, 360° locations for the video renders and a ✨ real photo of the model. |
| 🧊 **3D, Blender and Daz** | 3D layers on the timeline (models, 3D text, materials, lights, bakes), a Blender add-on and render bake, Daz Studio scenes as 3D layers with a live camera and pose link, and image-to-3D. |
| 🖼️ **Images** | Named image styles (FLUX.2, SDXL, Z-Image, Qwen-Image…), LoRA stacks, ControlNet, face fix and SeedVR2 upscaling. |
| 🎵 **Music and sound** | Songs (MiniMax Music3, YuE2), stems, voice cloning and TTS, speech-to-text, karaoke with a bouncing ball, and SFX. |
| 🖥️ **Yours** | A frameless desktop app (or any browser), a job queue, a gallery, a live console, dockable panels and themes. Projects stay on your disk. |

</details>

<p align="center">
  <a href="docs/INSTALL.md"><b>Install</b></a> ·
  <a href="docs/USAGE.md"><b>User guide</b></a> ·
  <a href="docs/bitGen-Studio-Features.pdf"><b>Feature reference (PDF)</b></a> ·
  <a href="docs/bitGen-Studio-Guide.pdf">Guide + shortcut keys (PDF)</a> ·
  <a href="misc/CHANGELOG.md">Changelog</a> ·
  <a href="docs/REFERENCE.md">Technical reference</a> ·
  <a href="LICENSE">MIT licence</a>
</p>

<h3><img src="docs/images/page/s-get.webp" width="100%" alt="Get it: install it, and your first picture"></h3>

## Install with one file (Windows, Linux, macOS)

Download **one** file from this repository into the folder you want bitGen Studio in (a big, fast drive - ComfyUI and
the models need about 100 GB) and run it. It installs Git and Node.js when they are missing (Windows: Python too),
clones this repository next to it into `Bitgen-Studio`, and starts the studio - the first start installs everything
else and opens the setup window. Run the same file any time later to open the studio.

| System | File | How to run it |
|---|---|---|
| Windows 10 / 11 | [`install_all.bat`](install_all.bat) | double-click (say Yes when Windows asks to install Git / Node.js) |
| Linux | [`install_all.sh`](install_all.sh) | `sh install_all.sh` (asks for your password once if Git has to be installed) |
| macOS | [`install_all.command`](install_all.command) | `sh install_all.command` in Terminal (or `chmod +x` it once, then double-click) |

## Install from GitHub (Windows)

1. **Install Git** - [git-scm.com](https://git-scm.com/download/win) (or `winget install Git.Git`).
2. **Install Node.js** - [nodejs.org](https://nodejs.org), the LTS version (18 or newer).
3. **Get bitGen Studio** - open a terminal in the folder you want it in (a big, fast drive is best: ComfyUI and the
   models need about 100 GB) and run:
   ```
   git clone -b stable https://github.com/Tim-byte-dev/Bitgen-Studio
   ```
   `stable` holds the versions a tester has checked; every new version lands on `main` first, for the testers
   (💬 Community ▸ ⋯ ▸ 🧪 Testing).
4. **Run `start.bat`** in the new `Bitgen-Studio` folder. Start installs bitGen Studio if it is not installed yet and
   runs it if it is - so from now on, `start.bat` is also how you open the studio. The first time it:
   - checks for **Python** (3.10 or newer). If it is not found, start says so: install it from
     [python.org](https://www.python.org/downloads/) with **Add python.exe to PATH** ticked, then run `start.bat` again;
   - installs the Node and Python packages and the app window (about 150 MB, once), then opens the **setup window**.
5. **Choose the version you want installed** - the setup window shows what your computer can run and recommends one:
   **Editor** (no AI), **Editor + small AI** (6-12 GB graphics card), **Editor + mid-size AI** (12-20 GB) or
   **Everything** (20 GB+).
6. **ComfyUI** - if you already have ComfyUI, pick **Use a ComfyUI I already have** and select its folder; if you do
   not, the setup window installs ComfyUI for you. Either way it adds the node packs and downloads the models for the
   version you chose, then opens the studio.

Keep the black console window open while you use bitGen Studio - closing it stops the studio.

![bitGen Studio - the Expert workspace](docs/images/expert-workspace.png)
<sub><b>The Expert workspace.</b> Basic Settings on the left, the References docker with a picture as &lt;Picture 1&gt;, the
prompt chat turning "horse in picture 1 trotting" into a full shot, the prompt ready to Generate, and the queue and
gallery with the finished renders on the right.</sub>

[docs/INSTALL.md](docs/INSTALL.md) has every step in detail, the one-file installers, the local LLM set-up and
troubleshooting.

## Quick start

1. **Install**: use a **[one-file installer](#install-with-one-file-windows-linux-macos)** or follow **[Install from GitHub](#install-from-github-windows)** above: **clone** this repository and run `start.bat` (Windows) or `misc/bitgen-studio.sh` (Linux / macOS). Later, Settings ▸ General ▸ **⟳ Updates** ▸ ⤓ Update now (or `git pull`) brings the newest version. Either way you need Node.js 18+, Python 3.10+ and Git. On first start it installs its Node packages and Python environment; Settings ▸ ComfyUI and the setup wizard bring in ComfyUI, its node packs and the models. To build the one-file installers yourself (they bring their own Node.js, Python, git and ffmpeg), use `scripts/build-installers.sh`. [docs/INSTALL.md](docs/INSTALL.md) has every step, the LLM set-up and troubleshooting.
2. **Make something**: type a prompt and press **Generate**, or ask the assistant to *create a screenplay* and render the scenes on the board. The **[user guide](docs/USAGE.md)** (also as a [PDF](docs/bitGen-Studio-Guide.pdf)) walks through every docker.
3. **Found a bug or have an idea?** Please open an issue. This is a beta, and every report helps.
4. **UI dragged off the screen, or a black window?** Close bitGen Studio and run `misc\reset-layout.bat` (in the app folder). It puts back the default layout and theme, and clears the desktop app's whole cache folder (%APPDATA%\bitgen-studio-shell - its look settings are backed up first). Your projects, settings and models are kept, and everything it resets is copied to `backups\layout-<time>\` first.

**Optional bridges** (each in its own folder):
- `blender/bitgen_bridge`: the Blender add-on.
- `daz/bitgen_bridge`: the Daz Studio scripts.
- `ue/bitGenBridge`: the Unreal Engine 5.8 plugin. Copy it to `<YourProject>/Plugins/`.

## Requirements

| | Minimum / notes |
|---|---|
| OS | Windows 10/11 (developed on Windows 11) or Linux. macOS runs the studio, but MiniMax H3 video is built for NVIDIA CUDA. |
| GPU | NVIDIA with CUDA. Developed on an RTX 5090 (32 GB). 24 GB+ is the realistic floor for MiniMax H3 video; the image editor, CAD and timeline editing run on any GPU. |
| RAM / disk | 32 GB RAM or more; ~100 GB free disk for ComfyUI, the models and your projects. |
| Software | Node.js 18+, Python 3.10+, Git and ffmpeg on the PATH. Optional: Blender 4.x (the Blender engine, bakes, add-on), Daz Studio, Unreal Engine 5.8. |

### How fast is it? (RTX 5090, 32 GB)

| Job | Time |
|---|---|
| Picture edit, Qwen Image 2.1 | about 16 s |
| Picture edit, Qwen Image 2.1 Turbo8 | about 11 s |
| Video, MiniMax H3 Fast Omni (10 steps), 540p | 10 s clip in about 1 min 12 s; 15 s clip in about 1 min 48 s |
| Video, MiniMax H3 pi-H3 (2 steps), 540p | 15 s clip in about 50 s - faces drift more than with Fast Omni |
| Video, MiniMax H3 pi-H3 (4 steps), 540p | 15 s clip in about 1 min 30 s - closer to Fast Omni |
| Video, MiniMax H3 from reference pictures (H3_Video_Ref, 15 steps), 540p | 15 s clip in about 6 min 20 s |
| Video, MiniMax H3 native audio (MMH3_NativeAudio_MV, 15 steps), 540p | 15 s clip in about 10 min 35 s - the best picture, and it stayed one continuous shot |
| Video, MiniMax H3 pi-H3 (2 steps), 1080p | 15 s clip in under 7 min |
| Talking avatar, LongCat Avatar 1.6 (8 steps), 540p | a 34 s clip, lip-synced to the voice, in about 10 min |

The 15-second H3 clips all used the same prompt with two reference pictures and one reference sound. **pi-H3 makes video
from the words, or from a first frame and a last frame (fl2va) - it cannot take reference pictures (ref2va)**, so in this
test it used the two pictures as its first and last frames (since 3.18.4 it renders from the words instead unless a picture's
Type is set to *first frame*). For video from reference pictures and sound, use **Fast Omni** or **H3_Video_Ref**.

### Don't have the hardware?

bitGen Studio can rent what your computer lacks and still run everything else at home:

- **[RunPod](https://runpod.io?ref=gbj9zxqh)** - render on a GPU you rent by the hour. Pick a style and press Generate: bitGen
  makes the pod, installs ComfyUI on it, puts the style's models and node packs there, and your render starts by itself
  when the pod is ready. **A new pod is ready in about 3 minutes (ComfyUI is already in the bitGen pod image), plus the time to transfer
  your models to it** (a 20 GB checkpoint downloads in a few minutes on the pod; files sent from your computer go at your
  upload speed). Stop the pod when you are done. (The link is bitGen's referral link - signing up with it helps fund
  bitGen Studio.) Every pod bitGen makes uses the bitGen pod image (`ghcr.io/tim-byte-dev/bitgen-pod`, ComfyUI and the
  common node packs already in it) - nothing to set up; a template of your own is optional
  ([misc/pod-image/README.md](misc/pod-image/README.md)).
- **[OpenRouter](https://openrouter.ai)** - run the language model (screenplays, ✨ Enhance, the prompt chat, picture
  descriptions) on OpenRouter instead of your card. One key, hundreds of models, many of them free. Its paid picture and
  video models work too: pick the ones you want in 🖥 GPU ▸ OpenRouter models… - bitGen shows the price
  before each render.

Step by step, with pictures: [Render on a RunPod GPU](https://tigerart.com.au/tutorials.php#runpod) and
[The LLM on OpenRouter](https://tigerart.com.au/tutorials.php#openrouter).

## How it fits together

```
bitGen Studio window (Electron, or http://127.0.0.1:8311 in a browser)
   │
   start.bat → misc/server.js ── routes/ + lib/   Node: the API, projects, the job queue (server.js stays minimal)
   │
   ├─ ext/<id>/          the dockers (timeline, image editor, video, music…) - each an extension
   ├─ static/            the page, shared modules, vendored libraries (three.js, pdf.js, OpenCascade…)
   ├─ misc/              server.js, the Python workers (*_worker.py - one per kind of job, each driving ComfyUI over
   │                     its API), default.settings, the setup scripts (get-*.ps1, reset-layout.bat …) and the notes
   ├─ llama.cpp          the local LLM: screenplay writer, chat, ✨ Enhance
   └─ bridges            Blender (blender/), Daz Studio (daz/), Unreal Engine 5.8 (ue/)
```

One more folder is not part of the app but lives beside it: `community/` is the 💬 Community server (PHP), with a
README for putting it on shared hosting. The tigerart.com.au website has its own repository.

## Tests

`bash scripts/e2e-stub-test.sh` runs the whole suite: 1,700+ legs of unit and real-browser tests. It runs against stub ComfyUI, LLM and Unreal servers, so no GPU or models are needed. GitHub Actions runs a quick subset on every push (`scripts/ci-units.sh`). See [CONTRIBUTING.md](misc/CONTRIBUTING.md).

## Licence

**MIT**: see [LICENSE](LICENSE) and [NOTICE.md](misc/NOTICE.md). Generation software (ComfyUI, llama.cpp, the audio engines) runs as separate programs that the app downloads from their own projects.

The browser libraries in `static/vendor/` keep their own licences, which sit beside them. One of them, OpenCascade (`static/vendor/replicad/`), is LGPL-2.1. NOTICE.md explains how it is shipped.

**✨ Generate in the 📐 SolidCraft docker uses [cadrille](https://github.com/col14m/cadrille)** (Kolodiazhnyi et al.,
ICLR 2026 - [paper](https://huggingface.co/papers/2505.22914), [weights](https://huggingface.co/maksimko123/cadrille)): an
open 2B model that writes [CadQuery](https://github.com/CadQuery/cadquery) code for a part from a description or a
picture; bitGen Studio runs that code and rebuilds the part as SolidCraft's own editable sketches and extrudes.
cadrille's **code is Apache-2.0**, but its **weights are CC BY-NC 4.0 - non-commercial use only**. They are not part of
this repository: Settings ▸ Add-ons ▸ CAD generate downloads them from Hugging Face to your machine, and you accept their
licence when you do. Without cadrille, the app's own local LLM writes the code instead. See [NOTICE.md](misc/NOTICE.md).

**Model weights have their own licences.** MiniMax H3, FLUX.2, SDXL, the voice models and others each come with their own terms, and several are non-commercial. Read the licence of the model that rendered your output.

## Links: the software bitGen Studio bridges to

| Software | Link | What bitGen Studio does with it |
|---|---|---|
| ComfyUI | [github.com/Comfy-Org/ComfyUI](https://github.com/Comfy-Org/ComfyUI) | The generation engine: every image, video and music style runs as a ComfyUI graph. The app starts it, installs its node packs, reads its model folders and edits its extra_model_paths.yaml. |
| llama.cpp | [github.com/ggml-org/llama.cpp](https://github.com/ggml-org/llama.cpp) | The local LLM (`llama-server`) behind ✨ Enhance, the prompt chat, screenplays and ✨ Generate's code. |
| Blender | [blender.org](https://www.blender.org) | The bitGen Blender add-on: scenes and renders both ways, a .blend opened in the preview canvas, ✨ Build a scene with AI, and Send to Blender from SolidCraft. |
| Unreal Engine | [unrealengine.com](https://www.unrealengine.com) | The bitGen Bridge plugin: Unreal / MetaHuman layers in the image editor and timeline, renders from a camera, and SolidCraft parts imported as Static Meshes. |
| Daz Studio | [daz3d.com](https://www.daz3d.com) | The bitGen Daz bridge: renders, pictures, scenes (open / merge) and figures. |
| SolidCraft | [solidcraft.io](https://solidcraft.io) ([source](https://github.com/tangency-labs/solidcraft)) | Open-source parametric CAD in its own 📐 docker (removed for now in 3.131.0 - the Sketcher is to take its place): designs in the project, pictures to the image editor, 3D layers to the timeline, parts to the Sketcher, Blender and Unreal. |
| cadrille + CadQuery | [cadrille](https://github.com/col14m/cadrille) · [CadQuery](https://github.com/CadQuery/cadquery) | ✨ Generate in SolidCraft: a description or a picture becomes CadQuery code, rebuilt as editable SolidCraft features. cadrille's weights are CC BY-NC 4.0 (non-commercial). |
| Civitai | [civitai.com](https://civitai.com) | The 🧩 Model manager: details, trigger words, thumbnails, example pictures and videos for your models, plus search and download. |
| Hugging Face | [huggingface.co](https://huggingface.co) | Where the model files come from (Settings ▸ Models, Add-ons, the Model manager's downloads). |
| Final Cut Pro, DaVinci Resolve and other editors | [OpenTimelineIO](https://opentimeline.io) · [DaVinci Resolve](https://www.blackmagicdesign.com/products/davinciresolve) · [Final Cut Pro](https://www.apple.com/final-cut-pro/) | The timeline out and in as FCP 7 XML, FCPXML, EDL and OTIO. |
| Krita AI Diffusion | [github.com/Acly/krita-ai-diffusion](https://github.com/Acly/krita-ai-diffusion) | The image editor's selection Generate / Fill / Remove follows its technique per model family. |
| RunPod (or any remote GPU) | [runpod.io](https://www.runpod.io) | Settings ▸ Remote generation: render on a ComfyUI on another machine, a RunPod pod, or a RunPod Serverless endpoint (paid only while a job runs). |
| FFmpeg | [ffmpeg.org](https://ffmpeg.org) | Compiles, exports, proxies and the audio / video conversions. |

## Acknowledgements

**Produced and Developed by Tim Paul** · **Programmer - Claude Opus 5.5** - the full credits are in Settings ▸ About and at
the end of the Guide ([lib/credits.json](lib/credits.json)).

[ComfyUI](https://github.com/Comfy-Org/ComfyUI) · [cadrille](https://github.com/col14m/cadrille) + [CadQuery](https://github.com/CadQuery/cadquery) · [SolidCraft](https://solidcraft.io) · [MiniMax H3](https://huggingface.co/Comfy-Org/MiniMax-H3) · [LTX-Video](https://github.com/Lightricks/LTX-Video) · [Wan](https://github.com/Wan-Video) · [llama.cpp](https://github.com/ggml-org/llama.cpp) · [stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp) · [three.js](https://threejs.org) · [replicad](https://replicad.xyz) + [OpenCascade](https://dev.opencascade.org) · [pdf.js](https://mozilla.github.io/pdf.js/) · [pdf-lib](https://pdf-lib.js.org) · [ag-psd](https://github.com/Agamnentzar/ag-psd) · [fontkit](https://github.com/foliojs/fontkit) · and the ComfyUI node packs listed in [NOTICE.md](misc/NOTICE.md).
