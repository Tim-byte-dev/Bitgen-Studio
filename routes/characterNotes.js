// bitGen Studio — routes/characterNotes.js (3.401.0): 🧠 the thesis parts of a character in the character editor (lib/characterNotes.js).
// Mounted from routes/index.js (never server.js), before routes/characters.js's /api/characters/:name routes.
//   GET  /api/characters/notes?name=          -> {name, speaks, assistant, mail, notes: [{file, tab, label, about, raw?, lines | text}]}
//   POST /api/characters/notes {name, file, lines | text}
//   GET  /api/characters/knowledge?name=      -> {entries, pending}      POST /api/characters/knowledge {name, do: add|edit|remove, id, topic, title, text}
//   GET  /api/characters/history?name=&q=     -> {days, total, hits}     GET /api/characters/history/day?name=&date=   POST /api/characters/history/forget {name, date}
"use strict";
const N = () => require("../lib/characterNotes");
function mount(app) {
  const J = require("express").json({ limit: "1mb" });
  const send = (res, f) => { try { res.json(f()); } catch (e) { res.status(e.status || 500).json({ error: String(e.message || e) }); } };
  const pj = (q) => (q && q.project) || undefined;
  app.get("/api/characters/notes", (req, res) => send(res, () => N().notes(String(req.query.name || ""), pj(req.query))));
  app.post("/api/characters/notes", J, (req, res) => send(res, () => { const b = req.body || {}; return N().saveNote(String(b.name || ""), String(b.file || ""), b, pj(b)); }));
  app.get("/api/characters/knowledge", (req, res) => send(res, () => N().knowledge(String(req.query.name || ""), pj(req.query))));
  app.post("/api/characters/knowledge", J, (req, res) => send(res, () => { const b = req.body || {}; return N().knowEdit(String(b.name || ""), b, pj(b)); }));
  app.get("/api/characters/history", (req, res) => send(res, () => N().history(String(req.query.name || ""), String(req.query.q || ""), pj(req.query))));
  app.get("/api/characters/history/day", (req, res) => send(res, () => N().historyDay(String(req.query.name || ""), String(req.query.date || ""), pj(req.query))));
  app.post("/api/characters/history/forget", J, (req, res) => send(res, () => { const b = req.body || {}; return N().forget(String(b.name || ""), String(b.date || ""), pj(b)); }));
}
module.exports = { mount };
