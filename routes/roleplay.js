// routes/roleplay.js — 3.421.0: 🎭 immersive roleplay's 🔊 sounds (lib/roleplay.js). Mounted from routes/index.js (never server.js).
//   POST /api/roleplay/sfx {cues: [{text, loop}]}  -> {ok, sounds: [{key, text, loop, ready, url} | {key, text, loop, job}]}
//   GET  /api/roleplay/sfx/:key                    -> {ready, url} | {job, state} | {error}
//   GET  /api/roleplay/needs                       -> {files} (Stable Audio Open's - the page's models check before a sound is made)
"use strict";
function mount(app) {
  const express = require("express");
  const R = () => require("../lib/roleplay");
  const fail = (res, e) => res.status(e.status || 500).json({ ok: false, error: String((e && e.message) || e) });
  app.post("/api/roleplay/sfx", express.json({ limit: "64kb" }), (req, res) => {
    try { const b = req.body || {}; res.json({ ok: true, sounds: R().sounds(Array.isArray(b.cues) ? b.cues : []) }); } catch (e) { fail(res, e); }
  });
  app.get("/api/roleplay/sfx/:key", (req, res) => { try { const r = R().status(req.params.key); res.status(r.status || 200).json(r); } catch (e) { fail(res, e); } });
  app.get("/api/roleplay/needs", (_q, res) => { try { res.json(R().needs()); } catch (e) { fail(res, e); } });
}
module.exports = { mount };
