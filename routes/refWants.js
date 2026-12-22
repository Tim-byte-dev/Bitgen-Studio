// routes/refWants.js — 3.499.0: 🖼 "can I have that?" - Tim's ✓ / ✗ on a character's ask for something in his reference pictures
// (lib/refWants.js; the card is static/refwant.js).
//   GET  /api/characters/refwant?name=&project=        its asks and Tim's answers -> {asks}
//   POST /api/characters/refwant {name, id, yes, project}  ✓ = into its 👗 wardrobe (clothing) or 🎒 assets with the picture; ✗ = never
//                                                       asked again -> {ok, status, thing, kind, file, line, picture}
"use strict";
function mount(app) {
  const RW = () => require("../lib/refWants"), C = () => require("../lib/characters"), M = () => require("../lib/characterMind");
  const who = (name, project) => { const p = C().readProfile(String(name || ""), project || undefined); if (!p) throw Object.assign(new Error("no character " + name), { status: 404 }); return { p, dir: M().mindDir(p.name, project || undefined) }; };
  const fail = (res, e) => res.status(e.status || 500).json({ ok: false, error: e.message || String(e) });
  app.get("/api/characters/refwant", (req, res) => { try { const { dir } = who(req.query.name, req.query.project); res.json({ ok: true, asks: RW().asked(dir) }); } catch (e) { fail(res, e); } });
  app.post("/api/characters/refwant", (req, res) => {
    try {
      const b = req.body || {}, { p, dir } = who(b.name, b.project), a = RW().asked(dir).find((x) => x.id === b.id);
      let refPath = ""; if (a) { try { const core = require("../lib/core"), r = require("../lib/refDocker").list(core, b.project || undefined).find((x) => x.file === a.file); refPath = r ? r.path : ""; } catch (e) { refPath = ""; } }
      res.json(Object.assign({ ok: true, name: p.name }, RW().decide(dir, String(b.id || ""), b.yes === true || b.yes === "1" || b.yes === 1, refPath)));
    } catch (e) { fail(res, e); }
  });
}
module.exports = { mount };
