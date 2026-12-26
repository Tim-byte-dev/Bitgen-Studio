// bitGen Studio - routes/ppExamples.js (3.556.0): the 📏 Sketcher's ready-made models (lib/ppExamples.js). Mounted from routes/index.js.
//   GET  /api/ppexamples        {examples: [{id, name, what}]}
//   POST /api/ppexamples/:id    a copy into the open project -> {name}
"use strict";
const X = require("../lib/ppExamples");
function mount(app) {
  app.get("/api/ppexamples", (_req, res) => res.json({ examples: X.LIST.map(({ id, name, what }) => ({ id, name, what })) }));
  app.post("/api/ppexamples/:id", (req, res) => { try { res.json(X.put(req.params.id)); } catch (e) { res.status(e.status || 500).json({ error: String((e && e.message) || e) }); } });
}
module.exports = { mount };
