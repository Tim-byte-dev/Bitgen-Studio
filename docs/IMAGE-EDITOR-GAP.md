# bitGen Studio — the image editor against Photoshop (audit, 30 Nov 2026, bitGen 3.43.0 vs Photoshop 28.0)

Tim: "can u check how far away we are from photoshop in the image-editor and recommend a catchup schedule?"

**Method.** bitGen's side: the image editor's 220-odd entries in docs/FEATURES.md (The image editor, CAD and 3D) and a
sweep of ext/imageeditdock (132 files). Photoshop's side: its release notes up to 28.0 (November 2026 - Relight, Quick
Compare, Generative Restyle / Recompose, the new Remove tool, AI Assisted Editor, Firefly Upscaler 2, Dynamic Text),
27.x (Light / Clarity & Dehaze / Grain adjustment layers, Visual Markup, Layer Cleanup, OCIO 2.5 + ACES 2.0, on-device
Remove, partner / custom models) and 26.x (Harmonize, Generative Upscale, Adjust Colors, Select People / Details,
Distraction removal).

**Where we stand.** The classic Photoshop toolset is essentially there - layers, masks, clipping, smart objects and
smart filters (linked too), 24 adjustments / 16 adjustment layers, every filter family + Develop + Lens Correction,
selections up to Select and Mask, healing / patch / content-aware tools, Puppet Warp, Liquify, Content-Aware Scale,
paths and the pen family, type with OpenType / per-character styles / type on a path, channels incl. spot channels,
actions + batch + droplets + .atn, PSD both ways, PDF, image modes, merge to HDR / Photomerge. A lot is BEYOND
Photoshop (CAD sketches and dimensions, frames, vector tools, desktop publishing, 3D layers, local generation with
any model, Krita-style live AI). The gap is mostly **Photoshop's 2025-26 AI features** and **three engine items**
(bit depth, RAW, colour profiles).

Rough coverage: classic toolset ~90 %, the 2025-26 AI additions ~40 % (several have a bitGen equivalent by another
route), overall ~85 %.

**Update (3.55.0):** Rounds 1 and 2 are done - every 2025-26 AI row is ✅ except Rotate Object in 3D (Round 3, item 13).
What is left is the engine (Round 3: ICC profiles, RAW, 16-bit, Vanishing Point, variable fonts) and automation (Round 4).
**Update (3.57.0):** Round 3 items 10 (colour management, 3.56.0) and 11 (RAW files) are ✅; item 12 (16-bit editing) is next.
**Update (3.58.0):** item 12 stage (a)+(b) ✅ - 16-bit documents, the colour adjustments in 16 bits, 16-bit PNG in / out;
stage (c) the filters and (d) painting are next.
**Update (3.59.0):** stage (c) begun - Gaussian Blur, Motion Blur, Unsharp Mask, Add Noise, Pixelate, Emboss, Find Edges,
Vignette in 16 bits; the rest of filters.js and filters2-7 to follow.
**Update (3.60.0):** stage (c) done (90 filters / adjustments, a harness decides which - see pc16.js ALLOW) + 16-bit TIFF
out / TIFF in + .bgi keeps 16 bits. Left of item 12: painting in 16 bits, 16-bit PSD, 32-bit.
**Update (3.61.0):** stage (d) - Brush / Pencil / Eraser (Normal) strokes in 16 bits. Left: the pixel tools (smudge,
blur / sharpen, dodge / burn, clone, healing) and other stroke blend modes in 16 bits, 16-bit PSD, 32-bit.
**Update (3.62.0):** Dodge / Burn / Sponge / Blur / Sharpen / Smudge keep the in-between levels; Duplicate Layer keeps 16
bits. Left of item 12: Clone / Healing / History Brush, other stroke blend modes, 16-bit PSD, 32-bit.
**Update (3.63.0):** Merge Down / Merge Visible / Flatten Image keep 16 bits.
**Update (3.64.0):** the Clone Stamp copies 16-bit values; Healing / History Brush keep the in-between levels. Left of
item 12: strokes in other blend modes, 16-bit PSD, 32-bit.
**Update (3.65.0):** strokes in the 11 separable blend modes in 16 bits; a 16-bit PSD opens in 16 bits. Item 12 is done
as far as it goes here: what stays 8-bit is strokes in Hue / Saturation / Color / Luminosity, writing a 16-bit PSD (the
vendored ag-psd refuses: "bitsPerChannel other than 8 are not supported for writing") and 32-bit.
**Update (3.66.0):** Round 3 item 13 begun - variable fonts: Character ▸ Variable has a slider per axis (Weight, Width,
Optical size, Slant, the font's own) at any value + the named instances; the font lists mark variable fonts. Left of
item 13: Vanishing Point, Rotate Object.
**Update (3.67.0):** (Tim's own ask) a subtext on the other side of a text's path - Properties ▸ Subtext.
**Update (3.68.0):** Vanishing Point - Filter ▸ Vanishing Point: planes (create / edit, a grid), Place a layer's picture
in perspective, the Clone Stamp in perspective, the result on a new layer, the planes kept with the document (.bgi too).
Left of the row: planes torn off at an angle (wrapping round a corner), marquee / brush in perspective. Left of item 13:
Rotate Object.
**Update (3.69.0):** Rotate Object - Layer ▸ 🔄 Rotate Object: drag to turn, ⚡ a 2.5D relief at once or 🧊 an AI 3D model
all the way round, back on a new layer. Round 3 is done; Round 4 (automation) is next.
**Update (3.70.0):** (Tim's own ask) a 3D path for text - Properties ▸ 🧊 3D path (flat turned in space, cylinder, ball,
spiral; perspective; letters lying or standing; the back faded / hidden). Beyond Photoshop.
**Update (3.71.0):** the 3D path finished - a curve's points dragged nearer / further on the canvas, the view turned by
dragging. **Update (3.72.0):** Round 4 begun - item 14 Scripts (File ▸ 📜 Scripts: a panel + the `bg` API).
**Update (3.73.0):** (Tim's ask) the 3D path's orbit view - right-click ▸ 🧊 Orbit the Path: one view, a clickable view
cube, points moved in the plane you look at, the other layers shown or hidden.
**Update (3.74.0):** Round 4 item 15 - Variables and Data Sets (Image ▸ Variables; File ▸ Data Sets as Files). Left: item 16 Match Font.
**Update (3.75.0):** (Tim's ask) text on a path: the subtext lined up with the main text, Angle / Twist sliders, the Pen
path's own nodes (double-click adds one).
**Update (3.76.0):** the 3D path is a path property (↝ On the path) - layers, shapes and pictures on a path go 3D too.
**Update (3.77.0):** Vanishing Point round corners and curves, and on a layer (right-click ▸ Filters).
**Update (3.78.0):** Vanishing Point presets (cube, cylinder, sphere), resizing, a clicked layer put into perspective.
**Update (3.79.0):** the picked layer shown on the Vanishing Point grid at once, Ctrl+drag moves it.
**Update (3.90.0):** the 16-bit leftovers done - Hue / Saturation / Color / Luminosity strokes in 16 bits (a Mode chooser on the Brush), and Save as PSD writes a 16-bit PSD (our own writer: layers in the Lr16 block, groups, masks, blend modes). What stays is 32-bit / HDR: float documents, an exposure view and HDR file formats (EXR / Radiance) - a release series of its own, not started.
**Update (3.89.0):** Round 4 item 16 - Match Font. Every row of the audit is ✅ (or ➖ not for bitGen); what stays is inside the 16-bit row (8-bit-only strokes in 4 blend modes, writing a 16-bit PSD, 32-bit).
**Update (3.87.0):** Vanishing Point catch-up 4 of 4 - speed on big pictures (the plan is done).
**Update (3.86.0):** (Tim's ask) Vanishing Point: the Move tool stays in the grid, handles only (size, stretch, move, turn).
**Update (3.85.0):** Vanishing Point catch-up 3 of 4 - exact angles for torn-off planes, handles on placed pictures, Measure, Grid → layer.
**Update (3.84.0):** (Tim's ask) a path shown as its text sees it in 3D, edited on the canvas, the view cube, double-click = Orbit.
**Update (3.83.0):** Vanishing Point catch-up 2 of 4 - the stamp round the folds with Heal, the brush in perspective.
**Update (3.82.0):** (Tim's ask) paths as rows of their own (👁, Hide / Show all), the black arrow, Path properties with 🧊 3D path, a Rotate slider for text.
**Update (3.81.0):** (Tim's ask) Vanishing Point: texts / shapes on the grid edited live, Enter applies, right-click ▸ ⤓ Extract Contents.
**Update (3.80.0):** catching Vanishing Point up with Photoshop (claude/VP-CATCHUP-PLAN.md, 1 of 4): ⬚ the marquee in perspective - move / copy / fill from, Heal Off / On / Luminance.

Legend: ✅ have · 🟡 part (a route exists, not the Photoshop way) · ❌ missing · ➖ not for bitGen.
Size: S = one release, M = two or three, L = a round of its own.

## The rows

| Photoshop | bitGen now | | Size |
|---|---|---|---|
| **Engine** | | | |
| 16-bit / 32-bit per channel editing (HDR, smooth gradients after heavy grading) | ✅ **3.58.0** Image ▸ Mode ▸ 16 Bits/Channel: a 16-bit copy per pixel layer; 14 colour adjustments (Levels, Curves, Exposure, Light …) in 16 bits, as commands and as adjustment layers in the export; undo keeps 16 bits; 16-bit PNG in / out, RAW in 16 bits; **3.59.0 - 3.60.0** ~90 filters in 16 bits, 16-bit TIFF out + TIFF in, .bgi keeps 16 bits; **3.61.0 - 3.62.0** Brush / Pencil / Eraser in 16 bits, Dodge / Burn / Sponge / Blur / Sharpen / Smudge keep the in-between levels, Duplicate keeps 16 bits; **3.63.0 - 3.64.0** Merge Down / Visible / Flatten, Clone / Healing / History Brush. **3.65.0** blend-mode strokes, 16-bit PSD read. **3.90.0** Hue / Saturation / Color / Luminosity strokes in 16 bits (+ the Brush's Mode), a 16-bit PSD written by our own writer. Not done: 32-bit / HDR documents (see the note) | ✅ | L |
| RAW files (Camera Raw: CR3, NEF, ARW, DNG …) | ✅ **3.57.0** File ▸ Open takes 39 RAW kinds → 📷 Camera Raw (LibRaw through rawpy, an optional download): white balance as shot / auto / named lights / temperature + tint / 🎯 a grey picked, exposure + auto brightness, highlight recovery + soft highlights, noise, demosaic, into the working space; opens in 16 bits since 3.58.0 | ✅ | M |
| Colour management: embedded ICC profiles, Assign / Convert to Profile; OCIO 2.5 + ACES 2.0 (27.x) | ✅ **3.56.0** Color Settings (5 working spaces), embedded profiles read (PNG / JPEG / WebP) + written on export, Assign / Convert, correct on screen; ACES stays on the timeline (3.41.0) | ✅ | M |
| **AI (2025-26)** | | | |
| Remove tool: brush it on, Find distractions (people, wires, cables), clears shadows and reflections (28.0), on-device | ✅ **3.50.0** 🩹 Remove tool (✨ AI / ⚡ Quick on this computer, Shadows too, new layer) + ✨ Find distractions (Segment Anything by words) | ✅ | M |
| Harmonize: match a pasted object's light, colour and shadows to the scene | ✅ **3.51.0** Layer ▸ ✨ Harmonize: light, colour, shading from the light's side, a shadow layer on the ground - live, + an optional ✨ AI pass | ✅ | M |
| Relight: add / reshape light after the shot (28.0); Light adjustment layer (27.x) | ✅ **3.52.0** Image ▸ ✨ Relight: up to 4 lights on the picture's shape (✨ AI depth - Depth Anything, an optional download - or ⚡ Quick), shine, cast shadows; ☼ Light layers: ✨ Auto, ✨ Subject / Background | ✅ | M |
| Generative Upscale (Firefly Upscaler 2 / Topaz) | ✅ **3.48.0** Image ▸ ⏫ Upscale: the app's upscalers (SeedVR2 / a model / Lanczos), the result opens in the editor | ✅ | S |
| Generative Restyle with an intensity slider; Recompose to a new aspect ratio (28.0) | ✅ **3.53.0** Image ▸ ✨ Restyle (12 looks or words, Intensity, Keep the composition) and ✨ Recompose (the canvas grown to the shape, the new room outpainted) | ✅ | S |
| Rotate an object in 3D (a new view of a 2D thing) | ✅ **3.69.0** Layer ▸ 🔄 Rotate Object: drag on the object (Turn / Tilt / Shift = Roll); ⚡ Quick 2.5D relief (Puffed / ✨ AI depth / Flat, depth, perspective, shade) at once, up to about 60°; 🧊 3D model (Convert to 3D - Hunyuan3D in ComfyUI, or a models3d/ file) all the way round; ✔ Apply = a new layer in its place, the original hidden; reopens at its angles | ✅ | M |
| Neural-filter set: colorize, photo restoration, JPEG clean-up, depth blur, smart portrait, style transfer | ✅ **3.54.0** Filter ▸ Neural: JPEG Clean-up, Photo Restoration, Skin Smoothing (on the pixels), ✨ Colorize, ✨ Smart Portrait (the edit model), ✨ Depth Blur (AI depth); style transfer = ✨ Restyle (3.53.0) | ✅ | M |
| AI Assistant / AI Assisted Editor: a chat that RUNS the edits; natural-language edits in the task bar; Visual Markup (draw where) | ✅ **3.55.0** Edit ▸ ✨ Assistant (the local LLM plans steps from the editor's own filters, adjustments, selections, ✨ runs and commands; undo all), the quick bar's ✨ box, the Command Palette; 🖊 Mark = Visual Markup | ✅ | M |
| Layer Cleanup: empty layers removed, layers named by what is on them | ✅ **3.48.0** Layer ▸ 🧹 Layer Cleanup (text by its words, pictures by the local vision model) | ✅ | S |
| Select People / Details (hair, face, clothes, accessories as parts) | ✅ **3.53.0** Select ▸ ✨ People & Details: 10 parts by words (Segment Anything), the selection + each part as a channel | ✅ | S |
| Sky Replacement | ✅ **3.48.0** Edit ▸ ☁ Sky Replacement: 7 built-in skies or a file, edge / tone / lighting, live, masked layers | ✅ | S |
| Generate Image / Fill with partner and custom models; on-device processing | ✅ any local model, LoRAs, styles - all on this computer | ✅ | - |
| **Adjustments and viewing** | | | |
| Clarity, Dehaze, Grain and Light as ADJUSTMENT LAYERS (non-destructive) | ✅ **3.45.0** ☼ Light, ◇ Clarity, ◌ Dehaze, ⁘ Film Grain adjustment layers (the Develop maths, maskable) | ✅ | S |
| Quick Compare: a before / after split view (28.0) | ✅ **3.44.0** View ▸ ◧ Quick Compare (Alt+Ctrl+Q): left \| right or top / bottom, a sliding divider | ✅ | S |
| Adjust Colors on canvas (drag on the picture to shift a hue) | ✅ **3.45.0** Image ▸ 🎯 Adjust Colors on Canvas: click a colour, drag = saturation, Ctrl hue, Shift lightness | ✅ | S |
| **Painting** | | | |
| Paint symmetry (mirror, radial, mandala) | ✅ **3.44.0** 🦋 on the Brush's bar: vertical, horizontal, both, radial 2-12, mandala, a movable centre | ✅ | S |
| **Type** | | | |
| Glyphs panel | ✅ **3.46.0** Layer ▸ Type: Glyphs… - 8 sets + Recent, a click puts it at the caret | ✅ | S |
| Find and Replace Text; spell check in type layers | ✅ **3.46.0** Edit ▸ Find and Replace Text (Shift+Ctrl+H, all text layers, one undo); spell check while typing + right-click suggestions | ✅ | S |
| Copy / paste character styles (28.0); Dynamic Text (text resizes with its box); placeholder text | ✅ **3.46.0** Copy / Paste Character Style, Paste Placeholder Text; **3.47.0** kerning / leading / vertical alignment in Properties; **3.49.0** ☐ Dynamic text | ✅ | S |
| Variable fonts (weight / width axes) | ✅ **3.66.0** Character ▸ Variable: a slider + number per axis (any value, one undo step per drag), the named instances, ⟲ defaults; drawn through the font file with the axes pinned (wght / wdth by the face's weight / stretch, the rest by its variation settings), the OpenType engine at the same axes; "(variable)" in every font list. A text off the default exports to PDF / SVG as a picture | ✅ | M |
| Match Font (find the font in a picture) | ✅ **3.89.0** Layer ▸ Type: ✨ Match Font… - the text in the selection (its ink found by Otsu) against every font on this computer (/api/fonts; a file loaded when the page cannot draw it by name): by the shapes of the typed words, else letter by letter; bold / italic of the best ten; a list best first; ✔ Use it - the picked text's font, or a new text (the words, the font, the colour, the size) | ✅ | M |
| **Automation and files** | | | |
| Scripting (JavaScript / UXP plug-ins) | ✅ **3.72.0** File ▸ 📜 Scripts (Alt+Shift+Ctrl+J): a panel (the project's scripts in editor_scripts/, examples, ▶ Run, 💾 Save, ↶ Undo the run, the output, errors with their line) and the documented `bg` API (layers + handles, text, fill, selections, filters, any menu command, Actions, pixels, ask); Actions, batch, droplets, conditionals as before | ✅ | M |
| Variables and data sets (one template, a CSV, many pictures) | ✅ **3.74.0** Image ▸ Variables ▸ 📊 Define / Data Sets: Visibility, Text (or {Column} in the text, {#}) and Picture variables (Fit / Fill / As is / Conform into the layer's box, 9 align points, clip) bound to a CSV / pasted / typed table kept with the document; ◀ ▶ shows a data set (one undo step), as designed; File ▸ Data Sets as Files: PNG / JPEG named {doc} {#} {Column} to the project / gallery / downloads, or one PDF a page each | ✅ | S |
| Content Credentials on exported pictures | ✅ **3.48.0** File ▸ 🔏 Export with Content Credentials (PNG / JPEG, C2PA Tool) | ✅ | S |
| Vanishing Point (paste / clone in perspective planes) | ✅ **3.68.0** Filter ▸ Vanishing Point (Alt+Ctrl+V): ⊞ planes by four corners (a grid, refused when they make none), ✥ corners dragged / planes moved, 🖼 a layer's picture placed on a plane in perspective and dragged along it (Size, Turn, clipped to the plane), ⎘ the Clone Stamp in perspective (a source on any plane), Ctrl+Z in the workspace, ✔ Apply = a new layer; the planes kept with the document and the .bgi. **3.77.0** planes torn off round a corner (Ctrl+drag an edge; joined planes move together) and ⌒ curves (joined strips) - a placed picture goes round them; right-click a layer ▸ Filters ▸ Vanishing Point works on that layer. **3.78.0 / 3.79.0** presets, resizing, a layer put into perspective. **3.80.0** ⬚ the marquee in perspective (move / Alt copy / Ctrl fill from, round the folds; Heal Off / On / Luminance, Feather, Opacity). **3.81.0** texts / shapes edited live on the grid, ⤓ Extract Contents (unfolded flat). **3.83.0** the stamp round the folds with Heal Off / On / Luminance, 🖌 a brush in perspective. **3.85.0** a torn-off plane at an exact angle, handles on a placed picture, Measure, Grid → layer. **3.87.0** about twice as fast on big pictures (CPU: the painted box only, a cached source, one redraw a frame) | ✅ | M |
| **Not for bitGen** | | | |
| Adobe Stock, Firefly Boards, cloud Projects, Freemium | against local-first / not ours | ➖ | |
| Frame / video timeline in the image editor | the 🎞 timeline does it | ➖ | |
| Photoshop's old 3D | deprecated by Adobe; bitGen has its own 3D layers | ➖ | |

## Catch-up schedule (recommended)

Ordered by what Tim's work gains most per release; each round is a few releases like the editor rounds before.

**Round 1 - quick wins (S, about 4 releases)**
1. ✅ (3.44.0) Quick Compare (before / after split, a sliding divider) + paint symmetry (mirror, radial up to 12, mandala).
2. ✅ (3.45.0) Clarity / Dehaze / Grain / Light as adjustment layers (the Develop filter's maths, maskable) + Adjust Colors on canvas.
3. ✅ (3.46.0) Type set: Glyphs panel, Find and Replace Text, copy / paste character style, placeholder text, spell check in type layers.
4. ✅ (3.48.0) Layer Cleanup (the local LLM / vision model names layers, empty ones removed) + Sky Replacement + Content Credentials on
   exported pictures + image upscaling in the editor (the app's own upscalers).

**Round 2 - AI parity, all local (M, about 5 releases)** - ✅ done (3.50.0 - 3.55.0)
5. ✅ (3.50.0) The Remove TOOL: brush over it, ✨ Find distractions (people, wires, cables - found by segmentation by words), shadows
   and reflections taken too; a new layer or the same.
6. ✅ (3.51.0 Harmonize, 3.52.0 Relight + the Light layer's AI half) Harmonize (a pasted layer matched to the scene's light and colour) + Relight (move / add a light - an IC-Light-class
   model, offered as an optional download per the install rules) + the Light adjustment layer's AI half. Relight works on
   the picture's depth (Depth Anything V2 Small, the optional download) - an IC-Light-class diffusion relight through
   ComfyUI is left for when its node pack can be checked on a real install.
7. ✅ (3.53.0) Restyle with an intensity slider + Recompose to an aspect ratio + Select People / Details (parts as separate masks).
8. ✅ (3.54.0) The neural set: colorize, photo restoration, JPEG clean-up, depth blur (the 3.37.0 depth model), smart portrait.
9. ✅ (3.55.0) The editor assistant: the local LLM drives the editor's own commands (the command palette as its tools), Visual
   Markup (draw where), natural-language edits on the quick bar.

**Round 3 - the engine (L, about 6 releases)**
10. ✅ (3.56.0) Colour management: read embedded ICC profiles, Assign / Convert to Profile, sRGB / Display P3 / Adobe RGB working
    spaces, OCIO / ACES from 3.41.0's engine.
11. ✅ (3.57.0) RAW files (LibRaw through an optional download - rawpy in its own venv), white balance from the RAW data
    (as shot, auto, a temperature + tint worked out through the camera's own matrix, 🎯 a neutral spot), exposure,
    highlight recovery, noise, demosaic, the working space; 8-bit into the editor (scripts/raw_develop.py can already
    write 16-bit PNGs for item 12).
12. ✅ 16-bit editing: a float / 16-bit buffer per layer (WebGL2), adjustments and filters in 16 bits, 8-bit display;
    16-bit PNG / TIFF / PSD in and out. The largest single item - it touches every filter; staged per tool family.
    ✅ (3.58.0) stages (a) + (b): the 16-bit copy beside each pixel layer's canvas (pc16.js - reconciled pixel by pixel
    with 8-bit work, its own undo history by fingerprint), all 14 per-pixel colour adjustments in 16 bits (filters.js
    float paths), 16-bit composite of pixel + adjustment layers, 16-bit PNG in / out, RAW in 16 bits. (c) begun in
    3.59.0 (eight filters through `like(s)` / float `unplanes`), finished in 3.60.0 (LIKE / COPY in every filter file,
    ~90 pass the float-vs-8-bit harness) + 16-bit TIFF out / TIFF in + .bgi 16 bits. (d) 3.61.0: Brush / Pencil /
    Eraser in 16 bits (E.paint16 lays the stroke buffer over the 16-bit copy); 3.62.0 the continuous retouch tools
    (deltaApply) + Duplicate Layer; 3.63.0 Merge Down / Visible / Flatten; 3.64.0 Clone (cloneApply), Healing / History.
    3.65.0 the separable stroke blend modes + 16-bit PSD read. ✅ done (see the row for what stays 8-bit).
13. ✅ (3.68.0) Vanishing Point; ✅ (3.66.0) variable fonts; ✅ (3.69.0) Rotate Object (a 2.5D relief or the picture → 3D route, rendered back as a layer).

**Round 4 - automation (M, about 3 releases)**
14. ✅ (3.72.0) Scripts: a documented JavaScript API over the editor's commands (the same ones Actions record), run from a panel.
15. ✅ (3.74.0) Variables and data sets (text, picture and visibility from a CSV → batch export).
16. ✅ (3.89.0) Match Font (render the installed fonts and compare against the picked text).

**Total: about 18 releases.** Rounds 1 and 2 close what users notice day to day; Round 3 is what professionals check
first (bit depth, RAW, profiles) and is the hardest. Every AI item runs on this computer - the edge bitGen keeps.

## Sources
Photoshop on desktop: What's new and release notes (helpx.adobe.com, through 28.0, 10 Nov 2026); Adobe blog posts
(27 Jan 2026, 27 Aug 2026, 29 Jul 2025); PetaPixel (28 Apr 2026, 27.6); Digital Camera World (Aug 2026, the Light
adjustment layer).
