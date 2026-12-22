// bitGen Studio — routes/llmEyes.js (3.511.0): ⬇ a chat model's missing vision file (lib/llmEyes.js), from the ✨ captioner list.
//   POST /api/llmeyes/get {file}  start it -> {busy, file, got, total, error, done}      GET /api/llmeyes/state
"use strict";
function mount(app) {
  const E = require("../lib/llmEyes");
  app.get("/api/llmeyes/state", (_req, res) => res.json(E.state()));
  app.post("/api/llmeyes/get", require("express").json(), (req, res) => { try { res.json(E.get((req.body || {}).file)); } catch (e) { res.status(e.status || 500).json({ error: String((e && e.message) || e) }); } });
}
module.exports = { mount };
