// bitGen Studio — routes/bigBodies.js (3.38.0, EDITOR-GAP Round 3 item 1 - found by scripts/perf-harness.js): the routes
// that carry a WHOLE timeline get a 64 MB JSON parser of their own, mounted BEFORE the global express.json() (100 KB).
// The stress project (an hour, ~760 clips, 1,200 captions) is a 250 KB timeline: saving it (POST /api/timelines/<name>)
// and ⚙ Compile (POST /api/export) were refused with 413 "the request is too big" - a long real edit could not be saved
// or made. body-parser skips a body that is parsed already, so the global parser leaves these alone.
//   PATHS  the route families that send a timeline or all its captions / clips
"use strict";
const PATHS = ["/api/timelines", "/api/timeline", "/api/export", "/api/captions", "/api/tlai", "/api/autoedit"];
const LIMIT = "64mb";
function mount(app) { app.use(PATHS, require("express").json({ limit: LIMIT })); }
module.exports = { mount, PATHS, LIMIT };
