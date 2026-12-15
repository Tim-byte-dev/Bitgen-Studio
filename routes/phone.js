// bitGen Studio — routes/phone.js (3.398.0): 📱 the Phone docker - where the phones are, 🔔 ring, the trail (lib/phoneFind.js).
// Mounted from routes/index.js (never server.js). :id = "app" (the paired 📱 bitGen app) or "finder<n>" (3.402.0: 📟 a finder phone -
// POST /api/phone/finder/new {name} on this computer -> {code, hosts}; POST /api/phone/finder/claim {code, name, model} from the finder
// on the Wi-Fi -> its key; GET /api/phone/finders; DELETE /api/phone/finder<n> forgets its key too - lib/phoneFinders.js).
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
  // 3.402.0: 📟 or a finder phone with its own key, for its own id (lib/phoneFinders.js, checked by lib/remoteGuard.js)
  const mine = (req) => { const id = req.params.id; if (id === "app" ? req.finder : req.finder !== id && !(require("../lib/remoteGuard").isLoopback(req) && /^finder\d+$/.test(id))) throw Object.assign(new Error(id === "app" ? "only the bitGen app reports as app" : "only that finder phone reports as " + id), { status: 403 }); return id; };
  const FI = () => require("../lib/phoneFinders");
  const local = (req) => { if (!require("../lib/remoteGuard").isLoopback(req)) throw Object.assign(new Error("finder phones are added on the PC itself"), { status: 403 }); };
  // the finder: its answer also says how to reach the PC away from the Wi-Fi (a quick tunnel's address changes) - only on the Wi-Fi
  app.post("/api/phone/:id/here", J, wrap((req) => Object.assign(F().here(mine(req), req.body || {}), req.finder && !req.finderVia ? { away: FI().awayInfo() } : {})));
  app.post("/api/phone/finder/new", J, wrap((req) => { local(req); return FI().newCode((req.body || {}).name); }));   // 3.402.0 🖥 ＋ a finder phone
  app.post("/api/phone/finder/claim", J, wrap((req) => FI().claim(req.body || {})));   // 📟 the finder, on the Wi-Fi (an open path - lib/remoteGuard.js)
  app.get("/api/phone/finders", wrap(() => ({ finders: FI().list() })));
  app.post("/api/phone/:id/ring/stop", J, wrap((req) => F().ring(mine(req), false, "the phone")));
  app.get("/api/phone", wrap((req) => F().view(Math.max(0, Math.min(365 * 864e5, +req.query.since || 864e5)))));
  app.post("/api/phone/:id/ring", J, wrap((req) => F().ring(req.params.id, !!(req.body || {}).on, req.remote ? "the phone" : "the PC")));
  app.post("/api/phone/:id/ask", J, wrap((req) => F().ask(req.params.id)));
  app.post("/api/phone/:id/name", J, wrap((req) => F().rename(req.params.id, (req.body || {}).name)));
  app.post("/api/phone/:id/route", J, wrap((req) => F().routeTo(req.params.id, req.body || {})));
  app.delete("/api/phone/:id/trail", wrap((req) => F().clearTrail(req.params.id)));
  app.delete("/api/phone/:id", wrap((req) => { if (/^finder\d+$/.test(req.params.id)) FI().forget(req.params.id); return F().forget(req.params.id); }));   // 3.402.0: a finder's key goes too
}
module.exports = { mount };
