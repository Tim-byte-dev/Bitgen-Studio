# bitGen Studio vs Illustrator - what would be worth taking (2 Dec 2026, bitGen 3.110.0)

Compared against **Adobe Illustrator 2026** (v30.x, through the 2026 updates: Turntable, Text to Vector Graphic with partner
models, Concept to Vector, smoother blends, the refreshed font browser). bitGen's side was checked against
`docs/FEATURES.md`, `docs/USAGE.md` and the code. Other products are named here only to compare; the app and the Guide
never name them (scripts/test-brandnames.py).

**✅ have · 🟡 partly · ❌ missing.** Effort: **S** = a day or two, **M** = about a week, **L** = several weeks.
Value: **★★★** would change how people draw in bitGen · **★★** a real help · **★** nice to have.

## The short version

**Yes - but less than you might expect, because the CorelDRAW catch-up (3.91 - 3.110) already brought in most of what
the two programs share:** gradient / transparency nodes on the canvas, blends (now along a path), envelopes, mesh fills,
width profiles, image tracing, text-to-vector, symbols, object styles, PDF/X, spot inks. bitGen also already has much of
Illustrator's own toolkit: the Curvature Pen, Puppet Warp (on pictures), the Shaping docker (weld / trim / intersect /
simplify / boundary), the Pattern (repeat a shape along a path, in a grid or round a circle), Offset Paths, snapping to
guides / edges / centres, 3D text, Match Font, a perspective (vanishing point) grid.

**What Illustrator does that nothing in bitGen does yet is how it treats overlapping shapes and a shape's look:**

1. **Shape Builder** - drag across overlapping shapes to merge the regions you cross, Alt-drag to delete them. It is the
   fastest way anyone has found to build icons and logos from circles and rectangles, and it is the one tool CorelDRAW
   users most often say they miss.
2. **Live Paint** - the regions that overlapping lines make become fillable, like a colouring book, and the fills
   follow when the lines move.
3. **The Appearance stack** - one shape with several fills and several outlines stacked, each with its own colour,
   opacity, blend mode and effect (a double outline, a fill with a pattern over a colour). Saved appearances are
   Graphic Styles.
4. **Recolor Artwork** - every colour in a selection on one colour wheel: move them together, swap them, map them to a
   harmony or a palette - and **Generative Recolor**, which turns words ("sunset over the sea") into a palette for it.
   Here the local LLM can do that part, offline.

Those four are the round worth doing. The rest are smaller conveniences, listed below with what bitGen already has.

## 1. Building shapes

| Illustrator | bitGen now | Value | Effort |
|---|---|---|---|
| **Shape Builder** (Shift+M): drag across overlapping shapes - the crossed regions merge into one shape; Alt-drag deletes regions; gaps between paths detected | ✅ 3.113.0 (Layer ▸ ⬢ Shape Builder, Shift+M: hover, drag to merge, Alt-drag to delete) | ★★★ | M |
| **Live Paint**: overlapping paths become regions you fill with a bucket (and gaps it closes); fills follow the edited paths | ✅ 3.114.0 (Layer ▸ 🪣 Live Paint, Alt+Ctrl+X: the bucket, Gaps, fills follow the paths, ⤓ Expand) | ★★★ | M |
| **Shaper tool**: draw a rough rectangle / ellipse / polygon and it becomes a clean one; scribble over overlaps to cut or merge | ✅ 3.120.0 (Layer ▸ ✎ Shaper, Shift+N: line, triangle, rectangle, polygon, ellipse; scribble = merge / cut) | ★★ | S |
| **Blob Brush**: paint strokes that become one merged filled shape (an outline you can edit) | ✅ 3.121.0 (Layer ▸ 🖌 Blob Brush, Shift+B: one filled shape, same colour merges, Alt-drag erases) | ★★ | S |
| **Join tool**: scrub across two open ends - they join (extra bits trimmed) | ✅ 3.120.0 (Layer ▸ ⟗ Join Tool: crossing ends trimmed, one path closed) | ★ | S |
| **Intertwine**: one object weaves over and under another where you click the crossings | ❌ | ★★ | S |
| **Free Distort** / **Puppet Warp on vectors**: pins on a vector shape bend its outline, it stays a path | 🟡 Puppet Warp bends a layer's picture; Envelope / Distort bend vectors | ★ | M |
| Curvature tool, Width tool, Scissors / Knife, Simplify, Smooth, Offset Path, Round Corners | ✅ (Curvature Pen, Variable Outline, the Shape tool, the Shaping docker, shape operators, live rectangle corners) | - | - |

## 2. Colour and appearance

| Illustrator | bitGen now | Value | Effort |
|---|---|---|---|
| **Appearance panel**: several fills and strokes on one shape, each with its own opacity, blend mode and effect; drag to reorder | ✅ 3.116.0 (Window ▸ ◈ Appearance: fills / outlines stacked, opacity, blend, Offset / Shift / Blur, ↑ ↓) | ★★★ | M |
| **Graphic Styles**: a saved appearance, applied with one click | ✅ 3.116.0 (Object Styles keep the whole appearance; ◆ Save as style) | ★★ | S (after Appearance) |
| **Recolor Artwork**: every colour of a selection on a wheel - move together, swap, reduce to N, map to a harmony, a swatch group or a colour library | ✅ 3.118.0 (Edit ▸ 🎨 Recolor Artwork: wheel + list, linked drags, H / S / L, reduce, harmonies, your swatches, swap, keep) | ★★★ | M |
| **Generative Recolor**: words -> palettes for the artwork | ✅ 3.118.0 (✨ palettes from words by the local LLM - /api/palette/words; the ⬇ Download / Cancel box when there is none) | ★★ | S (after Recolor) |
| **Global Edit**: pick one object, edit every similar one at once | ✅ 3.125.0 (Edit ▸ 🌐 Global Edit: the same kind / size / outline, ☑ Same look too; the outline and the changed look settings spread, each keeps its place, one undo step) | ★★ | S |
| **Gradient on a stroke**: along the stroke or across it, not just within it | ❌ (an outline's gradient follows the box) | ★★ | S |
| Opacity masks (a vector shape's greys as the mask) | 🟡 layer masks, clipping, transparency nodes (3.92), pattern transparency (3.110) | ★ | S |

## 3. Patterns, brushes and repeats

| Illustrator | bitGen now | Value | Effort |
|---|---|---|---|
| **Pattern editing mode**: edit a tile with live copies round it (grid, brick by row / column, hex), the overlap and the spacing shown | ✅ 3.127.0 (Edit ▸ ▦ Make Pattern: live copies, grid / brick / hex, sized to art + spacing or set, a seamless tile into the Pattern Library, ▦ Edit Pattern) | ★★ | M |
| **Pattern brush** (tiles along a path, with corner and end tiles) and **Scatter brush** (copies strewn along a path - size, spacing, scatter, rotation randomised) | ✅ 3.128.0 (🔁 Pattern ▸ Scatter brush: spacing, random size / scatter / rotation, seed; Pattern brush: the shape or a Pattern Library tile bent along the path, Stretch to fit / Add space; both live) - no corner / end tiles | ★★ | M |
| **Repeat**: radial, grid, mirror - live, edit one to change all | ✅ ⧓ vector symmetry (radial + mirror, live), 🔁 Pattern (grid, circle) | - | - |

## 4. 3D, perspective and mockups

| Illustrator | bitGen now | Value | Effort |
|---|---|---|---|
| **3D and Materials**: extrude, revolve or inflate a vector shape, with materials and lights, still editable | 🟡 3.129.0 any vector shape → a 3D body (Extrude / Revolve + Fillet / Chamfer, parametric, follows the shape, see-through); 3.130.0 the 3D layer = a group of bodies in one scene (pick, move, group); 3.131.0 a body turns on its own, ⊕ Combine across bodies; 3.132.0 Loft + Sweep; 3.136.0 the solid tools in the 📏 Sketcher (Extrude / Revolve / Loft / Sweep / Fillet / Chamfer / Shell / Combine, parametric); 3.137.0 the image editor's 🧊 3D bar (one-click shape → 3D layer, the features' values inline, the Sketcher's arrow keys); 3.138.0 the Extrude's depth arrow on the canvas; 3.139.0 a picked face / edge / vertex extruded (parametric); 3.140.0 a Revolve's angle handle; 3.141.0 sketch on a face (a face as the drawing plane, ⊥ Look at, the tools put a shape on it); 3.142.0 a Fillet / Chamfer size handle, a two sides extrude's second arrow, a hover highlight when picking; 3.143.0 the handles in the Sketcher's solid tools, sketch on a face of a Sketcher solid; 3.144.0 live drags, an extruded edge / vertex moved any way Blender-style (G / E / X / Y / Z); 3.145.0 pick many / loops / rings, the body's own corners moved (G), Offset a face (I), a clean 3D layer for the AI with a transparent result; 3.146.0 an interactive fillet / chamfer of picked edges (Fusion's), text on a face; 3.147.0 the 3D text stays editable; 3.148.0 Pattern (row / grid / circular) + Mirror features; 3.149.0 construction planes (offset / angle / midway / three points - sketch on them, mirror across them); 3.150.0 a pattern wrapped round a body (textures: dimples / knurl / bumps, your own layer); 3.151.0 holes (simple / counterbore / countersink, through all, at the spot clicked); 3.152.0 more holes by clicking, Alt+click one out; 3.153.0 driving dimensions + flush between faces (constraints without a sketch) - next: angle / radius dimensions, a timeline bar, constraints on the body (no sketch mode), constraints in the direct-edit workflow (no sketch mode), the vector tools in the Sketcher, UV unwrap + materials | ★★ | M |
| **Turntable**: other angles of a flat drawing, made by AI | 🟡 3D models turn; a flat drawing doesn't - here: a local multi-view model could | ★ | L |
| **Mockup**: vector art placed on a product photo, bent to its surface | ❌ - here: the depth model (✨ Relight's) + the warp grid | ★★ | M |
| Perspective grid: draw shapes straight onto a 1 / 2 / 3-point grid | ✅ the Vanishing Point grid (3.66 - 3.88) | - | - |

## 5. Output and the rest

| Illustrator | bitGen now | Value | Effort |
|---|---|---|---|
| **Export for Screens / Asset Export**: every artboard or picked asset at several sizes (1x, 2x, 3x) and formats in one go | 🟡 Export As (one size); artboards export | ★★ | S |
| **Isolation mode**: double-click a group to edit inside it, everything else dimmed | ✅ 3.125.0 (double-click a group's part / Layer ▸ ⧉ Isolate Group: the rest dimmed and out of reach, new layers go in, groups in groups, a breadcrumb bar, Esc) | ★ | S |
| Smart Guides (alignment hints to other objects while dragging) | ✅ 3.123.0 (View ▸ Smart Guides: snap to other layers' edges / centres, guides between them, equal spacing) | ★★ | S |
| Text to Vector Graphic, Image Trace, Retype | ✅ ✨ Vector From Words (3.107), Trace Picture (3.106), ✨ Match Font (3.89) - all local | - | - |
| Variable data (CSV into text / pictures) | ✅ mail merge | - | - |

## The plan (if Tim says go)

Each item is one release with the usual ritual. Round E is the one that makes a difference; F and G are worth it, H is
optional.

**Round E - shapes and colour (4 releases)**
1. ✅ (3.113.0) **Shape Builder** - the regions between overlapping vector shapes, drag to merge, Alt-drag to delete,
   a hover highlight (left: open paths cutting a shape into regions - fills only for now).
2. ✅ (3.114.0) **Live Paint** - the regions as a live group: the bucket fills them, the fills follow the paths, Gaps,
   Expand / Release; 3.115.0: gradient / mesh fills, edges coloured or hidden one by one, fills carried over an edit by
   overlap (no jumping colours).
3. ✅ (3.116.0) **The Appearance stack** - several fills / outlines per shape (each colour or gradient, opacity, blend,
   offset, shift, blur), reordered in a panel; Object Styles keep whole appearances (Graphic Styles). 3.117.0: stacks as vector SVG,
   grown gradient fills, stacks on type, Live Paint keeps a line's arrowheads / width profile. 3.119.0: vector print PDFs (only a blur is a
   picture), type stacks as letter outlines.
4. ✅ (3.118.0) **Recolor Artwork** - the selection's colours on a wheel (move together, swap, reduce, harmonies, the
   swatches) + ✨ palettes from words through the local LLM. 3.119.0: colour libraries (named web colours, your
   spot inks, swatches, three built-in sets). **Round E is done.**

**Round F - drawing conveniences (2 releases):** ✅ Shaper + Join (3.120.0), ✅ Blob Brush (3.121.0); ✅ Smart Guides (3.123.0), ✅ Isolation
mode + Global Edit (3.125.0). **Round F is done.**

**Round G - patterns and brushes (2 releases):** ✅ the Pattern editing mode (3.127.0); ✅ Pattern and Scatter brushes
along a path (3.128.0). **Round G is done.**

**Round H - optional:** a vector shape through 3D and materials; Mockup on a photo (depth + warp); gradient on a
stroke; Export for Screens; Intertwine.

## Sources

- What's new in Illustrator on desktop (2026 releases): https://helpx.adobe.com/illustrator/using/whats-new.html
- Illustrator release notes: https://helpx.adobe.com/illustrator/release-notes.html
- Illustrator 2026 (v30.0) announcement: https://community.adobe.com/announcements-651/illustrator-2026-v30-0-font-browser-color-snapping-artboards-enhancements-turntable-and-more-1546612
- Illustrator features: https://www.adobe.com/nz/products/illustrator/features.html
- Moving from CorelDRAW to Illustrator (Shape Builder, Pathfinder): https://community.adobe.com/questions-652/transitioning-from-coreldraw-to-illustrator-1655395
- Live Paint vs a flood fill: https://community.adobe.com/questions-652/corel-vs-illustrator-826539
- Global Edit, Pattern Maker: https://dev.to/dadkeys/5-hidden-adobe-illustrator-features-every-designer-and-dev-should-know-3k28
