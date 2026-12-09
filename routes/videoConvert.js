// bitGen Studio — routes/videoConvert.js (3.288.0): 📘 a video converted for Facebook from the preview dialog (lib/videoConvert.js)
//   POST /api/videoconvert/start {url, fps: 30 | 60 | "keep", audio: 128 | 160 | 192, quality: high | standard | small} -> {id, name}
//   GET  /api/videoconvert/status?id=<id>  -> {state: running | done | error, pct 0..1, name, url, error}
"use strict";
function mount(app) {
  const V = require("../lib/videoConvert");
  const fail = (res, e) => res.status(e.status || 500).json({ error: String((e && e.message) || e) });
  app.post("/api/videoconvert/start", require("express").json({ limit: "16kb" }), (req, res) => {
    const b = req.body || {};
    try { res.json(V.start(String(b.url || ""), { fps: b.fps, audio: b.audio, quality: b.quality })); } catch (e) { fail(res, e); }
  });
  app.get("/api/videoconvert/status", (req, res) => { try { res.json(V.status(req.query.id)); } catch (e) { fail(res, e); } });
}
module.exports = { mount };
