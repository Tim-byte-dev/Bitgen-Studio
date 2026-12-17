// bitGen Studio — routes/characterMemory.js (3.429.0): 🔎 a specialist's indexed memory (lib/charMemory.js) - the character editor's 🔎.
//   GET /api/characters/memory?name=&q=&n=   -> {counts {history, knowledge, note, book}, hits [{src, ref, date, title, text, score}]}
//        (no q: the counts only - the index brought up to date); 3.433.0: words + meaning (searchDeep), {meaning: true} when the model ran
//   GET  /api/memory/meaning/status · POST /api/memory/meaning/install   the meaning model (lib/embedder.js - the Download / Cancel box)
//   POST /api/memory/meaning/index {name} · GET ?name=                    build a character's meaning vectors now / how far it is
//   3.444.0: GET /api/characters/library/describe?name= -> {total, written, left, llm} · POST {name, max?} -> {wrote, left, total, error}
//            ✍ the library's descriptions written by the character's own LLM (lib/libraryDescribe.js)
"use strict";
function mount(app) {
  // 3.433.0: 🧠 the meaning model (lib/embedder.js) - the Download / Cancel box's status / install; build a character's meaning index now
  app.get("/api/memory/meaning/status", (req, res) => { try { res.json(require("../lib/embedder").status()); } catch (e) { res.status(500).json({ error: String(e.message || e) }); } });
  app.post("/api/memory/meaning/install", (req, res) => { try { res.json(require("../lib/embedder").install()); } catch (e) { res.status(500).json({ error: String(e.message || e) }); } });
  app.post("/api/memory/meaning/index", require("express").json(), (req, res) => {
    try {
      const b = req.body || {}, p = require("../lib/characters").readProfile(String(b.name || ""), b.project || undefined);
      if (!p) return res.status(404).json({ ok: false, error: "no character " + b.name });
      const dir = require("../lib/characterMind").mindDir(p.name, b.project || undefined), MN = require("../lib/meaning");
      if (!require("../lib/embedder").status().installed) return res.status(409).json({ ok: false, need: "meaning", error: "the meaning model is not installed" });
      MN.indexDir(dir, { budgetMs: 30 * 60000 }).catch(() => {});
      res.json({ ok: true, started: true });
    } catch (e) { res.status(500).json({ ok: false, error: String(e.message || e) }); }
  });
  app.get("/api/memory/meaning/index", (req, res) => {
    try { const p = require("../lib/characters").readProfile(String(req.query.name || ""), req.query.project || undefined); if (!p) return res.status(404).json({ ok: false });
      const r = require("../lib/meaning").runs.get(require("../lib/characterMind").mindDir(p.name, req.query.project || undefined)); res.json(Object.assign({ ok: true }, r || { state: "idle" })); }
    catch (e) { res.status(500).json({ ok: false, error: String(e.message || e) }); }
  });
  // 3.444.0: ✍ the library described in the character's own words (lib/libraryDescribe.js) - how far it is / the next lines written
  app.get("/api/characters/library/describe", (req, res) => {
    try { const p = require("../lib/characters").readProfile(String(req.query.name || ""), req.query.project || undefined); if (!p) return res.status(404).json({ ok: false, error: "no character " + req.query.name });
      res.json(Object.assign({ ok: true, name: p.name, llm: !!p.llm_file }, require("../lib/libraryDescribe").counts(require("../lib/characterMind").mindDir(p.name, req.query.project || undefined)))); }
    catch (e) { res.status(500).json({ ok: false, error: String(e.message || e) }); }
  });
  // 3.448.0: the characters with entries still to describe (their own LLM) - static/libidle.js writes them while bitGen is idle
  app.get("/api/characters/library/due", (req, res) => { try { res.json({ ok: true, due: require("../lib/libraryDescribe").due(req.query.project || undefined) }); } catch (e) { res.status(500).json({ ok: false, error: String(e.message || e) }); } });
  app.post("/api/characters/library/describe", require("express").json(), (req, res) => {
    const b = req.body || {};
    require("../lib/libraryDescribe").describe(require("../lib/core"), { name: String(b.name || ""), project: b.project || undefined, max: +b.max || undefined, background: !!b.background })
      .then((r) => res.json(Object.assign({ ok: !r.error || r.wrote > 0 }, r))).catch((e) => res.status(e.status || 500).json({ ok: false, error: String(e.message || e) }));
  });
  app.get("/api/characters/memory", (req, res) => {
    try {
      const p = require("../lib/characters").readProfile(String(req.query.name || ""), req.query.project || undefined);
      if (!p) return res.status(404).json({ ok: false, error: "no character " + req.query.name });
      const MEM = require("../lib/charMemory"), dir = require("../lib/characterMind").mindDir(p.name, req.query.project || undefined), q = String(req.query.q || "").slice(0, 400).trim();
      if (!q) return res.json({ ok: true, name: p.name, counts: Object.assign(MEM.build(dir).counts, { history: MEM.dayCount(dir) }, MEM.libCounts(dir)), hits: [] });   /* 3.432.0: + the library */   // 3.431.0: history = days
      MEM.searchDeep(dir, q, +req.query.n || 12).then((r) => res.json(Object.assign({ ok: true, name: p.name, q }, r))).catch((e) => res.status(500).json({ ok: false, error: String(e.message || e) }));   // 3.433.0: words + meaning
    } catch (e) { res.status(500).json({ ok: false, error: String(e.message || e) }); }
  });
}
module.exports = { mount };
