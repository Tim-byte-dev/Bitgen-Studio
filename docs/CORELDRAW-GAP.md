# bitGen Studio vs CorelDRAW - drawing and desktop publishing gap (1 Dec 2026, bitGen 3.90.0)

Compared against **CorelDRAW Graphics Suite 2026** (March 2026, with the September 2026 update: text-to-vector, a better
PowerTRACE). bitGen's side was checked against `docs/FEATURES.md`, `docs/USAGE.md` and the code. Other products are named
here only to compare; the app and the Guide never name them (scripts/test-brandnames.py).

**✅ have · 🟡 partly · ❌ missing.** Effort: **S** = a day or two, **M** = about a week, **L** = several weeks.

## The short version

**Is CorelDRAW the better drawing and DTP program? Today, yes - for vector illustration and print production.** It has
thirty years of refinement in one thing: drawing with vectors and getting them onto paper. Its strength is the *feel*:
nearly every effect is an interactive tool you drag on the object itself (fills, transparency, shadows, blends,
contours, envelopes), with a property bar that changes with the tool, and colours dropped from the palette straight
onto a gradient's nodes. Then the print side: tracing photos into vectors, PDF/X with preflight, imposition, spot inks
and overprint.

**bitGen is ahead everywhere else:** local AI (images, video, voices, music, text), a word processor, slides, web pages,
spreadsheets, a video timeline, 3D and CAD - all offline, no subscription, no cloud credits. It also has more of the
drawing basics than people expect: the Shape / Pen / Freehand / Bezier / Artistic Media tools, connectors, callouts,
dimensions, the Shaping docker (weld / trim / intersect …), frames (place inside), artboards, an on-canvas Drop Shadow
tool, on-canvas transparency gradients, a Gradient Editor with stops that each have an opacity, layer styles, text on a
path (in 3D too), multi-page documents with master pages, linked text frames, text wrap, mail merge, print-ready PDF
with bleed / crop marks / CMYK.

So the gap is not the feature list - it is **how the vector tools feel in the hand**, a handful of vector effects, and
the last step to the print shop. Below is what is missing, then the plan.

## 1. The drawing feel (Tim's list: vectors, text, symmetry, shadows, gradients, gradient transparency)

| What CorelDRAW does | bitGen now | Gap | Effort |
|---|---|---|---|
| **Interactive Fill**: drag on the object = a gradient line on it; drop a palette colour on the line = a new node; double-click adds, drag moves, each node its own colour *and* transparency; linear, elliptical, conical, rectangular; repeat / mirror; a skew / rotate handle | ✅ **3.91.0** a node per colour on the Gradient tool's line: drag, double-click adds / deletes, Delete, a palette colour clicked (the picked node) or dragged onto the line / a node; the bar: Linear / Elliptical / Conical / Rectangular, the node's colour / transparency / place, Repeat / Mirror, Reverse | + 3.109.0 the ◇ free-scale / skew handle | - |
| **Interactive Transparency**: the same node line for transparency - any number of nodes, each its own %, the four shapes; on the fill only, the outline only, or both; pattern / texture transparency; merge modes | ✅ **3.92.0** a node per opacity on the Transparency tool's line (greys: black solid, white see-through; drag, double-click, Delete, a palette grey clicked / dropped), Linear / Elliptical / Conical / Rectangular, Repeat / Mirror, Apply to All / Fill / Outline | + 3.110.0 pattern / texture transparency, merge modes | - |
| **Shadows**: Drop Shadow dragged from the middle (flat) or from an edge (a *perspective* shadow lying on the ground, with fade and stretch); feather direction and edges; **Inner Shadow** tool; **Block Shadow** (a solid vector shadow, for signs and vinyl) | ✅ **3.93.0** the Drop Shadow tool's ◪ Drop (from an edge = in perspective, Fade, Stretch; Feather average / inside / outside), ◩ Inner (dragged on the canvas), ▰ Block (solid, swept along the drag) | + 3.110.0 the feather edge types, the block shadow ⤓ To shape (a vector object of its own) | - |
| **Symmetry drawing mode**: draw a curve, shape or text and its mirror copies are drawn live (any number of lines, at an angle); the source stays editable; works on existing objects too | ✅ **3.94.0** ⧓ vector symmetry: live copies (1 - 12 lines, turned + mirrored) of a shape / line / text, its centre and angle dragged on the canvas, Lines / Angle on the bar, Finish = layers, the symmetry drawing mode (F5 / F6 tools) | by design here: the source is the one you edit and the copies follow it | - |
| **Rectangle and outline on the property bar**: angle, mirror, corner type (round / scallop / chamfer), relative corner scaling, the four radii; outline width in real units, line style, outline colour, arrowheads; the Outline flyout (Outline Pen, colour, none, preset widths) | ✅ **3.91.0** all of these (the rectangle stays live when turned, mirrored or resized; width in px / pt / mm; ✒ on the tool column) | - | - |
| **Vectors - the Shape tool**: every node cusp / smooth / symmetrical; reduce nodes; break / join; extract a subpath; elastic mode; **variable-width outlines** (a width profile); LiveSketch (strokes become a clean curve); B-spline; Artistic Media's Brush | ✅ the F10 Shape tool (2.425.0: node types, reduce, break / join, extract, auto-close, B-spline); **3.95.0** ⥈ elastic mode, the Variable Outline tool (width nodes + presets), LiveSketch, Artistic Media ▸ Brush (7 built-in strokes, your own from a shape, the picked line brushed) | + 3.112.0 LiveSketch's timer | - |
| **Text by hand**: the Shape tool on text - drag a letter's node to move, turn or scale that one letter; drag the frame's handles for kerning and line spacing; Fit Text to Path (distance, which side); drop caps, bullets | ✅ **3.96.0** letter nodes (drag, a box, Shift, arrows; ↔ ↕ ∠ ⟲ on the bar), ⇔ / ⇕ spacing handles, drop caps (2 - 6 lines), lists (bullets, dashes, ticks, arrows, numbers, letters), the path text's Distance (its side / mirror were there) | + 3.112.0 a letter's own size by its node | - |

## 2. Vector effects

| What | bitGen now | Effort |
|---|---|---|
| **Blend** - shape A into shape B in N steps (colour and shape), along a path | ✅ 3.97.0 (live, steps, acceleration, separate; 3.109.0 along a path; 3.231.0 the full tool: steps shown while dragging, Alt-drawn path, start / end handles, object + colour acceleration markers, spacing, direction + loop, colour wheel, map nodes, split / fuse, copy from, a copy brings its ends) | M |
| **Contour** - steps inside / outside / to the centre, colours graded | ✅ 3.97.0 (outside / inside / to centre, steps, offset, end colour) | S |
| **Envelope** - drag a box of nodes round an object (text too) and it bends to it; presets | ✅ 3.98.0 (corners, side middles, handles; 7 presets; free / straight; text stays text; Apply bakes a shape) | M |
| **Distort** - push-pull, zipper, twister, live | ✅ 3.98.0 (live until the next edit, Amount / Frequency / Smooth / Random, Centre, Clear) | S |
| **Mesh fill** - a grid of colour points over a shape | ✅ 3.99.0 (columns / rows, pick + palette colour, opacity, drag nodes, re-grid); 3.100.0 a grid line by double-click, Bézier handles | M |
| **Roughen / smear / twirl / attract-repel / smooth** brushes on vectors | ✅ 3.108.0 (the Distort tool's brushes: smear, twirl, attract / repel, roughen, smooth) | S |

## 3. Desktop publishing to print

| What | bitGen now | Effort |
|---|---|---|
| **PDF/X** (X-1a / X-4) and a **preflight** list (fonts, image resolution, RGB in a CMYK job, hairlines, bleed) | ✅ 3.101.0 (X-4 / X-1a with an output intent from the press model; preflight: fonts, ppi, RGB, hairlines, bleed, text near the trim, ink, transparency) | M |
| **Imposition** (2-up, booklet, n-up on a sheet) and a **separations preview** | ✅ 3.102.0 (N-up, step & repeat, saddle-stitch booklet; C / M / Y / K plates, ink readout, over-limit areas) | M |
| **Spot inks** you name yourself (no Pantone data - "just use the standards") and **overprint** | ✅ 3.103.0 (vector fills: named ink, tint, Separation colour in the PDF, its plate in the preview; overprint) | M |
| **Barcodes** (EAN, UPC, Code 128) and **QR codes** as vectors | ✅ 3.103.0 (EAN-13, UPC-A, Code 128, QR - one vector path + the digits) | S |
| **Symbols** (one master, many linked copies) and **object styles** | ✅ 3.104.0 (symbols of shapes / type - update every copy from any copy, each at its own place and size; named shape / type styles, apply, redefine) | M |
| Drop caps, bulleted / numbered lists in text frames | ✅ 3.96.0 (paragraph text: drop caps, bullets, numbers) | S |

## 4. Tracing and AI

| What | bitGen now | Effort |
|---|---|---|
| **Image tracing** - a photo or a logo into filled vector shapes (colours merged, smoothing, corners), centreline trace for line art | ✅ 3.106.0 (Layer ▸ Trace Picture: colour / outline / centreline; optional ControlNet line art first) | M |
| **Text-to-vector** - words into an editable vector drawing | ✅ 3.107.0 (Layer ▸ ✨ Vector From Words: the local image style draws a flat logo / icon / illustration / line drawing / silhouette, the tracer turns it into shapes - no cloud, no credits) | S after tracing |
| AI images, background removal, masking | ✅ already, and local | - |

## The catch-up plan

Each item is one release with the usual ritual (tests, screenshots, docs, the Guide). The drawing feel comes first,
because that is what Tim likes about it.

**Round A - the drawing feel (6 releases)**
1. ✅ (3.91.0) Interactive Fill on the canvas - the gradient's nodes on the object, palette colours dropped on, the four shapes, repeat / mirror (+ Tim's ask: the rectangle's property bar like CorelDRAW's, the Outline tool, width units). Left: the skew handle.
2. ✅ (3.92.0) Interactive Transparency - the same, for transparency; fill / outline / both. Left: pattern transparency, merge modes.
3. ✅ (3.93.0) Shadows - perspective (cast) shadows with fade and stretch, feather direction, an on-canvas Inner Shadow, Block Shadow.
4. ✅ (3.94.0) Symmetry drawing mode for vectors and text (an editable symmetry group).
5. ✅ (3.95.0) The Shape tool's node work (it was there - + elastic mode) + variable-width outlines + LiveSketch + (Tim's ask) Artistic Media's Brush.
6. ✅ (3.96.0) Text by hand - drag letters, kerning / leading handles, Fit Text to Path, drop caps and bullets. **Round A is done.**

**Round B - vector effects (3 releases):** ✅ (3.97.0) Blend + Contour (+ 3.109.0 blend along a path); ✅ (3.98.0) Envelope + Distort (+ 3.109.0 a text's envelope applied as curves); ✅ (3.99.0) Mesh fill (+ 3.100.0 Tim's ask: a grid line by double-click, Bézier handles on the nodes). **Round B is done.**

**Round C - to the print shop (3 releases):** ✅ (3.101.0) PDF/X + preflight (left: a certified profile from a standards body - the profile is our own press model; no external validator here, checked with qpdf / pikepdf / littlecms); ✅ (3.102.0) imposition + separations preview (+ 3.111.0 creep, perfect binding; the spot-ink plate came with C3); ✅ (3.103.0) named spot inks + overprint, barcodes / QR codes (+ 3.111.0 spot inks on text and outlines, View ▸ Overprint Preview); ✅ (3.104.0) symbols and object styles (+ 3.105.0 Tim's ask: turned copies keep their turn, pictures in a symbol, Edit Symbol). **Round C is done.**

**Round D - tracing (2 releases):** ✅ (3.106.0) image tracing (colour / outline / centreline, + Tim's ask: ControlNet line art first when ComfyUI is running; + 3.108.0 each stroke its own width); ✅ (3.107.0) text-to-vector through the local image models (+ soft-edge blends left out of colour traces). **Round D is done - the whole plan is done.**

About 14 releases. After Round A the drawing should feel like CorelDRAW's; after Round C a job can go to a print shop
without another program.

**Done (2 Dec 2026):** Rounds A - D in 3.91 - 3.107, and the left-overs in 3.108 - 3.112 (vector brushes, per-stroke
centreline widths, blend along a path, a text's envelope as curves, the fill's skew handle, pattern transparency and
merge modes, shadow edges, the block shadow as a shape, creep, perfect binding, spot inks on outlines and text, overprint
preview, LiveSketch's timer, a letter's own size). What stays different on purpose: a symmetry's copies follow its
source (edit the source); the colour profile is bitGen's own press model, not a certified standards-body profile.
Next: docs/ILLUSTRATOR-GAP.md.

## Sources

- CorelDRAW Graphics Suite 2026 announcement (3 March 2026): https://www.corel.com/en/newsroom/news/press-releases/20260303-introducing-ai-powered-creativity-coreldraw-graphics-suite/
- What's new in CorelDRAW Graphics Suite 2026: https://www.coreldraw.com/en/blog/product/coreldraw-graphics-suite-2026/
- Upgrade page (text-to-vector, shadow tools, PowerTRACE): https://www.coreldraw.com/upgrade
- Version comparison (LiveSketch, fountain and mesh fills, layout tools): https://www.coreldraw.com/en/product/coreldraw/compare/
- Symmetry drawing mode: https://product.corel.com/help/PHOTO-PAINT/540227992/Versions/EN/Documentation/Corel-PHOTO-PAINT-Creative.html
