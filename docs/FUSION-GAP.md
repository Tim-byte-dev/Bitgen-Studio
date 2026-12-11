# bitGen Studio vs Fusion 360 - the Design catch-up, in the 📏 Sketcher (3 Dec 2026, bitGen 3.162.0)

Tim: "can we catchup to fusion 360 and check stability and ux". His choices: the **Design core + materials / rendering,
sheet metal and surfaces** (not CAM, not simulation); the serious CAD lives in the **📏 Sketcher only** (the image editor
keeps simple 3D from shapes); and **each release also checks and fixes the stability and UX of the area it touches**.
Other products are named here only to compare; the app and the Guide never name them.

**✅ have · 🟡 partly · ❌ missing.**

## Where it starts

The shared engine (static/body3d.js plans the features, OpenCascade in static/body3docc.js builds a real B-rep solid) already
does extrude / revolve / loft / sweep with Join / Cut / Intersect, fillet / chamfer (all or picked edges), shell, split,
combine, patterns, mirror, construction planes, holes (simple / counterbore / countersink), driving distances between faces,
pushed faces, offset faces, moved corners, text on a face and wrapped textures, with expressions over named parameters, and
STEP export. Most of that has its tools in the **image editor's 🧊 3D bar** (Round H, 3.129 - 3.155). The **Sketcher** had only
Extrude, Revolve, Loft, Sweep, Fillet, Chamfer, Shell and Combine (3.136 / 3.143) - so the first rounds bring the Sketcher up
to the engine, then go past it.

The 3.147 estimate (the image editor's bodies): about 35-40 % of the Design workspace's part modelling; well under 10 % of
the whole product (CAM, simulation, drawings, assemblies, data management …).

## The plan (one release each, the usual ritual)

**Round I-A - the Sketcher becomes the CAD place**
1. ✅ (3.163.0) **The timeline** along the bottom of the view: the solid's features in order, the rollback marker (drag it,
   ⏮ ◀ ▶ ⏭), a new feature goes in at the marker, drag a feature to a new place, double-click = change, right-click: suppress /
   roll to here / rename / delete, a feature that cannot be built shows red and says why. Stability found and fixed on the
   way: **a saved model lost its solids on disk** (lib/pushPull.js kept only the faces - after a restart a solid was plain
   triangles); OpenCascade's "[object WebAssembly.Exception]" said in words; a shell / fillet / chamfer that OpenCascade
   handed back unchanged now says so instead of passing silently; a failed step of the open tool turns ✓ OK off; a picked
   solid is outlined by its real edges (not every triangle) and tinted lighter.
2. ✅ (3.165.0) **Pick a solid's faces, edges and corners** in the Sketcher (the solid panel's ◇ Pick row - OpenCascade's own
   faces / edges, a hover highlight, Shift / Ctrl+click for more): ◜ Fillet / ◺ Chamfer the picked edges, ⇧ Push/Pull or
   ⧈ Offset a picked face, ✥ Move the picked corners - each with the live-preview panel, at the timeline's marker, changed again
   from the timeline. ✅ (3.215.0) ⬍ Offset face (Fusion's): the picked face(s) moved along their normals with the faces round them
   following their own planes (a slanted side extended on its slope), a round face's radius changed (a hole / a post, both half
   faces); right-click a solid's face = ⬍ / ⇧ / ⧈ Inset. Found on the way: an edge picked through a perspective view was tested at the screen's point, not the
   3D one (a far edge looked hidden) - the 3D point nearest the ray now.
3. ✅ **Construction planes, patterns, mirror, holes and driving dimensions** in the Sketcher (the engine has them).
   ✅ (3.175.0) ⊙ Hole (◇ Pick faces: simple / counterbore / countersink, a depth or right through), ⊞ Pattern (a row / grid or round
   an axis, of the whole solid or one step) and ⇋ Mirror (across a picked face or a plane facing X / Y / Z) - the world's axes mapped
   to the solid's own (ppfeat.js). Found on the way: the mesh cache can hold an undone preview's mesh - a solid's box is now read off
   its faces in the model. ✅ (3.299.0) ▱ Plane from a solid (◇ Faces: offset / at an angle / midway; ◇ Corners: through 3) - a step in
   its timeline, in Construction ▸ Planes (click = the sketch plane), ⇋ Mirror across it (ppplanes.js); a plane keeps its place when
   its face moves later. Found on the way: a pick panel's keys not in ppsolid's KEYS were lost on ✓ OK (⇋ across a plane saved with no
   plane). ✅ (3.300.0) ↔ Distance between two picked parallel faces - a driving step: the 2nd / 1st / both faces move to it, ≡ Flush,
   ✎ later and they follow (ppdrive.js).

**Round I-A+ - Tim's flexible parts (asked on 4 Dec 2026: "rotate face … acts like a loft or sweep", "draw a 3d path and assign
a solid to that path", "move nodes on the path with bezier curves and the solid changes in realtime", "isolate the curve and
the solid so the slicer slider can work on that solid", "pick the faces the slicer stops on to scale or rotate, thereby making
a fully flexible part")** - five releases before item 3:
- A1. ✅ (3.166.0) **The sweep core**: ➰ Sweep takes ANY 3D path (the lines no longer have to lie in one plane), kept with the
  feature as Bézier nodes; its corners rounded (auto 1.5 × the profile's half width); Twist (°) and End width / height %;
  OpenCascade's pipe shell along the exact path (straight pieces + curves), the profile added at key stations - exact volumes.
  Found on the way: a smooth loft through stations bulged 17-45 % on straight runs (replaced by the pipe shell); a full-circle
  profile ("C") is split into two arcs to scale / turn.
- A2. ✅ **Flexible editing**: ✅ (3.167.0) ✎ Path (the solid see-through, Bézier nodes / handles dragged on a plane facing you
  or along X / Y / Z with a live preview solid, double-click the curve = a node, ● Smooth / ◆ Corner / Delete) and 👁 Isolate
  (only that solid drawn; the section slider cuts / snaps / fills it alone). Found on the way: a straight span with handles in
  line (a smooth node on a straight run) broke OpenCascade's pipe (a straight Bézier has no curvature) - built as a line now;
  a sharp corner next to a curved span was not rounded (the pipe failed) - rounded along the spans' tangents now.
  ✅ (3.168.0) ◎ Stations: the section panel's ◎ Station puts one where its cut crosses a swept solid's path; each station
  sets the profile's width / height (%) and turn (°) there, listed in the solid's panel (X / Y / ↻ / ✕) and drawn as rings in
  ✎ Path; size and turn blend straight start -> stations -> end. Found on the way: OpenCascade's pipe blends between the
  sections it is given point by point - with only the stations given, a turn cut the corners (lost volume) - so with stations
  the profile goes in at every sample (exact volumes within 0.2 %). Stability: a Sketcher model past 100 KB could not be
  saved (the global 100 KB parser refused it before the Sketcher's own 33 MB one) - routes/bigBodies.js parses it first now.
- A3. ✅ **⤳ Face sweep** (distance + rotate round a hinge + scale X / Y), **⌿ Make this cut real**, **⇔ Make flexible** (a
  straight-through solid into a loft).
  ✅ (3.169.0) ⌿ Keep / ⌿ Split in the section panel (a split by a plane of any slant in the solid's own space - a ⌿ Cut step,
  editable: Plane / Keep; Split = the rest a new solid, one undo step) and ⇔ Make flexible (an extrusion -> a sweep along a
  straight path, the same volume and place; then ✎ Path / ◎ stations work on it).
  ✅ (3.170.0) ⤳ Sweep face (◇ Pick faces ▸ ⤳ Sweep): the face swept out (or in - a cut) a distance, bent by an angle toward
  a way in its plane (an arc: radius = distance / angle), its end scaled X / Y - the outline read by OpenCascade after the steps
  before it (lines / arcs / circles / holes), built with the 3D sweep's exact pipe (volumes within 0.001 % of Pappus).
- A4. ✅ **〰 Draw a 3D path** (smooth points, snaps), **pipe profiles** (⌀ / w × h typed), several profiles along one path.
  ✅ (3.171.0) ⊚ Pipe: lines drawn with the Line tool (any way in 3D, its snaps / axis locks) picked as the path - a round (⌀) or
  rectangular (w × h) profile made in code, hollow (a wall) or solid, the corners rounded (r following the size) or Smooth path
  (a curve through the points); editable later; a closed chain = a ring. Found on the way: a CLOSED path never built (the start
  and end sections at one place - now the start's only), and a pipe along a smooth path made 40 000 - 80 000 triangles (refused
  at 60 000) - the drawing is now made coarser instead (body3docc maxTris; the solid stays exact).
  ✅ (3.172.0) ◎ Shapes along a path: a station may carry its own shape (◯ ⌀ / ▭ w × h) - the profile blends into it by
  the station and keeps it on (every outline on the same rays from its middle, corners kept). Found on the way: a hollow
  blend cut from its outer pipe took minutes (≈ 100 × 100 freeform faces) - it is now sewn from its two skins + ring caps (≈ 2 s).
- A5. ✅ **The on-model handles** (rotate ring, edge / corner scale) for face sweeps and stations.
  ✅ (3.173.0) ⤳ Sweep face: a Distance arrow, a Bend arc handle (±179°, through straight), End width / End height arrows on the
  end's sides and a corner arrow for both - where the engine builds (the face's points read off the solid's mesh when ⤳ Sweep is
  pressed, kept on the step); a handle under the pointer shows its name and value.
  ✅ (3.174.0) ◎ station handles while ✎ Path is on: X / Y edges, the corner (both in proportion), a turn handle - dragged on the
  station's own plane, a live preview, one undo step. Found on the way: a ⊚ pipe's (or any round profile's) station rings and
  live preview never drew - a full circle could not be sampled (now two arcs, the pipe's profile made from its size).
  Flexible parts A1 - A5 done.

**Round I-A++ - Tim's ✏ draw on a curved surface** (asked on 4 Dec 2026: "can we automate it and make it so we can draw on the
surface?" - and emboss that follows the surface, "a golf ball and the extruded text will be the same shape as the ball"), before 3b:
- S1. ✅ (3.176.0) **✏ Draw on it**: a click on a solid = the sketch plane touching it there (the view square to it, close up); Line /
  Rectangle / Circle / Polygon and T Text (the font's outlines) shown at once laid on the surface; ⤓ Project or ◠ Wrap (a decal -
  exact on spheres, cylinders and cones; over a dimpled ball it follows the dimples); ✓ Finish = a ✏ Surface sketch step (turn / size /
  move later, live). OpenCascade's curves: a fence per loop cut with the solid (exact). Found on the way: with a sketch plane, a
  tool's first click could snap onto the model off the plane - the shape went on a parallel plane 95 mm off; snaps now land on the
  plane. ⊥ Look at stayed 2 m away from a small solid (every click snapped onto it) - drawing on a surface looks close up.
- S2. ✅ (3.177.0) the chooser after ✓ Finish (the step opens at ⧈ Emboss, a Height arrow) + conformal Emboss / Deboss - the top /
  floor is the surface moved out / in (the solid offset, the layer split by the fences, the pieces inside kept) - and Flat top / floor.
  Over a dimpled ball the emboss keeps the dimples. Found on the way: a revolved ball's booleans with a drawn circle's prism (two
  half-cylinders) returned the whole ball - circles are one edge now; OpenCascade's own volume misreads swept pieces - results are
  checked by mesh volume and refused in words when wrong. Limit: a deboss across sharp convex edges (dimple rims) - Flat floor.
- S3. ✅ (3.178.0) ⬆ Boss / ⬇ Pocket / ⌧ Cut through - straight along the sketch plane's normal (a flat top the height above the
  highest point under the drawing / a flat floor the depth below the lowest - found exactly by a line cut with the solid; or right
  through). Pocket is straight-walled: ▣ Deboss already follows the surface.
- S4. ✅ (3.179.0) open ╱ lines drawn on the surface (laid on it like the shapes) + Use 〰 Pipe along its lines - a round pipe on it /
  half sunk / a groove, its path snapped onto the true surface. (A drawn profile ➰ swept along it is not offered yet - the pipe is.)
  Found on the way: an open line's size counted as 0 (tolerances at their minimum - 50 s a build).

**Round I-A+++ - Tim's ⌒ curved edges** (asked on 6 Dec 2026: "right click should work on edges too, edges cane be converted to
bezier curve and edited in 3d or snap to plane (options) the face"; claude/PROPOSAL-CURVE-EDGES.md)
- C1. ✅ (3.211.0) a sketch's edges: right-click an edge / a line = ⌒ Curve - flat in the named face (📐, default) or free 3D (🌐,
  the face becomes lines); the round handles dragged in the view; ╱ Make straight; a node's ◠ Smooth / ◣ Corner; ⬆ ↻ ⧖ ➰ read the
  TRUE curve (one Bézier segment - an exact solid); saved. Found on the way: a right-click on a line opened nothing (the menu was
  for faces only).
- C2. ✅ (3.214.0) a 🧊 solid's edge: right-click = ⌒ Curve - flat in <each flat face on it, NAMED> / free 3D = ONE `edgecurve`
  step (handles stored as offsets from the edge's ends, so they follow an earlier step; the edge found again by its ends, else as
  long and the same way); OpenCascade rebuilds the two faces - the named one flat, the other RULED to its far side (a filling if
  it is not a four-sided face) - checked by BRepCheck_Analyzer, a curve through the solid refused in words; the handles on the
  solid (a dashed preview while dragged, one step on letting go); ✥ / 📐 / 🌐 / ╱ Make straight. Exact volumes checked in Node
  (a box's edge bent k in the top plane = + 1000·k). Found on the way: OpenCascade lists a face's edges in no order and
  MakeWire silently DROPS one that does not join on - chain them first (a face came out inside out).
- C3. ✅ (3.216.0) a ⌒ curve in a ➰ Sweep / ⊚ Pipe path = ONE Bézier span (its handles on the path's nodes - a pipe along it =
  π r² × the curve's exact length); Shift while dragging a handle = the other one mirrored (a sketch curve's and a solid's);
  several straight edges of a solid picked + right-click = ⌒ Curve N edges - flat in <a face named on all> / free 3D in ONE
  step (a box's four top edges = its exact volume). The ⌒ curved-edges plan (C1 - C3) is DONE.

**Round I-A++++ - Tim's live moves** (asked on 5 Dec 2026; claude/PROPOSAL-LIVE-MOVE-AND-SPINE.md)
- L1. ✅ (3.198.0 / 3.199.0) a picked face / edge / corner moved and turned live.
- L2. ✅ (3.217.0) Space after a ✥ move / ⟳ turn = its dimensions in a box beside it (X / Y / Z / Distance, or the Angle) - a value +
  Enter = done again with it (the step taken back first: one ↶ step); the Measurements box types into it; drawn geometry and a
  solid's picked part (its vmove step made again).
- L3. 🟡 (3.226.0) 🧵 the spine (Tim's answers 7 Dec - claude/PROPOSAL-SPINE-L3.md): read from the timeline (the first ⬆ extrude, ⇧ pushes
  of an end face = nodes; a side push / a 🔗 welded boss = a branch with a shared node); 👁 Spine in the 🧊 panel; drag a node = ONE 🧵 step
  (bend there - the ends stay; Shift = carry everything after); a shared node: both follow (the junction moves with its branch) or
  right-click ▸ Only this branch moves; body3docc spinemove (cut at the section planes, corners moved, fused). Straight (polygonal)
  sections only; not yet: round sections (re-loft), revolve / sweep spines, click to add a node, typed x,y,z / Space after a drag.
  (3.227.0) round / irregular sections bend (re-lofted), double-click the line = a node, branches on a bent piece bend along.
  (3.228.0) every solid has a spine: a loft's sections (drag = offs), a sweep's path nodes, a revolve's arc (its far end = the angle).
  (3.229.0) a full turn's ring drag = the whole solid moved; end pushes extend loft / sweep / revolve spines; typed x,y,z after a drag.

**Round I-A+++++ - Tim's 🖼 canvases** (asked on 5 Dec 2026; claude/PROPOSAL-CANVASES.md)
- C1. ✅ (3.218.0) 🖼 Canvas: a picture on Top / Front / Right / the sketch plane (100 px = 1 m), 📏 Calibrate (two points + their
  real distance - scaled about the first), width / place / turn / offset / opacity / flips / hide / lock / delete, one ↶ step each,
  saved with the model (ppgeo, lib/pushPull.js); drawn as a picture quad that is never picked.
- C2. ✅ (3.219.0) 🧊 Model from canvases: each shown canvas's picture traced (border colour / see-through, a Threshold per canvas,
  the biggest shape + holes, along the pixel edges, RDP) into a profile on its plane; one = extruded to a Depth, two or three =
  each extruded through and ⊕ intersected with the first (two squares = a cube exactly, + a top circle = a cylinder within the
  tracing's steps). ✅ (3.220.0) ↻ Revolve: the picked canvas's outline cut at an axis (│ its middle / ▏ its left edge / ─ across;
  the picture's turn followed; a hole on the axis left out, > 2 crossings refused) and turned 360° - its frame's own Y = the axis
  (exact on a turned canvas); 👁 Outline previews the traced shapes / the kept half before building. Stability / UX: the outlines
  traced once per picture + threshold + place (the preview and the build share them); "round the ax edge" now "round its axis".
- C3. ✅ (3.235.0) ✨ AI clean per canvas (the AI matte - /api/subject/matte - before tracing; plain when not installed). Also 3.235.0:
  ↻ an Angle + ⊕ cut by the other views, the canvases in the 🗂 Outline, and 🖼 a picture on a solid's FACE (any face - the plane
  touching it where clicked) traced onto the surface (ppsurf) for ⌧ cut through / ⬇ pocket / ▣ deboss / ⧈ emboss / ⬆ boss.

**Round I-A++++++ - Tim's ▣ cover + slot for 3D printing** (asked on 7 Dec 2026; claude/PROPOSAL-COVER.md)
- ✅ (3.221.0) ▣ Cover + slot: a cutter solid drawn over another = ONE step - the cover (a copy of the body ⊕ intersected with the
  cutter, a new solid) + the slot (the body cut by the cutter GROWN by a Gap - body3docc combine `grow`, R.makeOffset per solid);
  the cutter used up. Next (ask): a ledge / lip under the cover, a snap tab + notch, a finger recess, the cover shown lifted out;
  the Gap editable after (today: the combine's ✎ keeps it).

**Round I-A+++++++ - Tim's 🔗 weld: a boss / pocket kept on its face** (asked 6 Dec 2026, yes 7 Dec; claude/PROPOSAL-WELD.md)
- ✅ (3.222.0) W1 + W2: a shape drawn on a solid's face and joined / cut into it = a WELDED combine (`weld: {face}`); dragging it
  (its sides / edges / corners, ✥, ⟳) slides its sketch in the host plane - the combine's `slide` {x, y, turn, cx, cy} = body3d
  slideSteps before its own steps; kept on the face (ppweld.js: the host's coplanar triangles, the outline sampled, bisection);
  typed X / Y / ⟳ in the panel's 🔗 row; 🔗 in the panel / timeline, 🔗 Unweld = the old free move. Stability / UX: the drag
  follows the face's plane (no snap to a far endpoint), a stop at the edge leaves no sliver. Next (ask): snaps / dimensions to the
  face's edges while sliding; weld for a ↻ revolve / ⊙ hole; "quads on export" (agreed) next.
- ✅ (3.224.0) "quads on export" (Tim's "minimal amount of rectangles" + "quads on export - yes"): ⤓ .obj with quads - welded,
  triangles paired into convex quads (the same drawn face; a solid's < 12°); ppquads.js; the B-rep / ⧉ Plain untouched.

**Round I-B - the Design core**
4. ❌ **Threads** (cosmetic - a texture and a note - or modelled, metric / inch tables) and **draft** (faces tilted from a
   pull direction).
5. 🟡 **Measure and inspect**: distance / angle between picks ❌; ✅ (3.202.0) 🔍 Inspect - size, volume, area, mass from a material's density, centre of mass, thinnest wall, overlap / touch / gap to another solid;
   ✅ (3.164.0) the **section view** - Tim's ✂ section slider on the right of the view (like a slicer's layer slider): one way
   (Z / X / Y / square to a picked face, a top and a bottom handle) or a box (X, Y and Z at once); closed solids show their cut
   faces filled, a section outline, handles snap to the model's levels, ↑ ↓ step level to level, the cut follows the orbit and
   the model's changes, cut-away geometry cannot be picked. Fixed on the way: the Sketcher's own keys took the arrow keys from
   any control in the view (now a control can keep its keys - [data-ownkeys]).
6. ✅ (3.307.0) **STEP import** as solids (a base feature with no history, faces still pushed / filleted after it) - ☰ File ▸ 🧊 A STEP
   solid… (ppstep.js): the file kept in the project's models3d (lib/stepFiles.js, routes/stepFiles.js - the same bytes twice = one copy),
   read by OpenCascade in the page (body3docc readStep - mm), a solid whose first step is ⤒ STEP (body3d `stepbase` {file, part}); its
   parts = ▦ a solid each (in their places) or ⊕ one, ONE undo step (PPSolid.createMany); surfaces that close are sewn into a solid,
   open ones refused in words. Found on the way: ⤒ From this computer took only meshes - a .step there now becomes a solid; an
   OpenCascade read holds the page - the busy pill is drawn before it starts.
7. 🟡 **Components and assemblies**: a browser tree (components, bodies, sketches, planes), solids as components, ground one,
   move / rotate them. ✅ (3.309.0) 🗂 Outline ▸ 🧩 Components (ppcomps.js - M.comps, saved): ＋ from the picked solids, their bodies
   under each, a click picks all, 👁, ✥ x, y, z, ⟳ round its middle, 📌 ground (the ✥ / ⟳ / ⤡ tools refuse its bodies in words),
   🗑 dissolve, rename - one undo step each. Found on the way: an Outline row of a new kind stayed folded (its bodies hidden) - open
   by default now. ✅ (3.311.0) the open items: components inside components (＋ on a row / ⊂; moved, turned, hidden, held with what
   they are in), each row's ▱ planes + ✏ surface sketches, ⧉ linked copies that change together (the changed one copied to the
   others after every change, the same undo step), moving one in the view (its row picks all of it + ✥ Move). Found on the way: the
   model's own read-back (every change / undo) dropped a component's parent - kept now. Zoom to Selection in the image editor frames
   what a layer really draws (3.310's alignment, the last place).
8. ✅ (3.312.0) **Joints and motion**: rigid, revolute, slider, cylindrical, ball - limits, drive a joint, animate it; interference check.
   🗂 Outline ▸ ⚙ Joints (ppjoints.js - M.joints, saved): ＋ = the picked solid's component moves, joined to another or the ground, at
   the ◇ picked face (its middle / normal) else its middle round blue; − / ＋ / ✎ drive (Rodrigues turns, slides; cylindrical carries
   its origin; ball = turn + tilt, independent), ↔ limits clamp, ▶ animates and comes back (not kept), 🗑; what is joined follows a
   component's ✥ / ⟳ (their joints too); ⚠ interference = bodies of different components overlapping (PPInspect.relation on their
   faces). Not yet: joints between two picked faces of two parts (snapping one onto the other), motion links (one joint driving
   another), contact sets.
9. ✅ **2D drawings**: projected views (front / top / side / iso) with hidden lines, a section view, dimensions, a title block -
   PDF / DXF (on the 📄 Plans sheets). **3.207.0 (first step): 📐 Drawing - an A3 .svg, third-angle front / top / right + iso,
   hidden lines dashed, overall sizes + ⌀ dimensioned, a title strip (ppdrawing.js).** ✅ (3.313.0) SECTION A-A from the ✂ section
   slider's plane (sectionOf: the crossed triangles' pieces chained into outlines, hatched, in the iso's place) + the cutting-plane line
   A-A on the view that sees it edge-on. ✅ (3.314.0) hole positions: a centre mark on every ⌀, each located from the view's left /
   bottom edges by ordinate dimensions (ordsOf + spread: one value per distinct position, crowded labels spread round their mean, a
   round bar's own outline left out). ✅ (3.315.0) PDF / DXF: the sheet's .svg read back into pieces and written as a one-page A3
   vector .pdf and an R12 .dxf with a layer per kind of line (ppdrawout.js; 📐 Drawing's menu, ⤓ Export). ✅ (3.317.0) on the 📄 Plans sheets: "📐 Solids - a drawing
   of each" adds a page per solid after the plans (ppdrawing sheet {paper} + plansPages, ppdrawout toPlans, ppsheets compose +
   renumber). ✅ (3.320.0) the parts beyond the cut drawn in the section (beyondOf: the mesh clipped to the kept side,
   seen along n, hidden by itself or by the cut face). Item 9 DONE.
10. ✅ (3.303.0) **The parameters table**: named parameters with formulas (the engine reads them), a feature's value typed as one -
   ƒx Parameters in the solid's panel, one table per model (saved with it), a name / formula in any length box, rename follows (ppparams.js).

**Round I-C - materials, sheet metal, surfaces**
11. ✅ **Appearance and physical materials** (a library: metals, plastics, woods - colour, roughness, density) and a render
   (the ✨ real photo / the 3D view's PBR). ✅ (3.321.0) M1: ppmaterials.js - 32 materials on a solid OR its ◇ picked faces
   (so.pm, so.fmat found again by place after rebuilds), metal / rough / see-through + a studio reflection in the view, the colour box
   a tint, Inspect's mass from it, saved, .glb PBR. ✅ (3.322.0) M3: ✨ photo names the materials (PPMaterials.wordsOf -> ppreal
   sceneWords), 🎥 Render without AI (pprender.js). Item 11 DONE (a material browser with sphere swatches can follow if wanted).
12. 🟡 **Sheet metal I**: rules (thickness, bend radius, K-factor), base face, flange, bends. ✅ (3.325.0) the rules on the body
   (▤ Sheet metal, ppsheet.js), the base face = the first ⬆ Extrude, ⌐ Flange on picked thin sides (length, angle ≤ 180°, radius, up /
   down; OpenCascade flangeOn). ✅ (3.326.0) a fold along a drawn line (✏ Draw on it ▸ ⌐, foldOn: the strip BA centred on
   the line, only the sheet's layer and the line's length bend, all layers past it move - a box from a net, origami), cuts through
   from drawn shapes by default on sheet metal, material presets. Still open: partial flanges / corner reliefs, hems.
13. 🟡 **Sheet metal II**: unfold / flat pattern, DXF of the flat pattern. ✅ (3.327.0) ▭ Flat pattern (ppflat.js + body3docc
   flatOf / flatFlange): from the steps - folds left out (their lines kept), flanges laid flat with BA, the top face's outline at 1:1 +
   bend lines (up / down, angle, R) -> .dxf / .pdf / .svg. Still open: steps on parts already bent (a flange on a flange, origami past
   the first layer) - listed as not unfolded; a 3D unfold animation.
14. ❌ **Surfaces I**: extrude / revolve / loft / sweep as surfaces, patch.
15. ❌ **Surfaces II**: trim, extend, stitch (into a solid), thicken.

**Then:** the image editor's 🧊 3D bar trimmed back to simple 3D from shapes - **ask Tim first** (it removes tools).

**Not planned:** CAM (toolpaths), simulation (stress / thermal), T-spline sculpting (Form), cloud data / collaboration (bitGen
is local-first).
