// routes/mindTest.js — 3.596.0: 🧪 THE MEMORY TEST of a character (lib/mindTest.js). Mounted from routes/index.js.
//   GET  /api/mindtest?name=            -> how far it is, the last result, the earlier ones
//   POST /api/mindtest/run {name, llm}     POST /api/mindtest/stop {name}
//   POST /api/mindtest/fix {name, k, id, i}   turn one mark round       GET /api/mindtest/report?name=  -> text/markdown
"use strict";
function mount(app) {
  const T = () => require("../lib/mindTest"), wrap = (fn) => async (req, res) => { try { res.json(await fn(req.method === "GET" ? req.query || {} : req.body || {})); } catch (e) { res.status(e.status || 500).json({ ok: false, error: e.message || String(e) }); } };
  app.get("/api/mindtest", wrap((b) => T().state(b.name)));
  app.post("/api/mindtest/run", wrap((b) => T().run(require("../lib/core"), b.name, { llm: b.llm })));
  app.post("/api/mindtest/stop", wrap((b) => T().stop(b.name)));
  app.post("/api/mindtest/fix", wrap((b) => T().fix(b.name, { k: String(b.k || ""), id: String(b.id || ""), i: b.i })));
  app.get("/api/mindtest/report", (req, res) => { try { res.type("text/markdown; charset=utf-8").send(T().report(req.query.name)); } catch (e) { res.status(e.status || 500).json({ ok: false, error: e.message }); } });
}
module.exports = { mount };
