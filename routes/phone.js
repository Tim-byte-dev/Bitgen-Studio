// bitGen Studio — routes/phone.js (3.398.0): 📱 the Phone docker - where the phones are, 🔔 ring, the trail (lib/phoneFind.js).
// Mounted from routes/index.js (never server.js). :id = "app" (the paired 📱 bitGen app); finder phones come later.
//   POST   /api/phone/:id/here       {lat, lng, acc, at, battery, charging, bg, sharing, name}  -> {ring, every, sharing}  (the phone)
//   POST   /api/phone/:id/ring/stop  the phone hushed itself (it may come through the relay after the 6 hours - lib/phoneFind findOnly)
//   GET    /api/phone?since=<ms>     -> {devices: [{id, name, kind, sharing, last, age, ring, asked, trail (since), points}], keepDays}
//   POST   /api/phone/:id/ring {on}  🔔 / ■     POST /api/phone/:id/ask  📍 a fresh position, please     POST /api/phone/:id/name {name}
//   POST   /api/phone/:id/route {from, mode}  -> lib/maps.js route from home (or from) to the phone, with its line
//   DELETE /api/phone/:id/trail      🧹 the trail       DELETE /api/phone/:id   forget the phone
"use strict";
const F = () => require("../lib/phoneFind");
function mount(app) {
  const J = require("express").json({ limit: "64kb" });
  const wrap = (fn) => async (req, res) => { try { res.json(await fn(req)); } catch (e) { res.status(e.status || 500).json({ error: String(e.message || e) }); } };
  /** the 📱 bitGen app reports as "app" - from the paired device (its key: req.remote) or this computer */
  const mine = (req) => { const id = req.params.id; if (id !== "app") throw Object.assign(new Error("only the bitGen app reports here for now"), { status: 403 }); return id; };
  app.post("/api/phone/:id/here", J, wrap((req) => F().here(mine(req), req.body || {})));
  app.post("/api/phone/:id/ring/stop", J, wrap((req) => F().ring(mine(req), false, "the phone")));
  app.get("/api/phone", wrap((req) => F().view(Math.max(0, Math.min(365 * 864e5, +req.query.since || 864e5)))));
  app.post("/api/phone/:id/ring", J, wrap((req) => F().ring(req.params.id, !!(req.body || {}).on, req.remote ? "the phone" : "the PC")));
  app.post("/api/phone/:id/ask", J, wrap((req) => F().ask(req.params.id)));
  app.post("/api/phone/:id/name", J, wrap((req) => F().rename(req.params.id, (req.body || {}).name)));
  app.post("/api/phone/:id/route", J, wrap((req) => F().routeTo(req.params.id, req.body || {})));
  app.delete("/api/phone/:id/trail", wrap((req) => F().clearTrail(req.params.id)));
  app.delete("/api/phone/:id", wrap((req) => F().forget(req.params.id)));
}
module.exports = { mount };
