// bitGen Studio — 🎙 VOICE-OVER RECORDING (3.27.0). Mounted by routes/index.js (never server.js); the logic is
// lib/voRec.js (the chunk sessions are lib/screenCap.js's), the page side is ext/timelinedock/vorec.js.
//
//   POST /api/vorec/start?type=<mimeType>                       -> {id}
//   POST /api/vorec/:id/chunk     raw body (one MediaRecorder chunk, in order) -> {chunks, bytes}
//   POST /api/vorec/:id/finish?lead=<s>&len=<s>&name=<base>&mono=0|1
//                                                               -> {name, duration, peak, clipped, silent, lead, len}
//   POST /api/vorec/:id/cancel                                  -> {cancelled}
// Bodies are read as streams (never express.json), the finish settings ride in the query string.
"use strict";
const vo = require("../lib/voRec");

const MAX_CHUNK = 256 * 1024 * 1024;

function body(req, max) {
  return new Promise((resolve, reject) => {
    const parts = []; let n = 0;
    req.on("data", (c) => {
      n += c.length;
      if (n > max) { reject(Object.assign(new Error("the upload is too large"), { status: 413 })); req.destroy(); return; }
      parts.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(parts)));
    req.on("error", reject);
  });
}
function send(res, r) {
  if (r && r.error) return res.status(r.status || 400).json({ error: r.error });
  res.json({ ok: true, ...r });
}
const fail = (res, e) => res.status(e.status || 500).json({ error: e.message });

function mount(app) {
  app.post("/api/vorec/start", (req, res) => {
    try { send(res, vo.start(req.query.type)); } catch (e) { fail(res, e); }
  });
  app.post("/api/vorec/:id/chunk", async (req, res) => {
    try { send(res, vo.append(req.params.id, await body(req, MAX_CHUNK))); } catch (e) { fail(res, e); }
  });
  app.post("/api/vorec/:id/finish", async (req, res) => {
    const q = req.query || {};
    try { send(res, await vo.finish(req.params.id, { lead: q.lead, len: q.len, name: q.name, mono: q.mono !== "0" })); }
    catch (e) { fail(res, e); }
  });
  app.post("/api/vorec/:id/cancel", (req, res) => {
    try { send(res, vo.cancel(req.params.id)); } catch (e) { fail(res, e); }
  });
}

module.exports = { mount };
