// bitGen Studio — ✨ the quick prompt (3.265.0): lib/quickChat.js; the page is static/quickchat.js. Mounted from routes/index.js.
//   GET  /api/quick/contexts        {contexts: {id: {name}}}
//   GET  /api/quick/history?ctx=    {ctx, messages [{role, text, t}]}
//   POST /api/quick/chat            {ctx, text, llm_file} -> a STREAM of JSON lines (application/x-ndjson): {t: "tok", c} as the reply is
//                                   written, then {t: "done", text, note} or {t: "error", error}
//   POST /api/quick/clear           {ctx}
//   POST /api/quick/note            {ctx, text, gen: {type, style}} - 3.277.0: a ✨ Generate instruction kept in the conversation
//   POST /api/quick/talk            {name, text} - 3.348.0: 🎭 a character answers (lib/characterMind.js); history?ctx=char:<name>, clear {ctx: "char:<name>"}
"use strict";
const express = require("express");
const Q = require("../lib/quickChat");

function mount(app) {
  const json = express.json({ limit: "256kb" });
  app.get("/api/quick/contexts", (req, res) => res.json({ contexts: Object.fromEntries(Object.entries(Q.CONTEXTS).map(([k, v]) => [k, { name: v.name }])) }));
  app.get("/api/quick/history", (req, res) => { const ctx = String(req.query.ctx || "general"); res.json({ ctx, messages: Q.history(ctx) }); });
  app.post("/api/quick/note", json, (req, res) => { const b = req.body || {}; try { res.json(Q.note(String(b.ctx || "general"), { text: b.text, gen: b.gen })); } catch (e) { res.status(e.status || 500).json({ error: e.message }); } });
  app.post("/api/quick/decide", json, (req, res) => { const b = req.body || {}; try { res.json(Q.decide(String(b.name || ""), String(b.text || ""), b.role === "assistant" ? "assistant" : "user")); if (b.id) Q.settle(String(b.name || ""), String(b.id), String(b.done || "✓")); /* 3.388.0: role assistant = her words */ } catch (e) { res.status(e.status || 500).json({ ok: false, error: e.message }); } });   // 3.383.0 🗂
  app.post("/api/quick/clear", json, (req, res) => res.json(Q.clear(String((req.body || {}).ctx || "general"))));
  // 3.348.0 🎭 talk to a character (its own LLM / memory): {name, text} -> {ok, name, reply, llm} | {ok:false, need:"llm", error}
  // 3.395.0: loc = 📍 the phone's position (this question only, never saved)
  app.post("/api/quick/talk", json, async (req, res) => { const b = req.body || {};
    const args = (onToken, onEvent) => ({ project: b.project || undefined, llm_file: b.llm_file ? String(b.llm_file) : "", loc: (b.loc && typeof b.loc === "object" ? { lat: +b.loc.lat, lng: +b.loc.lng, acc: +b.loc.acc || 0 } : null), from: b.from ? String(b.from).slice(0, 60) : "", immersive: !!b.immersive, open: b.open || null, onToken, onEvent });
    const SS = require("../lib/talkSse");   // 3.447.0: 💬 as it is written (Accept: text/event-stream - static/talkstream.js)
    if (SS.wants(req)) return SS.sse(req, res, (onToken, onEvent) => Q.talkWith(String(b.name || ""), String(b.text || ""), args(onToken, onEvent)));
    try { res.json(await Q.talkWith(String(b.name || ""), String(b.text || ""), args())); } catch (e) { res.status(e.status || 500).json({ ok: false, error: e.message }); } });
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
