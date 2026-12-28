// bitGen Studio — routes/bigBodies.js (3.38.0, EDITOR-GAP Round 3 item 1 - found by scripts/perf-harness.js): the routes
// that carry a WHOLE timeline get a 64 MB JSON parser of their own, mounted BEFORE the global express.json() (100 KB).
// The stress project (an hour, ~760 clips, 1,200 captions) is a 250 KB timeline: saving it (POST /api/timelines/<name>)
// and ⚙ Compile (POST /api/export) were refused with 413 "the request is too big" - a long real edit could not be saved
// or made. body-parser skips a body that is parsed already, so the global parser leaves these alone.
//   PATHS  the route families that send a timeline or all its captions / clips
"use strict";
const PATHS = ["/api/timelines", "/api/timeline", "/api/export", "/api/captions", "/api/tlai", "/api/autoedit"];
const LIMIT = "64mb";
// 3.168.0: OWN  route families with a limit of their own, parsed here too because their routes mount AFTER the global
//   100 KB parser - 📏 the Sketcher's models (POST /api/pushpull/<name>: solids + sweeps + paths) past 100 KB were refused
//   ("not saved: the request is too big") before routes/pushPull.js's 33 MB parser ran
const OWN = [["/api/pushpull", "97mb"], ["/api/sketchfile", "97mb"]];   // 3.567.0: + its .bgs files
function mount(app) {
  app.use(PATHS, require("express").json({ limit: LIMIT }));
  OWN.forEach(([p, l]) => app.use(p, require("express").json({ limit: l })));
}
module.exports = { mount, PATHS, LIMIT, OWN };
