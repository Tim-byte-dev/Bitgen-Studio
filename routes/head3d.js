// bitGen Studio — routes/head3d.js (3.574.0): a character's 3D head (lib/head3d.js, static/head3dui.js)
//   GET  /api/head3d?name=                {character, head, look, picture}
//   POST /api/head3d {name, head | null}  kept with the character (null = taken away)
//   POST /api/head3d/guide?name=&what=    a PNG for the image model, in the project's images -> {name}
//   POST /api/head3d/face {name}          the character's face picture beside it -> {name}
"use strict";
const express = require("express");
function mount(app) {
  const H = require("../lib/head3d"), fail = (res, e) => res.status(e.status || 500).json({ error: String((e && e.message) || e) });
  app.get("/api/head3d", (req, res) => { try { res.json(H.read(String(req.query.name || ""))); } catch (e) { fail(res, e); } });
  app.post("/api/head3d", express.json({ limit: "1mb" }), (req, res) => { const b = req.body || {}; try { res.json(H.keep(String(b.name || ""), b.head)); } catch (e) { fail(res, e); } });
  app.post("/api/head3d/guide", express.raw({ type: () => true, limit: 60 * 1024 * 1024 }), (req, res) => { try { res.json(H.guide(String(req.query.name || ""), req.body, String(req.query.what || ""))); } catch (e) { fail(res, e); } });
  app.post("/api/head3d/face", express.json(), (req, res) => { try { res.json(H.face(String((req.body || {}).name || ""))); } catch (e) { fail(res, e); } });
}
module.exports = { mount };
