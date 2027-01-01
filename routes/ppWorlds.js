// bitGen Studio - routes/ppWorlds.js (3.591.0): the places for ▶ Fly (lib/ppWorlds.js). Mounted from routes/index.js.
//   GET /api/ppworlds        {worlds: [{id, name, what}]}       GET /api/ppworlds/:id    a ready-made one, the drawing as it is saved
"use strict";
const W = require("../lib/ppWorlds"), run = (fn) => async (req, res) => { try { await fn(req, res); } catch (e) { res.status(e.status || 500).json({ error: String((e && e.message) || e) }); } };
function mount(app) { app.get("/api/ppworlds", run((_q, res) => res.json({ worlds: W.list() }))); app.get("/api/ppworlds/:id", run(async (q, res) => { await W.ready(q.params.id); const b = W.get(q.params.id), x = W.list().find((o) => o.id === "example:" + q.params.id); if (x) res.set("X-Name", encodeURIComponent(x.name)); res.type("json").send(b); })); }
module.exports = { mount };
