// bitGen Studio — routes/maps.js (3.395.0): 🗺 Settings ▸ General ▸ 🗺 Maps (lib/maps.js). Mounted from routes/index.js (never server.js).
//   GET  /api/maps/settings            -> {home, work, google: {on, hasKey, tail}}      (the key never comes back)
//   POST /api/maps/settings {home, work, googleOn, googleKey}
//   POST /api/maps/test                -> {ok, summary}   one Routes API call (Parliament House -> Canberra Centre)
//   POST /api/maps/route {from, to, mode, when, arrive, loc}  -> the route (a character's maps_route, for a page or a test)
"use strict";
const M = () => require("../lib/maps");
function mount(app) {
  const J = require("express").json({ limit: "64kb" });
  const wrap = (fn) => async (req, res) => { try { res.json(await fn(req)); } catch (e) { res.status(e.status || 500).json({ error: String(e.message || e) }); } };
  app.get("/api/maps/settings", wrap(() => M().view()));
  app.post("/api/maps/settings", J, wrap((req) => M().save(req.body || {})));
  app.post("/api/maps/test", J, wrap(() => M().test()));
  app.post("/api/maps/route", J, wrap((req) => { const b = req.body || {}, s = M().settings(); return M().route(b, { home: s.home, work: s.work, loc: M().isLatLng(b.loc) ? b.loc : null }); }));
}
module.exports = { mount };
