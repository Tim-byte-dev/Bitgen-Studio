// bitGen Studio — routes/crossView.js (3.409.0): 🎥 NEW ANGLE - a timeline clip re-shot from another camera position
// (lib/crossView.js; the job runs in the scene-tools runner: progress + cancel on /api/scene/job/:id). Mounted from
// routes/index.js (never server.js).
//   GET  /api/crossview/status          the add-on's status {installed, items, fast, note} + {workflow, presets, frames}
//   POST /api/crossview                 {name, src, from, to, move: hold|move, pose|start+end {az, el, dist}, interp,
//                                        prompt, quality: fast|full, short, seed, hfov, pivot_z, strength} -> {id, state}
//   GET  /api/crossview/warp/:name      the warp H3 was given (magenta = what the source camera never saw)
"use strict";
const CV = require("../lib/crossView");

function mount(app) {
  const express = require("express");
  const J = express.json({ limit: "64kb" });
  const send = (res, f) => { try { res.json(f()); } catch (e) { res.status(e.status || 500).json({ error: String((e && e.message) || e) }); } };
  app.get("/api/crossview/status", (_q, res) => send(res, () => CV.status()));
  app.post("/api/crossview", J, (q, res) => send(res, () => CV.request(q.body || {})));
  app.get("/api/crossview/warp/:name", (q, res) => {
    const f = CV.warpFile(q.params.name);
    if (!f) return res.status(404).json({ error: "no such warp preview" });
    res.sendFile(f);
  });
}
module.exports = { mount };
