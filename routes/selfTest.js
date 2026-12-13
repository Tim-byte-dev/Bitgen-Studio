// bitGen Studio — routes/selfTest.js (3.365.0): 🔬 the admin's self-test (lib/selfTest.js). Mounted from routes/index.js
// (never server.js). Tim: "… show me the result of the tests it did and i confirm that it worked?" + "only make visible to
// user admin": every route but /api/selftest/admin answers 403 unless this PC is signed in to the bitGen Community as an
// admin (lib/adminGate.js - asked again when the kept answer is old).
//   GET  /api/selftest/admin                 {admin} - the page shows 🔬 only when true
//   GET  /api/selftest/results               {results (failures first), counts, queue}   (a waiting website report is sent too)
//   POST /api/selftest/result {run}          one item's run from the page: {version, id, title, feature, status, checks, log, shots[{url,label}], at, ms, reason}
//   POST /api/selftest/confirm {version, id, ok, note}   ✓ / ✗ (✗ needs a note) -> the testers' checklist + the website
//   GET  /api/selftest/shot/:name            a screenshot
"use strict";
const ST = require("../lib/selfTest");
const gate = () => require("../lib/adminGate");

async function gateAdmin() { try { return await Promise.race([gate().refresh(), new Promise((r) => setTimeout(() => r(false), 6000))]); } catch (e) { return false; } }
let isAdmin = gateAdmin;
const adminOnly = (fn) => async (q, res) => {
  if (!(await isAdmin())) return res.status(403).json({ error: "the self-test is for a bitGen Community admin - sign in as one (💬 Community)" });
  try { await fn(q, res); } catch (e) { res.status(500).json({ error: String(e.message || e) }); }
};

function mount(app, opts) {
  isAdmin = (opts && opts.isAdmin) || gateAdmin;               // tests: {isAdmin: () => true | false}
  const express = require("express");
  app.get("/api/selftest/admin", async (_q, res) => res.json({ admin: await isAdmin() }));
  app.get("/api/selftest/results", adminOnly(async (_q, res) => { const sent = await ST.flush().catch(() => null); res.json(Object.assign(ST.list(), { sent })); }));
  app.post("/api/selftest/result", express.json({ limit: "24mb" }), adminOnly(async (q, res) => { const r = ST.save(q.body || {}); res.status(r.error ? 400 : 200).json(r); }));
  app.post("/api/selftest/confirm", express.json({ limit: "32kb" }), adminOnly(async (q, res) => { const r = await ST.confirm(q.body || {}); res.status(r.error ? 400 : 200).json(r); }));
  app.get("/api/selftest/shot/:name", adminOnly(async (q, res) => { const f = ST.shotPath(q.params.name); if (!f) return res.status(404).end(); res.sendFile(f); }));
}
module.exports = { mount };
