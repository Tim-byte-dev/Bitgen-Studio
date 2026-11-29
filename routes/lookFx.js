// bitGen Studio — routes/lookFx.js (3.37.0): 🎯 AI focus / 🙂 face retouch - a clip's look file (lib/lookFx.js). Mounted by
// routes/index.js (never server.js).
//   POST /api/clipfx/look {name, focus, retouch, retry}  -> {ok, state, file, url, progress, error, need}   (starts it once)
//   GET  /api/clipfx/look/file/:file              the made file (the canvas plays it)
//   GET  /api/clipfx/look/status?part=depth|face  {installed} (static/needinstall.js's look_depth / look_face parts)
"use strict";
const L = require("../lib/lookFx");
const fail = (res, e) => res.status((e && e.status) || 500).json({ ok: false, error: String((e && e.message) || e) });
function mount(app) {
  const J = require("express").json({ limit: "256kb" });
  app.post("/api/clipfx/look", J, (req, res) => { try { res.json(Object.assign({ ok: true }, L.want(req.body || {}))); } catch (e) { fail(res, e); } });
  app.get("/api/clipfx/look/file/:file", (req, res) => {
    const f = L.fileFor(req.params.file);
    if (!f) return res.status(404).json({ ok: false, error: "not made (yet)" });
    res.sendFile(f);
  });
  app.get("/api/clipfx/look/status", (req, res) => {
    const A = require("../lib/lookAddon"), part = String(req.query.part || "");
    res.json({ installed: part === "depth" || part === "face" ? A.present(part) : A.status().installed });
  });
}
module.exports = { mount };
