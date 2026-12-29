// bitGen Studio — routes/pageFilm.js (3.575.0): a film out of pictures the page draws (lib/pageFilm.js)
//   POST /api/pagefilm {name, fps} -> {id} · POST /api/pagefilm/:id/frame (a JPEG) -> {n} · POST /api/pagefilm/:id/finish -> {name, seconds, bytes} · DELETE /api/pagefilm/:id
"use strict";
const express = require("express");
function mount(app) {
  const F = require("../lib/pageFilm"), fail = (res, e) => res.status(e.status || 500).json({ error: String((e && e.message) || e) });
  app.post("/api/pagefilm", express.json(), (req, res) => { try { res.json(F.start(req.body || {})); } catch (e) { fail(res, e); } });
  app.post("/api/pagefilm/:id/frame", express.raw({ type: () => true, limit: 30 * 1024 * 1024 }), (req, res) => { try { res.json(F.add(req.params.id, req.body)); } catch (e) { fail(res, e); } });
  app.post("/api/pagefilm/:id/finish", async (req, res) => { try { res.json(await F.finish(req.params.id)); } catch (e) { fail(res, e); } });
  app.delete("/api/pagefilm/:id", (req, res) => res.json(F.drop(req.params.id)));
}
module.exports = { mount };
