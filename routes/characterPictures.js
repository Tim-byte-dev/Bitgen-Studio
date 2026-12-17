// routes/characterPictures.js — 3.422.0: 📷 pictures of a character's things (lib/characterPictures.js). Mounted from routes/index.js.
// Tim (16 Dec): "allow me to add pictures of the characters assets, dwelling, rooms, cars, pets etc."
//   GET  /api/characters/pictures?name=                 -> {ok, name, pictures: [{id, note, item, file, added, looks}]}
//   POST /api/characters/pictures  multipart: file, name, note (assets.info | accommodation.info | rooms.info | places.info), item -> the same
//   POST /api/characters/pictures/do {name, do: remove | look, id} (👁 look = the vision model's words for it) | {do: rename, note, from, to}
//        3.449.0: | {do: state, id, state} - the picture's state (open, closed, inventory …; "" = none); the list carries each one's tag
//   GET  /api/characters/pictures/file?name=&id=        the picture
"use strict";
function mount(app) {
  const fs = require("fs"), express = require("express");
  const upload = require("../lib/tempUpload").tempUpload({ fileSize: 40 * 1024 * 1024 });
  const P = () => require("../lib/characterPictures");
  const send = (res, e) => res.status(e.status || 500).json({ ok: false, error: String((e && e.message) || e) });
  const who = (name, project) => {
    const p = require("../lib/characters").readProfile(String(name || ""), project || undefined);
    if (!p) throw Object.assign(new Error("no character " + name), { status: 404 });
    return { p, dir: require("../lib/characterMind").mindDir(p.name, project || undefined) };
  };
  const all = (p, dir) => { const L = P().list(dir), T = P().tagsOf(L); return { ok: true, name: p.name, pictures: L.map((x) => Object.assign({}, x, T.has(x.id) ? { tag: T.get(x.id) } : {})) }; };   // 3.449.0: + its 🏷 tag
  app.get("/api/characters/pictures", (req, res) => { try { const { p, dir } = who(req.query.name, req.query.project); res.json(all(p, dir)); } catch (e) { send(res, e); } });
  app.post("/api/characters/pictures", upload.single("file"), (req, res) => {
    const b = req.body || {}, f = req.file;
    try { const { p, dir } = who(b.name, b.project); P().add(dir, b.note, b.item, f && f.path, f && f.originalname, undefined, b.iid); /* 3.430.0: + the line's 🏷 id */ res.json(all(p, dir)); }
    catch (e) { send(res, e); } finally { if (f) fs.unlink(f.path, () => {}); }
  });
  app.post("/api/characters/pictures/do", express.json(), async (req, res) => {
    const b = req.body || {};
    try {
      const { p, dir } = who(b.name, b.project);
      if (b.do === "remove") P().remove(dir, String(b.id || ""));
      else if (b.do === "look") await P().look(require("../lib/core"), dir, String(b.id || ""));
      else if (b.do === "rename") P().rename(dir, String(b.note || ""), b.from, b.to);
      else if (b.do === "state") P().setState(dir, String(b.id || ""), b.state);   // 3.449.0: 🏷 open / closed / inventory …
      else throw Object.assign(new Error("do: remove | look | rename | state"), { status: 400 });
      res.json(all(p, dir));
    } catch (e) { send(res, e); }
  });
  app.get("/api/characters/pictures/file", (req, res) => {
    try { const { dir } = who(req.query.name, req.query.project), f = P().filePath(dir, String(req.query.id || "")); if (!f || !fs.existsSync(f)) return res.status(404).json({ error: "no such picture" }); res.sendFile(f); }
    catch (e) { send(res, e); }
  });
}
module.exports = { mount };
