// routes/chatFilm.js - 3.509.0 🎬 a chat with a character becomes a film (lib/chatFilm.js), mounted from routes/index.js (never server.js):
//   GET  /api/characters/film?name=&date=   {name, speaks, days: [{date, media}], date, voice, moments} (no date = its newest day with a shot)
//   POST /api/characters/film/build  {name, date, voice, captions, mine, moments}   puts it on a timeline of its own -> the state
//   GET  /api/characters/film/state  {busy, done, total, note, error, notes, result: {timeline, seconds, film}}     POST …/film/stop
"use strict";
function mount(app) {
  const express = require("express"), F = () => require("../lib/chatFilm");
  const wrap = (fn) => (req, res) => { try { res.json(fn(req)); } catch (e) { res.status(e.status || 500).json({ error: e.message || String(e) }); } };
  app.get("/api/characters/film", wrap((req) => F().read(String(req.query.name || ""), String(req.query.date || ""))));
  app.get("/api/characters/film/state", wrap(() => F().state()));
  app.post("/api/characters/film/build", express.json({ limit: "4mb" }), wrap((req) => F().build(String((req.body || {}).name || ""), req.body || {})));
  app.post("/api/characters/film/stop", wrap(() => F().stop()));
}
module.exports = { mount };
