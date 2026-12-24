// bitGen Studio — routes/scriptwriter.js (3.533.0): 🎬 Jesse Paul, the music video scriptwriter (lib/scriptJesse.js). Mounted from routes/index.js.
//   GET  /api/scriptwriter           {name, speaksAs, script} ("" = not made yet; script = the one he is on in this project | null)
//   POST /api/scriptwriter/ensure    {name?} -> {ok, name, made, llm_file, speaksAs, pack}
"use strict";
const express = require("express");
function mount(app) {
  const json = express.json({ limit: "128kb" }), S = () => require("../lib/scriptJesse");
  const bad = (res, e) => res.status(e.status || 500).json({ ok: false, error: String((e && e.message) || e) });
  app.get("/api/scriptwriter", (req, res) => { try { const pj = req.query.project || undefined, n = S().find(pj), p = n ? require("../lib/characters").readProfile(n, pj) : null; res.json({ name: n, speaksAs: p ? require("../lib/characterMind").speaker(p) : "", script: n ? S().current(require("../lib/core"), n, pj) : null }); } catch (e) { bad(res, e); } });
  app.post("/api/scriptwriter/ensure", json, (req, res) => {
    try { const b = req.body || {}, r = S().ensure(b.project || undefined, b.name ? String(b.name).slice(0, 80) : undefined, { speaksAs: b.speaksAs });
      res.json({ ok: true, name: r.profile.name, made: r.made, llm_file: r.profile.llm_file || "", speaksAs: (r.profile.bitgen || {}).speaksAs || "", pack: r.pack }); } catch (e) { bad(res, e); }
  });
}
module.exports = { mount };
