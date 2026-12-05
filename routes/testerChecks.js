// bitGen Studio — routes/testerChecks.js (3.191.0): 🧪 the testers' checklist (lib/testerChecks.js). Mounted from
// routes/index.js (never server.js).
//   GET  /api/tester/items[?version=x.y.z]   {version, items [{version, id, text, where, state, note, at}], open, works, broken, log}
//   POST /api/tester/mark {version, id, state: works|broken|open, note}   ✗ needs a note; the answer goes into logs/tester-log.txt
//   GET  /api/tester/log[?download=1]        the log (a summary on top) - text/plain; download = tester-log.txt
"use strict";
const TC = require("../lib/testerChecks");

function mount(app) {
  const express = require("express");
  const J = express.json({ limit: "32kb" });
  app.get("/api/tester/items", (q, res) => { try { res.json(TC.list(q.query.version)); } catch (e) { res.status(500).json({ error: String(e.message || e) }); } });
  app.post("/api/tester/mark", J, (q, res) => {
    try { const r = TC.mark(q.body || {}); res.status(r.error ? 400 : 200).json(r); } catch (e) { res.status(500).json({ error: String(e.message || e) }); }
  });
  app.get("/api/tester/log", (q, res) => {
    try {
      res.type("text/plain; charset=utf-8");
      if (q.query.download) res.setHeader("Content-Disposition", 'attachment; filename="tester-log.txt"');
      res.send(TC.logText(q.query.version));
    } catch (e) { res.status(500).json({ error: String(e.message || e) }); }
  });
}
module.exports = { mount };
