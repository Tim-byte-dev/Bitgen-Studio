// bitGen Studio — routes/director.js (3.530.0): 💡 Jason Lee, the creative director (lib/directorJason.js, lib/creativeDirection.js). Mounted from routes/index.js.
//   GET    /api/director                    {name, speaksAs} ("" = not made yet)
//   POST   /api/director/ensure             {name?} -> {ok, name, made, llm_file, speaksAs, pack}
//   GET    /api/director/direction          {ok, direction | null, lines}      POST {direction} -> kept (put back)
//   DELETE /api/director/direction?at=      {ok, was}   (at = the card's: an older card never takes off a newer direction)
//   POST   /api/director/review             {name?, id? | bgi?, brief?, llm_file?} -> {verdict: good | change | "", said, changes, saw, piece, maker}
//   POST   /api/director/job                {name, brief, st, note} - how a piece of his list went, kept with his message (lib/quickChat.js jobDone)
"use strict";
const express = require("express");
function mount(app) {
  const json = express.json({ limit: "128kb" }), J = () => require("../lib/directorJason"), CD = () => require("../lib/creativeDirection"), core = () => require("../lib/core");
  const bad = (res, e) => res.status(e.status || 500).json({ ok: false, error: String((e && e.message) || e) });
  app.get("/api/director", (req, res) => { try { const pj = req.query.project || undefined, n = J().find(pj), p = n ? require("../lib/characters").readProfile(n, pj) : null; res.json({ name: n, speaksAs: p ? require("../lib/characterMind").speaker(p) : "" }); } catch (e) { bad(res, e); } });
  app.post("/api/director/ensure", json, (req, res) => {
    try { const b = req.body || {}, r = J().ensure(b.project || undefined, b.name ? String(b.name).slice(0, 80) : undefined, { speaksAs: b.speaksAs }), k = require("../lib/designerKevin").find(b.project || undefined);
      res.json({ ok: true, name: r.profile.name, made: r.made, llm_file: r.profile.llm_file || "", speaksAs: (r.profile.bitgen || {}).speaksAs || "", pack: r.pack, designer: k }); } catch (e) { bad(res, e); }
  });
  app.get("/api/director/direction", (req, res) => { try { const d = CD().read(core(), req.query.project || undefined); res.json({ ok: true, direction: d, lines: CD().lines(d) }); } catch (e) { bad(res, e); } });
  app.post("/api/director/direction", json, (req, res) => { try { const b = req.body || {}, d = CD().save(core(), b.direction, b.project || undefined, (b.direction && b.direction.by) || ""); res.json({ ok: true, direction: d, lines: CD().lines(d) }); } catch (e) { bad(res, e); } });
  app.delete("/api/director/direction", (req, res) => {
    try { const pj = req.query.project || undefined, d = CD().read(core(), pj); if (!d) return res.status(404).json({ ok: false, error: "it is off already" });
      if (+req.query.at && d.at && +req.query.at !== d.at) return res.status(409).json({ ok: false, error: "the direction has been changed since - use the newer card" });
      res.json({ ok: true, was: CD().clear(core(), pj) }); } catch (e) { bad(res, e); }
  });
  app.post("/api/director/review", json, async (req, res) => { const b = req.body || {}; try { res.json(await J().review(core(), { name: b.name ? String(b.name) : "", id: String(b.id || ""), bgi: String(b.bgi || ""), brief: String(b.brief || "").slice(0, 3000), llm: String(b.llm_file || ""), project: b.project || undefined })); } catch (e) { bad(res, e); } });
  app.post("/api/director/job", json, (req, res) => { const b = req.body || {}; try { if (b.piece) require("../lib/designPieces").remember(core(), String(b.piece), { by: String(b.name || "").slice(0, 80) }, b.project || undefined);   /* 3.535.0: "Jason's design" */ res.json(require("../lib/quickChat").jobDone(String(b.name || ""), String(b.brief || ""), String(b.st || ""), String(b.note || ""))); } catch (e) { bad(res, e); } });
}
module.exports = { mount };
