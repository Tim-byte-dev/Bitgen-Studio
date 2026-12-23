// bitGen Studio — routes/loraSaves.js (3.522.0): the saves of a LoRA job (lib/loraSaves.js). Mounted from routes/index.js (never server.js).
//   GET  /api/lorasaves/:job                      {saves [{file, step, final, size, at, whole, samples, saved}], old [runs], to {dir, ready}}
//   GET  /api/lorasaves/:job/sample?run=&file=    a sample of that run          GET /api/lorasaves/:job/file?run=&file=  the LoRA (another device)
//   POST /api/lorasaves/:job/save   {file, run, dest?, overwrite?}   -> {path, dir, name, comfy, same} | 409 {need_dir | exists}
//   POST /api/lorasaves/:job/delete {file, run}                      -> {ok, freed, left}
"use strict";
const path = require("path");
const S = require("../lib/loraSaves");
function mount(app) {
  const wrap = (fn) => async (req, res) => { try { await fn(req, res); } catch (e) { if (!e.status) console.error("[lorasaves] " + ((e && e.stack) || e)); if (!res.headersSent) res.status(e.status || 500).json({ error: e.message, need_dir: e.need_dir, exists: e.exists }); } };
  app.get("/api/lorasaves/:job", wrap((req, res) => { res.set("Cache-Control", "no-store"); res.json(S.list(req.params.job)); }));
  app.get("/api/lorasaves/:job/sample", wrap((req, res) => { const f = S.sampleFile(req.params.job, req.query.run, req.query.file); if (!f) return res.status(404).end(); res.sendFile(f, { dotfiles: "allow" }); }));
  app.get("/api/lorasaves/:job/file", wrap((req, res) => {
    const s = (() => { const l = S.list(req.params.job), r = String(req.query.run || ""); const x = (r ? (l.old.find((o) => o.run === r) || {}).saves || [] : l.saves).find((y) => y.file === req.query.file); return x && { x, l, r }; })();
    if (!s) return res.status(404).json({ error: "that save is not there any more" });
    const LT = require("../lib/loraTrain"), d = path.join(LT.jobDir(s.l.name), "output"); res.download(path.join(s.r ? path.join(d, ".old", s.r) : path.join(d, s.l.name), s.x.file), S.fileName(s.l.name, s.x), { dotfiles: "allow" });
  }));
  app.post("/api/lorasaves/:job/save", wrap(async (req, res) => {
    if (!require("../lib/fileDialog").isLoopback(req)) return res.status(403).json({ error: "Save writes to the computer running bitGen Studio - this device downloads the LoRA instead" });
    res.json(await S.save(req.params.job, req.body || {}));
  }));
  app.post("/api/lorasaves/:job/delete", wrap((req, res) => res.json(S.remove(req.params.job, req.body || {}))));
}
module.exports = { mount };
