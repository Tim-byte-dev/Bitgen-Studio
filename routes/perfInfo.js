// bitGen Studio — routes/perfInfo.js (3.38.1): what the RUNNING server is, for scripts/perf-harness.js's check before a run.
// The version is read ONCE when the server starts (/api/about reads package.json each time - it shows the files on disk,
// not the code that is running): after an update without a restart the two differ, and the harness says "restart it".
//   GET /api/perf/info  {version, started, big_bodies}
"use strict";
let VERSION = "";
try { VERSION = require("../package.json").version || ""; } catch { VERSION = ""; }
const STARTED = new Date().toISOString();
function mount(app) {
  app.get("/api/perf/info", (_req, res) => res.json({ version: VERSION, started: STARTED, big_bodies: require("./bigBodies").LIMIT }));
}
module.exports = { mount, VERSION };
