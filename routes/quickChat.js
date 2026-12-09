// bitGen Studio — ✨ the quick prompt (3.265.0): lib/quickChat.js; the page is static/quickchat.js. Mounted from routes/index.js.
//   GET  /api/quick/contexts        {contexts: {id: {name}}}
//   GET  /api/quick/history?ctx=    {ctx, messages [{role, text, t}]}
//   POST /api/quick/chat            {ctx, text, llm_file} -> a STREAM of JSON lines (application/x-ndjson): {t: "tok", c} as the reply is
//                                   written, then {t: "done", text, note} or {t: "error", error}
//   POST /api/quick/clear           {ctx}
//   POST /api/quick/note            {ctx, text, gen: {type, style}} - 3.277.0: a ✨ Generate instruction kept in the conversation
"use strict";
const express = require("express");
const Q = require("../lib/quickChat");

function mount(app) {
  const json = express.json({ limit: "256kb" });
  app.get("/api/quick/contexts", (req, res) => res.json({ contexts: Object.fromEntries(Object.entries(Q.CONTEXTS).map(([k, v]) => [k, { name: v.name }])) }));
  app.get("/api/quick/history", (req, res) => { const ctx = String(req.query.ctx || "general"); res.json({ ctx, messages: Q.history(ctx) }); });
  app.post("/api/quick/note", json, (req, res) => { const b = req.body || {}; try { res.json(Q.note(String(b.ctx || "general"), { text: b.text, gen: b.gen })); } catch (e) { res.status(e.status || 500).json({ error: e.message }); } });
  app.post("/api/quick/clear", json, (req, res) => res.json(Q.clear(String((req.body || {}).ctx || "general"))));
  app.post("/api/quick/chat", json, async (req, res) => {
    const b = req.body || {};
    if (!String(b.text || "").trim()) return res.status(400).json({ error: "say something first" });
    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("X-Accel-Buffering", "no");
    if (res.flushHeaders) res.flushHeaders();
    const line = (o) => { try { res.write(JSON.stringify(o) + "\n"); } catch (e) { /* the page went away */ } };
    try {
      const r = await Q.chat(String(b.ctx || "general"), String(b.text), { llm_file: b.llm_file ? String(b.llm_file) : "", onToken: (c) => line({ t: "tok", c }) });
      if (r.ok && !r.streamed) line({ t: "tok", c: r.text });   // a remote LLM answers whole
      line(r.ok ? { t: "done", text: r.text, note: r.note } : { t: "error", error: r.error });
    } catch (e) { line({ t: "error", error: e.message }); }
    res.end();
  });
}

module.exports = { mount };
