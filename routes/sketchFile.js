// bitGen Studio — routes/sketchFile.js (3.567.0): the 📏 Sketcher's .bgs files (lib/sketchFile.js). Mounted from routes/index.js.
//   POST /api/sketchfile/save    {path, name, model, view}   -> {path, size, pictures, missing}   written where the Save dialog said
//   POST /api/sketchfile/pack    {name, model, view}         -> the file itself (a page that is not on this computer downloads it)
//   POST /api/sketchfile/open    {path}                      -> {name, path, again}               a model of the open project now
//   POST /api/sketchfile/upload?name=   the file's bytes     -> {name, path: null, again}
"use strict";
const SF = require("../lib/sketchFile");
function mount(app) {
  const express = require("express"), J = express.json({ limit: "97mb" }), R = express.raw({ type: () => true, limit: "401mb" });
  const run = (fn) => (req, res) => { try { fn(req, res); } catch (e) { res.status(e.status || 500).json({ error: String((e && e.message) || e) }); } };
  app.post("/api/sketchfile/save", J, run((req, res) => { const b = req.body || {}; res.json(SF.save(b.path, b)); }));
  app.post("/api/sketchfile/pack", J, run((req, res) => { const r = SF.pack(req.body || {}); res.setHeader("X-Pictures", String(r.pictures)); res.setHeader("X-Missing", encodeURIComponent(r.missing.join(", "))); res.type("application/octet-stream").send(r.buf); }));
  app.post("/api/sketchfile/open", J, run((req, res) => res.json(SF.open((req.body || {}).path))));
  app.post("/api/sketchfile/upload", R, run((req, res) => res.json(SF.openBytes(Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0), String(req.query.name || "model")))));
}
module.exports = { mount };
