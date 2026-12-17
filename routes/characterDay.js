// routes/characterDay.js - 3.451.0 📓 a character's day (lib/characterDay.js), mounted from routes/index.js (never server.js):
//   GET  /api/characters/day?name=&project=           -> {ok, name, date, lines ["HH:MM  …"], now {where, wearing, things, scene, carried}}
//   POST /api/characters/day {name, place?, wearing?, clear?}  Tim's correction from the character editor -> the same
"use strict";
function mount(app) {
  const D = () => require("../lib/characterDay");
  const who = (name, project) => {
    const p = require("../lib/characters").readProfile(String(name || ""), project || undefined);
    if (!p) throw Object.assign(new Error("no character " + name), { status: 404 });
    return { p, dir: require("../lib/characterMind").mindDir(p.name, project || undefined) };
  };
  const send = (res, e) => res.status(e.status || 500).json({ ok: false, error: e.message || String(e) });
  app.get("/api/characters/day", (req, res) => {
    try { const { p, dir } = who(req.query.name, req.query.project); res.json(Object.assign({ ok: true, name: p.name }, D().today(dir, new Date()))); } catch (e) { send(res, e); }
  });
  app.post("/api/characters/day", require("express").json(), (req, res) => {
    const b = req.body || {};
    try { const { p, dir } = who(b.name, b.project);
      // what Tim says it wears: the wardrobe item put on (its picture the clothing reference - lib/characterLook.js wearNamed)
      let wearing = b.wearing; if (wearing) { try { const L = require("../lib/characterLook"), wd = require("../lib/characterSelfie").wardrobeOf(p, dir); L.wearNamed(dir, String(wearing), wd, new Date()); const s = L.load(dir, Date.now()); if (s.outfit && s.outfit.text) wearing = s.outfit.text; } catch (e) { /* as typed */ } }
      D().set(dir, { place: b.place, wearing, clear: !!b.clear }, new Date()); res.json(Object.assign({ ok: true, name: p.name }, D().today(dir, new Date()))); } catch (e) { send(res, e); }
  });
}
module.exports = { mount };
