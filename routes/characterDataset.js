// routes/characterDataset.js - 3.452.0 🗂 A CHARACTER'S DATASET, SEEN AND EDITED (mounted from routes/index.js - never server.js).
// Tim (18 Dec): "add a view dataset button in character editor next to the create dataset button, create a dialog with all the images as
// extra large icons in it. allow user to add images/video/audio, change captions, create refmod."
//   GET  /api/characters/dataset/list?name=&project=   -> {ok, name, dir, refmod, items: [{f, sub, kind: image|video|audio, caption, size, mtime}]}
//   GET  /api/characters/dataset/file?name=&f=&sub=    the file itself (image / video / audio)
//   POST /api/characters/dataset/caption {name, f, sub, caption}   its same-name .txt (the caption a 🎓 LoRA / ai-toolkit trains on); "" = none
//   POST /api/characters/dataset/remove  {name, f, sub}            moved (with its caption) to dataset/.removed/ - not deleted
// Adding: POST /api/characters/:name/dataset/file (routes/characters.js) - pictures, videos and (3.452.0) audio.
"use strict";
const fs = require("fs"), path = require("path");
const IMG = /\.(png|jpe?g|webp|bmp)$/i, VID = /\.(mp4|webm|mov|mkv)$/i, AUD = /\.(wav|mp3|flac|ogg|m4a|opus)$/i;
const SUBS = ["", "clothing"];
const kindOf = (f) => (IMG.test(f) ? "image" : VID.test(f) ? "video" : AUD.test(f) ? "audio" : "");
const capOf = (file) => file.replace(/\.[^.]+$/, ".txt");
function mount(app) {
  const C = () => require("../lib/characters");
  const who = (name, project) => {
    const p = C().readProfile(String(name || ""), project || undefined);
    if (!p) throw Object.assign(new Error("no character " + name), { status: 404 });
    return { p, dir: C().datasetDir(p.name, project || undefined) };
  };
  // a file in the dataset (or its clothing/) - never outside it
  const fileIn = (dir, sub, f) => {
    const s = SUBS.includes(String(sub || "")) ? String(sub || "") : null, b = path.basename(String(f || ""));
    if (s === null || !b || b !== String(f || "") || !kindOf(b)) throw Object.assign(new Error("not a dataset file"), { status: 400 });
    return path.join(dir, s, b);
  };
  const send = (res, e) => res.status(e.status || 500).json({ ok: false, error: e.message || String(e) });
  app.get("/api/characters/dataset/list", (req, res) => {
    try {
      const { p, dir } = who(req.query.name, req.query.project), items = [];
      for (const sub of SUBS) {
        let names = []; try { names = fs.readdirSync(path.join(dir, sub)); } catch (e) { names = []; }
        for (const f of names.sort()) {
          const k = kindOf(f); if (!k) continue;
          const full = path.join(dir, sub, f); let st; try { st = fs.statSync(full); } catch (e) { continue; } if (!st.isFile()) continue;
          let caption = ""; try { caption = fs.readFileSync(capOf(full), "utf8"); } catch (e) { caption = ""; }
          items.push({ f, sub, kind: k, caption, size: st.size, mtime: st.mtimeMs });
        }
      }
      res.json({ ok: true, name: p.name, dir, refmod: p.refmod || "", items });
    } catch (e) { send(res, e); }
  });
  app.get("/api/characters/dataset/file", (req, res) => {
    try { const { dir } = who(req.query.name, req.query.project), full = fileIn(dir, req.query.sub, req.query.f);
      if (!fs.existsSync(full)) return res.status(404).end(); res.sendFile(path.resolve(full)); } catch (e) { send(res, e); }
  });
  app.post("/api/characters/dataset/caption", require("express").json(), (req, res) => {
    const b = req.body || {};
    try { const { dir } = who(b.name, b.project), full = fileIn(dir, b.sub, b.f);
      if (!fs.existsSync(full)) throw Object.assign(new Error("no such file " + b.f), { status: 404 });
      const cap = String(b.caption || "").replace(/\r\n/g, "\n").trim().slice(0, 4000), cf = capOf(full);
      if (cap) fs.writeFileSync(cf, cap, "utf8"); else { try { fs.unlinkSync(cf); } catch (e) { /* none */ } }
      res.json({ ok: true, f: b.f, sub: b.sub || "", caption: cap });
    } catch (e) { send(res, e); }
  });
  app.post("/api/characters/dataset/remove", require("express").json(), (req, res) => {
    const b = req.body || {};
    try { const { dir } = who(b.name, b.project), full = fileIn(dir, b.sub, b.f);
      if (!fs.existsSync(full)) throw Object.assign(new Error("no such file " + b.f), { status: 404 });
      const bin = path.join(dir, ".removed"); fs.mkdirSync(bin, { recursive: true });
      const stamp = Date.now(), to = path.join(bin, stamp + "_" + path.basename(full));
      fs.renameSync(full, to);
      try { fs.renameSync(capOf(full), capOf(to)); } catch (e) { /* no caption */ }
      res.json({ ok: true, moved: path.relative(dir, to) });
    } catch (e) { send(res, e); }
  });
}
module.exports = { mount, kindOf };
