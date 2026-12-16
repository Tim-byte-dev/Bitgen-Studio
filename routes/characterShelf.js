// routes/characterShelf.js — 3.419.0: 📖 a character's bookshelf (lib/characterShelf.js) + 🧺 its inventory's hunger line. Mounted from
// routes/index.js. Tim (16 Dec): "add a bookshelf to the character editor where the character can add links to stories/knowledge or user
// can add pdf "books"".
//   GET  /api/characters/shelf?name=                    -> {ok, name, books: [{id, kind, title, url, note, by, added, chars}]}
//   POST /api/characters/shelf {name, do: link, url, title?, note?}  -> the books (a link Tim adds)
//   POST /api/characters/shelf {name, do: remove | read, id}         -> the books (📥 read = the link's page read, its words kept)
//   POST /api/characters/shelf/pdf  multipart: file (a PDF), textfile (its words - read in the page with pdf.js), name, title -> the books
//   GET  /api/characters/shelf/file?name=&id=          the PDF
"use strict";
function mount(app) {
  const upload = require("../lib/tempUpload").tempUpload({ fileSize: 200 * 1024 * 1024 });
  const fs = require("fs");
  const send = (res, e) => res.status(e.status || 500).json({ ok: false, error: String((e && e.message) || e) });
  const dirOf = (name, project) => {
    const p = require("../lib/characters").readProfile(String(name || ""), project || undefined);
    if (!p) throw Object.assign(new Error("no character " + name), { status: 404 });
    return { p, dir: require("../lib/characterMind").mindDir(p.name, project || undefined) };
  };
  const S = () => require("../lib/characterShelf");
  const books = (p, dir) => ({ ok: true, name: p.name, books: S().list(dir) });
  app.get("/api/characters/shelf", (req, res) => { try { const { p, dir } = dirOf(req.query.name, req.query.project); res.json(books(p, dir)); } catch (e) { send(res, e); } });
  app.post("/api/characters/shelf", async (req, res) => {
    const b = req.body || {};
    try {
      const { p, dir } = dirOf(b.name, b.project), d = String(b.do || "");
      if (d === "link") S().addLink(dir, { url: b.url, title: b.title, note: b.note, by: "tim" });
      else if (d === "remove") S().remove(dir, String(b.id || ""));
      else if (d === "read") await S().readLink(dir, String(b.id || ""));
      else throw Object.assign(new Error("do: link | remove | read"), { status: 400 });
      res.json(books(p, dir));
    } catch (e) { send(res, e); }
  });
  // the words come as a second file (textfile - a form field stops at 1 MB; a book is longer)
  app.post("/api/characters/shelf/pdf", upload.fields([{ name: "file", maxCount: 1 }, { name: "textfile", maxCount: 1 }]), (req, res) => {
    const b = req.body || {}, F = req.files || {}, pdf = F.file && F.file[0], tx = F.textfile && F.textfile[0];
    try {
      const { p, dir } = dirOf(b.name, b.project);
      let text = ""; if (tx) { try { text = fs.readFileSync(tx.path, "utf8"); } catch (e) { text = ""; } }
      S().addPdf(dir, pdf && pdf.path, { title: b.title || (pdf && pdf.originalname) || "a book", note: b.note, text });
      res.json(books(p, dir));
    } catch (e) { send(res, e); }
    finally { for (const x of [pdf, tx]) if (x) fs.unlink(x.path, () => {}); }
  });
  app.get("/api/characters/shelf/file", (req, res) => {
    try { const { dir } = dirOf(req.query.name, req.query.project), f = S().filePath(dir, String(req.query.id || "")); if (!f || !fs.existsSync(f)) return res.status(404).json({ error: "no such book" }); res.type("application/pdf").sendFile(f); }
    catch (e) { send(res, e); }
  });
}
module.exports = { mount };
