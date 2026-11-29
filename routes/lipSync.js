// bitGen Studio — routes/lipSync.js (3.32.0): 👄 lip sync after 🌐 Dub (lib/lipSync.js, the engines lib/lipSyncAddon.js).
// Mounted by routes/index.js (never server.js). The download is the Add-ons job (POST /api/addons/lipsync/install {items}).
//   GET  /api/lipsync/status[?engine=id]   {installed (that engine, or any), items: [{id, label, size, present}]}
//   POST /api/lipsync/start {engine, name, in, out, audio}  -> {id}   (409: running, or the engine is not installed)
//   GET  /api/lipsync/:id                  {state, step, log, result: {name, dur, engine}, error}
//   POST /api/lipsync/:id/cancel
"use strict";
const L = require("../lib/lipSync");
const A = require("../lib/lipSyncAddon");
const fail = (res, e) => res.status(e.status || 500).json({ error: String((e && e.message) || e) });

function mount(app) {
  const J = require("express").json({ limit: "1mb" });
  app.get("/api/lipsync/status", (req, res) => {
    try {
      const s = A.status(), id = String(req.query.engine || "");
      const one = id && A.item(id);
      res.json(Object.assign({}, s, one ? { installed: A.present(id), engine: id } : {}));
    } catch (e) { fail(res, e); }
  });
  app.post("/api/lipsync/start", J, (req, res) => { try { res.json({ ok: true, ...L.start(req.body || {}) }); } catch (e) { fail(res, e); } });
  app.get("/api/lipsync/:id", (req, res) => { try { res.json(L.job(req.params.id)); } catch (e) { fail(res, e); } });
  app.post("/api/lipsync/:id/cancel", (req, res) => { try { res.json(L.cancel(req.params.id)); } catch (e) { fail(res, e); } });
}
module.exports = { mount };
