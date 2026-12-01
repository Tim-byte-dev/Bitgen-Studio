#!/usr/bin/env node
/* bitGen Studio 3.88.0: the Vanishing Point and Text & Path tools on the timeline's ribbon (ext/timelinedock/tlietools.js) -
 * the wiring. Tim: "add the vp tools and all the text /path tools to the main timeline docker" */
"use strict";
const fs = require("fs"), path = require("path");
let pass = 0, fail = 0;
const check = (n, c) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n); } };
const rd = (...f) => fs.readFileSync(path.join(__dirname, "..", ...f), "utf8");
const T = rd("ext", "timelinedock", "tlietools.js"), EXT = JSON.parse(rd("ext", "timelinedock", "ext.json")).scripts, CB = rd("static", "cadbar.js");
check("tlietools.js loads with the timeline (after tlcadbar.js - it waits for TlCadBar.addTab)", EXT.includes("tlietools.js") && EXT.indexOf("tlietools.js") > EXT.indexOf("tlcadbar.js") && /window\.TlCadBar && window\.TlCadBar\.addTab/.test(T));
check("a Vanishing Point tab: open on this frame / a blank picture, every mode, the presets, Extract, Grid → layer, Apply, Close", ["vp_frame", "vp_blank", "vp_cube", "vp_cyl", "vp_sph", "vp_extract", "vp_grid", "vp_apply", "vp_close"].every((id) => T.includes(`"${id}"`)) && ["create", "edit", "place", "marquee", "stamp", "brush", "measure"].every((m) => T.includes(`vpMode("${m}"`)));
check("a Text & Path tab: the timeline's Text / 3D Text / Path; the image editor's three Type tools, Add Text to Path, Orbit, all nine pen tools, Show / Hide all paths, the Paths tab",
  ["text", "path"].every((t) => T.includes(`tlT("${t}"`)) && ["type", "vtype", "typepath", "pen", "freepen", "curvpen", "addanchor", "delanchor", "convanchor", "pathsel", "directsel", "customshape"].every((t) => T.includes(`ieT("${t}"`)) && /ieCmd\("layer\.addtexttopath"\)/.test(T) && /ieCmd\("path3d\.orbit"\)/.test(T) && /E\.pathVis\.all\(!any\)/.test(T));
check("an image-editor tool first opens the frame at the playhead there (unless it already holds one from the timeline)", /if \(!fresh && fromTl\(E\)\) return Promise\.resolve\(E\);/.test(T) && /img\.src = C\.snapshot\(\)/.test(T) && /"timeline-" \+ \(blank/.test(T));
check("the ribbon's tab row wraps when the docker is narrow (the tabs stay reachable)", /\.cbtabs\{display:flex;flex-wrap:wrap;/.test(CB));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
