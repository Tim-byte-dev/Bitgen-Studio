// bitGen Studio — routes/scenePlace.js (3.466.0): 🌍 a StoryBoard scene's place from the library (lib/scenePlace.js). Mounted from
// routes/index.js (never misc/server.js).
//   GET  /api/scenes/places                         -> {ok, places: [{id, name, kind, subs: [{id, name, pics, things}]}]}   the picker's list
//   POST /api/scenes/:n/place {loc, sub, project}   -> {ok, n, place, refs, note}   sets / changes it; loc "" = no place. The part's best
//        picture joins the scene's own pictures (the previous place's goes) - they ride that scene's render on a native-audio board
"use strict";
const express = require("express");

function mount(app) {
  const P = () => require("../lib/scenePlace");
  const send = (res, e) => res.status(e.status || 500).json({ ok: false, error: String(e.message || e) });
  app.get("/api/scenes/places", (req, res) => { try { res.json({ ok: true, places: P().choices() }); } catch (e) { send(res, e); } });
  app.post("/api/scenes/:n/place", express.json(), (req, res) => {
    const b = req.body || {};
    try { const r = P().pick(b.project || undefined, req.params.n, String(b.loc || ""), String(b.sub || ""));
      res.json({ ok: true, n: r.row.n, place: r.row.place || null, refs: r.row.refs || [], note: r.note }); } catch (e) { send(res, e); }
  });
}
module.exports = { mount };
