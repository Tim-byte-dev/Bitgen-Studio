// routes/phraseBook.js — 3.448.0: 📖 phrases - say it your way (lib/phraseBook.js). Mounted from routes/index.js.
//   GET  /api/phrases               -> {all: [{means, also, mine}], mine: [...], shipped: [...]}
//   POST /api/phrases  {entries}    -> {mine}   your entries saved (bitGen's stay as shipped)
//   POST /api/phrases/test {text}   -> {text, hits: [{said, means}]}   what bitGen hears
"use strict";
function mount(app) {
  const P = () => require("../lib/phraseBook");
  const wrap = (fn) => (req, res) => { try { res.json(fn(req)); } catch (e) { res.status(e.status || 500).json({ ok: false, error: e.message || String(e) }); } };
  app.get("/api/phrases", wrap(() => ({ ok: true, all: P().all(), mine: P().mine(), shipped: P().shipped() })));
  app.post("/api/phrases", wrap((req) => ({ ok: true, mine: P().save((req.body || {}).entries) })));
  app.post("/api/phrases/test", wrap((req) => Object.assign({ ok: true }, P().canon(String((req.body || {}).text || "").slice(0, 2000)))));
}
module.exports = { mount };
