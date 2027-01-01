// bitGen Studio — routes/sketchParts.js (3.598.0): the 📏 Sketcher's component library (lib/sketchParts.js). Mounted from routes/index.js.
//   GET    /api/sketchparts                {folders, parts}
//   GET    /api/sketchparts/model?path=    {name, model, part}
//   GET    /api/sketchparts/thumb?path=    its picture (.png)
//   POST   /api/sketchparts                {folder, name, model, part, thumb, over}  -> {path, size}   409 {exists: true} when there is one of that name
//   DELETE /api/sketchparts?path=          to the recycle bin
"use strict";
const SP = require("../lib/sketchParts");
function mount(app) {
  const J = require("express").json({ limit: "97mb" }), run = (fn) => (req, res) => { try { fn(req, res); } catch (e) { res.status(e.status || 500).json({ error: String((e && e.message) || e), exists: !!(e && e.exists) }); } }, q = (req) => String(req.query.path || "");
  app.get("/api/sketchparts", run((_req, res) => res.json(SP.list())));
  app.get("/api/sketchparts/model", run((req, res) => res.json(SP.read(q(req)))));
  app.get("/api/sketchparts/thumb", run((req, res) => { const b = SP.thumb(q(req)); if (!b) { res.status(404).end(); return; } res.setHeader("Cache-Control", "no-cache"); res.type("png").send(b); }));
  app.post("/api/sketchparts", J, run((req, res) => { const b = req.body || {}; res.json(SP.save({ folder: b.folder, name: b.name, model: b.model, view: b.view, part: b.part, thumb: b.thumb, over: !!b.over })); }));
  app.delete("/api/sketchparts", run((req, res) => res.json(SP.remove(q(req)))));
}
module.exports = { mount };
