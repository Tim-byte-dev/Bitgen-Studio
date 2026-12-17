// bitGen Studio — routes/characterMemory.js (3.429.0): 🔎 a specialist's indexed memory (lib/charMemory.js) - the character editor's 🔎.
//   GET /api/characters/memory?name=&q=&n=   -> {counts {history, knowledge, note, book}, hits [{src, ref, date, title, text, score}]}
//        (no q: the counts only - the index brought up to date)
"use strict";
function mount(app) {
  app.get("/api/characters/memory", (req, res) => {
    try {
      const p = require("../lib/characters").readProfile(String(req.query.name || ""), req.query.project || undefined);
      if (!p) return res.status(404).json({ ok: false, error: "no character " + req.query.name });
      const MEM = require("../lib/charMemory"), dir = require("../lib/characterMind").mindDir(p.name, req.query.project || undefined), q = String(req.query.q || "").slice(0, 400).trim();
      if (!q) return res.json({ ok: true, name: p.name, counts: Object.assign(MEM.build(dir).counts, { history: MEM.dayCount(dir) }, MEM.libCounts(dir)), hits: [] });   /* 3.432.0: + the library */   // 3.431.0: history = days
      res.json(Object.assign({ ok: true, name: p.name, q }, MEM.search(dir, q, +req.query.n || 12)));
    } catch (e) { res.status(500).json({ ok: false, error: String(e.message || e) }); }
  });
}
module.exports = { mount };
