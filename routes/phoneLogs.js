// bitGen Studio — routes/phoneLogs.js (3.406.0): 💬 the phone's texts + 📞 its call log, kept on this PC (lib/phoneLogs.js). Mounted from
// routes/index.js BEFORE routes/phone.js (its DELETE /api/phone/:id would take /api/phone/logs). Never server.js.
//   POST   /api/phone/app/logs  {sms:[…], calls:[…]}  the 📱 bitGen app (its paired key, or this computer) - never a 📟 finder's key
//          -> {ok, added, total, since}          GET /api/phone/app/logs/since -> {since: {sms, calls}} (where the phone starts reading)
//   GET    /api/phone/logs                 -> {state, threads (newest first), calls (the last 300)}    ?q= a name / number / words
//   GET    /api/phone/logs/thread?key=      one conversation, oldest first
//   GET    /api/phone/logs/calls?kind=&q=   calls (in / out / missed / rejected / blocked / voicemail)
//   DELETE /api/phone/logs                 🗑 forget them all (the phone keeps its own)
"use strict";
function mount(app) {
  const L = () => require("../lib/phoneLogs");
  const J = require("express").json({ limit: "8mb" });
  const wrap = (fn) => async (req, res) => { try { res.json(await fn(req)); } catch (e) { res.status(e.status || 500).json({ error: String(e.message || e) }); } };
  app.post("/api/phone/app/logs", J, wrap((req) => {
    if (req.finder) throw Object.assign(new Error("a finder phone sends no texts or calls"), { status: 403 });
    return L().merge("app", req.body || {});
  }));
  app.get("/api/phone/app/logs/since", wrap(() => ({ since: L().state("app").since })));   // the phone: where to start (🗑 here = from the start)
  app.get("/api/phone/logs", wrap((req) => ({ state: L().state("app"), threads: L().threads("app", req.query.q).slice(0, 500), calls: L().calls("app", { q: req.query.q }).slice(0, 300) })));
  app.get("/api/phone/logs/thread", wrap((req) => ({ messages: L().thread("app", String(req.query.key || "")) })));
  app.get("/api/phone/logs/calls", wrap((req) => ({ calls: L().calls("app", { kind: String(req.query.kind || ""), q: req.query.q }).slice(0, 2000) })));
  app.delete("/api/phone/logs", wrap(() => L().forget("app")));
}
module.exports = { mount };
