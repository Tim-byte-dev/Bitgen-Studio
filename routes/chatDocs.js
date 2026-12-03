// routes/chatDocs.js — 3.162.0: files for the chat's LLM to analyse (lib/chatDocs.js; Tim: "allow me to add an excel, csv, or
// document file to the prompt for the llm to analyze"). Kept with the project's chat (projects/<p>/chat/attached.json).
//   GET    /api/chat/docs          -> {docs: [{id, name, kind, at, about}]}
//   POST   /api/chat/docs          multipart "file" (1-6: .xlsx / .xlsm / .csv / .tsv / .docx / .txt / .md / .json / .html, a PDF
//                                  as its text "<name>.pdf.txt" - the page reads it with pdf.js) -> {docs, added, errors}
//   DELETE /api/chat/docs/:id      one off -> {docs};   DELETE /api/chat/docs   all off -> {docs: []}
// Every /api/chat turn carries them (routes/index.js: chatDocs.blockFor); New chat / 🧹 Clear empty them.
"use strict";
const multer = require("multer");
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 40 * 1024 * 1024, files: 6 } });
function mount(app) {
  const D = () => require("../lib/chatDocs"), dir = () => require("../lib/core").pDir("chat");
  const fail = (res, e) => res.status(e.status || 500).json({ error: e.message || String(e) });
  app.get("/api/chat/docs", (_req, res) => { try { res.json({ docs: D().list(dir()) }); } catch (e) { fail(res, e); } });
  app.post("/api/chat/docs", upload.array("file", 6), async (req, res) => {
    const files = req.files || [], added = [], errors = [];
    if (!files.length) return res.status(400).json({ error: "no file sent" });
    for (const f of files) {
      try { added.push((await D().add(dir(), Buffer.from(f.originalname, "latin1").toString("utf8"), f.buffer)).doc); }
      catch (e) { errors.push(String(e.message || e)); }
    }
    res.status(added.length ? 200 : 400).json({ docs: D().list(dir()), added, errors, ...(added.length ? {} : { error: errors.join("; ") }) });
  });
  app.delete("/api/chat/docs/:id", (req, res) => { try { res.json({ docs: D().remove(dir(), req.params.id) }); } catch (e) { fail(res, e); } });
  app.delete("/api/chat/docs", (_req, res) => { try { res.json({ docs: D().clear(dir()) }); } catch (e) { fail(res, e); } });
}
module.exports = { mount };
