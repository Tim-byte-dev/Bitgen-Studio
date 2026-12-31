// bitGen Studio — routes/flightSim.js (3.568.0): the aircraft of ✈ Aerospace into Microsoft Flight Simulator 2024 on this computer (lib/flightSim.js). Mounted from routes/index.js.
//   GET  /api/flightsim          {windows, set {dir, sdk}, sim, sdk, running, pushed, job}
//   POST /api/flightsim          {dir?, sdk?}   the folders, kept in the settings ("" = find them)      -> the same
//   POST /api/flightsim/push?title=   the project as a .zip (the body)                                   -> the job
//                               &inside=1: only written, to be built in the simulator itself
//   POST /api/flightsim/finish   {pack}         built there: put into the simulator
//   GET  /api/flightsim/job      {stage, lines, done, ok, error}
//   POST /api/flightsim/remove   {pack}         taken out of the simulator again
"use strict";
const FS = require("../lib/flightSim");
function mount(app) {
  const express = require("express"), J = express.json(), R = express.raw({ type: () => true, limit: "900mb" }), run = (fn) => (req, res) => { try { res.json(fn(req)); } catch (e) { res.status(e.status || 500).json({ error: String((e && e.message) || e) }); } };
  app.get("/api/flightsim", run(() => FS.state())); app.post("/api/flightsim/finish", J, run((q) => FS.finish((q.body || {}).pack))); app.get("/api/flightsim/job", run(() => ({ job: FS.job() }))); app.post("/api/flightsim", J, run((q) => FS.save(q.body || {}))); app.post("/api/flightsim/remove", J, run((q) => FS.remove((q.body || {}).pack)));
  app.post("/api/flightsim/push", R, run((q) => FS.push(Buffer.isBuffer(q.body) ? q.body : Buffer.alloc(0), { title: String(q.query.title || ""), inside: q.query.inside === "1" })));
}
module.exports = { mount };
