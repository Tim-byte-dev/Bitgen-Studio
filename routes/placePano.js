// routes/placePano.js — 3.502.0: 🌐 a 360° picture for a part of a 🌍 location (lib/placePano.js). Tim (22 Dec): "give user option for 360 pic".
//   POST /api/env/pano            (multipart: file, loc, sub)        a 360° picture in (EXR / HDR converted once)
//   POST /api/env/pano/from       {loc, sub, output | path}          a picture already made (outputs/), or a file picked in the Open dialog
//   POST /api/env/pano/camera     {loc, sub, yaw, pitch, fov, use}   where its camera looks / whether scenes there use its view
//   POST /api/env/pano/remove     {loc, sub}
//   GET  /api/env/pano/file?loc=&sub=&what=pano|view                 the pano, or the view through its camera (made when asked)
// Every change: the scenes on the open board set in that part get its new picture (lib/scenePlace.js pick, the same way they were set)
// -> {ok, pano, scenes: [notes]}
"use strict";
const fs = require("fs");
function mount(app) {
  const express = require("express"), J = express.json({ limit: "1mb" });
  const upload = require("../lib/tempUpload").tempUpload({ fileSize: 400 * 1024 * 1024 });
  const PP = () => require("../lib/placePano");
  const fail = (res, e) => res.status(e.status || 500).json({ ok: false, error: e.message || String(e) });
  const t = (b) => ({ loc: String((b || {}).loc || ""), sub: String((b || {}).sub || "") });
  /** the open board's scenes set in that part: their place picture again */
  function refresh(x) {
    const out = [];
    try {
      const S = require("../lib/scenes"), SP = require("../lib/scenePlace"), st = S.load();
      for (const r of st.list || []) {
        const p = SP.safePlace(r.place);
        if (!p || p.loc !== x.loc || (p.sub || "") !== x.sub) continue;
        try { out.push(SP.pick(undefined, r.n, p.loc, p.sub, { by: p.by }).note); } catch (e) { out.push(`scene ${r.n}: ${e.message}`); }
      }
    } catch (e) { /* no board */ }
    return out;
  }
  const done = (res, x, pano) => res.json({ ok: true, pano, scenes: refresh(x) });
  app.post("/api/env/pano", upload.single("file"), (req, res) => {
    const f = req.file;
    try { const x = t(req.body); const pano = PP().set(x, f && f.path, f && f.originalname); done(res, x, pano); } catch (e) { fail(res, e); }
    finally { if (f && f.path) fs.unlink(f.path, () => {}); }
  });
  // {output}: a picture made (outputs/<name>); {path}: a file on this PC picked in the app's own Open dialog (static/filedialog.js)
  app.post("/api/env/pano/from", J, (req, res) => {
    try { const b = req.body || {}, x = t(b);
      if (b.path) { const p = String(b.path); if (!require("path").isAbsolute(p) || !fs.existsSync(p) || !fs.statSync(p).isFile()) return fail(res, Object.assign(new Error("no such file: " + p), { status: 404 }));
        return done(res, x, PP().set(x, p, require("path").basename(p))); }
      done(res, x, PP().fromOutput(x, b.output)); } catch (e) { fail(res, e); }
  });
  app.post("/api/env/pano/camera", J, (req, res) => { try { const x = t(req.body); done(res, x, PP().camera(x, req.body || {})); } catch (e) { fail(res, e); } });
  app.post("/api/env/pano/remove", J, (req, res) => { try { const x = t(req.body); PP().remove(x); done(res, x, null); } catch (e) { fail(res, e); } });
  app.get("/api/env/pano/file", (req, res) => {
    try {
      const x = t(req.query);
      if (req.query.what === "view") {
        const w = +req.query.w || 832, h = +req.query.h || 480, v = PP().view(x, { width: w, height: h });
        if (!v.ok) return res.status(404).json({ ok: false, error: v.error });
        res.set("Cache-Control", "no-store"); return res.sendFile(v.view);
      }
      const p = PP().panoPath(x); if (!p || !fs.existsSync(p)) return res.status(404).json({ ok: false, error: "no 360° picture" });
      res.set("Cache-Control", "no-store"); res.sendFile(p);
    } catch (e) { fail(res, e); }
  });
}
module.exports = { mount };
