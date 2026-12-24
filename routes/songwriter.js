// bitGen Studio — routes/songwriter.js (3.532.0): 🎵 Leslie Haines, the songwriter (lib/songwriterLeslie.js). Mounted from routes/index.js.
//   GET  /api/songwriter           {name, speaksAs, song} ("" = not made yet; song = the one she is on in this project | null)
//   POST /api/songwriter/ensure    {name?} -> {ok, name, made, llm_file, speaksAs, pack}
"use strict";
const express = require("express");
function mount(app) {
  const json = express.json({ limit: "128kb" }), S = () => require("../lib/songwriterLeslie");
  const bad = (res, e) => res.status(e.status || 500).json({ ok: false, error: String((e && e.message) || e) });
  app.get("/api/songwriter", (req, res) => { try { const pj = req.query.project || undefined, n = S().find(pj), p = n ? require("../lib/characters").readProfile(n, pj) : null; res.json({ name: n, speaksAs: p ? require("../lib/characterMind").speaker(p) : "", song: n ? S().current(require("../lib/core"), n, pj) : null }); } catch (e) { bad(res, e); } });
  app.post("/api/songwriter/ensure", json, (req, res) => {
    try { const b = req.body || {}, r = S().ensure(b.project || undefined, b.name ? String(b.name).slice(0, 80) : undefined, { speaksAs: b.speaksAs });
      res.json({ ok: true, name: r.profile.name, made: r.made, llm_file: r.profile.llm_file || "", speaksAs: (r.profile.bitgen || {}).speaksAs || "", pack: r.pack }); } catch (e) { bad(res, e); }
  });
}
module.exports = { mount };
