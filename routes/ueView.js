// routes/ueView.js — 3.156.0: the 🎮 Unreal View docker beside the chat (ext/ueviewdock) on the server (lib/ueView.js).
//   GET  /api/ueview/simulate          is Unreal simulating? -> {ok, simulating, play_world}
//   POST /api/ueview/simulate {on}     ▶ Simulate in Editor (true) / ⏹ end it (false)
//   POST /api/ueview/bounds {actor, play?}   an actor's box -> {ok, center, extent, radius}
//   GET  /api/ueview/actors?q=         the open level's actors -> {ok, items: [{label, cls, loc}]}
//   GET  /api/ueview/meshes?q=         Static / Skeletal Mesh assets -> {ok, items: [{path, name, cls}]}
//   POST /api/ueview/mesh {asset | actor}   the mesh exported into models3d/ -> {ok, name, format, asset} (the viewer loads
//                                      /api/tlcanvas/model/<name>)
// The live picture: POST /api/unreal/frame (routes/unreal.js, lib/ueLive.js) with play: true while simulating.
"use strict";
function mount(app) {
  const V = () => require("../lib/ueView");
  const wrap = (fn) => async (req, res) => { try { res.json(Object.assign({ ok: true }, await fn(req))); } catch (e) { res.status(e.status || 500).json({ ok: false, error: e.message || String(e) }); } };
  app.get("/api/ueview/simulate", wrap(() => V().simulate(undefined)));
  app.post("/api/ueview/simulate", wrap((req) => V().simulate((req.body || {}).on)));
  app.post("/api/ueview/bounds", wrap((req) => V().bounds(req.body || {})));
  app.get("/api/ueview/actors", wrap((req) => V().actors(req.query.q)));
  app.get("/api/ueview/meshes", wrap((req) => V().meshes(req.query.q)));
  app.post("/api/ueview/mesh", wrap((req) => V().exportMesh(req.body || {})));
}
module.exports = { mount };
