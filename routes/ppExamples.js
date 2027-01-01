// bitGen Studio - routes/ppExamples.js (3.556.0): the 📏 Sketcher's ready-made models (lib/ppExamples.js). Mounted from routes/index.js.
//   GET  /api/ppexamples        {examples: [{id, name, what, here, size}], now: {name, got, size} | null}   now = one that is being fetched
//   POST /api/ppexamples/:id    a copy into the open project -> {name}. The first time it is fetched from the internet (3.595.0)
"use strict";
const X = require("../lib/ppExamples");
function mount(app) {
  app.get("/api/ppexamples", (_req, res) => res.json({ examples: X.LIST.map(({ id, name, what }) => ({ id, name, what, here: X.has(id), size: X.sizeOf(id) })), now: X.state() }));
  app.post("/api/ppexamples/:id", async (req, res) => { try { await X.fetch(req.params.id); res.json(X.put(req.params.id)); } catch (e) { res.status(e.status || 500).json({ error: String((e && e.message) || e) }); } });
}
module.exports = { mount };
