// bitGen Studio — routes/maps.js (3.395.0): 🗺 Settings ▸ General ▸ 🗺 Maps (lib/maps.js). Mounted from routes/index.js (never server.js).
//   GET  /api/maps/settings            -> {home, work, google: {on, hasKey, tail}}      (the key never comes back)
//   POST /api/maps/settings {home, work, googleOn, googleKey}
//   POST /api/maps/test                -> {ok, summary}   one Routes API call (Parliament House -> Canberra Centre)
//   POST /api/maps/route {from, to, mode, when, arrive, loc}  -> the route (a character's maps_route, for a page or a test)
//   3.398.0: GET /api/maps/usage?month=YYYY-MM -> this month's Google calls, priced (lib/googleUsage.js)
//            POST /api/maps/used {sku: "dynmap", what}  the page drew a Google map (counted)       - this computer only
//   3.400.0: POST /api/maps/nav {to, mode, loc} -> a route for the 📱 app to follow (path + steps - lib/mapsNav.js)
//            GET  /api/maps/jskey  -> {key}  the key for the Maps JavaScript API on the 📱 Phone docker's map - this computer only
"use strict";
const M = () => require("../lib/maps");
function mount(app) {
  const J = require("express").json({ limit: "64kb" });
  const wrap = (fn) => async (req, res) => { try { res.json(await fn(req)); } catch (e) { res.status(e.status || 500).json({ error: String(e.message || e) }); } };
  app.get("/api/maps/settings", wrap(() => M().view()));
  app.post("/api/maps/settings", J, wrap((req) => M().save(req.body || {})));
  app.post("/api/maps/test", J, wrap(() => M().test()));
  const local = (req) => { if (!require("../lib/remoteGuard").isLoopback(req)) throw Object.assign(new Error("only on the PC itself"), { status: 403 }); };
  app.get("/api/maps/usage", wrap((req) => require("../lib/googleUsage").month(String(req.query.month || ""))));
  app.post("/api/maps/used", J, wrap((req) => { local(req); const b = req.body || {}; return { ok: require("../lib/googleUsage").note(b.sku === "dynmap" ? "dynmap" : "", b.what, b.ok !== false) }; }));
  app.get("/api/maps/jskey", wrap((req) => { local(req); const s = M().settings(); if (s.engine !== "google" || !s.google.key) throw Object.assign(new Error("the map is OpenStreetMap (or no Google key)"), { status: 404 }); return { key: s.google.key }; }));
  // 3.400.0: 🧭 the 📱 app's 🗺 Map tab - a route to follow from the phone's position (lib/mapsNav.js), turn by turn; one counted call
  app.post("/api/maps/nav", J, wrap((req) => { const b = req.body || {}, s = M().settings(); return require("../lib/mapsNav").plan({ to: b.to, mode: b.mode, loc: b.loc }, { home: s.home, work: s.work }); }));
  app.post("/api/maps/route", J, wrap((req) => { const b = req.body || {}, s = M().settings(); return M().route(b, { home: s.home, work: s.work, loc: M().isLatLng(b.loc) ? b.loc : null }); }));
}
module.exports = { mount };
