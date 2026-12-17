// routes/characterAlbum.js - 3.438.0 📔 a character's album (lib/characterAlbum.js), mounted from routes/index.js (never server.js):
//   POST /api/characters/album/add {name, output, shot, say, prompt, project?}   a finished 🤳 🎥 📷 📹 into media/pictures | media/videos
//   GET  /api/characters/album?name=&project=                                    the album, newest first (each with its url)
//   GET  /api/characters/album/:name/file/:sub/:file                             a picture / video of it (sub = pictures | videos)
"use strict";
function mount(app) {
  const A = () => require("../lib/characterAlbum");
  const send = (res, e) => res.status(e.status || 500).json({ ok: false, error: e.message || String(e) });
  app.post("/api/characters/album/add", (req, res) => {
    const b = req.body || {};
    try { res.json(A().add(String(b.name || ""), String(b.output || ""), { shot: String(b.shot || ""), say: String(b.say || ""), prompt: String(b.prompt || ""), project: b.project || undefined })); } catch (e) { send(res, e); }
  });
  app.get("/api/characters/album", (req, res) => {
    try { res.json(A().list(String(req.query.name || ""), req.query.project || undefined)); } catch (e) { send(res, e); }
  });
  app.get("/api/characters/album/:name/file/:sub/:file", (req, res) => {
    const f = A().filePath(req.params.name, req.params.sub, req.params.file, req.query.project || undefined);
    if (!f) return res.status(404).json({ error: "not found" });
    res.sendFile(f);
  });
}
module.exports = { mount };
