// routes/paletteAi.js — ✨ palettes from words for Recolor Artwork (3.118.0, lib/paletteAi.js). Mounted from routes/index.js.
//   POST /api/palette/words  {words, n, count} -> {palettes: [{name, colors}]}
//   GET  /api/palette/llm    -> {installed}   (static/needinstall.js's "llm" part: the ⬇ Download / Cancel box)
"use strict";
const express = require("express");
function mount(app) {
  const J = express.json({ limit: "1mb" });
  const wrap = (fn) => async (req, res) => { try { res.json(await fn(req)); } catch (e) { res.status(e.status || 500).json({ error: e.message || String(e) }); } };
  const P = () => require("../lib/paletteAi");
  app.post("/api/palette/words", J, wrap((req) => P().wordsToPalettes(req.body || {})));
  app.get("/api/palette/llm", wrap(() => P().llmReady()));
}
module.exports = { mount };
